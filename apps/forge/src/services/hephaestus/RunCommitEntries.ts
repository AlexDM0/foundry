/**
 * The commit entries of the runs that can change the code, queued in the hold that settles each moment: a round's start from the job's
 * `start` file, or from the head where the run launches in a worktree that exists, a red hand-off's end and next start from one read of the
 * head, and an end from `job-ended`'s commit or the head read in the hold. The run's identity is the job that started it.
 */
import { existsSync } from 'node:fs';

import type { JobRole, LoggedJobKind }                                    from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                                 from '../../domain/tracker-model/@types/LogRecord.ts';
import type { CodeChangingStepRowId, ReturnedWorkSource, RunCommitMaker } from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { Board }                                                     from '../../domain/tracker-model/Board.ts';
import { refusalIsBoardRefusal }                                          from '../../domain/tracker-model/BoardRefusal.ts';
import type { CommitRecordRequest }                                       from '../../domain/tracker-model/TicketCommits.ts';
import { HANDOFF_RED_INTERRUPTION }                                       from '../../domain/tracker-model/constants/JobStates.ts';
import { WorktreesFolder }                                                from '../../shared/WorktreesFolder.ts';
import { MergeRun }                                                       from '../lifecycle/MergeRun.ts';
import type { BoardTransaction }                                          from '../tracker/BoardTransaction.ts';
import type { Workspace }                                                 from '../tracker/Workspace.ts';
import { jobFolderIn }                                                    from './HephaestusFiles.ts';
import { JobLaunch }                                                      from './JobLaunch.ts';
import { RedHandoff }                                                     from './RedHandoff.ts';
import { StoredFileUnreadable }                                           from './StoredFileUnreadable.ts';
import { BUILD_JOB_CAUSES }                                               from './constants/BuildJobCauses.ts';

/** The jobs whose agent works in the ticket's worktree and commits there; an agent hook only with "May change the code". */
const CODE_CHANGING_JOB_KINDS: readonly LoggedJobKind[] = ['build', 'review', 'bring-up', 'merge-agent', 'agent-hook'];

/** The jobs whose first launch keeps a `start` file; any other code-changing run starts at the head its launch hold reads. */
const JOB_KINDS_WITH_A_START_FILE: readonly LoggedJobKind[] = ['build', 'review', 'bring-up'];

const REPLACED_OUTCOME = 'replaced';

interface LaunchedJob {
  jobId:       string;
  kind:        LoggedJobKind;
  role:        JobRole | null;
  ticketId:    string;
  parentJobId: string | null;
  hookId:      string | null;
  launchIndex: number;
}

interface EndedJob {
  outcome:  string;
  cause:    string | null;
  commit:   string | null;
  endIndex: number;
}

/** The launches, ends and red hand-offs of the log, read once per hold. */
interface RunHistory {
  launched:    ReadonlyMap<string, LaunchedJob>;
  ended:       ReadonlyMap<string, EndedJob>;
  redHandOffs: ReadonlyMap<string, readonly number[]>;
  logRecords:  readonly LogRecord[];
}

function runHistoryOf(logRecords: readonly LogRecord[]): RunHistory {
  const launched = new Map<string, LaunchedJob>();
  const ended = new Map<string, EndedJob>();
  const redHandOffs = new Map<string, number[]>();
  logRecords.forEach((record, index) => {
    if (record.kind === 'job-launched') {
      const { fields } = record;
      launched.set(record.jobId, {
        jobId:       record.jobId,
        kind:        fields.kind,
        role:        fields.role,
        ticketId:    fields.ticketIds[0] ?? '',
        parentJobId: fields.parentJobId,
        hookId:      fields.hookId ?? null,
        launchIndex: index,
      });
    }
    if (record.kind === 'job-ended') ended.set(record.jobId, {
      outcome: record.fields.outcome, cause: record.fields.cause ?? null, commit: record.fields.commit ?? null, endIndex: index
    });
    if (record.kind === 'job-interrupted' && record.fields.cause === HANDOFF_RED_INTERRUPTION) redHandOffs.set(record.jobId, [...redHandOffs.get(record.jobId) ?? [], index]);
  });
  return {
    launched, ended, redHandOffs, logRecords
  };
}

/** The same work: the same kind on the same ticket, the same hook, and for an Airlock agent the same slot and part. */
function doesTheSameWork(job: LaunchedJob, other: LaunchedJob): boolean {
  const conflictReReview = (launch: LaunchedJob): boolean => launch.role === 'conflict-re-reviewer';
  return other.kind === job.kind && other.ticketId === job.ticketId && other.hookId === job.hookId
    && other.parentJobId === job.parentJobId && conflictReReview(other) === conflictReReview(job);
}

/** The newest job of the same work that ended before `job` launched. */
function predecessorOf(history: RunHistory, job: LaunchedJob): (LaunchedJob & EndedJob) | null {
  let predecessor: (LaunchedJob & EndedJob) | null = null;
  for (const other of history.launched.values()) {
    const ending = history.ended.get(other.jobId);
    if (other.jobId === job.jobId || ending === undefined || ending.endIndex > job.launchIndex || !doesTheSameWork(job, other)) continue;
    if (predecessor === null || ending.endIndex > predecessor.endIndex) predecessor = { ...other, ...ending };
  }
  return predecessor;
}

/** The jobs of one run, oldest first: a job that replaced another carries that job's run on. */
function runJobsOf(history: RunHistory, job: LaunchedJob): LaunchedJob[] {
  const predecessor = predecessorOf(history, job);
  return predecessor?.outcome === REPLACED_OUTCOME ? [...runJobsOf(history, predecessor), job] : [job];
}

/** 1, and one more for each red hand-off of the run before `beforeIndex`; an Airlock part also counts the earlier agents of the slot's part. */
function roundOf(history: RunHistory, job: LaunchedJob, beforeIndex: number): number {
  const runJobs = job.kind === 'merge-agent'
    ? [...history.launched.values()].filter((other) => doesTheSameWork(job, other) && other.launchIndex <= job.launchIndex)
    : runJobsOf(history, job);
  const redHandOffs = runJobs.flatMap((runJob) => history.redHandOffs.get(runJob.jobId) ?? []).filter((index) => index < beforeIndex).length;
  const earlierAgents = job.kind === 'merge-agent'
    ? runJobs.filter((other) => other.jobId !== job.jobId && history.ended.get(other.jobId)?.outcome !== REPLACED_OUTCOME).length
    : 0;
  return 1 + redHandOffs + earlierAgents;
}

/** The row a build, review or bring-up returned to, read from the ticket's last ended worker before it launched. */
function stepRowIdOf(history: RunHistory, job: LaunchedJob): CodeChangingStepRowId {
  if (job.kind === 'review') return job.role === 're-reviewer' ? 're-review' : 'reviewer';
  return lastEndedReviewCauseOf(history, job) === BUILD_JOB_CAUSES.targetConflict ? 'builder-fixes-the-merge' : 'builder';
}

/** The cause the ticket's newest ended build or review before `job` ended with, when that job was a review. */
function lastEndedReviewCauseOf(history: RunHistory, job: LaunchedJob): string | null {
  let newest: { kind: LoggedJobKind; cause: string | null; endIndex: number } | null = null;
  for (const other of history.launched.values()) {
    const ending = history.ended.get(other.jobId);
    if (ending === undefined || ending.endIndex > job.launchIndex || other.ticketId !== job.ticketId || (other.kind !== 'build' && other.kind !== 'review')) continue;
    if (newest === null || ending.endIndex > newest.endIndex) newest = { kind: other.kind, cause: ending.cause, endIndex: ending.endIndex };
  }
  return newest?.kind === 'review' ? newest.cause : null;
}

function makerOf(history: RunHistory, job: LaunchedJob, round: number): RunCommitMaker | null {
  const [firstJob] = runJobsOf(history, job);
  const runIdentity = firstJob?.jobId ?? job.jobId;
  switch (job.kind) {
    case 'build':
    case 'review':
      return {
        kind: 'step', rowId: stepRowIdOf(history, job), runIdentity, round, jobId: job.jobId
      };
    case 'bring-up':
      return {
        kind: 'bring-up', rowId: 'approve-the-code', runIdentity, round, jobId: job.jobId
      };
    case 'agent-hook':
      return job.hookId === null ? null : {
        kind: 'hook', rowId: job.hookId, runIdentity, round, jobId: job.jobId
      };
    case 'merge-agent':
      return job.parentJobId === null ? null : {
        kind:        'airlock',
        rowId:       'airlock-merge',
        part:        job.role === 'conflict-re-reviewer' ? 'conflict-re-review' : 'agent-change',
        runIdentity: job.parentJobId,
        round,
        jobId:       job.jobId,
      };
    default:
      return null;
  }
}

/** Where the ticket's newest build, review or bring-up before `job` ended; -1 for none. */
function newestStepEndBefore(history: RunHistory, job: LaunchedJob): number {
  let newestEndIndex = -1;
  for (const other of history.launched.values()) {
    const ending = history.ended.get(other.jobId);
    if (ending === undefined || ending.endIndex > job.launchIndex || other.ticketId !== job.ticketId || !JOB_KINDS_WITH_A_START_FILE.includes(other.kind)) continue;
    newestEndIndex = Math.max(newestEndIndex, ending.endIndex);
  }
  return newestEndIndex;
}

/**
 * Who returned the work a new run starts on: the merge before review for a builder fixing it, else the hook whose no sent it back since the
 * ticket's last step ended; a no before that step returned the work to that step.
 */
function returnedByOfANewRun(history: RunHistory, job: LaunchedJob): ReturnedWorkSource | null {
  if (job.kind === 'build') {
    const cause = lastEndedReviewCauseOf(history, job);
    if (cause === BUILD_JOB_CAUSES.targetConflict) return { kind: 'row', rowId: 'merge-main-into-the-tree-in-review' };
    if (cause === BUILD_JOB_CAUSES.targetGateRed) return { kind: 'row', rowId: 'build-gates' };
    if (cause !== null) return { kind: 'row', rowId: 'reviewer' };
  }
  const since = Math.max(predecessorOf(history, job)?.endIndex ?? -1, newestStepEndBefore(history, job));
  const returned = history.logRecords.slice(since + 1, job.launchIndex)
    .findLast((record) => record.kind === 'hook-point-left' && record.ticketId === job.ticketId && record.fields.how === 'returned' && record.fields.hookId !== undefined);
  return returned?.kind === 'hook-point-left' && returned.fields.hookId !== undefined ? { kind: 'row', rowId: returned.fields.hookId } : null;
}

/** A red gate goes back from its phase's gate row, a refused Customs check from Customs; an Airlock agent's from the merge's gates. */
function returnedByOfARedHandOff(workspace: Workspace, job: LaunchedJob): ReturnedWorkSource {
  const facts = RedHandoff.redHandoffFactsOf(workspace.trackerDirectory, jobFolderIn(workspace.trackerDirectory, job.jobId));
  if (facts !== null && !StoredFileUnreadable.isUnreadableFile(facts) && facts.kind === 'customs') return { kind: 'customs' };
  if (job.kind === 'merge-agent') return { kind: 'row', rowId: 'airlock-merge' };
  if (job.kind === 'agent-hook' && job.hookId !== null) return { kind: 'row', rowId: job.hookId };
  const buildsItsGates = job.kind === 'build' || (job.kind === 'bring-up' && job.role === 'builder');
  return { kind: 'row', rowId: buildsItsGates ? 'build-gates' : 'review-gates' };
}

function headOfTheTicketWorktree(workspace: Workspace, ticketId: string): string | null {
  const worktree = WorktreesFolder.ticketWorktreeOf(workspace.rootDirectory, ticketId);
  return existsSync(worktree) ? MergeRun.headOf(worktree) : null;
}

/** An agent hook changes the code only when its hook works in the ticket's worktree. */
function changesTheCode(board: Pick<Board, 'hookOfRun'>, job: LaunchedJob): boolean {
  if (!CODE_CHANGING_JOB_KINDS.includes(job.kind)) return false;
  if (job.kind !== 'agent-hook') return true;
  const hook = job.hookId === null ? null : board.hookOfRun({ ticketIds: [job.ticketId], hookId: job.hookId as `hook-${number}` });
  return hook?.workDoneBy === 'agent' && hook.codeAccess === 'worktree';
}

/** Queues through the Board; a ticket whose record is held or absent keeps no entry, and the hold goes on. */
function recordUnlessHeld(board: Pick<Board, 'recordCommit'>, request: CommitRecordRequest, at: string): void {
  try {
    board.recordCommit(request, at);
  } catch (thrown) {
    if (!refusalIsBoardRefusal(thrown) || thrown.detail.reason !== 'ticket-record-unusable') throw thrown;
  }
}

function startCommitOf(workspace: Workspace, job: LaunchedJob): string | null | 'not-started' {
  if (!JOB_KINDS_WITH_A_START_FILE.includes(job.kind)) return headOfTheTicketWorktree(workspace, job.ticketId);
  const start = JobLaunch.jobStartOf(workspace.trackerDirectory, job.jobId);
  return start === null || StoredFileUnreadable.isUnreadableFile(start) ? 'not-started' : start.startCommit;
}

/** Queues the run's first start; `false` when the run never started, so it has no round to end. */
function queueRoundOneStart(change: BoardTransaction, workspace: Workspace, history: RunHistory, job: LaunchedJob): boolean {
  const firstJob = runJobsOf(history, job)[0] ?? job;
  const commit = startCommitOf(workspace, firstJob);
  const maker = makerOf(history, job, 1);
  if (commit === 'not-started' || maker === null) return false;
  recordUnlessHeld(change.board, {
    ticketId: job.ticketId, moment: 'start', madeBy: maker, commit, returnedBy: returnedByOfANewRun(history, firstJob)
  }, change.at);
  return true;
}

/**
 * Before the hold's own entries: the start of every running build, review and bring-up whose first launch kept its `start` file, so a
 * hand-over relayed mid-run lands after the start it belongs to. A start the record holds already is a no-op.
 */
function queueStartsOfRunningRounds(change: BoardTransaction, workspace: Workspace): void {
  const history = runHistoryOf(change.board.logRecordsSoFar());
  for (const job of change.board.jobs()) {
    const launched = history.launched.get(job.id);
    if (launched === undefined || !JOB_KINDS_WITH_A_START_FILE.includes(job.kind) || job.state === 'launching' || job.state === 'preparing') continue;
    queueRoundOneStart(change, workspace, history, launched);
  }
}

/**
 * For what the hold logged from `firstLogIndex` on, once those moves are made: the start of an Airlock agent or a code-changing hook it launched,
 * the end of each round a red hand-off ended with the next round's start, and the end of each code-changing job it ended. A replaced job
 * writes no end: the job that replaces it carries its round on. A caller passes an earlier index to cover what a command's hold logged.
 */
function queueEntriesOfTheChange(change: BoardTransaction, workspace: Workspace, firstLogIndex: number = change.storedLogEntryCount): void {
  const logRecords = change.board.logRecordsSoFar();
  const history = runHistoryOf(logRecords);
  const { board, at } = change;
  logRecords.forEach((record, index) => {
    if (index < firstLogIndex) return;
    const job = history.launched.get('jobId' in record ? record.jobId : '');
    if (job === undefined || !changesTheCode(board, job)) return;
    if (record.kind === 'job-launched' && !JOB_KINDS_WITH_A_START_FILE.includes(job.kind)) queueRoundOneStart(change, workspace, history, job);
    if (record.kind === 'job-interrupted' && record.fields.cause === HANDOFF_RED_INTERRUPTION) {
      const head = headOfTheTicketWorktree(workspace, job.ticketId);
      const endedRound = makerOf(history, job, roundOf(history, job, index));
      const nextRound = makerOf(history, job, roundOf(history, job, index + 1));
      if (endedRound === null || nextRound === null || !queueRoundOneStart(change, workspace, history, job)) return;
      recordUnlessHeld(board, {
        ticketId: job.ticketId, moment: 'end', madeBy: endedRound, commit: head, returnedBy: null
      }, at);
      recordUnlessHeld(board, {
        ticketId: job.ticketId, moment: 'start', madeBy: nextRound, commit: head, returnedBy: returnedByOfARedHandOff(workspace, job)
      }, at);
    }
    if (record.kind === 'job-ended' && record.fields.outcome !== REPLACED_OUTCOME) {
      const maker = makerOf(history, job, roundOf(history, job, index));
      if (maker === null || !queueRoundOneStart(change, workspace, history, job)) return;
      recordUnlessHeld(board, {
        ticketId: job.ticketId, moment: 'end', madeBy: maker, commit: record.fields.commit ?? headOfTheTicketWorktree(workspace, job.ticketId), returnedBy: null
      }, at);
    }
  });
}

/** Where Hephaestus's holds read the log from, as a count of records. */
export interface UnreadLogStart {
  firstUnreadIndexOf: (change: BoardTransaction) => number;
  readThrough:        (logLength: number) => void;
}

/**
 * Where the next hold reads the log from: where the last hold ended, so what a command's hold logged between them is read too; never
 * past the stored count, and the stored count before the first hold.
 */
function createUnreadLogStart(): UnreadLogStart {
  let logLengthAfterTheLastHold: number | null = null;
  return {
    firstUnreadIndexOf: (change) => Math.min(change.storedLogEntryCount, logLengthAfterTheLastHold ?? change.storedLogEntryCount),
    readThrough:        (logLength) => {
      logLengthAfterTheLastHold = logLength;
    },
  };
}

/** One part of the Airlock's take of a slot that forge runs itself, the merge-in or the landing: its start and end in one hold. */
function recordAirlockPart(
  board: Pick<Board, 'recordCommitWhereUsable'>, mergeJob: { id: string; ticketIds: readonly string[] }, part: 'merge-main-in' | 'landing',
  moments: { start: string | null; end: string | null }, at: string,
): void {
  const ticketId = mergeJob.ticketIds[0];
  if (ticketId === undefined) return;
  const madeBy: RunCommitMaker = {
    kind: 'airlock', rowId: 'airlock-merge', part, runIdentity: mergeJob.id, round: 1, jobId: mergeJob.id
  };
  board.recordCommitWhereUsable({
    ticketId, moment: 'start', madeBy, commit: moments.start, returnedBy: null
  }, at);
  board.recordCommitWhereUsable({
    ticketId, moment: 'end', madeBy, commit: moments.end, returnedBy: null
  }, at);
}

export const RunCommitEntries = Object.freeze({
  createUnreadLogStart,
  queueStartsOfRunningRounds,
  queueEntriesOfTheChange,
  recordAirlockPart,
});
