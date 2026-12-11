/**
 * The approval of the code end to end, behind the Talos boundary: two tickets halted by a hook's no reach Approve the code once User accepts
 * both reds, each starting its review at a wake that is not forced; the first's approval lands it, and the second's, still in review behind
 * the moved main line, merges that line in and lands after it. Only the lines' ends and the sessions are fakes.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { HookFields }                                              from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }                                       from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { type FakeAgentStep, fakeStartedLine }                          from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                                          from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                               from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS, type RecordedFlowCommitStageName } from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                                       from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }            from '../../src/testing/ToolGuard.ts';
import { waitUntil }                                                    from '../../src/testing/WaitUntil.ts';
import { createBuildJobDrive }                                          from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                              from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                                          from '../testing/StoredTicketState.ts';

/** The last word of the check's command is its line's key: the recorded Talos ends its line as the spec scripted that word. */
const CHECK_WORD = 'example-check';

const HALTING_CHECK_HOOK = {
  ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Example check'),
  command:      `true ${CHECK_WORD}`,
  whenItSaysNo: { kind: 'halts-for-you' },
} as HookFields;

/** Each builder's commit moves the recorded git on to the stage of its own ticket's commit. */
const COMMIT_STAGE_OF_WORKTREE: readonly (readonly [string, RecordedFlowCommitStageName])[] = [
  ['/ticket-001', 'tree changed'],
  ['/ticket-002', 'second tree changed'],
];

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

/** A builder that commits in its own ticket's worktree, reports, and waits for its input to close. */
function buildingEachTicketSession(): FakeAgentStep[] {
  const command = 'commit in the ticket worktree';
  world.scriptShell(command, (workingDirectory) => {
    const commitStage = COMMIT_STAGE_OF_WORKTREE.find(([worktree]) => workingDirectory.includes(worktree))?.[1];
    if (commitStage !== undefined) recordedGit.enterFlowStage(commitStage, buildCase.repositoryDirectory);
  });
  return [
    { kind: 'print', line: fakeStartedLine('fake-session') },
    { kind: 'shell', command },
    { kind: 'print', line: drive.builderReport() },
    { kind: 'await-line' },
  ];
}

function ticketState(ticketId: string): Record<string, unknown> {
  return storedTicketStateIn(buildCase.repositoryDirectory, ticketId);
}

function hookSaidNoFor(ticketId: string): boolean {
  const runIds = drive.loggedEntries('job-launched').filter((entry) => (entry.fields['ticketIds'] as string[] | undefined)?.includes(ticketId)
    && entry.fields['hookId'] === 'hook-1').map((entry) => entry.jobId);
  return drive.loggedEntries('job-ended').some((entry) => runIds.includes(entry.jobId ?? '') && entry.fields['outcome'] === 'said-no');
}

function ticketsWhoseReviewStarted(): unknown[] {
  return drive.loggedEntries('code-review-started').map((entry) => (entry as { ticketId?: string }).ticketId);
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the approval of the code end to end', () => {
  test('two tickets whose reds User accepts both start their review at wakes that are not forced, and land in the order User approves them, '
    + 'the second with the first merged in', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'approval', 'merge', 'on']);
    await run(['concurrency', '1']);
    await drive.updatePipelineWith([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: HALTING_CHECK_HOOK }]);
    world.scriptLine(CHECK_WORD, { exitCode: 1, output: 'Example check: the roles sheet has no owner column.\n' });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Import the example roles']);

    const drivePass = await drive.drivePassPlaying(buildingEachTicketSession());
    await drive.passUntil(drivePass, () => hookSaidNoFor('001') && hookSaidNoFor('002'), 'both checks said no');

    await run(['ticket', 'accept-red', '001', 'hook-1', '--reason', 'The owner column comes with the next ticket']);
    await run(['ticket', 'accept-red', '002', 'hook-1', '--reason', 'The owner column comes with the next ticket']);
    await waitUntil(async () => {
      drivePass.wake();
      await drivePass.idle();
      return ticketsWhoseReviewStarted().length === 2;
    }, 'both reviews of the code started at wakes that are not forced');
    expect(ticketsWhoseReviewStarted()).toEqual(['001', '002']);

    await run(['code', 'approve', '001']);
    await drive.passUntil(drivePass, () => ticketState('001')['status'] === 'delivered', 'the first ticket delivered');
    expect(ticketState('002')['status']).toBe('in-review');

    await run(['code', 'approve', '002']);
    await drive.passUntil(drivePass, () => ticketState('002')['status'] === 'delivered', 'the second ticket delivered');
    expect(recordedGit.flowCalls()).toContainEqual(['merge', '--no-ff', '--no-edit', '--quiet', RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP]);
    const landings = drive.loggedEntries('job-ended').filter((entry) => entry.fields['outcome'] === 'landed');
    expect(landings.map((entry) => drive.loggedEntries('job-launched').find((launch) => launch.jobId === entry.jobId)?.fields['ticketIds'])).toEqual([['001'], ['002']]);
  });
});
