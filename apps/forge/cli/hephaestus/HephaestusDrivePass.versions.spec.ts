/**
 * A ticket runs the pipeline version it was filed under, end to end behind the Talos boundary: a version that adds a Build gate is applied
 * while the first ticket builds; its builder is told and runs the earlier version's gates and its green stays, and a second ticket filed
 * after it is told and runs both. Only the lines' ends and the sessions are fakes.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { GateFields }                                   from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { requireWorkspace }                                  from '../../src/services/tracker/Workspace.ts';
import { type FakeAgentStep, fakeStartedLine }               from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { writeNextPipelineVersion }                          from '../../src/testing/StoredPipelineRecords.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive, type LoggedEntry }             from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                               from '../testing/StoredTicketState.ts';

/** The Build gate the later version adds, whose line ends green as the earlier gate's does. */
const LINT_GATE: GateFields = {
  name: 'lint', folder: null, command: 'true lint', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: [],
};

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

/**
 * A builder that commits in its own ticket's worktree and reports; the first one's commit also applies the version with the lint gate, as
 * `pipeline update` writes it, while its build runs.
 */
function buildingEachTicketSession(): FakeAgentStep[] {
  const command = 'commit in the ticket worktree';
  world.scriptShell(command, (workingDirectory) => {
    if (workingDirectory.includes('/ticket-002')) {
      recordedGit.enterFlowStage('second tree changed', buildCase.repositoryDirectory);
      return;
    }
    recordedGit.enterFlowStage('tree changed', buildCase.repositoryDirectory);
    writeNextPipelineVersion(requireWorkspace(buildCase.repositoryDirectory), { kind: 'define-gate', gate: LINT_GATE, placeInGateStep: 'build-gates' });
  });
  return [
    { kind: 'print', line: fakeStartedLine('fake-session') },
    { kind: 'shell', command },
    { kind: 'print', line: drive.builderReport() },
    { kind: 'await-line' },
  ];
}

function buildLaunchOf(ticketId: string): LoggedEntry | undefined {
  return drive.loggedEntries('job-launched').find((entry) => entry.fields['kind'] === 'build' && (entry.fields['ticketIds'] as string[]).includes(ticketId));
}

/** The gate steps every run so far ran, in order; the record names the board, not the job. */
function gateStepsRan(): unknown[] {
  return drive.loggedEntries('pipeline-step-ran').filter((entry) => entry.fields['stepKind'] === 'gate').map((entry) => entry.fields['stepName']);
}

function builderMessageOf(ticketNumber: string): string {
  const request = buildCase.launchRequests.find((candidate) => (candidate.reportSchema as { title?: string } | null)?.title === 'builder report'
    && candidate.workingDirectory?.includes(`/ticket-${ticketNumber}`));
  return request?.firstMessage ?? '';
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a ticket on the version it was filed under end to end', () => {
  test('a version applied while the first ticket builds leaves its gates and green as they were, and the ticket filed after it runs the new gate',
    async () => {
      await run(['gate', 'add', 'checks', '--', 'true']);
      await run(['gate', 'approval', 'merge', 'on']);
      await run(['concurrency', '1']);
      world.scriptLine('true lint', {});
      await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

      const drivePass = await drive.drivePassPlaying(buildingEachTicketSession());
      await drive.passUntil(drivePass, () => drive.loggedEntries('code-review-started').length === 1, 'the first ticket at Approve the code');
      const firstJobId = buildLaunchOf('001')?.jobId;
      expect(gateStepsRan()).toEqual(['checks']);
      expect(storedTicketStateIn(buildCase.repositoryDirectory, '001')['pipelineVersion']).toBe(2);

      await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Import the example roles']);
      await drive.passUntil(drivePass, () => drive.loggedEntries('code-review-started').length === 2, 'the second ticket at Approve the code');
      const secondJobId = buildLaunchOf('002')?.jobId;
      expect(storedTicketStateIn(buildCase.repositoryDirectory, '002')['pipelineVersion']).toBe(3);
      expect(gateStepsRan()).toEqual(['checks', 'checks', 'lint']);
      expect(builderMessageOf('001')).toContain('`checks`');
      expect(builderMessageOf('001')).not.toContain('`lint`');
      expect(builderMessageOf('002')).toContain('`lint`');
      const manifestOf = (jobId: string | undefined): string => readFileSync(join(drive.jobFolderOf(String(jobId)), 'gate-run.json'), 'utf8');
      expect(manifestOf(firstJobId)).not.toContain('"lint"');
      expect(manifestOf(secondJobId)).toContain('"lint"');
    });
});
