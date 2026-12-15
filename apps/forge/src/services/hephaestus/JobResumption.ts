/**
 * How an interrupted job comes back: its next child instance resumes the agent's session alone in the same working directory, told first
 * that it was interrupted; a resume the vendor cannot take ends the job `replaced` and opens `resume-failed`; and the fresh job after a
 * `replaced` one is told an earlier session's uncommitted changes are its work.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';

import type { RedHandoffFacts }                                                from '../../adapters/red-handoff/RedHandoffIngestion.ts';
import { StaleGreenSessionOwnerIngestion, type StaleGreenSessionOwnerReading } from '../../adapters/session-owner/StaleGreenSessionOwnerIngestion.ts';
import { createStaleGreenSessionOwnerWriter }                                  from '../../adapters/session-owner/StaleGreenSessionOwnerWriter.ts';
import type { EventLogEntry }                                                  from '../../domain/talos/EventLog.ts';
import type {
  InterruptionCause,
  Job,
  JobKind,
  JobRole,
  LoggedJobKind,
  PictureReference
}                                                              from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord, LogRecordFieldsOf }                         from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Board }                                                from '../../domain/tracker-model/Board.ts';
import { FRESH_AGENT_CAUSE }                                         from '../../domain/tracker-model/JobControls.ts';
import { HANDOFF_RED_INTERRUPTION, REVIEWED_WITHOUT_THE_CODE_CAUSE } from '../../domain/tracker-model/constants/JobStates.ts';
import type { NextGateStep }                                         from '../../domain/tracker-model/utils/NextGateStepUtil.ts';
import type { AgentAdapter }                                         from '../../lib/agent-launch/AgentAdapter.ts';
import { writeFileAtomically }                                       from '../../lib/atomic-file/AtomicFile.ts';
import { PictureStore }                                              from '../tracker/PictureStore.ts';
import { type ProjectLocation, projectLocationOf }                   from '../tracker/ProjectLocation.ts';
import type { Workspace }                                            from '../tracker/Workspace.ts';
import type { BoardChildren }                                        from './BoardChildren.ts';
import { jobFileInDataFolderOf, jobFolderIn }                        from './HephaestusFiles.ts';
import { IntakeSessions }                                            from './IntakeSessions.ts';
import { JobNextGateSteps, type NextGateStepBoard }                  from './JobNextGateSteps.ts';
import { RED_HANDOFF_FILES, RedHandoff }                             from './RedHandoff.ts';
import { SessionLabelledData }                                       from './SessionLabelledData.ts';
import { SessionPlaces, type SessionPlace }                          from './SessionPlace.ts';
import { StoredFileUnreadable }                                      from './StoredFileUnreadable.ts';
import type { UnreadableJobFile }                                    from './UnreadableJobFileIncident.ts';

const FIRST_CHILD_INSTANCE = 1;

/** A session that passed its gates and ended: a stale green its ticket's gates turned red after it is the next session's red handoff. */
const STALE_GREEN_TAKING_OUTCOMES: readonly string[] = ['reviewed', 'built'];

export const RESUME_FAILED_CAUSE = 'resume-failed';

const STALE_GREEN_SESSION_OWNER_FILE = 'stale-green-session-owner.json';

/** The session a launch runs; or the job's recorded stale-green answer, unreadable, which the step that needs it waits on. */
export type SessionOwnerAnswer<SessionOwner> =
  | { verdict: 'answered'; sessionOwnerJobId: SessionOwner }
  | { verdict: 'unreadable'; unreadableFile: UnreadableJobFile };

/**
 * What a resumed session is told, worded by the command line: the plain resume line, or the red handoff it was resumed to fix, then the
 * gates of its next gate step.
 */
export interface ResumeMessages {
  workspace:           Workspace;
  resumeMessage:       string;
  redHandoffMessageOf: (facts: Readonly<RedHandoffFacts>, jobKind: JobKind) => string;
  nextGatesLinesOf:    (job: Readonly<Job>, nextGateStep: Readonly<NextGateStep> | null) => string;
}

/** Only a resume increments a job's child instance, so every instance past the first runs a resumed session. */
function isResumedInstance(job: Readonly<Job>): boolean {
  return job.childInstance > FIRST_CHILD_INSTANCE;
}

function reopeningOf(logRecords: readonly LogRecord[], job: Readonly<Job>): LogRecordFieldsOf<'job-reopened'> | null {
  const reopened = logRecords.findLast((record) => record.kind === 'job-reopened' && record.jobId === job.id && record.fields.childInstance === job.childInstance);
  return reopened?.kind === 'job-reopened' ? reopened.fields : null;
}

/** User's message that reopened a closed product owner in the job's current instance; `null` for every other instance. */
function reopenTextOf(logRecords: readonly LogRecord[], job: Readonly<Job>): string | null {
  return reopeningOf(logRecords, job)?.text ?? null;
}

/** The pictures User's reopening message carried; none for every other instance. */
function reopenPicturesOf(logRecords: readonly LogRecord[], job: Readonly<Job>): readonly PictureReference[] {
  return reopeningOf(logRecords, job)?.pictures ?? [];
}

/**
 * What a launch of the job's current instance passes the adapter: a resume is told it was interrupted, never handed its task again, and a
 * reopened session gets User's message instead.
 */
function launchPartsOf(job: Readonly<Job>, firstMessage: string, resumeMessage: string, reopenText: string | null = null): { resume: boolean; firstMessage: string } {
  return isResumedInstance(job) ? { resume: true, firstMessage: reopenText ?? resumeMessage } : { resume: false, firstMessage };
}

/** Whether the instance's whole event log holds its session's start; read only for an instance whose child is gone. */
function instanceSessionStarted(children: BoardChildren, jobFolder: string, instance: number, adapter: AgentAdapter): boolean {
  const entries: readonly EventLogEntry[] | 'malformed' = children.eventsAfter(jobFolder, instance, 0);
  if (entries === 'malformed') return true;
  return entries.some((entry) => entry.origin === 'agent' && adapter.eventsOf(entry.line).some((event) => event.kind === 'started'));
}

/**
 * A resumed session that exited by itself before it ever started: the vendor could not resume it. A launch resumes a session when its
 * instance is past the first or its session owner is another job. One killed or lost to a reboot before it started is interrupted again instead.
 */
function resumeFailed(job: Readonly<Job>, sessionOwnerJobId: string, sessionExitedByItself: boolean, sessionStarted: boolean): boolean {
  const resumesASession = isResumedInstance(job) || sessionOwnerJobId !== job.id;
  return resumesASession && sessionExitedByItself && !sessionStarted;
}

/** An Airlock agent opens no incident: its Airlock launches a fresh agent of the same role in its place. */
function applyResumeFailure(board: Board, job: Readonly<Job>, at: string): void {
  board.endJob(job.id, { outcome: 'replaced', cause: RESUME_FAILED_CAUSE }, at);
  if (job.kind === 'merge-agent') return;
  board.openIncident({
    kind:        'resume-failed',
    ticketIds:   job.ticketIds,
    jobId:       job.id,
    facts:       { childInstance: String(job.childInstance) },
    defaultMove: 'job-fresh',
  }, at);
}

interface EndedPredecessor {
  jobId:        string;
  outcome:      string;
  cause:        string | null;
  interruption: InterruptionCause | null;
  /** The same-work job that ended before this one. */
  previous:     EndedPredecessor | null;
}

/** The newest earlier job of the same kind on the job's tickets that ended, with its outcome, its cause and the cause of its last interruption. */
function lastEndedPredecessorOf(logRecords: readonly LogRecord[], job: Readonly<Job>): EndedPredecessor | null {
  const sameWorkJobIds = new Set<string>();
  const interruptionByJobId = new Map<string, InterruptionCause>();
  let predecessor: EndedPredecessor | null = null;
  const sharesTheWork = (kind: LoggedJobKind, ticketIds: readonly string[]): boolean => kind === job.kind && ticketIds.some((ticketId) => job.ticketIds.includes(ticketId));
  for (const record of logRecords) {
    if (record.kind === 'job-launched' && record.jobId !== job.id && sharesTheWork(record.fields.kind, record.fields.ticketIds)) {
      sameWorkJobIds.add(record.jobId);
    }
    if (record.kind === 'job-interrupted') interruptionByJobId.set(record.jobId, record.fields.cause);
    if (record.kind === 'job-ended' && sameWorkJobIds.has(record.jobId)) {
      predecessor = {
        jobId:        record.jobId,
        outcome:      record.fields.outcome,
        cause:        record.fields.cause ?? null,
        interruption: interruptionByJobId.get(record.jobId) ?? null,
        previous:     predecessor,
      };
    }
  }
  return predecessor;
}

/** The stale-green handoff an ended session left for the next one; `null` when it ended otherwise or left none. */
function staleGreenHandoffOf(trackerDirectory: string, predecessor: Readonly<EndedPredecessor>): RedHandoffFacts | null | StoredFileUnreadable {
  if (!STALE_GREEN_TAKING_OUTCOMES.includes(predecessor.outcome)) return null;
  return RedHandoff.redHandoffFactsOf(trackerDirectory, join(jobFolderIn(trackerDirectory, predecessor.jobId), RED_HANDOFF_FILES.staleGreenFolder));
}

/**
 * A job that resumed a stale-green session the vendor could not resume: it adopted that red handoff at launch. A job replaced for any other
 * reason can hold facts of a red handoff it already fixed, so only this one hands its folder's facts on.
 */
function failedStaleGreenResume(trackerDirectory: string, predecessor: Readonly<EndedPredecessor>): boolean {
  if (predecessor.outcome !== 'replaced' || predecessor.cause !== RESUME_FAILED_CAUSE || predecessor.previous === null) return false;
  // A stale-green handoff that cannot be read was still left: it is the predecessor's own adopted facts that are handed on.
  return staleGreenHandoffOf(trackerDirectory, predecessor.previous) !== null;
}

/** The fields a session owner is read from. */
type SessionOwnerSubject = Readonly<Pick<Job, 'id' | 'kind' | 'role' | 'ticketIds' | 'parentJobId'>>;

/**
 * The outcome after which the next job of the same kind and attempt carries on the session: a build its review sent back ended `built`,
 * and a review that did not hold ended `does-not-hold`, its reviewer fixing its own findings.
 */
const SESSION_CARRYING_OUTCOME: Readonly<Partial<Record<JobKind, string>>> = { 'build': 'built', 'review': 'does-not-hold' };

/** A review that held carries its session on too when a hook's no returned the work after it: the reviewer has the newest knowledge. */
const REVIEW_ENDED_REVIEWED = 'reviewed';

/**
 * The job whose session a build or review job carries on: the same attempt's job of its kind that ended with the carrying outcome, or a
 * review of the same round that held, when a hook's no returned the work since. A review that sent the work back to the builder, the
 * ticket going back in progress, or an unhold since, carries no reviewer's session on. The job itself for every other job.
 */
function sessionOwnerJobIdOf(logRecords: readonly LogRecord[], job: SessionOwnerSubject): string {
  if (job.kind === 'merge-agent' || job.kind === 'bring-up') return airlockSessionOwnerJobIdOf(logRecords, job);
  const carryingOutcome = SESSION_CARRYING_OUTCOME[job.kind];
  if (carryingOutcome === undefined) return job.id;
  const sessionOwnerByJobId = new Map<string, string>();
  const attemptByJobId = new Map<string, number>();
  let newestEnded: { jobId: string; outcome: string } | null = null;
  let workReturnedSince = false;
  for (const record of logRecords) {
    const ticketMovedOn = (record.kind === 'ticket-started' || record.kind === 'ticket-unheld') && job.ticketIds.includes(record.ticketId);
    if (job.kind === 'review' && ticketMovedOn) newestEnded = null;
    if (record.kind === 'hook-point-left' && record.fields.how === 'returned' && job.ticketIds.includes(record.ticketId)) workReturnedSince = true;
    if (record.kind === 'job-launched' && record.fields.kind === job.kind && record.fields.ticketIds.some((ticketId) => job.ticketIds.includes(ticketId))) {
      const sameAttempt = newestEnded !== null && attemptByJobId.get(newestEnded.jobId) === record.fields.attempt;
      const carryingEnd = newestEnded?.outcome === carryingOutcome || (workReturnedSince && newestEnded?.outcome === REVIEW_ENDED_REVIEWED);
      const carriesOn = newestEnded !== null && sameAttempt && carryingEnd ? sessionOwnerByJobId.get(newestEnded.jobId) : undefined;
      sessionOwnerByJobId.set(record.jobId, carriesOn ?? record.jobId);
      attemptByJobId.set(record.jobId, record.fields.attempt);
    }
    if (record.kind === 'job-ended' && sessionOwnerByJobId.has(record.jobId)) {
      newestEnded = { jobId: record.jobId, outcome: record.fields.outcome };
      workReturnedSince = false;
    }
  }
  return sessionOwnerByJobId.get(job.id) ?? job.id;
}

/**
 * The ticket's newest ended job that last had its code, whatever the pipeline says now: a build, a review, a bring-up, or an Airlock agent
 * whose slot was given up keeping the branch it changed.
 */
export interface LastWorker {
  jobId:       string;
  kind:        Extract<JobKind, 'build' | 'review' | 'bring-up' | 'merge-agent'>;
  role:        JobRole;
  parentJobId: string | null;
}

/** The cause an Airlock agent ends with when its slot is given up keeping the branch, so the code it changed goes before User again. */
export const CODE_ASKED_AGAIN_CAUSE = 'code-asked-again';

const LAST_WORKER_JOB_KINDS: readonly LoggedJobKind[] = ['build', 'review', 'bring-up', 'merge-agent'];

function isLastWorkerKind(kind: LoggedJobKind): kind is LastWorker['kind'] {
  return LAST_WORKER_JOB_KINDS.includes(kind);
}

/**
 * Read from history, never from the pipeline, so a review step removed since still gives the reviewer. An Airlock agent counts only when
 * its slot was given up keeping the branch, as a freed slot drops its fixes. A review ended as one without the code voids its role's reviews
 * since the last other worker, one ended at its bound included: that reviewer never had the code, while a reviewer of another role may have.
 */
function lastWorkerOf(logRecords: readonly LogRecord[], ticketId: string): LastWorker | null {
  const launchedWorkers = new Map<string, Omit<LastWorker, 'jobId'>>();
  let lastOtherWorker: LastWorker | null = null;
  let reviewsSinceTheLastOtherWorker: LastWorker[] = [];
  for (const record of logRecords) {
    if (record.kind === 'job-launched' && record.fields.ticketIds.includes(ticketId) && record.fields.role !== null) {
      const { kind, role, parentJobId } = record.fields;
      if (isLastWorkerKind(kind)) launchedWorkers.set(record.jobId, { kind, role, parentJobId });
    }
    if (record.kind !== 'job-ended') continue;
    const launched = launchedWorkers.get(record.jobId);
    if (launched === undefined) continue;
    const worker: LastWorker = { jobId: record.jobId, ...launched };
    if (launched.kind === 'review' && record.fields.cause === REVIEWED_WITHOUT_THE_CODE_CAUSE) {
      reviewsSinceTheLastOtherWorker = reviewsSinceTheLastOtherWorker.filter((review) => review.role !== launched.role);
    } else if (launched.kind === 'review') {
      reviewsSinceTheLastOtherWorker.push(worker);
    } else if (launched.kind !== 'merge-agent' || record.fields.cause === CODE_ASKED_AGAIN_CAUSE) {
      lastOtherWorker = worker;
      reviewsSinceTheLastOtherWorker = [];
    }
  }
  return reviewsSinceTheLastOtherWorker.at(-1) ?? lastOtherWorker;
}

interface AirlockAgentPredecessors {
  /** The ticket's last worker as the agent's launch found it: its build or review job. `null` for a conflict re-reviewer, a session of its own. */
  newestWorker:       LastWorker | null;
  siblingWasReplaced: boolean;
}

/** The ticket's last worker before the Airlock agent's own launch, which it stands in for, and whether a sibling agent was replaced. */
function airlockAgentPredecessorsOf(logRecords: readonly LogRecord[], job: Omit<SessionOwnerSubject, 'kind'>): AirlockAgentPredecessors {
  const ownLaunchIndex         = logRecords.findIndex((record) => record.kind === 'job-launched' && record.jobId === job.id);
  const recordsBeforeOwnLaunch = ownLaunchIndex === -1 ? logRecords : logRecords.slice(0, ownLaunchIndex);
  const siblingJobIds = new Set<string>();
  let siblingWasReplaced = false;
  for (const record of recordsBeforeOwnLaunch) {
    if (record.kind === 'job-launched' && job.parentJobId !== null && record.fields.parentJobId === job.parentJobId) siblingJobIds.add(record.jobId);
    if (record.kind === 'job-ended' && siblingJobIds.has(record.jobId) && record.fields.outcome === 'replaced') siblingWasReplaced = true;
  }
  const [ticketId] = job.ticketIds;
  const newestWorker = job.role === 'conflict-re-reviewer' || ticketId === undefined ? null : lastWorkerOf(recordsBeforeOwnLaunch, ticketId);
  return { newestWorker, siblingWasReplaced };
}

/** User asked for a fresh agent in place of the bring-up's session, so no later job carries that session on. */
function bringUpWasReplacedByAFreshAgent(logRecords: readonly LogRecord[], worker: Readonly<LastWorker>): boolean {
  return worker.kind === 'bring-up' && logRecords.some((record) => record.kind === 'job-ended' && record.jobId === worker.jobId
    && record.fields.outcome === 'replaced' && record.fields.cause === FRESH_AGENT_CAUSE);
}

/**
 * An Airlock agent or a bring-up carries on the session of its ticket's last worker (itself perhaps carried on). After an Airlock agent of
 * the same merge job ended `replaced`, with no last worker, or as a conflict re-reviewer, it is a fresh session of its own.
 */
function airlockSessionOwnerJobIdOf(logRecords: readonly LogRecord[], job: Omit<SessionOwnerSubject, 'kind'>): string {
  const { newestWorker, siblingWasReplaced } = airlockAgentPredecessorsOf(logRecords, job);
  if (siblingWasReplaced || newestWorker === null || bringUpWasReplacedByAFreshAgent(logRecords, newestWorker)) return job.id;
  return sessionOwnerJobIdOf(logRecords, {
    id: newestWorker.jobId, kind: newestWorker.kind, role: newestWorker.role, ticketIds: job.ticketIds, parentJobId: newestWorker.parentJobId
  });
}

/** The last worker an Airlock agent stands in for, whose launch pair it takes, even as a fresh session; `null` for every other job. */
function lastWorkerJobIdOf(logRecords: readonly LogRecord[], job: SessionOwnerSubject): string | null {
  return job.kind === 'merge-agent' ? airlockAgentPredecessorsOf(logRecords, job).newestWorker?.jobId ?? null : null;
}

/** The newest earlier job of the same kind on the job's tickets ended `replaced`, so the job inherits that session's worktree. */
function earlierSessionWasReplaced(logRecords: readonly LogRecord[], job: Readonly<Job>): boolean {
  return lastEndedPredecessorOf(logRecords, job)?.outcome === 'replaced';
}

/**
 * The red handoff a fresh session takes over when the session it replaces, interrupted on a red handoff or resumed for a stale green, could
 * not be resumed: the same facts, its calls counted from its own first instance. `null` for every other job.
 */
function redHandoffTakenOverOf(trackerDirectory: string, logRecords: readonly LogRecord[], job: Readonly<Job>): RedHandoffFacts | null | StoredFileUnreadable {
  const predecessor = lastEndedPredecessorOf(logRecords, job);
  if (predecessor === null) return null;
  if (STALE_GREEN_TAKING_OUTCOMES.includes(predecessor.outcome)) return staleGreenHandoffOf(trackerDirectory, predecessor);
  const takesTheFolderOver = predecessor.outcome === 'replaced' && predecessor.interruption === HANDOFF_RED_INTERRUPTION;
  if (!takesTheFolderOver && !failedStaleGreenResume(trackerDirectory, predecessor)) return null;
  const facts = RedHandoff.redHandoffFactsOf(trackerDirectory, jobFolderIn(trackerDirectory, predecessor.jobId));
  return facts === null || StoredFileUnreadable.isUnreadableFile(facts) ? facts : { ...facts, interruptedInstance: 0 };
}

function staleGreenSessionOwnerPathOf(trackerDirectory: string, jobId: string): string {
  return join(jobFolderIn(trackerDirectory, jobId), STALE_GREEN_SESSION_OWNER_FILE);
}

/** The answer the launch of the job's first instance recorded; `absent` before that launch. */
function recordedStaleGreenSessionOwnerOf(trackerDirectory: string, jobId: string): StaleGreenSessionOwnerReading {
  return new StaleGreenSessionOwnerIngestion(staleGreenSessionOwnerPathOf(trackerDirectory, jobId)).read();
}

/** Written at the launch of the job's first instance, so a same-work job that ends later never changes the session every instance resumes. */
function recordStaleGreenSessionOwner(trackerDirectory: string, job: Readonly<Job>, sessionOwnerJobId: string | null): void {
  if (isResumedInstance(job) || (job.kind !== 'build' && job.kind !== 'review')) return;
  const path = staleGreenSessionOwnerPathOf(trackerDirectory, job.id);
  mkdirSync(dirname(path), { recursive: true });
  createStaleGreenSessionOwnerWriter(path).write(sessionOwnerJobId);
}

/**
 * The ended session a fresh job resumes to fix a red stale green: the newest predecessor's that left the handoff, when that session
 * started; `null` otherwise. The first instance's recorded answer holds for every later one, though another same-work job ended in between,
 * and an unreadable record is `unreadable`, so nothing guesses another session.
 */
function staleGreenSessionOwnerOf(
  children: BoardChildren,
  trackerDirectory: string,
  logRecords: readonly LogRecord[],
  job: Readonly<Job>,
  adapter: AgentAdapter,
): SessionOwnerAnswer<string | null> {
  const resumesNoEndedSession = { verdict: 'answered', sessionOwnerJobId: null } as const;
  if (job.kind !== 'build' && job.kind !== 'review') return resumesNoEndedSession;
  const recorded = recordedStaleGreenSessionOwnerOf(trackerDirectory, job.id);
  if (recorded.verdict === 'readable') return { verdict: 'answered', sessionOwnerJobId: recorded.sessionOwnerJobId };
  if (recorded.verdict === 'unreadable') {
    const file = jobFileInDataFolderOf(job.id, STALE_GREEN_SESSION_OWNER_FILE);
    return { verdict: 'unreadable', unreadableFile: { jobId: job.id, file, problem: recorded.problem } };
  }
  const predecessor = lastEndedPredecessorOf(logRecords, job);
  // One that cannot be read was still left; the launch that reads it for the handoff refuses before this owner is used.
  if (predecessor === null || staleGreenHandoffOf(trackerDirectory, predecessor) === null) return resumesNoEndedSession;
  if (!instanceSessionStarted(children, children.jobFolderOf(predecessor.jobId), FIRST_CHILD_INSTANCE, adapter)) return resumesNoEndedSession;
  return { verdict: 'answered', sessionOwnerJobId: sessionOwnerJobIdOf(logRecords, { ...job, id: predecessor.jobId, parentJobId: null }) };
}

/** The job whose session the launch of the job's current instance runs: the stale-green session it resumes, or the session it carries on. */
function launchSessionOwnerJobIdOf(
  children: BoardChildren,
  trackerDirectory: string,
  logRecords: readonly LogRecord[],
  job: Readonly<Job>,
  adapter: AgentAdapter,
): SessionOwnerAnswer<string> {
  const staleGreenSessionOwner = staleGreenSessionOwnerOf(children, trackerDirectory, logRecords, job, adapter);
  if (staleGreenSessionOwner.verdict === 'unreadable') return staleGreenSessionOwner;
  return { verdict: 'answered', sessionOwnerJobId: staleGreenSessionOwner.sessionOwnerJobId ?? sessionOwnerJobIdOf(logRecords, job) };
}

/** The gates of the next gate step as the session reads them, each folder from where it starts. */
function nextGateStepFromStartOf(nextGateStep: NextGateStep | null, place: SessionPlace): NextGateStep | null {
  return nextGateStep === null ? null : { ...nextGateStep, gates: [...SessionPlaces.gatesFromStartOf(place, nextGateStep.gates)] };
}

/**
 * The message a resumed instance opens with: User's reopening text, the red handoff it was resumed to fix, or the plain resume message; a
 * session that changes the code is told the gates of its next gate step, each folder from where `placeOf` starts it, read only then, and
 * the labelled data its launch found changed follows.
 */
function resumeLineOf(
  trackerDirectory: string, board: Pick<Board, 'logRecordsSoFar'> & NextGateStepBoard, job: Readonly<Job>, messages: Omit<ResumeMessages, 'workspace'>,
  placeOf: () => SessionPlace,
): string | StoredFileUnreadable {
  const resumeNotice = SessionLabelledData.resumeNoticeOf(jobFolderIn(trackerDirectory, job.id), job.childInstance);
  const reopenText = reopenTextOf(board.logRecordsSoFar(), job);
  if (reopenText !== null) return reopenText + resumeNotice;
  const redHandoff = job.interruption === HANDOFF_RED_INTERRUPTION ? RedHandoff.redHandoffFactsOf(trackerDirectory, jobFolderIn(trackerDirectory, job.id)) : null;
  if (StoredFileUnreadable.isUnreadableFile(redHandoff)) return redHandoff;
  const message = redHandoff === null ? messages.resumeMessage : messages.redHandoffMessageOf(redHandoff, job.kind);
  const nextGateStep = JobNextGateSteps.nextGateStepOfJob(board, job);
  const gatesLines = messages.nextGatesLinesOf(job, nextGateStep === null ? null : nextGateStepFromStartOf(nextGateStep, placeOf()));
  return message + gatesLines + resumeNotice;
}

/**
 * Where a resumed session of the job starts, as its launch placed it: its ticket's worktree, or the folder its session first started in
 * where its agent finds a session by folder. Its session owner's record that cannot be read leaves the job's own.
 */
function resumedSessionPlaceOf(
  children: BoardChildren, messages: Pick<ResumeMessages, 'workspace'>, location: ProjectLocation, logRecords: readonly LogRecord[], job: Readonly<Job>,
  adapter: AgentAdapter,
): SessionPlace {
  const owner = launchSessionOwnerJobIdOf(children, messages.workspace.trackerDirectory, logRecords, job, adapter);
  const sessionOwnerJobId = owner.verdict === 'answered' ? owner.sessionOwnerJobId : job.id;
  const place = SessionPlaces.ticketSessionPlaceOf(messages.workspace, location, job);
  return SessionPlaces.resumedSessionPlaceOf(place, children.jobFolderOf(sessionOwnerJobId), adapter.capabilities);
}

function resumeMessageMarkerOf(jobFolder: string, instance: number): string {
  return join(jobFolder, `resume-message-${instance}.sent`);
}

/** An answer the instance took as a chat line is its first line: the resume message never follows it. */
function recordAnswerAsResumeLine(jobFolder: string, instance: number): void {
  writeFileSync(resumeMessageMarkerOf(jobFolder, instance), '');
}

function firstMessagePathOf(jobFolder: string, instance: number): string {
  return join(jobFolder, `first-message-${instance}.txt`);
}

function firstMessageMarkerOf(jobFolder: string, instance: number): string {
  return join(jobFolder, `first-message-${instance}.sent`);
}

/** Kept beside a fresh instance's launch files until a pass finds its child live, so a Hephaestus restart in between loses nothing. */
function storeFirstMessage(jobFolder: string, instance: number, message: string): void {
  writeFileAtomically(firstMessagePathOf(jobFolder, instance), message);
}

/**
 * The task text of each fresh instance, its session's first input, written once its child runs, with the pictures of a product owner's
 * request. The marker is written only after Talos took the line, so one not yet running is tried again on the next pass; a
 * Hephaestus that dies before the marker sends the line again, so the session can get its task text twice.
 */
async function deliverFirstMessages(
  children: BoardChildren, trackerDirectory: string, board: Pick<Board, 'jobs'>, adapter: Pick<AgentAdapter, 'chatLineOf'>
): Promise<void> {
  for (const job of board.jobs()) {
    if (!firstMessageAwaitsDelivery(children, job)) continue;
    const jobFolder = children.jobFolderOf(job.id);
    const pictures  = PictureStore.attachmentsOf(trackerDirectory, IntakeSessions.firstMessagePicturesOf(job));
    const line      = adapter.chatLineOf(readFileSync(firstMessagePathOf(jobFolder, job.childInstance), 'utf8'), pictures);
    if (await children.sendInput(jobFolder, job.childInstance, { act: 'write-line', line })) writeFileSync(firstMessageMarkerOf(jobFolder, job.childInstance), '');
  }
}

/** A fresh instance whose child runs and whose stored task text Talos has not taken yet. */
function firstMessageAwaitsDelivery(children: BoardChildren, job: Readonly<Job>): boolean {
  if (isResumedInstance(job)) return false;
  const jobFolder = children.jobFolderOf(job.id);
  return existsSync(firstMessagePathOf(jobFolder, job.childInstance)) && !existsSync(firstMessageMarkerOf(jobFolder, job.childInstance))
    && children.livenessOf(jobFolder, job.childInstance).verdict === 'live';
}

/** No child event shows a first message still owed, so the pass that settles the board asks for it here. */
function someFirstMessageAwaitsDelivery(children: BoardChildren, board: Pick<Board, 'jobs'>): boolean {
  return board.jobs().some((job) => firstMessageAwaitsDelivery(children, job));
}

/**
 * The first line of each resumed instance, written once its child runs, with the pictures of User's reopening message; an answer
 * delivery is resumed with the answer instead. The marker is written only after Talos took the line, so a child not yet running is
 * tried again on the next pass.
 */
async function deliverResumeMessages(
  children: BoardChildren,
  trackerDirectory: string,
  board: Board,
  adapter: AgentAdapter,
  messages: ResumeMessages,
  answerAwaitsDelivery: (job: Readonly<Job>) => boolean,
): Promise<void> {
  const location = projectLocationOf(messages.workspace.rootDirectory);
  for (const job of board.jobs()) {
    if (job.state !== 'running' || !isResumedInstance(job) || job.interruption === 'answer-delivery' || answerAwaitsDelivery(job)) continue;
    const jobFolder = children.jobFolderOf(job.id);
    const marker    = resumeMessageMarkerOf(jobFolder, job.childInstance);
    if (existsSync(marker) || children.livenessOf(jobFolder, job.childInstance).verdict !== 'live') continue;
    const pictures = PictureStore.attachmentsOf(trackerDirectory, reopenPicturesOf(board.logRecordsSoFar(), job));
    const placeOf = (): SessionPlace => resumedSessionPlaceOf(children, messages, location, board.logRecordsSoFar(), job, adapter);
    const resumeLine = resumeLineOf(trackerDirectory, board, job, messages, placeOf);
    // Its launch refused on red handoff facts that cannot be read, so no session waits for this line.
    if (StoredFileUnreadable.isUnreadableFile(resumeLine)) continue;
    const line = adapter.chatLineOf(resumeLine, pictures);
    if (!await children.sendInput(jobFolder, job.childInstance, { act: 'write-line', line })) continue;
    writeFileSync(marker, '');
    recordNoticeGiven(children, trackerDirectory, board, job, adapter);
  }
}

/** The labelled data a resumed instance's line carried counts as given only once the line went out: an answer in its place gives none. */
function recordNoticeGiven(children: BoardChildren, trackerDirectory: string, board: Board, job: Readonly<Job>, adapter: AgentAdapter): void {
  const notice = SessionLabelledData.resumeNoticeOf(children.jobFolderOf(job.id), job.childInstance);
  if (notice === '') return;
  const owner = launchSessionOwnerJobIdOf(children, trackerDirectory, board.logRecordsSoFar(), job, adapter);
  if (owner.verdict === 'answered') SessionLabelledData.recordGiven(children.jobFolderOf(owner.sessionOwnerJobId), notice);
}

export const JobResumption = Object.freeze({
  isResumedInstance,
  reopenTextOf,
  launchPartsOf,
  instanceSessionStarted,
  resumeFailed,
  applyResumeFailure,
  earlierSessionWasReplaced,
  sessionOwnerJobIdOf,
  lastWorkerJobIdOf,
  lastWorkerOf,
  redHandoffTakenOverOf,
  staleGreenSessionOwnerOf,
  recordStaleGreenSessionOwner,
  launchSessionOwnerJobIdOf,
  nextGateStepFromStartOf,
  resumeLineOf,
  storeFirstMessage,
  recordAnswerAsResumeLine,
  deliverFirstMessages,
  someFirstMessageAwaitsDelivery,
  deliverResumeMessages,
});
