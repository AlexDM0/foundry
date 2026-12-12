/**
 * An agent hook after the build reading a snapshot of the code says no: its findings resume the builder's own session, the builder commits,
 * and the hook's second run reads that commit, says yes, and the ticket lands on it. It matters because a hook runs once for each version of
 * what it reads, so its no on one commit is no verdict on the next. Only the sessions and the lines' ends are fakes.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { HookFields }                                     from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }                              from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { AgentLaunchRequest }                             from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import { type FakeAgentStep, fakeResultLine, fakeStartedLine } from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                                 from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                      from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS }     from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                              from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }   from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                                 from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                     from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateTextIn }                             from '../testing/StoredTicketState.ts';

const HOOK_REPORT_TITLE = 'hook agent report';
const BUILDER_REPORT_TITLE = 'builder report';
const ROLES_CHECK_FINDING = 'The roles sheet has no header row.';

/** An agent hook after the build that reads a snapshot of the code and returns the work once when it says no. */
const ROLES_CHECK_HOOK = {
  ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Roles check'),
  codeAccess:   'snapshot',
  whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 1 },
} as HookFields;

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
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

function reportTitleOf(request: AgentLaunchRequest): string {
  return (request.reportSchema as { title?: string } | null)?.title ?? '';
}

function hookSessionSaying(verdict: 'yes' | 'no'): FakeAgentStep[] {
  return [
    { kind: 'print', line: fakeStartedLine(`fake-hook-session-${verdict}`) },
    { kind: 'print', line: fakeResultLine({ verdict, findings: verdict === 'no' ? [ROLES_CHECK_FINDING] : [], gatesNotRun: [] }) },
    { kind: 'await-line' },
  ];
}

/** A builder whose first session commits the ticket's first commit and whose session on the returned work commits the second. */
function builderOfTheReturnedWork(): FakeAgentStep[] {
  let commitsMade = 0;
  const command = 'commit the example work';
  world.scriptShell(command, (workingDirectory) => {
    if (!workingDirectory.includes('/ticket-')) return;
    commitsMade += 1;
    recordedGit.enterFlowStage(commitsMade === 1 ? 'returned hook first commit' : 'returned hook second commit', buildCase.repositoryDirectory);
  });
  return [
    { kind: 'print', line: fakeStartedLine('fake-builder-session') },
    { kind: 'shell', command },
    { kind: 'print', line: drive.builderReport() },
    { kind: 'await-line' },
  ];
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'an agent hook\'s no returned to the builder end to end', () => {
  test('the hook\'s no on the builder\'s commit returns the work, and its run on the builder\'s next commit says yes and the ticket lands on that commit',
    async () => {
      recordedGit.enterFlowStage('hook instructions committed', buildCase.repositoryDirectory);
      await run(['gate', 'add', 'checks', '--', 'true']);
      await drive.updatePipelineWith([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: ROLES_CHECK_HOOK }]);
      let hookLaunches = 0;
      buildCase.afterEachLaunchPlan = (request) => {
        if (reportTitleOf(request) !== HOOK_REPORT_TITLE) return;
        hookLaunches += 1;
        buildCase.sessionStepsOfReportTitle = { [HOOK_REPORT_TITLE]: hookSessionSaying(hookLaunches === 1 ? 'no' : 'yes') };
      };
      await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

      const drivePass = await drive.drivePassPlaying(builderOfTheReturnedWork());
      await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered past the roles check');

      const hookRuns = drive.loggedEntries('job-launched').filter((entry) => entry.fields['hookId'] === 'hook-1');
      const hookEndings = hookRuns.map((launch) => drive.loggedEntries('job-ended').find((entry) => entry.jobId === launch.jobId)?.fields);
      expect(hookEndings).toEqual([
        expect.objectContaining({ outcome: 'said-no', findings: [ROLES_CHECK_FINDING] }),
        expect.objectContaining({ outcome: 'said-yes' }),
      ]);
      const firstCommit = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP];
      const returnedCommit = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.RETURNED_TIP];
      expect(hookRuns.map((launch) => launch.fields['readsVersion'])).toEqual([expect.stringContaining(firstCommit), expect.stringContaining(returnedCommit)]);
      const [firstBuilderLaunch, returnedBuilderLaunch, ...laterBuilderLaunches] = buildCase.launchRequests.filter((request) => reportTitleOf(request) === BUILDER_REPORT_TITLE);
      expect(laterBuilderLaunches).toEqual([]);
      expect(returnedBuilderLaunch).toMatchObject({ resume: true, sessionId: firstBuilderLaunch?.sessionId });
      expect(returnedBuilderLaunch?.firstMessage).toContain(ROLES_CHECK_FINDING);
      expect(drive.loggedEntries('job-ended').filter((entry) => entry.fields['outcome'] === 'landed').map((entry) => entry.fields['commit'])).toEqual([returnedCommit]);
    });
});
