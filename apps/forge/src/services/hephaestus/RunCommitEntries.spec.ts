/**
 * The commit entries a hold logged, on a planted log: a ticket's runs (built, returned by its gates, reviewed twice, brought up, fixed at
 * the merge) come out in order with row, round and return; a rerun hold adds nothing; a hook's no returns only the run it sent work back
 * to; a job a command's hold ended is ended by the next hold that reads from before it; and each hold reads from where the last one ended.
 */
import { mkdirSync } from 'node:fs';
import { join }      from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { createJobStartWriter }                           from '../../adapters/job-start/JobStartWriter.ts';
import type { LogRecord }                                 from '../../domain/tracker-model/@types/LogRecord.ts';
import type { TicketRecordEntry }                         from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { Board }                                     from '../../domain/tracker-model/Board.ts';
import { STOPPED_BY_USER_CAUSE }                          from '../../domain/tracker-model/JobControls.ts';
import { HANDOFF_RED_INTERRUPTION }                       from '../../domain/tracker-model/constants/JobStates.ts';
import { WorktreesFolder }                                from '../../shared/WorktreesFolder.ts';
import { boardFixture, ticketFixture }                    from '../../testing/BoardFixtures.ts';
import { commitResolved, stepIn }                         from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit }                                 from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                          from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                          from '../tracker/BoardTransaction.ts';
import { workspacePathsFor, type Workspace }              from '../tracker/Workspace.ts';
import { jobFolderIn }                                    from './HephaestusFiles.ts';
import { CODE_ASKED_AGAIN_CAUSE }                         from './JobResumption.ts';
import { RunCommitEntries }                               from './RunCommitEntries.ts';

const AT = '2026-12-05T10:00:00+01:00';
const TICKET = '001';
const commitOf = (digit: string): string => digit.repeat(40);
const CUT_FROM_MAIN = commitOf('a');
const GATED_RED = commitOf('b');
const BUILT = commitOf('c');
const MERGED_BEFORE_REVIEW = commitOf('d');
const REVIEWED = commitOf('e');
const RE_REVIEWED = commitOf('f');
const BROUGHT_UP = commitOf('1');
const SIGNED_OFF = commitOf('2');
const FIXED_AT_THE_MERGE = commitOf('3');

const recordedGit = useRecordedGit();

let workspace: Workspace;

beforeEach(() => {
  workspace = workspacePathsFor(createScratchDirectory('run-commit-entries'));
});

afterEach(() => {
  removeScratchDirectory(workspace.rootDirectory);
});

function launched(jobId: string, kind: string, role: string | null, parentJobId: string | null = null): LogRecord {
  return {
    at:     AT,
    kind:   'job-launched',
    jobId,
    fields: {
      kind, role, ticketIds: [TICKET], attempt: 1, target: 'main', parentJobId
    }
  } as LogRecord;
}

function ended(jobId: string, outcome: string, extra: { cause?: string; commit?: string } = {}): LogRecord {
  return {
    at: AT, kind: 'job-ended', jobId, fields: { outcome, deniedPermissions: [], ...extra }
  } as LogRecord;
}

function startFileOf(jobId: string, startCommit: string): void {
  const jobFolder = jobFolderIn(workspace.trackerDirectory, jobId);
  mkdirSync(jobFolder, { recursive: true });
  createJobStartWriter(join(jobFolder, 'start.json')).write({ startCommit, launchSnapshot: { refs: {}, hooksFolderDigest: null } });
}

function changeOver(storedLog: readonly LogRecord[]): { board: Board; change: BoardTransaction } {
  const { board } = boardFixture({
    tickets:              [ticketFixture({ id: TICKET, status: 'in-review' })],
    ticketRecordReadings: new Map([[TICKET, { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET, entries: [] } }]]),
    storedLogRecords:     storedLog,
  });
  return { board, change: { board, at: AT, storedLogEntryCount: storedLog.length } as unknown as BoardTransaction };
}

/** Each queued commit entry as moment, maker, its row or part, its round, its commit and who returned the work. */
function entriesOf(board: Board): unknown[] {
  const entries: readonly TicketRecordEntry[] = board.queuedArtifactWrites().tickets.find((ticket) => ticket.ticketNumber === TICKET)?.entries ?? [];
  return entries.flatMap((entry) => {
    if (entry.entry !== 'commit-recorded') return [];
    const { madeBy } = entry;
    const where = madeBy.kind === 'airlock' ? madeBy.part : 'rowId' in madeBy ? madeBy.rowId : madeBy.kind;
    const round = 'round' in madeBy ? madeBy.round : null;
    const returnedBy = entry.returnedBy === null ? null : entry.returnedBy.kind === 'row' ? entry.returnedBy.rowId : entry.returnedBy.kind;
    return [[entry.moment, madeBy.kind, where, round, entry.commit, returnedBy]];
  });
}

const RUNS_OF_THE_EXAMPLE: readonly LogRecord[] = [
  launched('J1', 'build', 'builder'),
  {
    at: AT, kind: 'job-interrupted', jobId: 'J1', fields: { cause: HANDOFF_RED_INTERRUPTION, childInstance: 1 }
  } as LogRecord,
  ended('J1', 'built', { commit: BUILT }),
  launched('J2', 'review', 'reviewer'),
  ended('J2', 'reviewed', { commit: REVIEWED }),
  launched('J3', 'review', 're-reviewer'),
  ended('J3', 'reviewed', { commit: RE_REVIEWED }),
  launched('J4', 'bring-up', 'reviewer'),
  ended('J4', 'brought-up-to-date', { commit: BROUGHT_UP }),
  launched('M5', 'merge', null),
  launched('J6', 'merge-agent', 'reviewer', 'M5'),
  ended('J6', 'stopped', { cause: CODE_ASKED_AGAIN_CAUSE, commit: FIXED_AT_THE_MERGE }),
];

testWhenGitIsRecorded('queues the starts and ends of the example\'s runs in order, each with its row, round and the work\'s return', async () => {
  for (const [jobId, startCommit] of [['J1', CUT_FROM_MAIN], ['J2', MERGED_BEFORE_REVIEW], ['J3', REVIEWED], ['J4', RE_REVIEWED]] as const) startFileOf(jobId, startCommit);
  const worktree = WorktreesFolder.ticketWorktreeOf(workspace.rootDirectory, TICKET);
  mkdirSync(worktree, { recursive: true });
  const { board, change } = changeOver(RUNS_OF_THE_EXAMPLE);

  // The red hand-off reads the head once for its end and the next start; the Airlock agent starts at the head its launch finds, which its
  // end asks again for a start the record already holds.
  const headReads = [GATED_RED, SIGNED_OFF, SIGNED_OFF].map((head) => stepIn(worktree, commitResolved('HEAD', head)));
  await recordedGit.playStage(headReads, async () => {
    RunCommitEntries.queueEntriesOfTheChange(change, workspace, 0);
  });

  expect(entriesOf(board)).toEqual([
    ['start', 'step', 'builder', 1, CUT_FROM_MAIN, null],
    ['end', 'step', 'builder', 1, GATED_RED, null],
    ['start', 'step', 'builder', 2, GATED_RED, 'build-gates'],
    ['end', 'step', 'builder', 2, BUILT, null],
    ['start', 'step', 'reviewer', 1, MERGED_BEFORE_REVIEW, null],
    ['end', 'step', 'reviewer', 1, REVIEWED, null],
    ['start', 'step', 're-review', 1, REVIEWED, null],
    ['end', 'step', 're-review', 1, RE_REVIEWED, null],
    ['start', 'bring-up', 'approve-the-code', 1, RE_REVIEWED, null],
    ['end', 'bring-up', 'approve-the-code', 1, BROUGHT_UP, null],
    ['start', 'airlock', 'agent-change', 1, SIGNED_OFF, null],
    ['end', 'airlock', 'agent-change', 1, FIXED_AT_THE_MERGE, null],
  ]);

  await recordedGit.playStage(headReads, async () => {
    RunCommitEntries.queueEntriesOfTheChange(change, workspace, 0);
  });
  expect(entriesOf(board)).toHaveLength(12);
});

testWhenGitIsRecorded('names the hook whose no returned the build as the builder\'s return, and not as the first reviewer\'s', async () => {
  for (const [jobId, startCommit] of [['J1', CUT_FROM_MAIN], ['J2', GATED_RED], ['J3', BUILT]] as const) startFileOf(jobId, startCommit);
  const returnedByTheHook = {
    at: AT, kind: 'hook-point-left', ticketId: TICKET, fields: { hookPoint: 'after-the-build', how: 'returned', hookId: 'hook-1' }
  } as LogRecord;
  const { board, change } = changeOver([
    launched('J1', 'build', 'builder'),
    ended('J1', 'built', { commit: GATED_RED }),
    returnedByTheHook,
    launched('J2', 'build', 'builder'),
    ended('J2', 'built', { commit: BUILT }),
    launched('J3', 'review', 'reviewer'),
    ended('J3', 'reviewed', { commit: REVIEWED }),
  ]);

  await recordedGit.playStage([], async () => {
    RunCommitEntries.queueEntriesOfTheChange(change, workspace, 0);
  });

  expect(entriesOf(board).filter((entry) => Array.isArray(entry) && entry[0] === 'start')).toEqual([
    ['start', 'step', 'builder', 1, CUT_FROM_MAIN, null],
    ['start', 'step', 'builder', 1, GATED_RED, 'hook-1'],
    ['start', 'step', 'reviewer', 1, BUILT, null],
  ]);
});

testWhenGitIsRecorded('a job a command\'s hold ended gets its end only from a hold that reads the log from before that command', async () => {
  startFileOf('J1', CUT_FROM_MAIN);
  const stoppedByUser = [launched('J1', 'build', 'builder'), ended('J1', 'stopped', { cause: STOPPED_BY_USER_CAUSE })];

  const unread = changeOver(stoppedByUser);
  await recordedGit.playStage([], async () => {
    RunCommitEntries.queueEntriesOfTheChange(unread.change, workspace);
  });
  expect(entriesOf(unread.board)).toEqual([]);

  const read = changeOver(stoppedByUser);
  await recordedGit.playStage([], async () => {
    RunCommitEntries.queueEntriesOfTheChange(read.change, workspace, 0);
  });
  expect(entriesOf(read.board)).toEqual([['start', 'step', 'builder', 1, CUT_FROM_MAIN, null], ['end', 'step', 'builder', 1, null, null]]);
});

test('the first hold reads the log from its stored count, and each later hold from where the last hold ended', () => {
  const unreadLogStart = RunCommitEntries.createUnreadLogStart();
  const storingRecords = (count: number): BoardTransaction => ({ storedLogEntryCount: count }) as BoardTransaction;
  expect(unreadLogStart.firstUnreadIndexOf(storingRecords(7))).toBe(7);

  unreadLogStart.readThrough(9);
  expect(unreadLogStart.firstUnreadIndexOf(storingRecords(12))).toBe(9);
});

test('a hold never reads the log from past its stored count, as after a cleared log', () => {
  const unreadLogStart = RunCommitEntries.createUnreadLogStart();
  unreadLogStart.readThrough(9);

  expect(unreadLogStart.firstUnreadIndexOf({ storedLogEntryCount: 2 } as BoardTransaction)).toBe(2);
});
