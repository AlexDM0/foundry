/**
 * An agent hook after the build with "May change the code": its agent works in the ticket's own worktree, commits on the builder's commit, says
 * yes, and its commit passes the build's gates again before the ticket lands on it. The case matters because such a hook is the one hook whose
 * work reaches the main line, so its commit must be judged as a builder's is. Only the sessions and the lines' ends are fakes.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { HookFields }                                   from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }                            from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { fakeResultLine, fakeStartedLine }                   from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS }   from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateTextIn }                           from '../testing/StoredTicketState.ts';

const HOOK_REPORT_TITLE = 'hook agent report';

/** An agent hook after the build that may change the code, and halts for User when it says no. */
const ROLES_HEADER_HOOK = {
  ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Roles header'),
  codeAccess:   'worktree',
  whenItSaysNo: { kind: 'halts-for-you' },
} as HookFields;

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({ recordedGit, world, assistant: 'off' });
const { buildCase, run } = drive;

beforeEach(async () => {
  await drive.reset();
  await run(['unpause']);
});

afterEach(() => {
  drive.removeCaseFolders();
});

function ticketStatus(): string | null {
  return /"status": "([^"]+)"/.exec(storedTicketStateTextIn(buildCase.repositoryDirectory, '001'))?.[1] ?? null;
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a hook that may change the code end to end', () => {
  test('the hook works in the ticket\'s worktree, its commit on the builder\'s passes the build\'s gates again, and the ticket lands on the hook\'s commit',
    async () => {
      recordedGit.enterFlowStage('hook instructions committed', buildCase.repositoryDirectory);
      await run(['gate', 'add', 'checks', '--', 'true']);
      await drive.updatePipelineWith([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: ROLES_HEADER_HOOK }]);
      buildCase.sessionStepsOfReportTitle = {
        [HOOK_REPORT_TITLE]: [
          { kind: 'print', line: fakeStartedLine('fake-hook-session') },
          drive.commitInTicketWorktree('changing hook commit'),
          { kind: 'print', line: fakeResultLine({ verdict: 'yes', findings: [], gatesNotRun: [] }) },
          { kind: 'await-line' },
        ],
      };
      await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

      const drivePass = await drive.drivePassPlaying(drive.buildingSession('changing hook builder commit'));
      await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered on the hook\'s commit');

      const hookCommit = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.HOOK_TIP];
      const hookTree = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.HOOK_TREE];
      const hookLaunch = buildCase.launchRequests.find((request) => (request.reportSchema as { title?: string } | null)?.title === HOOK_REPORT_TITLE);
      expect(hookLaunch?.workingDirectory).toMatch(/\/\.forge-worktrees\/ticket-001$/u);
      const hookRunId = drive.loggedEntries('job-launched').find((entry) => entry.fields['hookId'] === 'hook-1')?.jobId;
      expect(drive.loggedEntries('job-ended').find((entry) => entry.jobId === hookRunId)?.fields).toMatchObject({ outcome: 'said-yes' });
      expect(drive.loggedEntries('gate-ran').map((entry) => entry.fields)).toContainEqual(expect.objectContaining({ tree: hookTree, outcome: 'passed' }));
      expect(drive.loggedEntries('job-ended').filter((entry) => entry.fields['outcome'] === 'landed').map((entry) => entry.fields['commit'])).toEqual([hookCommit]);
    });
});
