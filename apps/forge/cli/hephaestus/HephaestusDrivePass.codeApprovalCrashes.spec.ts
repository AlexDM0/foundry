/**
 * The approval of the code's crash rows end to end: a bring-up or a build's start a dead Hephaestus left is launched or recorded once by the
 * next one's first pass; a landing whose keep git refused, or a crash cut off, is kept by the next pass's sweep or the next start's; a round
 * of a ticket whose record cannot be read waits, writing nothing, and settles once it reads. Only the lines' ends and sessions are fakes.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { filesTicketArtifactLayoutOf }                            from '../../src/services/artifact-storage/FilesTicketArtifactLayout.ts';
import { BringUps }                                               from '../../src/services/hephaestus/BringUps.ts';
import type { DrivePass }                                         from '../../src/services/hephaestus/DrivePass.ts';
import { writeTracker }                                           from '../../src/services/tracker/TrackerPipeline.ts';
import { requireWorkspace }                                       from '../../src/services/tracker/Workspace.ts';
import { fakeResultLine, fakeStartedLine, FAKE_HEAD_PLACEHOLDER } from '../../src/testing/FakeAgentAdapter.ts';
import type { FakeAgentStep }                                     from '../../src/testing/FakeAgentAdapter.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                                from '../../src/testing/LockTakers.ts';
import { nativePlatformPorts }                                    from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                         from '../../src/testing/RecordedGit.ts';
import {
  RECORDED_FLOW_MAIN_LINE,
  RECORDED_FLOW_PLACEHOLDERS,
  type RecordedFlowStageName,
  REPLAYED_OBJECT_IDS
} from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { waitUntil }                                         from '../../src/testing/WaitUntil.ts';
import { createBuildJobDrive, SPEC_CLOCK }                   from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedProgressOf }                                  from '../testing/StoredProgress.ts';
import { storedTicketStateIn }                               from '../testing/StoredTicketState.ts';

const {
  MAIN_TIP, TICKET_TIP, MERGED_TIP, PERSON_TIP
} = RECORDED_FLOW_PLACEHOLDERS;
const KEEP_ARGUMENTS = 'update-ref --stdin';
const COMMIT_WITH_THE_RECORD_UNREADABLE_COMMAND = 'commit while the ticket record cannot be read';
const UNREADABLE_RECORD_TEXT = 'not a ticket record\n';
const BRING_UP_MERGE_COMMAND = 'merge the main line in';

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

/** The bring-up's agent merges the main line in, with nothing to resolve, and reports in the Airlock agent's form. */
function bringUpAgentMergingTheMainLine(): FakeAgentStep[] {
  world.scriptShell(BRING_UP_MERGE_COMMAND, (workingDirectory) => {
    if (workingDirectory.includes('/ticket-')) recordedGit.enterFlowStage('brought up by its agent', buildCase.repositoryDirectory);
  });
  const report = {
    role: 'builder', outcome: 'resolved', headCommit: FAKE_HEAD_PLACEHOLDER, resolvedFiles: [], notes: 'Example notes', reportKind: null
  };
  return [
    { kind: 'print', line: fakeStartedLine('fake-bring-up-session') },
    { kind: 'shell', command: BRING_UP_MERGE_COMMAND },
    { kind: 'print', line: fakeResultLine(report) },
    { kind: 'await-line' },
  ];
}

function ticketRecordPath(): string {
  return filesTicketArtifactLayoutOf(requireWorkspace(buildCase.repositoryDirectory).trackerDirectory).recordPathOf('001');
}

/** The commits the builder's starts in the ticket's record name; none while the record holds no entry yet. */
function builderStartsInTheRecord(): unknown[] {
  if (!existsSync(ticketRecordPath())) return [];
  const { entries } = JSON.parse(readFileSync(ticketRecordPath(), 'utf8')) as { entries: { moment?: string; madeBy?: { rowId?: string }; commit?: string }[] };
  return entries.filter((entry) => entry.moment === 'start' && entry.madeBy?.rowId === 'builder').map((entry) => entry.commit);
}

function keepCalls(): number {
  return recordedGit.flowCalls().filter((call) => call.join(' ') === KEEP_ARGUMENTS).length;
}

function ticketIsDelivered(): boolean {
  return storedTicketStateIn(buildCase.repositoryDirectory, '001')['status'] === 'delivered';
}

/** A built ticket whose review started, User's own commit on its branch at `stage`, and User's approval of it. */
async function approvedOwnCommitAt(stage: RecordedFlowStageName): Promise<DrivePass> {
  await run(['gate', 'add', 'checks', '--', 'true']);
  await run(['gate', 'approval', 'merge', 'on']);
  await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
  const drivePass = await drive.drivePassPlaying(drive.buildingSession());
  await drive.passUntil(drivePass, () => drive.loggedEntries('code-review-started').length === 1, 'the review of the code started');
  recordedGit.enterFlowStage(stage, buildCase.repositoryDirectory);
  await run(['code', 'approve', '001']);
  return drivePass;
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the approval of the code\'s crash rows end to end', () => {
  test('a bring-up whose launch hold was written by a Hephaestus that died before its spawn is launched once by the next one\'s first pass', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'approval', 'merge', 'on']);
    drive.enterStageOnceGating('behind at approve the code');
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    const diedPass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(diedPass, () => recordedGit.flowCalls().some((call) => call.join(' ') === `rev-list --count ${TICKET_TIP}..refs/heads/master`), 'the branch read behind');
    await run(['code', 'bring-up', '001']);
    let bringUpJobId = '';
    await writeTracker({
      lockTaker: LIVE_HOLDERS_LOCK_TAKER,
      workspace: requireWorkspace(buildCase.repositoryDirectory),
      at:        SPEC_CLOCK().toISOString(),
      now:       SPEC_CLOCK,
      mutate:    (change) => {
        bringUpJobId = change.board.launchJob(BringUps.bringUpLaunchOf(change.board, '001', RECORDED_FLOW_MAIN_LINE), change.at).job.id;
      },
    });

    buildCase.sessionStepsOfReportTitle = { 'airlock agent report': bringUpAgentMergingTheMainLine() };
    const restartedPass = await drive.drivePassPlaying(drive.buildingSession());
    // A worktree job still launching is no respawn: the first pass after the regroup prepares its worktree and launches it.
    expect((await restartedPass.regroup()).respawnJobIds).toEqual([]);
    await drive.passUntil(restartedPass, () => drive.loggedEntries('code-review-started').length === 1, 'the review started after the bring-up');

    expect(drive.loggedEntries('code-review-started').map((entry) => entry.fields)).toEqual([
      expect.objectContaining({ how: 'brought-up-to-date', commit: REPLAYED_OBJECT_IDS[MERGED_TIP] }),
    ]);
    expect(drive.loggedEntries('job-launched').filter((entry) => entry.jobId === bringUpJobId)).toHaveLength(1);
    expect(buildCase.hephaestusLog.filter((line) => line.startsWith(`Launched child instance 1 of job ${bringUpJobId} `))).toHaveLength(1);
    const bringUpEnding = drive.loggedEntries('job-ended').find((entry) => entry.jobId === bringUpJobId)?.fields;
    expect(bringUpEnding).toMatchObject({ outcome: 'brought-up-to-date', commit: REPLAYED_OBJECT_IDS[MERGED_TIP] });
    expect(storedProgressOf(buildCase.repositoryDirectory).jobs?.some((job) => job.id === bringUpJobId)).toBe(false);
  });

  test('a landing whose keep of its recorded commits git refused logs the commit not kept, and the next pass\'s sweep keeps it', async () => {
    const drivePass = await approvedOwnCommitAt('person committed, its landing keep refused');
    await drive.passUntil(drivePass, ticketIsDelivered, 'the ticket delivered');
    const notKept = drive.loggedEntries('recorded-commit-not-kept').map((entry) => entry.fields['commit']);
    expect(notKept).toContain(REPLAYED_OBJECT_IDS[PERSON_TIP]);

    recordedGit.enterFlowStage('person commit landed', buildCase.repositoryDirectory);
    const keepsBefore = keepCalls();
    drivePass.wake(true);
    await drivePass.idle();
    expect(keepCalls()).toBeGreaterThan(keepsBefore);
    expect(drive.loggedEntries('recorded-commit-not-kept').map((entry) => entry.fields['commit'])).toEqual(notKept);
  });

  test('a landing whose keep a crash cut off is kept by the sweep of the next start\'s first pass, which recorded nothing itself', async () => {
    const drivePass = await approvedOwnCommitAt('person committed in review');
    await drive.passUntil(drivePass, ticketIsDelivered, 'the ticket delivered');
    const keepsBefore = keepCalls();
    const logLengthBefore = drive.loggedEntries('job-launched').length;

    const restartedPass = await drive.drivePassPlaying(drive.buildingSession());
    await restartedPass.regroup();
    restartedPass.wake(true);
    await restartedPass.idle();
    expect(keepCalls()).toBeGreaterThan(keepsBefore);
    expect(drive.loggedEntries('job-launched')).toHaveLength(logLengthBefore);
    expect(drive.loggedEntries('recorded-commit-not-kept')).toEqual([]);
  });

  test('a builder\'s round whose ticket record cannot be read waits in Customs writing nothing, and settles with its one end once the record reads', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'approval', 'merge', 'on']);
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    let recordText = '';
    world.scriptShell(COMMIT_WITH_THE_RECORD_UNREADABLE_COMMAND, (workingDirectory) => {
      if (!workingDirectory.includes('/ticket-')) return;
      recordText = readFileSync(ticketRecordPath(), 'utf8');
      writeFileSync(ticketRecordPath(), UNREADABLE_RECORD_TEXT);
      recordedGit.enterFlowStage('tree changed', buildCase.repositoryDirectory);
    });
    const drivePass = await drive.drivePassPlaying([
      { kind: 'print', line: fakeStartedLine('fake-session') },
      { kind: 'shell', command: COMMIT_WITH_THE_RECORD_UNREADABLE_COMMAND },
      { kind: 'print', line: drive.builderReport() },
      { kind: 'await-line' },
    ]);
    await drive.passUntil(drivePass, () => recordText !== '' && buildCase.buildStates.includes('in-customs'), 'the builder\'s commit in Customs');
    for (let i = 0; i < 3; i += 1) await drive.passUntil(drivePass, () => true, 'a pass while the record cannot be read');
    expect(drive.buildJobEnding()).toBeUndefined();
    expect(drive.loggedEntries('code-review-started')).toEqual([]);
    expect(readFileSync(ticketRecordPath(), 'utf8')).toBe(UNREADABLE_RECORD_TEXT);

    writeFileSync(ticketRecordPath(), recordText);
    await drive.passUntil(drivePass, () => drive.loggedEntries('code-review-started').length === 1, 'the review started once the record reads');
    expect(drive.buildJobEnding()).toMatchObject({ outcome: 'built' });
    const { entries } = JSON.parse(readFileSync(ticketRecordPath(), 'utf8')) as { entries: { moment?: string; madeBy?: { rowId?: string }; commit?: string }[] };
    const builderEnds = entries.filter((entry) => entry.moment === 'end' && entry.madeBy?.rowId === 'builder').map((entry) => entry.commit);
    expect(builderEnds).toEqual([REPLAYED_OBJECT_IDS[TICKET_TIP]]);
  });

  test('a build\'s start a crash left unrecorded after its spawn is recorded from its start file by the next start\'s first pass', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    const diedPass = await drive.drivePassPlaying(drive.buildingSession());
    await waitUntil(async () => {
      diedPass.wake(true);
      await diedPass.idle();
      return drive.loggedEntries('job-launched').some((entry) => entry.fields['kind'] === 'build');
    }, 'the build launched');
    expect(builderStartsInTheRecord()).toEqual([]);

    const restartedPass = await drive.drivePassPlaying(drive.buildingSession());
    await restartedPass.regroup();
    restartedPass.wake(true);
    await restartedPass.idle();
    expect(builderStartsInTheRecord()).toEqual([REPLAYED_OBJECT_IDS[MAIN_TIP]]);
  });
});
