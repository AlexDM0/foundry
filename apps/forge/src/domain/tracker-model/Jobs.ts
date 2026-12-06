/**
 * Hephaestus's jobs on the board: their launch, their moves through the one legality table, their interruptions, resumes, end and
 * reopening, and the cursor, answered requests, option notes and Airlock each carries. Only a launch, an interruption, a lost line, User's
 * resume instruction, a resume, an end, a reopening, a stop request, a message and an intake title are logged.
 */
import type { JobChanged, Logged } from './@types/BoardChanges.ts';
import type { TicketDocumentKind } from './@types/EditedDocument.ts';
import type {
  DocumentAgentFile,
  LiveDocumentAgent,
  InterruptionCause,
  Job,
  JobEnding,
  JobEventCursor,
  JobIntake,
  JobKind,
  JobLaunch,
  JobMoveTarget,
  JobNotLaunched,
  JobOutcome,
  JobState,
  JobStopMode,
  LoggedJobKind,
  LoggedJobOutcome,
  LostLineKind,
  RetiredJobKind,
  RetiredJobOutcome,
  Airlock,
  HephaestusStopReason,
  PictureReference
} from './@types/Job.ts';
import type { HatchAppliedRecord, LogRecord, LogRecordFieldsOf }    from './@types/LogRecord.ts';
import type { QuestionOptionNotes }                                 from './@types/OptionConsequences.ts';
import type { BoardRecords }                                        from './BoardRecords.ts';
import { BoardRefusal }                                             from './BoardRefusal.ts';
import type { HookPointMoves }                                      from './HookPointMoves.ts';
import { Playbook }                                                 from './Playbook.ts';
import type { TicketDocuments }                                     from './TicketDocuments.ts';
import { LEGAL_SOURCE_STATES_FOR_JOB_MOVE, PROCESSLESS_JOB_STATES } from './constants/JobMoveLegality.ts';
import {
  CRASH_INTERRUPTION_CAUSES,
  FIRST_CHILD_INSTANCE,
  FIRST_JOB_NUMBER,
  FORCED_STOP_REFUSED_INTERRUPTION,
  JOB_ID_PREFIX,
  RETIRED_JOB_KINDS,
  RETIRED_JOB_OUTCOMES
}                                   from './constants/JobStates.ts';
import { DocumentAgentJobUtil }      from './utils/DocumentAgentJobUtil.ts';
import { EditedDocumentUtil }        from './utils/EditedDocumentUtil.ts';
import { JobControlRuleUtil }        from './utils/JobControlRuleUtil.ts';
import { OptionConsequencesUtil }    from './utils/OptionConsequencesUtil.ts';
import { TicketDocumentVersionUtil } from './utils/TicketDocumentVersionUtil.ts';

/** The states a plain move names: an interruption carries its cause. The table refuses `launching`, which only a launch enters. */
export type SteppedJobState = Exclude<JobState, 'interrupted'>;

/** A resume User instructed, directly or by answering the job's question: it gives the job its crash resumes back. */
export interface JobMoveOptions {
  instructed?: boolean;
}

const FIRST_EVENT_SEQUENCE = 0;

/** A hook's run is the work of the hook point itself, so it may launch while the ticket waits at a hook point. */
const JOB_KINDS_LAUNCHED_AT_A_HOOK_POINT: readonly JobKind[] = ['agent-hook', 'script-hook'];

/** The jobs of a phase: none of them runs while its ticket waits, as each enters the hook point only at its end. */
const PHASE_JOB_KINDS: readonly JobKind[] = ['build', 'review', 'merge', 'merge-agent'];

/** The agent of a file that is no spec or plan: a hook's file stands at its step while its ticket waits at the hook's point. */
function launchesTheAgentOfAFile(launch: Readonly<JobLaunch>): boolean {
  return launch.fileName !== undefined && DocumentAgentJobUtil.isDocumentAgent(launch) && DocumentAgentJobUtil.documentOf(launch) === null;
}

/** A job keeps the newest notes for this many question texts; an older one no question took is dropped. */
const PENDING_OPTION_NOTES_PER_JOB = 8;

/** A chat turn for a session: its text, the pictures it carries, and who wrote it. */
export interface JobMessage {
  text:     string;
  pictures: readonly PictureReference[];
  sender:   JobMessageSender;
}

/** Who wrote a message's text: User, or Hephaestus wording User's setup move for the pipeline agent. */
export type JobMessageSender = 'user' | 'hephaestus';

/** The message that reopens a closed session, with the pictures it carries, and the tickets its intake filed before. */
export interface JobReopening {
  text:             string;
  pictures:         readonly PictureReference[];
  offeredTicketIds: readonly string[];
  sender:           JobMessageSender;
  intake?:          JobIntake;
}

/** Set only for Hephaestus, so User's message logs as it always did. */
function senderFieldOf(sender: JobMessageSender): { byHephaestus?: true } {
  return sender === 'hephaestus' ? { byHephaestus: true } : {};
}

function picturesCopyOf(pictures: readonly PictureReference[]): PictureReference[] {
  return pictures.map((picture) => ({ pictureId: picture.pictureId, name: picture.name }));
}

function jobNumberOf(jobId: string): number | null {
  const match = new RegExp(`^${JOB_ID_PREFIX}([1-9][0-9]*)$`).exec(jobId);
  return match?.[1] === undefined ? null : Number(match[1]);
}

function isProcessless(state: JobState): boolean {
  return (PROCESSLESS_JOB_STATES as readonly JobState[]).includes(state);
}

function isCrash(cause: InterruptionCause): boolean {
  return (CRASH_INTERRUPTION_CAUSES as readonly InterruptionCause[]).includes(cause);
}

/** The agent of a ticket's file that is no spec or plan, as its own moves name it. */
export interface LiveFileAgent {
  job:      Readonly<Job>;
  ticketId: string;
  fileName: string;
}

export class Jobs {
  constructor(
    private readonly records: BoardRecords,
    private readonly ticketDocuments: TicketDocuments,
    private readonly hookPointMoves: HookPointMoves,
  ) {}

  /** In launch order. */
  jobs(): readonly Readonly<Job>[] {
    return this.records.progress.jobs ?? [];
  }

  jobById(jobId: string): Readonly<Job> | undefined {
    return this.jobs().find((job) => job.id === jobId);
  }

  launchJob(launch: JobLaunch, at: string): JobChanged {
    if (!JOB_KINDS_LAUNCHED_AT_A_HOOK_POINT.includes(launch.kind) && !launchesTheAgentOfAFile(launch)) {
      for (const ticketId of launch.ticketIds) this.hookPointMoves.refuseAtAHookPoint(ticketId, 'launch-job');
    }
    const job: Job = {
      id:                 this.takeNextJobId(),
      kind:               launch.kind,
      role:               launch.role,
      ticketIds:          [...launch.ticketIds],
      parentJobId:        launch.parentJobId,
      attempt:            launch.attempt,
      target:             launch.target,
      state:              'launching',
      childInstance:      FIRST_CHILD_INSTANCE,
      eventCursor:        { instance: FIRST_CHILD_INSTANCE, sequence: FIRST_EVENT_SEQUENCE },
      answeredRequestIds: [],
      crashResumes:       0,
      ...(launch.intake === undefined ? {} : { intake: { ...launch.intake } }),
      ...(launch.hookId === undefined ? {} : { hookId: launch.hookId }),
      ...(launch.fileName === undefined ? {} : { fileName: launch.fileName }),
    };
    this.liveJobRecords().push(job);
    const logged = this.records.logger.log({
      kind:   'job-launched',
      jobId:  job.id,
      fields: {
        kind:        job.kind,
        role:        job.role,
        ticketIds:   [...job.ticketIds],
        attempt:     job.attempt,
        target:      job.target,
        parentJobId: job.parentJobId,
        ...(job.intake === undefined ? {} : { intakeText: job.intake.text }),
        ...(job.intake?.pictures === undefined ? {} : { intakePictures: picturesCopyOf(job.intake.pictures) }),
        ...(job.hookId === undefined ? {} : { hookId: job.hookId }),
        ...(launch.readsVersion === undefined ? {} : { readsVersion: launch.readsVersion }),
        ...(job.fileName === undefined ? {} : { fileName: job.fileName }),
      },
    }, at);
    return { job, logged: [logged] };
  }

  /**
   * A move into `running` from a state with no process is a resume: it spawns the next child instance and is logged. A crash resume adds one
   * to `crashResumes`; an instructed resume sets it back to 0 and logs `instructed`.
   */
  moveJob(jobId: string, targetState: SteppedJobState, at: string, options: JobMoveOptions = {}): JobChanged {
    const job = this.requireLiveJob(jobId);
    this.refuseIllegalMove(job, targetState);
    if (targetState === 'running') this.refuseAPhaseJobAtAHookPoint(job.kind, job.ticketIds);
    const resumes = targetState === 'running' && isProcessless(job.state);
    job.state     = targetState;
    if (!resumes) return { job, logged: [] };

    const cause      = job.interruption ?? 'talos-lost';
    const instructed = options.instructed === true;
    job.childInstance += 1;
    if (instructed) job.crashResumes = 0;
    else if (isCrash(cause)) job.crashResumes += 1;
    const fields = { childInstance: job.childInstance, cause, ...(instructed ? { instructed: true } : {}) };
    return { job, logged: [this.records.logger.log({ kind: 'job-resumed', jobId, fields }, at)] };
  }

  /** A job interrupted `forced-stop-refused` takes the cause a later forced stop settles, staying interrupted. */
  interruptJob(jobId: string, cause: InterruptionCause, at: string): JobChanged {
    const job = this.requireLiveJob(jobId);
    const settlesARefusedStop = job.state === 'interrupted' && job.interruption === FORCED_STOP_REFUSED_INTERRUPTION;
    if (!settlesARefusedStop) this.refuseIllegalMove(job, 'interrupted');
    job.state        = 'interrupted';
    job.interruption = cause;
    return { job, logged: [this.records.logger.log({ kind: 'job-interrupted', jobId, fields: { cause, childInstance: job.childInstance } }, at)] };
  }

  /** The only way a job finishes: it leaves the board in this hold and lives on in the log, and every later move of it is refused. */
  endJob(jobId: string, ending: JobEnding, at: string): JobChanged {
    const job = this.requireLiveJob(jobId);
    this.refuseIllegalMove(job, 'ended');
    const liveJobs = this.liveJobRecords();
    liveJobs.splice(liveJobs.indexOf(job), 1);
    job.outcome = ending.outcome;
    const logged = this.records.logger.log({
      kind:   'job-ended',
      jobId,
      fields: {
        outcome:           ending.outcome,
        ...(ending.cause === undefined ? {} : { cause: ending.cause }),
        ...(ending.commit === undefined ? {} : { commit: ending.commit }),
        deniedPermissions: [...(ending.deniedPermissions ?? [])],
        ...(ending.findings === undefined ? {} : { findings: [...ending.findings] }),
      },
    }, at);
    return { job, logged: [logged] };
  }

  setJobEventCursor(jobId: string, cursor: JobEventCursor): Readonly<Job> {
    const job       = this.requireLiveJob(jobId);
    job.eventCursor = { instance: cursor.instance, sequence: cursor.sequence };
    return job;
  }

  /** A request id answered twice is kept once. */
  addAnsweredRequestId(jobId: string, requestId: string): Readonly<Job> {
    const job = this.requireLiveJob(jobId);
    if (!job.answeredRequestIds.includes(requestId)) job.answeredRequestIds.push(requestId);
    return job;
  }

  /** Kept on the job so Hephaestus sends its frames from the board; a later request replaces an earlier one. */
  recordStopRequest(jobId: string, mode: JobStopMode, at: string): JobChanged {
    const job       = this.requireLiveJob(jobId);
    job.stopRequest = mode;
    return { job, logged: [this.records.logger.log({ kind: 'job-stop-requested', jobId, fields: { mode } }, at)] };
  }

  /** A launch refused for its agent's program stands on the job, so no pass tries it again; a second refusal of the same kind logs nothing. */
  recordNotLaunched(jobId: string, notLaunched: JobNotLaunched, at: string): JobChanged {
    const job = this.requireLiveJob(jobId);
    const unchanged = job.notLaunched?.cause === notLaunched.cause && job.notLaunched.programPath === notLaunched.programPath;
    job.notLaunched = { cause: notLaunched.cause, programPath: notLaunched.programPath };
    if (unchanged) return { job, logged: [] };
    return { job, logged: [this.records.logger.log({ kind: 'job-not-launched', jobId, fields: { ...notLaunched } }, at)] };
  }

  /** Each job whose launch stood refused, or each of them `isDue` picks, is launched again by the next pass. */
  retryNotLaunched(at: string, isDue: (job: Readonly<Job>) => boolean = () => true): Logged {
    const refused = this.liveJobRecords().filter((job) => job.notLaunched !== undefined && isDue(job));
    for (const job of refused) delete job.notLaunched;
    return { logged: refused.map((job) => this.records.logger.log({ kind: 'job-launch-retried', jobId: job.id, fields: {} }, at)) };
  }

  /** The outcome and kind of a job that left the board, read from its log records; `undefined` for a live or unknown one. */
  endedJobOutcomeOf(jobId: string): { kind: Job['kind']; outcome: JobOutcome } | undefined {
    if (this.jobById(jobId) !== undefined) return undefined;
    const records  = this.logRecordsSoFar();
    const launched = records.find((record) => record.kind === 'job-launched' && record.jobId === jobId);
    const ended    = records.findLast((record) => record.kind === 'job-ended' && record.jobId === jobId);
    if (launched?.kind !== 'job-launched' || ended?.kind !== 'job-ended') return undefined;
    const { kind } = launched.fields;
    const { outcome } = ended.fields;
    // A job of a kind this forge no longer runs is history only: nothing acts on how it ended.
    if (jobKindIsRetired(kind) || jobOutcomeIsRetired(outcome)) return undefined;
    return { kind, outcome };
  }

  /**
   * A ticket document's agent: the one waiting for its next message resumes its session in its next instance; with none on the board a
   * fresh one launches, a plan's agent carrying as its attempt the spec version it writes the plan for. A waiting plan agent that was given
   * an older spec version than the one approved now is closed and a fresh one launches, since its session holds the older spec.
   */
  launchOrResumeDocumentAgent(ticketId: string, document: TicketDocumentKind, at: string): JobChanged {
    this.hookPointMoves.refuseAtAHookPoint(ticketId, 'launch-job');
    const spec    = this.ticketDocuments.documentOf(ticketId, 'spec');
    const attempt = document === 'plan' && spec !== null ? TicketDocumentVersionUtil.approvedHeadNumberOf(spec) ?? 1 : 1;
    const waiting = DocumentAgentJobUtil.liveAgentOf(this.jobs(), ticketId, document);
    const closed  = waiting?.state === 'awaiting-answer' && waiting.attempt !== attempt ? this.endJob(waiting.id, { outcome: 'closed' }, at).logged : [];
    if (waiting?.state === 'awaiting-answer' && closed.length === 0) return this.moveJob(waiting.id, 'running', at);
    const fileName = EditedDocumentUtil.documentFileNameOf(this.records.ticketPhaseOf(ticketId), document) ?? undefined;
    const launched = this.launchJob({
      kind:        'document-agent',
      role:        DocumentAgentJobUtil.roleOf(document),
      ticketIds:   [ticketId],
      parentJobId: null,
      attempt,
      target:      null,
      ...(fileName === undefined ? {} : { fileName }),
    }, at);
    return { job: launched.job, logged: [...closed, ...launched.logged] };
  }

  /**
   * The agent of a ticket's file that is no spec or plan: one waiting for its next message resumes; with none on the board a fresh one
   * launches. A hook's file stands at its step while the ticket waits at that hook's point, so its agent's turn may run there.
   */
  launchOrResumeAgentOfFile(ticketId: string, agent: DocumentAgentFile, at: string): JobChanged {
    const waiting = DocumentAgentJobUtil.liveAgentOfFile(this.jobs(), ticketId, agent.fileName, null);
    if (waiting?.state === 'awaiting-answer') return this.moveJob(waiting.id, 'running', at);
    return this.launchJob({
      kind: 'document-agent', role: agent.role, ticketIds: [ticketId], parentJobId: null, attempt: 1, target: null, fileName: agent.fileName,
    }, at);
  }

  /**
   * Puts an ended job back on the board from its log records, `running` in its next child instance, so Hephaestus launches it resuming the
   * same session; the caller decides which ended jobs may come back.
   */
  reopenEndedJob(jobId: string, reopening: JobReopening, at: string): JobChanged {
    const records  = this.logRecordsSoFar().filter((record) => 'jobId' in record && record.jobId === jobId);
    const launched = records.find((record) => record.kind === 'job-launched');
    if (launched?.kind !== 'job-launched' || this.jobById(jobId) !== undefined) {
      return this.recordMessage(jobId, { text: reopening.text, pictures: reopening.pictures, sender: reopening.sender }, at);
    }
    const launchedKind = launched.fields.kind;
    if (jobKindIsRetired(launchedKind)) throw new BoardRefusal({ reason: 'job-of-a-retired-kind', jobId, kind: launchedKind });
    const lastChildInstance = records.reduce((highest, record) => (
      (record.kind === 'job-resumed' || record.kind === 'job-interrupted' || record.kind === 'job-reopened') ? Math.max(highest, record.fields.childInstance) : highest
    ), FIRST_CHILD_INSTANCE);
    const childInstance = lastChildInstance + 1;
    const job: Job = {
      id:                 jobId,
      kind:               launchedKind,
      role:               launched.fields.role,
      ticketIds:          [...launched.fields.ticketIds],
      parentJobId:        launched.fields.parentJobId,
      attempt:            launched.fields.attempt,
      target:             launched.fields.target,
      state:              'running',
      childInstance,
      eventCursor:        { instance: childInstance, sequence: FIRST_EVENT_SEQUENCE },
      answeredRequestIds: [],
      crashResumes:       0,
      ...(reopening.intake === undefined ? {} : { intake: { ...reopening.intake } }),
    };
    this.liveJobRecords().push(job);
    const fields = {
      childInstance,
      text:             reopening.text,
      offeredTicketIds: [...reopening.offeredTicketIds],
      ...(reopening.pictures.length === 0 ? {} : { pictures: picturesCopyOf(reopening.pictures) }),
      ...senderFieldOf(reopening.sender),
    };
    return { job, logged: [this.records.logger.log({ kind: 'job-reopened', jobId, fields }, at)] };
  }

  /** A finished session is continued only by `reopenEndedJob`: a session whose input is closing is refused like an ended job. */
  /** `pictures` are recorded only when there are some, so a message without them logs as it always did. */
  recordMessage(jobId: string, message: JobMessage, at: string): JobChanged {
    const job = this.requireLiveJob(jobId);
    if (!JobControlRuleUtil.messageIsOpenTo(job)) throw new BoardRefusal({ reason: 'job-finished', jobId });
    const { text, pictures, sender } = message;
    const fields = { text, ...(pictures.length === 0 ? {} : { pictures: picturesCopyOf(pictures) }), ...senderFieldOf(sender) };
    return { job, logged: [this.records.logger.log({ kind: 'job-messaged', jobId, fields }, at)] };
  }

  /** Kept on the job for a client to show and logged, so the title outlives the job; a later title replaces an earlier one. */
  recordIntakeTitle(jobId: string, title: string, at: string): JobChanged {
    const job  = this.requireLiveJob(jobId);
    job.intake = { ...job.intake ?? { text: '' }, title };
    return { job, logged: [this.records.logger.log({ kind: 'intake-titled', jobId, fields: { title } }, at)] };
  }

  /** Notes for a question text the job noted before replace the earlier ones; not logged, as they only wait for the question. */
  recordQuestionOptionNotes(jobId: string, notes: Readonly<QuestionOptionNotes>): JobChanged {
    const job  = this.requireLiveJob(jobId);
    const kept = (job.pendingOptionNotes ?? []).filter((pending) => pending.question !== notes.question);
    const options = notes.options.map((option) => ({ label: option.label, ...OptionConsequencesUtil.consequencesCopyOf(option) }));
    job.pendingOptionNotes = [...kept, { question: notes.question, options }].slice(-PENDING_OPTION_NOTES_PER_JOB);
    return { job, logged: [] };
  }

  /** Removes and gives back the notes for the questions asked; the key goes with the last note, so a job with none stores none. */
  takeQuestionOptionNotes(jobId: string, isAsked: (notes: Readonly<QuestionOptionNotes>) => boolean): QuestionOptionNotes[] {
    const job     = this.requireLiveJob(jobId);
    const pending = job.pendingOptionNotes ?? [];
    const taken   = pending.filter(isAsked);
    if (taken.length === 0) return [];
    const left = pending.filter((notes) => !taken.includes(notes));
    if (left.length === 0) delete job.pendingOptionNotes;
    else job.pendingOptionNotes = left;
    return taken;
  }

  setProposedDraftSets(jobId: string, proposedDraftSets: readonly (readonly string[])[]): Readonly<Job> {
    const job = this.requireLiveJob(jobId);
    job.intake = { ...job.intake ?? { text: '' }, proposedDraftSets: proposedDraftSets.map((draftSet) => [...draftSet]) };
    return job;
  }

  /** Refused `unknown-job` or `job-finished` like every other move, so a control names why it cannot act. */
  requireJob(jobId: string): Readonly<Job> {
    return this.requireLiveJob(jobId);
  }

  /** A `null` slot frees the one the job held. */
  setJobSlot(jobId: string, slot: Airlock | null): Readonly<Job> {
    const job = this.requireLiveJob(jobId);
    if (slot === null) delete job.airlock;
    else job.airlock = {
      target: slot.target, targetTip: slot.targetTip, branchTip: slot.branchTip, phase: slot.phase
    };
    return job;
  }

  recordHephaestusStarted(versions: { codeVersion: string; installVersion: number }, at: string): Logged {
    this.records.progress.hephaestusFirstStartedAt ??= at;
    return { logged: [this.records.logger.log({ kind: 'hephaestus-started', fields: { codeVersion: versions.codeVersion, installVersion: versions.installVersion } }, at)] };
  }

  recordHephaestusStopped(reason: HephaestusStopReason, at: string): Logged {
    return { logged: [this.records.logger.log({ kind: 'hephaestus-stopped', fields: { reason } }, at)] };
  }

  recordStartClassified(start: LogRecordFieldsOf<'start-classified'>, at: string): Logged {
    const fields = {
      kind:        start.kind,
      startOrigin: start.startOrigin,
      ...(start.previousGeneration === undefined ? {} : { previousGeneration: start.previousGeneration }),
      ...(start.crashSuspected === true ? { crashSuspected: true } : {}),
      ...(start.crashLogNumber === undefined ? {} : { crashLogNumber: start.crashLogNumber }),
    };
    return { logged: [this.records.logger.log({ kind: 'start-classified', fields }, at)] };
  }

  /** Refused `job-not-interrupted` unless the job is interrupted or its lost line waits: only that work waits for a resume. */
  recordJobResumeInstructed(jobId: string, at: string): Logged {
    const job = this.requireLiveJob(jobId);
    if (!this.jobWaitsForResume(job)) throw new BoardRefusal({ reason: 'job-not-interrupted', jobId });
    return { logged: [this.records.logger.log({ kind: 'job-resume-instructed', jobId, fields: { childInstance: job.childInstance } }, at)] };
  }

  /** The job keeps its state: the line waits for User's resume, and the launch runs it again once one follows. */
  recordLineLost(jobId: string, line: LostLineKind, cause: InterruptionCause, at: string): Logged {
    this.requireLiveJob(jobId);
    return { logged: [this.records.logger.log({ kind: 'job-line-lost', jobId, fields: { line, cause } }, at)] };
  }

  jobWaitsForResume(job: Readonly<Job>): boolean {
    return job.state === 'interrupted' || Playbook.lostLineAwaitsResume(job, this.logRecordsSoFar());
  }

  recordRestartFailed(failure: { successorCodeVersion: string; step: string; error: string }, at: string): Logged {
    const fields = { successorCodeVersion: failure.successorCodeVersion, step: failure.step, error: failure.error };
    return { logged: [this.records.logger.log({ kind: 'restart-failed', fields }, at)] };
  }

  recordUsageLimitHit(jobId: string, limit: { window: string; resetsAt: string }, at: string): Logged {
    return { logged: [this.records.logger.log({ kind: 'usage-limit-hit', jobId, fields: { window: limit.window, resetsAt: limit.resetsAt } }, at)] };
  }

  /** A document agent's turn end found its snapshot changed: the checks that refused it, on the ticket's log. */
  recordDocumentSnapshotTouched(ticketId: string, touched: LogRecordFieldsOf<'ticket-document-snapshot-touched'>, at: string): Logged {
    const fields = { document: touched.document, jobId: touched.jobId, checks: [...touched.checks] };
    return { logged: [this.records.logger.log({ kind: 'ticket-document-snapshot-touched', ticketId, fields }, at)] };
  }

  recordHatchApplied(jobId: string, applied: LogRecordFieldsOf<'hatch-applied'>, at: string): Logged {
    const fields = {
      requestId:   applied.requestId,
      commandKind: applied.commandKind,
      outcome:     applied.outcome,
      ...(applied.ticketIds === undefined ? {} : { ticketIds: [...applied.ticketIds] }),
      ...(applied.status === undefined ? {} : { status: applied.status }),
      ...(applied.detail === undefined ? {} : { detail: applied.detail }),
    };
    return { logged: [this.records.logger.log({ kind: 'hatch-applied', jobId, fields }, at)] };
  }

  /** Read from the stored log and this hold's records alike, so a request answered in an earlier pass or earlier in this one is never applied again. */
  hatchAppliedRecordOf(requestId: string): HatchAppliedRecord | null {
    const isTheRequest = (record: LogRecord): record is HatchAppliedRecord => record.kind === 'hatch-applied' && record.fields.requestId === requestId;
    return this.records.storedLogRecords.find(isTheRequest) ?? this.records.loggedRecords.find(isTheRequest) ?? null;
  }

  /** Any job still on the board for the ticket may hold its agent group or a line child in the worktree. */
  refuseARepairOfAWorktreeInUse(ticketId: string): void {
    const jobIds = this.jobs().filter((job) => job.ticketIds.includes(ticketId)).map((job) => job.id);
    if (jobIds.length > 0) throw new BoardRefusal({ reason: 'worktree-in-use', ticketId, jobIds });
  }

  /** The job the Bouncer stamped, while it is the one document agent on the board for its ticket's document; else `document-agent-not-live`. */
  liveDocumentAgentOf(jobId: string | undefined): LiveDocumentAgent {
    const job      = jobId === undefined ? undefined : this.jobById(jobId);
    const document = job === undefined ? null : DocumentAgentJobUtil.documentOf(job);
    const ticketId = job?.ticketIds[0];
    if (job === undefined || document === null || ticketId === undefined) {
      throw new BoardRefusal({
        reason: 'document-agent-not-live', ticketId: ticketId ?? '', document: document ?? 'spec', jobId: jobId ?? ''
      });
    }
    if (DocumentAgentJobUtil.liveAgentOf(this.jobs(), ticketId, document)?.id !== job.id || this.ticketDocuments.documentOf(ticketId, document) === null) {
      throw new BoardRefusal({
        reason: 'document-agent-not-live', ticketId, document, jobId: job.id
      });
    }
    return { job, ticketId, document };
  }

  /** The job the Bouncer stamped, while it is the one agent on the board of its ticket's file that is no spec or plan; else `file-agent-not-live`. */
  liveFileAgentOf(jobId: string | undefined): LiveFileAgent {
    const job      = jobId === undefined ? undefined : this.jobById(jobId);
    const ticketId = job?.ticketIds[0];
    const fileName = job?.fileName;
    const isTheFilesLiveAgent = job !== undefined && ticketId !== undefined && fileName !== undefined && DocumentAgentJobUtil.documentOf(job) === null
      && DocumentAgentJobUtil.liveAgentOfFile(this.jobs(), ticketId, fileName, null)?.id === job.id;
    if (!isTheFilesLiveAgent) throw new BoardRefusal({
      reason: 'file-agent-not-live', ticketId: ticketId ?? '', fileName: fileName ?? '', jobId: jobId ?? ''
    });
    return { job, ticketId, fileName };
  }

  private logRecordsSoFar(): LogRecord[] {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords];
  }

  /** A phase job of a waiting ticket never runs; a document agent's own turn and a hook's run may. */
  private refuseAPhaseJobAtAHookPoint(kind: JobKind, ticketIds: readonly string[]): void {
    if (!PHASE_JOB_KINDS.includes(kind)) return;
    for (const ticketId of ticketIds) this.hookPointMoves.refuseAtAHookPoint(ticketId, 'run-job');
  }

  private refuseIllegalMove(job: Readonly<Job>, targetState: JobMoveTarget): void {
    if (LEGAL_SOURCE_STATES_FOR_JOB_MOVE[targetState].includes(job.state)) return;
    throw new BoardRefusal({
      reason: 'job-move-illegal', jobId: job.id, state: job.state, targetState
    });
  }

  /** A job leaves the board only by ending, so a well-formed id below the counter that the board no longer holds is a finished job. */
  private requireLiveJob(jobId: string): Job {
    const job = this.records.progress.jobs?.find((candidate) => candidate.id === jobId);
    if (job !== undefined) return job;
    const jobNumber = jobNumberOf(jobId);
    if (jobNumber !== null && jobNumber < (this.records.progress.nextJobId ?? FIRST_JOB_NUMBER)) throw new BoardRefusal({ reason: 'job-finished', jobId });
    throw new BoardRefusal({ reason: 'unknown-job', jobId });
  }

  /** Adds the list on first use, so a tracker that never launched a job stores none. */
  private liveJobRecords(): Job[] {
    this.records.progress.jobs ??= [];
    return this.records.progress.jobs;
  }

  /** The counter is stored and never wound back, so an ended job's id is never handed to a new one. */
  private takeNextJobId(): string {
    const highestLiveNumber        = this.jobs().reduce((highest, job) => Math.max(highest, jobNumberOf(job.id) ?? 0), 0);
    const allocated                = Math.max(this.records.progress.nextJobId ?? FIRST_JOB_NUMBER, highestLiveNumber + 1);
    this.records.progress.nextJobId = allocated + 1;
    return `${JOB_ID_PREFIX}${allocated}`;
  }
}

function jobKindIsRetired(kind: LoggedJobKind): kind is RetiredJobKind {
  return (RETIRED_JOB_KINDS as readonly LoggedJobKind[]).includes(kind);
}

function jobOutcomeIsRetired(outcome: LoggedJobOutcome): outcome is RetiredJobOutcome {
  return (RETIRED_JOB_OUTCOMES as readonly LoggedJobOutcome[]).includes(outcome);
}
