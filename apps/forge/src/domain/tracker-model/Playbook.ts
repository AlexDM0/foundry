/**
 * What runs next, derived from the board and Hephaestus's observations alone: which jobs launch, resume or are replaced, which tickets park,
 * which decisions and incidents open and which incidents take their default. Pure: it reads no clock, file or process, and every count it
 * acts on is read from the log, so a restart derives the same steps.
 */
import type { CodeReviewStart } from './@types/CodeApproval.ts';
import type { Decision }        from './@types/Decision.ts';
import type {
  DocumentStanding,
  EditedDocuments,
  EditedDocument,
  TicketDocumentKind
} from './@types/EditedDocument.ts';
import type { HookPointName } from './@types/HookPoint.ts';
import type { Incident }      from './@types/Incident.ts';
import type {
  DocumentAgentFile,
  InterruptionCause,
  Job,
  JobKind,
  JobRole,
  LoggedJobKind,
  LoggedJobOutcome
} from './@types/Job.ts';
import type { LifecycleLimits, LifecycleThresholds }                                             from './@types/LifecycleLimits.ts';
import type { LogRecord }                                                                        from './@types/LogRecord.ts';
import type { HookId, WhenItSaysNo }                                                             from './@types/Pipeline.ts';
import type { PlaybookObservations, PlaybookStep }                                               from './@types/PlaybookStep.ts';
import type { TicketPriority, TicketStatus }                                                     from './@types/Ticket.ts';
import type { TicketLine, TrackMergeKind }                                                       from './@types/Track.ts';
import type { HephaestusState }                                                                  from './@types/TrackerProgress.ts';
import { CRASH_INTERRUPTION_CAUSES, FORCED_STOP_REFUSED_INTERRUPTION, HANDOFF_RED_INTERRUPTION } from './constants/JobStates.ts';
import { RESUME_POLICY_OF_CAUSE, type ResumePolicy }                                             from './constants/ResumePolicy.ts';
import { TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP }                                                from './constants/Statuses.ts';
import { ConcurrencyUtil }                                                                       from './utils/ConcurrencyUtil.ts';
import { DocumentAgentJobUtil }                                                                  from './utils/DocumentAgentJobUtil.ts';
import { FailedPassUtil }                                                                        from './utils/FailedPassUtil.ts';
import { HookRunUtil, type HookRunStanding }                                                     from './utils/HookRunUtil.ts';
import { TicketDefaultsUtil }                                                                    from './utils/TicketDefaultsUtil.ts';
import type { DependencyStanding }                                                               from './utils/TicketDependencyUtil.ts';
import { TicketDependencyUtil }                                                                  from './utils/TicketDependencyUtil.ts';
import { TicketDocumentStandingUtil }                                                            from './utils/TicketDocumentStandingUtil.ts';
import { TicketDocumentVersionUtil }                                                             from './utils/TicketDocumentVersionUtil.ts';
import { TicketLineUtil }                                                                        from './utils/TicketLineUtil.ts';

export interface PlaybookTicket {
  id:              string;
  status:          TicketStatus;
  priority?:       TicketPriority;
  dependsOn?:      readonly string[];
  hold?:           string;
  /** Where it lands, derived from its epics and their track marks. */
  line:            TicketLine;
  /** Present on a track-merge ticket, which is always reviewed. */
  trackMerge?:     TrackMergeKind;
  /** Its version has a review phase; without one no reviewer is launched for it, and its gated build queues to merge. */
  reviewPhaseIsOn: boolean;
  /** A passed review queued it to land: it waits for its Airlock, never for another review. */
  mergeQueued?:    boolean;
  /** The job that filed it. */
  filedByJob?:     string;
  /** Present while it waits at a hook point: nothing launches on it, and it leaves once the hooks it entered with have passed. */
  waitsAt?:        PlaybookHookPoint;
  /** Present while it stands at Approve the code with its branch read. */
  codeApproval?:   PlaybookCodeApproval;
}

/** What the Playbook reads of a ticket at Approve the code: a review to start now, or a bring-up User asked for and no job runs yet. */
export interface PlaybookCodeApproval {
  reviewToStart:  CodeReviewStart | null;
  bringUpIsAsked: boolean;
  branchCommit:   string | null;
  commitsBehind:  number | null;
}

export interface PlaybookHookPoint {
  hookPoint:       HookPointName;
  hooksHavePassed: boolean;
  /** The first hook of its wait that has not passed, where a version holds it; absent once every hook passed. */
  nextHook?:       PlaybookNextHook;
}

/** A hook of a ticket's wait, where its newest run of the version of what it reads stands, and its count of returns so far. */
export interface PlaybookNextHook {
  hookId:       HookId;
  standing:     HookRunStanding;
  whenItSaysNo: WhenItSaysNo;
  returnsSoFar: number;
}

/** The decisions naming a ticket that hold every launch on it until User answers. */
const TICKET_HOLDING_DECISION_KINDS: readonly Decision['kind'][] = [
  'waiver', 'branch-touches-agent-config', 'forced-stop-refused', 'budget-reached'
];

/** What a job that waits to run again waits for; `nothing` is a job that resumes by itself at the next pass. */
export type ResumeWait = 'instruction' | 'answer' | 'decision' | 'nothing' | 'never';

export interface PlaybookFacts {
  tickets:                     readonly PlaybookTicket[];
  jobs:                        readonly Readonly<Job>[];
  decisions:                   readonly Readonly<Decision>[];
  incidents:                   readonly Readonly<Incident>[];
  /** The log as stored, then what this hold logged. */
  logRecords:                  readonly LogRecord[];
  readinessPositionByTicketId: ReadonlyMap<string, number>;
  concurrencyLimit:            number;
  hephaestusState:             HephaestusState;
  pipelineIsSet:               boolean;
  /** The board's switch: off boots no Assistant, and every incident no open turn holds takes its default. */
  assistantIsOn:               boolean;
  /** The spec and plan of each ticket in the spec-then-plan route, as their agents' launches read them; absent reads as none. */
  ticketDocuments?:            readonly PlaybookTicketDocuments[];
  /** Each ticket's file that is no spec or plan whose session holds a message queued for its agent; absent reads as none. */
  fileAgentMessages?:          readonly PlaybookFileAgentMessage[];
  /** The tickets whose record cannot be used or reached; absent reads as none. */
  recordHeldTicketIds?:        readonly string[];
  observations:                PlaybookObservations;
}

/** What a document agent's launch reads of one document. */
export interface PlaybookDocumentFacts {
  hasVersion:   boolean;
  standing:     DocumentStanding;
  /** A message waits in its queue for the document's agent. */
  messageWaits: boolean;
}

export interface PlaybookTicketDocuments {
  ticketId:           string;
  spec:               PlaybookDocumentFacts;
  plan:               PlaybookDocumentFacts;
  /** The spec version approved at its head; `null` while none is. */
  approvedSpecNumber: number | null;
}

/** A message waiting in the session of a ticket's file for the file's agent. */
export interface PlaybookFileAgentMessage {
  ticketId: string;
  agent:    DocumentAgentFile;
}

/** The jobs whose spent red resumes park their ticket; an Airlock agent's Airlock parks its own, aborting the merge. */
const TICKET_WORK_JOB_KINDS: readonly JobKind[] = ['review', 'build'];

/** The Assistant answers incidents and holds no work, so one that went down is never resumed: a fresh one boots instead. */
const REPLACED_SESSION_JOB_KINDS: readonly JobKind[] = ['assistant'];

/**
 * A child gone with the machine or the forge itself, found gone at the next start. That start boots a fresh Assistant at once, while an
 * Assistant that ended on its own outage or lease end waits for User's resume as any job does.
 */
const FORGE_ENDING_INTERRUPTION_CAUSES: readonly InterruptionCause[] = ['reboot', 'forge-stopped', 'forge-crashed'];

/** The cause a resume reads for an interrupted job that recorded none, as `Jobs.moveJob` counts it. */
const UNRECORDED_INTERRUPTION_CAUSE: InterruptionCause = 'talos-lost';

/** A job ended with a report code verified, which breaks a run of crashes across tickets. */
const VERIFIED_OUTCOMES: readonly LoggedJobOutcome[] = ['built', 'reviewed', 'round-granted', 'does-not-hold', 'resolved', 'landed', 'integrated', 'refreshed'];

const PRIORITY_RANK: Readonly<Record<TicketPriority, number>> = { high: 0, normal: 1, low: 2 };

/** Within a priority rank a review goes first (it holds finished work), so started work finishes first, then a rebuild, then a ready build. */
const WORK_PHASE_RANK = { review: 0, rebuild: 1, build: 2 } as const;

type WorkPhase = keyof typeof WORK_PHASE_RANK;

/** A ticket with no readiness position ranks before every positioned one, as the ready list orders it. */
const UNRECORDED_READINESS_POSITION = -1;

interface Candidate {
  ticket: PlaybookTicket;
  phase:  WorkPhase;
  step:   PlaybookStep;
}

interface JobLaunch {
  kind:      LoggedJobKind;
  role:      JobRole | null;
  ticketIds: readonly string[];
  attempt:   number;
}

type JobLaunchesByJobId = ReadonlyMap<string, JobLaunch>;

/** The log with its launches indexed: every count over a ticket's past jobs reads it. */
interface IndexedLog {
  readonly logRecords:      readonly LogRecord[];
  readonly launchesByJobId: JobLaunchesByJobId;
}

/** What the next launch on a ticket carries: its build's attempt and its review's round. */
export interface NextLaunchNumbers {
  buildAttempt: number;
  reviewRound:  number;
}

/** The facts with the lookups a pass reads for every ticket and job, built once per `nextStepsOf`. */
interface IndexedPlaybookFacts extends PlaybookFacts {
  readonly launchesByJobId: JobLaunchesByJobId;
  readonly statusById:      ReadonlyMap<string, TicketStatus>;
  readonly standingById:    ReadonlyMap<string, DependencyStanding>;
  readonly ticketById:      ReadonlyMap<string, PlaybookTicket>;
}

function isCrash(cause: InterruptionCause | undefined): boolean {
  return cause !== undefined && (CRASH_INTERRUPTION_CAUSES as readonly InterruptionCause[]).includes(cause);
}

function jobLaunchesByJobIdOf(logRecords: readonly LogRecord[]): JobLaunchesByJobId {
  const launches = new Map<string, JobLaunch>();
  for (const record of logRecords) {
    if (record.kind !== 'job-launched') continue;
    const {
      kind, role, ticketIds, attempt
    } = record.fields;
    launches.set(record.jobId, {
      kind, role, ticketIds, attempt
    });
  }
  return launches;
}

function indexedFactsOf(facts: PlaybookFacts): IndexedPlaybookFacts {
  return {
    ...facts,
    launchesByJobId: jobLaunchesByJobIdOf(facts.logRecords),
    statusById:      new Map(facts.tickets.map((ticket) => [ticket.id, ticket.status])),
    standingById:    new Map(facts.tickets.map((ticket) => [ticket.id, { status: ticket.status, line: ticket.line }])),
    ticketById:      new Map(facts.tickets.map((ticket) => [ticket.id, ticket])),
  };
}

/** A clock exception: the vendor names the reset as a time, and only `now` can honour it. */
function usageLimitHolds(limits: LifecycleLimits): boolean {
  return limits.usageResetsAt !== null && Date.parse(limits.now) < Date.parse(limits.usageResetsAt);
}

/**
 * Counted crashes since the user last set the board running or the outage last opened, on jobs of different tickets back to back: a crash on
 * the ticket of the one before it starts the run again, and a verified job ending breaks it. A reboot is no counted crash.
 */
function outageIsDue(facts: PlaybookFacts, limits: LifecycleLimits): boolean {
  return outageIsDueWith(facts.logRecords, jobLaunchesByJobIdOf(facts.logRecords), limits);
}

function outageIsDueWith(logRecords: readonly LogRecord[], launches: JobLaunchesByJobId, limits: LifecycleLimits): boolean {
  let crashedTicketKeys: string[] = [];
  for (const record of logRecords) {
    if (record.kind === 'hephaestus-set' && record.fields.state === 'running') crashedTicketKeys = [];
    if (record.kind === 'decision-opened' && record.fields.kind === 'outage') crashedTicketKeys = [];
    if (record.kind === 'job-ended' && VERIFIED_OUTCOMES.includes(record.fields.outcome)) crashedTicketKeys = [];
    if (record.kind !== 'job-interrupted' || !isCrash(record.fields.cause)) continue;
    const ticketKey = [...launches.get(record.jobId)?.ticketIds ?? []].sort().join(',');
    if (ticketKey === '') continue;
    crashedTicketKeys = crashedTicketKeys.at(-1) === ticketKey ? [ticketKey] : [...crashedTicketKeys, ticketKey];
  }
  return crashedTicketKeys.length >= limits.CONSECUTIVE_DEAD_AGENTS_BEFORE_STOPPING;
}

/** Back-to-back `replaced` endings of the ticket's jobs since its last `job-lost` incident opened. */
function replacedInARowOf(ticketId: string, facts: IndexedPlaybookFacts): number {
  const launches = facts.launchesByJobId;
  let replacedInARow = 0;
  for (const record of facts.logRecords) {
    if (record.kind === 'incident-opened' && record.fields.kind === 'job-lost' && record.fields.ticketIds.includes(ticketId)) replacedInARow = 0;
    if (record.kind !== 'job-ended' || !(launches.get(record.jobId)?.ticketIds.includes(ticketId) ?? false)) continue;
    replacedInARow = record.fields.outcome === 'replaced' ? replacedInARow + 1 : 0;
  }
  return replacedInARow;
}

/** Back-to-back failed Assistant jobs since Hephaestus last started. */
function failedAssistantBootsOf(facts: IndexedPlaybookFacts): number {
  const launches = facts.launchesByJobId;
  let failedBoots = 0;
  for (const record of facts.logRecords) {
    if (record.kind === 'hephaestus-started') failedBoots = 0;
    if (record.kind !== 'job-ended' || launches.get(record.jobId)?.kind !== 'assistant') continue;
    failedBoots = record.fields.outcome === 'failed' ? failedBoots + 1 : 0;
  }
  return failedBoots;
}

/**
 * Review rounds since the ticket last went into review, each granted round of a review job and each re-review by hand: the next review is
 * one past them. Hephaestus's launches and the review bars filed by hand read the round alike.
 */
function nextReviewRoundOf(ticketId: string, facts: IndexedLog): number {
  const launches = facts.launchesByJobId;
  let earlierRounds = 0;
  for (const record of facts.logRecords) {
    if (record.kind === 'ticket-finished' && record.ticketId === ticketId) earlierRounds = 0;
    if (record.kind === 'ticket-rereviewed' && record.ticketId === ticketId) earlierRounds += 1;
    if (record.kind === 'job-ended' && record.fields.outcome === 'round-granted' && (launches.get(record.jobId)?.ticketIds.includes(ticketId) ?? false)) earlierRounds += 1;
  }
  return earlierRounds + 1;
}

/**
 * The round a review started by hand reviews, read from the log: one past Hephaestus's count, and past every round already recorded since
 * the ticket last went into review, so a bar added after a review that held never repeats its round.
 */
function nextReviewRoundByHandOf(ticketId: string, logRecords: readonly LogRecord[]): number {
  let highestRecordedRound = 0;
  for (const record of logRecords) {
    if (record.kind === 'ticket-finished' && record.ticketId === ticketId) highestRecordedRound = 0;
    if (record.kind === 'review-recorded' && record.ticketId === ticketId) highestRecordedRound = Math.max(highestRecordedRound, record.fields.round);
  }
  return Math.max(nextReviewRoundOf(ticketId, { logRecords, launchesByJobId: jobLaunchesByJobIdOf(logRecords) }), highestRecordedRound + 1);
}

/** Zero for a ticket no build job was launched for. */
function lastBuildAttemptOf(ticketId: string, facts: IndexedLog): number {
  const buildAttempts = [...facts.launchesByJobId.values()]
    .filter((launch) => launch.kind === 'build' && launch.ticketIds.includes(ticketId))
    .map((launch) => launch.attempt);
  return Math.max(0, ...buildAttempts);
}

interface HandoffCycle {
  kind:      JobKind;
  ticketIds: readonly string[];
  attempt:   number;
}

/**
 * The resumes of a handoff cycle, across fresh sessions that took over one the vendor could not resume: its red-handoff resumes and each
 * review of its tickets that ended `does-not-hold` and sent the work back to the cycle's session. A review sends it back to the builder
 * when the ticket goes back in progress, its branch not brought up to the target; else its own reviewer fixes it, in a review cycle.
 */
function handoffCycleResumesOf(cycle: HandoffCycle, logRecords: readonly LogRecord[]): number {
  return handoffCycleResumesWith(cycle, logRecords, jobLaunchesByJobIdOf(logRecords));
}

function handoffCycleResumesWith(cycle: HandoffCycle, logRecords: readonly LogRecord[], launches: JobLaunchesByJobId): number {
  const ticketKey = [...cycle.ticketIds].sort().join(',');
  const inTheCycle = (jobId: string): boolean => {
    const launch = launches.get(jobId);
    return launch !== undefined && launch.kind === cycle.kind && launch.attempt === cycle.attempt && [...launch.ticketIds].sort().join(',') === ticketKey;
  };
  let cycleBegan = false;
  let redResumes = 0;
  let reviewReturns = 0;
  let reviewEndedUnheld: { attempt: number } | null = null;
  const settleReviewReturn = (wentBackToTheBuilder: boolean): void => {
    if (reviewEndedUnheld === null || !cycleBegan) return;
    const returnsToTheCycle = wentBackToTheBuilder ? cycle.kind === 'build' : cycle.kind === 'review' && reviewEndedUnheld.attempt === cycle.attempt;
    if (returnsToTheCycle) reviewReturns += 1;
    reviewEndedUnheld = null;
  };
  for (const record of logRecords) {
    if (record.kind === 'ticket-started' && cycle.ticketIds.includes(record.ticketId)) settleReviewReturn(true);
    // A build after an unhold starts a fresh attempt; a review keeps its round, so an unhold gives its reviewer a fresh count.
    if (record.kind === 'ticket-unheld' && cycle.kind === 'review' && cycle.ticketIds.includes(record.ticketId)) {
      settleReviewReturn(false);
      redResumes = 0;
      reviewReturns = 0;
    }
    const launchOnTheTickets = record.kind === 'job-launched' && record.fields.ticketIds.some((ticketId) => cycle.ticketIds.includes(ticketId));
    if (launchOnTheTickets) settleReviewReturn(false);
    if (record.kind === 'job-launched' && inTheCycle(record.jobId)) cycleBegan = true;
    if (record.kind === 'job-resumed' && record.fields.cause === HANDOFF_RED_INTERRUPTION && inTheCycle(record.jobId)) redResumes += 1;
    const endedReview = record.kind === 'job-ended' && record.fields.outcome === 'does-not-hold' ? launches.get(record.jobId) : undefined;
    if (endedReview?.kind === 'review' && endedReview.ticketIds.some((ticketId) => cycle.ticketIds.includes(ticketId))) reviewEndedUnheld = { attempt: endedReview.attempt };
  }
  settleReviewReturn(false);
  return redResumes + reviewReturns;
}

function redHandoffResumesOf(job: Readonly<Job>, facts: IndexedPlaybookFacts): number {
  return handoffCycleResumesWith(job, facts.logRecords, facts.launchesByJobId);
}

/**
 * The ticket's newest ended build job was `built`: its branch could not be brought up to the target before the review, and that builder's
 * session is resumed with the catch-up. An unhold since then starts a fresh attempt instead, so a ticket parked past its resumes does not
 * park again.
 */
function builderReturnsFromReview(ticketId: string, facts: IndexedLog): boolean {
  const launches = facts.launchesByJobId;
  let returns = false;
  for (const record of facts.logRecords) {
    if (record.kind === 'ticket-unheld' && record.ticketId === ticketId) returns = false;
    if (record.kind !== 'job-ended') continue;
    const launch = launches.get(record.jobId);
    if (launch?.kind === 'build' && launch.ticketIds.includes(ticketId)) returns = record.fields.outcome === 'built';
  }
  return returns;
}

/** The ticket's newest ended review job did not hold and the ticket stayed in review: its reviewer's session fixes its own findings. */
function reviewerFixesItsReview(ticketId: string, facts: IndexedLog): boolean {
  const launches = facts.launchesByJobId;
  let fixes = false;
  for (const record of facts.logRecords) {
    if ((record.kind === 'ticket-unheld' || record.kind === 'ticket-started') && record.ticketId === ticketId) fixes = false;
    if (record.kind !== 'job-ended') continue;
    const launch = launches.get(record.jobId);
    if (launch?.kind === 'review' && launch.ticketIds.includes(ticketId)) fixes = record.fields.outcome === 'does-not-hold';
  }
  return fixes;
}

/** The ticket's newest ended build job was replaced while interrupted on a red handoff: its fresh successor keeps the attempt. */
function redHandoffCarriesOver(ticketId: string, facts: IndexedLog): boolean {
  const launches = facts.launchesByJobId;
  const lastInterruptionByJobId = new Map<string, InterruptionCause>();
  let carriesOver = false;
  for (const record of facts.logRecords) {
    if (record.kind === 'job-interrupted') lastInterruptionByJobId.set(record.jobId, record.fields.cause);
    if (record.kind !== 'job-ended') continue;
    const launch = launches.get(record.jobId);
    if (launch?.kind !== 'build' || !launch.ticketIds.includes(ticketId)) continue;
    carriesOver = record.fields.outcome === 'replaced' && lastInterruptionByJobId.get(record.jobId) === HANDOFF_RED_INTERRUPTION;
  }
  return carriesOver;
}

/** A fresh build is one attempt past the last; a red handoff's successor or a builder a review sent back keeps the last attempt. */
function nextBuildOf(ticket: Pick<PlaybookTicket, 'id' | 'status'>, facts: IndexedLog): { attempt: number; carriesOver: boolean } {
  const carriesOver = redHandoffCarriesOver(ticket.id, facts) || (ticket.status === 'in-progress' && builderReturnsFromReview(ticket.id, facts));
  return { attempt: lastBuildAttemptOf(ticket.id, facts) + (carriesOver ? 0 : 1), carriesOver };
}

/** Where a fresh worktree of the ticket forks off, and where its Airlock lands it: they differ only for a merge-to-main ticket. */
function lineBranchesOf(ticket: PlaybookTicket, observations: PlaybookObservations): { base: string; target: string } {
  const branches = { mainLine: observations.mainLine, trackBranchPrefix: observations.trackBranchPrefix };
  return { base: TicketLineUtil.baseBranchOf(ticket.line, branches), target: TicketLineUtil.targetBranchOf(ticket.line, branches) };
}

function openDecisionOfKind(facts: PlaybookFacts, kind: Decision['kind']): boolean {
  return facts.decisions.some((decision) => decision.kind === kind);
}

function ticketHasAJob(ticketId: string, facts: PlaybookFacts): boolean {
  return facts.jobs.some((job) => job.ticketIds.includes(ticketId));
}

function ticketHasAnOpenJobLostIncident(ticketId: string, facts: PlaybookFacts): boolean {
  return facts.incidents.some((incident) => incident.kind === 'job-lost' && incident.ticketIds.includes(ticketId));
}

/**
 * A held ticket never launches: a hold of any reason, a wait at a hook point, or an incident naming it that the Assistant has not settled
 * (a `job-lost`, or a build that ended on `setup-failed`, `blocked`, `out-of-calls`, `gate-cannot-run` or `sandbox-unavailable`), so no
 * fresh job races the incident's move.
 */
function ticketIsHeld(ticket: PlaybookTicket, facts: PlaybookFacts): boolean {
  return ticket.mergeQueued === true || ticket.waitsAt !== undefined || ticketHasAHold(ticket, facts);
}

/** A hold of any reason, a question or an incident naming the ticket: it starts no run, a hook's run included. */
function ticketHasAHold(ticket: PlaybookTicket, facts: PlaybookFacts): boolean {
  if (ticket.hold !== undefined) return true;
  if (facts.observations.ticketIdsTouchingAgentConfig.includes(ticket.id)) return true;
  if (facts.decisions.some((decision) => TICKET_HOLDING_DECISION_KINDS.includes(decision.kind) && decision.ticketIds.includes(ticket.id))) return true;
  // A question whose job ended holds its ticket until answered, whatever else holds it, so no fresh agent races the answer.
  if (facts.decisions.some((decision) => decision.kind === 'agent-question' && decision.jobId === null && decision.ticketIds.includes(ticket.id))) return true;
  return facts.incidents.some((incident) => incident.ticketIds.includes(ticket.id));
}

function jobResumeIsHeld(job: Readonly<Job>, facts: PlaybookFacts): boolean {
  return job.ticketIds.some((ticketId) => facts.observations.ticketIdsTouchingAgentConfig.includes(ticketId));
}

/**
 * A session stopped at its question resumes only once the question is answered, so the resume can carry the answer. A document agent's
 * question stops no session: its answer comes as the document's next message.
 */
function jobAwaitsAnAnswer(job: Readonly<Job>, facts: Pick<PlaybookFacts, 'decisions' | 'incidents'>): boolean {
  return facts.decisions.some((decision) => decision.jobId === job.id && decision.document === undefined)
    || facts.incidents.some((incident) => incident.jobId === job.id && (incident.kind === 'system-question' || incident.kind === 'malformed-ticket'));
}

/** Only a crash counts toward the bound: every other cause resumes, or waits, whatever the count. */
function crashResumesAreSpent(job: Readonly<Job>, limits: LifecycleThresholds): boolean {
  return isCrash(job.interruption ?? UNRECORDED_INTERRUPTION_CAUSE) && job.crashResumes >= limits.CRASH_RESUMES_BEFORE_WAITING;
}

/** The job's interruption cause as a resume reads it: one that recorded none reads as a lost child. */
function interruptionCauseOf(job: Readonly<Job>): InterruptionCause {
  return job.interruption ?? UNRECORDED_INTERRUPTION_CAUSE;
}

/** The resume policy of the job's interruption; a crash whose resumes reached the bound waits for User's resume. */
function resumePolicyOf(job: Readonly<Job>, limits: LifecycleThresholds): ResumePolicy {
  if (crashResumesAreSpent(job, limits)) return 'waits-for-instruction';
  return RESUME_POLICY_OF_CAUSE[job.interruption ?? UNRECORDED_INTERRUPTION_CAUSE];
}

/**
 * User's resume of the job, or an answer to a question it asked, logged after its newest interruption or lost line: an instruction never
 * outlives what it answered, so a later interruption or lost line waits again. Read from the log alone, in log order.
 */
function resumeIsInstructed(job: Readonly<Job>, logRecords: readonly LogRecord[]): boolean {
  const answeredRequestIds = new Set(job.answeredRequestIds);
  let instructed = false;
  for (const record of logRecords) {
    if ((record.kind === 'job-interrupted' || record.kind === 'job-line-lost') && record.jobId === job.id) instructed = false;
    if (record.kind === 'job-resume-instructed' && record.jobId === job.id) instructed = true;
    if (record.kind === 'decision-answered' && record.fields.requestId !== undefined && answeredRequestIds.has(record.fields.requestId)) instructed = true;
  }
  return instructed;
}

/**
 * The job's install or gate line a start found lost waits for User's resume, which runs the line again: only while the lost line is the
 * job's newest interruption or lost line, so a lost line already resumed never comes back with a later interruption.
 */
function lostLineAwaitsResume(job: Readonly<Job>, logRecords: readonly LogRecord[]): boolean {
  let lostLineIsNewest = false;
  for (const record of logRecords) {
    if (record.kind === 'job-interrupted' && record.jobId === job.id) lostLineIsNewest = false;
    if (record.kind === 'job-line-lost' && record.jobId === job.id) lostLineIsNewest = true;
  }
  return lostLineIsNewest && !resumeIsInstructed(job, logRecords);
}

/** A resume under the job's policy: one that waits needs an instruction first, and every resume obeys its holds, an instructed one too. */
function resumeStepsOf(job: Readonly<Job>, facts: PlaybookFacts, limits: LifecycleThresholds, resumeIsHeld: boolean): PlaybookStep[] {
  const policy = resumePolicyOf(job, limits);
  if (policy === 'never-resumes') return [];
  const instructed = resumeIsInstructed(job, facts.logRecords);
  if (policy === 'waits-for-instruction' && !instructed) return [];
  return resumeIsHeld ? [] : [{ kind: 'resume-job', jobId: job.id, instructed }];
}

/** An Assistant interrupted by its own outage or lease end waits for User's resume, and is replaced once it came; any other is replaced at once. */
function assistantWaitsForInstruction(job: Readonly<Job>, logRecords: readonly LogRecord[]): boolean {
  const cause = job.interruption ?? UNRECORDED_INTERRUPTION_CAUSE;
  if (FORGE_ENDING_INTERRUPTION_CAUSES.includes(cause)) return false;
  return RESUME_POLICY_OF_CAUSE[cause] === 'waits-for-instruction' && !resumeIsInstructed(job, logRecords);
}

/**
 * What an interrupted job, or one whose lost line waits, waits for before it runs again, as the passes read it: User's resume, the answer
 * to its question, the decision that names its failure, nothing, or never. A hold that clears by itself, such as a usage limit, is no wait.
 */
function resumeWaitOf(job: Readonly<Job>, facts: Pick<PlaybookFacts, 'decisions' | 'incidents' | 'logRecords'>, limits: LifecycleThresholds): ResumeWait {
  if (job.state !== 'interrupted') return lostLineAwaitsResume(job, facts.logRecords) ? 'instruction' : 'nothing';
  const policy = resumePolicyOf(job, limits);
  if (policy === 'never-resumes') return 'never';
  if (policy === 'resumes-once-decision-answered') return 'decision';
  if (REPLACED_SESSION_JOB_KINDS.includes(job.kind)) return assistantWaitsForInstruction(job, facts.logRecords) ? 'instruction' : 'nothing';
  if (jobAwaitsAnAnswer(job, facts)) return 'answer';
  return policy === 'waits-for-instruction' && !resumeIsInstructed(job, facts.logRecords) ? 'instruction' : 'nothing';
}

/**
 * An intake conversation survives a reboot: an interrupted product owner follows its cause's policy and resumes by id once any question it
 * asked is answered. Past the crash bound it is never resumed by itself: with a question open it waits `awaiting-answer` with no process,
 * otherwise it waits for User's resume.
 */
function productOwnerStepsOf(job: Readonly<Job>, facts: PlaybookFacts, limits: LifecycleLimits, resumesAreHeld: boolean): PlaybookStep[] {
  const awaitsAnAnswer = jobAwaitsAnAnswer(job, facts);
  if (job.state === 'awaiting-answer') return awaitsAnAnswer ? [] : [{ kind: 'refresh-intake', jobId: job.id }];
  if (crashResumesAreSpent(job, limits) && awaitsAnAnswer) return [{ kind: 'await-answer', jobId: job.id }];
  return resumeStepsOf(job, facts, limits, resumesAreHeld || awaitsAnAnswer);
}

/** User's answers, in question order, to the newest `waiver` decision opened on the job's ticket since it launched; `null` while unanswered. */
function waiverAnswersOf(job: Readonly<Job>, logRecords: readonly LogRecord[]): string[] | null {
  const ticketId = job.ticketIds[0] ?? '';
  let launched = false;
  let waiverDecisionId: string | null = null;
  let answers: string[] | null = null;
  for (const record of logRecords) {
    if (record.kind === 'job-launched' && record.jobId === job.id) launched = true;
    if (!launched) continue;
    if (record.kind === 'decision-opened' && record.fields.kind === 'waiver' && record.fields.ticketIds.includes(ticketId)) {
      waiverDecisionId = record.decisionId;
      answers = null;
    }
    if (record.kind === 'decision-answered' && record.decisionId === waiverDecisionId) answers = Object.values(record.fields.answer);
  }
  return answers;
}

/**
 * A review waits `awaiting-answer` only on its waiver: once User answered it, from any surface, the next pass acts on the answer.
 * A grant writes the ticket's record, so the answer waits while that record cannot be used.
 */
function waiverAnswerStepsOf(facts: PlaybookFacts): PlaybookStep[] {
  const recordHeldTicketIds = facts.recordHeldTicketIds ?? [];
  return facts.jobs
    .filter((job) => job.kind === 'review' && job.state === 'awaiting-answer')
    .filter((job) => !job.ticketIds.some((ticketId) => recordHeldTicketIds.includes(ticketId)))
    .flatMap((job): PlaybookStep[] => {
      const answers = waiverAnswersOf(job, facts.logRecords);
      return answers === null ? [] : [{ kind: 'act-on-waiver-answer', jobId: job.id, answers }];
    });
}

/**
 * A red handoff resumes the same session while its cycle has resumes left; the next red ends it and parks its ticket for User. A red that
 * allows none is of a gate step that halts for User.
 */
function redHandoffStepsOf(job: Readonly<Job>, facts: IndexedPlaybookFacts, limits: LifecycleLimits, resumesAreHeld: boolean): PlaybookStep[] {
  const ticketId = job.ticketIds[0];
  const resumesAllowed = facts.observations.redResumesAllowedByJobId?.get(job.id) ?? limits.RED_HANDOFF_RESUMES_BEFORE_PARKING;
  if (redHandoffResumesOf(job, facts) >= resumesAllowed && ticketId !== undefined && TICKET_WORK_JOB_KINDS.includes(job.kind)) {
    return [{
      kind: 'park', ticketId, cause: resumesAllowed === 0 ? 'gate-halts-for-you' : 'red-resumes-spent', jobId: job.id
    }];
  }
  return resumeStepsOf(job, facts, limits, resumesAreHeld || jobResumeIsHeld(job, facts) || jobAwaitsAnAnswer(job, facts));
}

interface ResumeHolds {
  resumesAreHeld:              boolean;
  pipelineAgentResumesAreHeld: boolean;
}

/** A child tree that refused the forced stop may still run: nothing resumes or replaces its job beside it. */
function crashBoundStepsOf(facts: IndexedPlaybookFacts, limits: LifecycleLimits, holds: ResumeHolds): PlaybookStep[] {
  const { resumesAreHeld } = holds;
  const settledJobs = facts.jobs.filter((job) => job.state !== 'interrupted' || job.interruption !== FORCED_STOP_REFUSED_INTERRUPTION);
  const productOwnerSteps = settledJobs
    .filter((job) => job.kind === 'product-owner' && (job.state === 'interrupted' || job.state === 'awaiting-answer'))
    .flatMap((job) => productOwnerStepsOf(job, facts, limits, resumesAreHeld));
  return [...productOwnerSteps, ...settledJobs.filter((job) => job.state === 'interrupted' && job.kind !== 'product-owner').flatMap((job): PlaybookStep[] => {
    if (job.interruption === HANDOFF_RED_INTERRUPTION) return redHandoffStepsOf(job, facts, limits, resumesAreHeld);
    if (REPLACED_SESSION_JOB_KINDS.includes(job.kind)) {
      return assistantWaitsForInstruction(job, facts.logRecords) ? [] : [{ kind: 'replace-job', jobId: job.id }];
    }
    if (job.kind === 'pipeline-agent') return resumeStepsOf(job, facts, limits, holds.pipelineAgentResumesAreHeld);
    return resumeStepsOf(job, facts, limits, resumesAreHeld || jobResumeIsHeld(job, facts) || jobAwaitsAnAnswer(job, facts));
  })];
}

/**
 * A session a review sent back past its cycle's resumes is never resumed again: the review that did not hold is one past the last. The
 * builder's, when its branch could not be brought up to the target; else the reviewer's own, fixing its findings in the same round.
 */
function reviewResumesAreSpent(ticket: PlaybookTicket, facts: IndexedPlaybookFacts, limits: LifecycleLimits): boolean {
  const cycle: HandoffCycle | null = ticket.status === 'in-progress' && builderReturnsFromReview(ticket.id, facts)
    ? { kind: 'build', ticketIds: [ticket.id], attempt: lastBuildAttemptOf(ticket.id, facts) }
    : ticket.status === 'in-review' && reviewerFixesItsReview(ticket.id, facts)
      ? { kind: 'review', ticketIds: [ticket.id], attempt: nextReviewRoundOf(ticket.id, facts) }
      : null;
  return cycle !== null && handoffCycleResumesWith(cycle, facts.logRecords, facts.launchesByJobId) > limits.RED_HANDOFF_RESUMES_BEFORE_PARKING;
}

function parkStepsOf(facts: IndexedPlaybookFacts, limits: LifecycleLimits): PlaybookStep[] {
  return facts.tickets
    .filter((ticket) => ticket.hold === undefined && ticket.waitsAt === undefined && (ticket.status === 'in-progress' || ticket.status === 'in-review'))
    .filter((ticket) => !ticketHasAJob(ticket.id, facts))
    .flatMap((ticket): PlaybookStep[] => {
      if (FailedPassUtil.failedPassesOf(ticket.id, facts.logRecords) >= limits.FAILED_PASSES_BEFORE_PARKING) return [{ kind: 'park', ticketId: ticket.id, cause: 'failed-passes' }];
      return reviewResumesAreSpent(ticket, facts, limits) ? [{ kind: 'park', ticketId: ticket.id, cause: 'red-resumes-spent' }] : [];
    });
}

function jobLostStepsOf(facts: IndexedPlaybookFacts, limits: LifecycleLimits): PlaybookStep[] {
  return facts.tickets
    .filter((ticket) => !ticketHasAnOpenJobLostIncident(ticket.id, facts) && !ticketHasAJob(ticket.id, facts))
    .filter((ticket) => replacedInARowOf(ticket.id, facts) >= limits.REPLACED_JOBS_BEFORE_JOB_LOST)
    .map((ticket) => ({
      kind:     'open-incident',
      incident: {
        kind: 'job-lost', ticketIds: [ticket.id], jobId: null, facts: {}, defaultMove: 'ticket-park'
      },
    }));
}

/** A track-merge ticket is always reviewed; any other is when its version has a review phase. */
function reviewIsSetFor(ticket: PlaybookTicket): boolean {
  return ticket.trackMerge !== undefined || ticket.reviewPhaseIsOn;
}

function candidateOf(ticket: PlaybookTicket, facts: IndexedPlaybookFacts): Candidate | null {
  if (ticket.status !== 'in-review' && ticket.status !== 'in-progress' && ticket.status !== 'committed') return null;
  const { base, target } = lineBranchesOf(ticket, facts.observations);
  if (ticket.status === 'in-review') {
    if (!reviewIsSetFor(ticket)) return null;
    return {
      ticket,
      phase: 'review',
      step:  {
        kind: 'launch-review', ticketId: ticket.id, round: nextReviewRoundOf(ticket.id, facts), target
      }
    };
  }
  const { attempt, carriesOver } = nextBuildOf(ticket, facts);
  if (ticket.status === 'in-progress' && (attempt > 1 || carriesOver)) return {
    ticket,
    phase: 'rebuild',
    step:  {
      kind: 'launch-build', ticketId: ticket.id, attempt, base, target
    }
  };
  if (ticket.status !== 'committed') return null;
  if (TicketDependencyUtil.unsettledDependenciesOf(ticket.dependsOn ?? [], facts.standingById, ticket.line).length > 0) return null;
  return {
    ticket,
    phase: 'build',
    step:  {
      kind: 'launch-build', ticketId: ticket.id, attempt, base, target
    }
  };
}

function candidateOrder(facts: IndexedPlaybookFacts): (a: Candidate, b: Candidate) => number {
  const readinessOf = (candidate: Candidate): number => facts.readinessPositionByTicketId.get(candidate.ticket.id) ?? UNRECORDED_READINESS_POSITION;
  const rankOf      = (candidate: Candidate): number => PRIORITY_RANK[TicketDefaultsUtil.ticketPriorityOf(candidate.ticket)];
  return (a, b) => (
    rankOf(a) - rankOf(b)
    || WORK_PHASE_RANK[a.phase] - WORK_PHASE_RANK[b.phase]
    || readinessOf(a) - readinessOf(b)
    || Number(a.ticket.id) - Number(b.ticket.id)
  );
}

function freeSlotsOf(facts: PlaybookFacts): number {
  return ConcurrencyUtil.concurrencyOf(facts.jobs, facts.concurrencyLimit).freeSlots;
}

const DOCUMENT_AGENT_KIND: JobKind = 'document-agent';

function documentFactsOf(document: Readonly<EditedDocument> | undefined, standing: DocumentStanding): PlaybookDocumentFacts {
  return {
    hasVersion:   document !== undefined && document.versions.length > 0,
    standing,
    messageWaits: document?.session.messages.some((message) => message.state === 'queued') ?? false,
  };
}

/** The documents of each opened ticket, as `PlaybookFacts.ticketDocuments` holds them. */
function ticketDocumentFactsOf(everyEditedDocuments: readonly Readonly<EditedDocuments>[]): PlaybookTicketDocuments[] {
  return everyEditedDocuments.map((editedDocuments) => {
    const documentOfKind     = (kind: TicketDocumentKind): Readonly<EditedDocument> | undefined => editedDocuments.documents.find((document) => document.kind === kind);
    const standings          = TicketDocumentStandingUtil.standingsOf(editedDocuments);
    const spec               = documentOfKind('spec');
    const approvedSpecNumber = spec === undefined ? null : TicketDocumentVersionUtil.approvedHeadNumberOf(spec);
    return {
      ticketId: editedDocuments.ticketId,
      spec:     documentFactsOf(spec, standings.spec),
      plan:     documentFactsOf(documentOfKind('plan'), standings.plan),
      approvedSpecNumber,
    };
  });
}

/** The agents of a ticket's document launched so far, in launch order, each with the attempt it carried and how it ended. */
function documentAgentLaunchesOf(
  ticketId: string, document: TicketDocumentKind, facts: IndexedPlaybookFacts
): { jobId: string; attempt: number; outcome: LoggedJobOutcome | null }[] {
  const role = DocumentAgentJobUtil.roleOf(document);
  const launches = [...facts.launchesByJobId.entries()]
    .filter(([, launch]) => launch.kind === DOCUMENT_AGENT_KIND && launch.role === role && launch.ticketIds[0] === ticketId);
  return launches.map(([jobId, launch]) => {
    const ended = facts.logRecords.findLast((record) => record.kind === 'job-ended' && record.jobId === jobId);
    return { jobId, attempt: launch.attempt, outcome: ended?.kind === 'job-ended' ? ended.fields.outcome : null };
  });
}

/**
 * Whether a document's agent starts by itself: the spec's first write, or the plan's first write once the spec is approved. Each starts once
 * per spec version a plan is written for, and never after its agent failed: only a message User queues starts it then.
 */
function documentAgentIsDue(documents: PlaybookTicketDocuments, document: TicketDocumentKind, facts: IndexedPlaybookFacts): boolean {
  const launches = documentAgentLaunchesOf(documents.ticketId, document, facts);
  if (launches.at(-1)?.outcome === 'failed') return false;
  if (document === 'spec') return !documents.spec.hasVersion && launches.length === 0;
  const { approvedSpecNumber, plan } = documents;
  if (documents.spec.standing !== 'approved' || approvedSpecNumber === null) return false;
  if (launches.some((launch) => launch.attempt === approvedSpecNumber)) return false;
  return !plan.hasVersion;
}

/**
 * A ticket no agent picked up whose document needs its agent: a queued message, or a first write or a newer spec, with no agent working it.
 * A waiting agent is started again only by a message, but for a waiting plan agent given an older spec than the approved one, which a fresh
 * agent replaces once the plan is due for the newer spec. A ticket whose record cannot be used starts no turn: its files cannot be judged.
 */
function documentAgentCandidatesOf(facts: IndexedPlaybookFacts): PlaybookStep[] {
  const documentSteps = (facts.ticketDocuments ?? []).flatMap((documents) => {
    if (!documentAgentMayStartFor(documents.ticketId, facts)) return [];
    return (['spec', 'plan'] as const).flatMap((document): PlaybookStep[] => {
      const agent = DocumentAgentJobUtil.liveAgentOf(facts.jobs, documents.ticketId, document);
      if (agent !== null && agent.state !== 'awaiting-answer') return [];
      const agentHoldsAnOlderSpec = agent !== null && document === 'plan' && documents.approvedSpecNumber !== null && agent.attempt !== documents.approvedSpecNumber;
      const due = documents[document].messageWaits || ((agent === null || agentHoldsAnOlderSpec) && documentAgentIsDue(documents, document, facts));
      return due ? [{ kind: 'launch-document-agent', ticketId: documents.ticketId, document }] : [];
    });
  });
  return [...documentSteps, ...fileAgentCandidatesOf(facts)];
}

/** A document agent's turn starts only for a ticket no agent picked up, waiting at no hook point, whose record can be used. */
function documentAgentMayStartFor(ticketId: string, facts: IndexedPlaybookFacts): boolean {
  const status = facts.statusById.get(ticketId);
  if (status === undefined || !TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP.includes(status)) return false;
  return facts.ticketById.get(ticketId)?.waitsAt === undefined && !(facts.recordHeldTicketIds ?? []).includes(ticketId);
}

/**
 * A message queued in the session of a file that is no spec or plan starts its agent's turn: a fresh one, or the one waiting for it. The
 * facts hold only a file at its step, which a hook's file is also while its ticket waits at the hook's point, picked up or not.
 */
function fileAgentCandidatesOf(facts: IndexedPlaybookFacts): PlaybookStep[] {
  return (facts.fileAgentMessages ?? []).flatMap(({ ticketId, agent }): PlaybookStep[] => {
    if ((facts.recordHeldTicketIds ?? []).includes(ticketId)) return [];
    const live = DocumentAgentJobUtil.liveAgentOfFile(facts.jobs, ticketId, agent.fileName, null);
    if (live !== null && live.state !== 'awaiting-answer') return [];
    return [{
      kind: 'launch-document-agent', ticketId, document: null, agent: { fileName: agent.fileName, role: agent.role }
    }];
  });
}

/**
 * A document agent's turn is first in line, before any build: it takes the free slots first, and past them it waits. Then the board's free
 * slots left bound the launches; of all of them, the ones past the machine's free slots wait as `await-machine-slot`.
 */
function launchStepsOf(facts: IndexedPlaybookFacts, ticketIdsSettledThisPass: ReadonlySet<string>): PlaybookStep[] {
  const freeSlots     = freeSlotsOf(facts);
  const documentSteps = documentAgentCandidatesOf(facts).slice(0, freeSlots);
  const candidates = facts.tickets
    .filter((ticket) => !ticketIdsSettledThisPass.has(ticket.id) && !ticketHasAJob(ticket.id, facts) && !ticketIsHeld(ticket, facts))
    .flatMap((ticket) => candidateOf(ticket, facts) ?? [])
    .sort(candidateOrder(facts));
  const launchable = candidates.slice(0, freeSlots - documentSteps.length);
  const steps = [...documentSteps, ...launchable.map((candidate) => candidate.step)];
  const machineSlotsFree = facts.observations.machineAgentSlotsFree ?? steps.length;
  return steps.map((step, index): PlaybookStep => {
    if (index < machineSlotsFree) return step;
    return { kind: 'await-machine-slot', ticketId: step.kind === 'launch-document-agent' ? step.ticketId : ticketIdOfLaunch(step) };
  });
}

function ticketIdOfLaunch(step: PlaybookStep): string {
  return step.kind === 'launch-build' || step.kind === 'launch-review' ? step.ticketId : '';
}


function turnIsClosed(incident: Readonly<Incident>, facts: PlaybookFacts): boolean {
  const turn = incident.deliveredInTurn;
  if (turn === null) return false;
  if (!facts.jobs.some((job) => job.id === turn.jobId)) return true;
  return facts.observations.closedDeliveryTurns.some((closed) => closed.jobId === turn.jobId && closed.chatSequence === turn.chatSequence);
}

function turnSpentItsBudget(incident: Readonly<Incident>, facts: PlaybookFacts): boolean {
  const turn = incident.deliveredInTurn;
  return turn !== null && facts.observations.budgetSpentDeliveryTurns.some((spent) => spent.jobId === turn.jobId && spent.chatSequence === turn.chatSequence);
}

/** An incident a live Assistant was handed in a turn that has not closed: switching the Assistant off lets that turn finish. */
function incidentIsInAnOpenTurn(incident: Readonly<Incident>, facts: PlaybookFacts): boolean {
  return incident.deliveredInTurn !== null && !turnIsClosed(incident, facts);
}

/**
 * A delivered incident defaults when its turn closes. While no Assistant can come up, every one defaults. While the Assistant is off, every
 * one defaults but those of a turn still open, which wait for its end or its call budget.
 */
function incidentDefaultStepsOf(facts: PlaybookFacts, noAssistantCanComeUp: boolean): PlaybookStep[] {
  return facts.incidents.flatMap((incident): PlaybookStep[] => {
    if (!facts.assistantIsOn && !incidentIsInAnOpenTurn(incident, facts)) return [{ kind: 'default-incident', incidentId: incident.id, cause: 'assistant-off' }];
    if (!facts.assistantIsOn) return turnSpentItsBudget(incident, facts) ? [{ kind: 'default-incident', incidentId: incident.id, cause: 'turn-budget' }] : [];
    if (noAssistantCanComeUp) return [{ kind: 'default-incident', incidentId: incident.id, cause: 'no-assistant' }];
    if (turnIsClosed(incident, facts)) return [{ kind: 'default-incident', incidentId: incident.id, cause: 'turn-closed' }];
    if (turnSpentItsBudget(incident, facts)) return [{ kind: 'default-incident', incidentId: incident.id, cause: 'turn-budget' }];
    return [];
  });
}

/**
 * A `pipeline-proposal` decision an earlier release opened cannot be answered: the one-shot proposal it accepted retired. It is withdrawn at
 * the next pass, and the pipeline is set up through the setup record instead.
 */
function retiredDecisionStepsOf(facts: PlaybookFacts): PlaybookStep[] {
  return facts.decisions
    .filter((decision) => decision.kind === 'pipeline-proposal')
    .map((decision) => ({ kind: 'withdraw-retired-decision', decisionId: decision.id }));
}

/** A decision about the whole board, which names no ticket and no job. */
function boardDecisionStepOf(kind: Decision['kind']): PlaybookStep {
  return { kind: 'open-decision', decision: { kind, ticketIds: [], jobId: null } };
}

/**
 * A ticket that waits at a hook point leaves once every hook it entered with has passed, but while a hold of any reason holds it: a held
 * ticket keeps its hook point until it is released, as a parked one does.
 */
function leaveHookPointStepsOf(facts: PlaybookFacts): PlaybookStep[] {
  return facts.tickets
    .filter((ticket) => ticket.waitsAt?.hooksHavePassed === true && ticket.hold === undefined)
    .map((ticket) => ({ kind: 'leave-hook-point', ticketId: ticket.id, how: 'passed' }));
}

/**
 * The hooks of a waiting ticket run in order, each after the one before it passed: the next hook's run launches once it is due, and a
 * blocking no returns the work at most the hook's count, past which the ticket is parked at its hook point. A held ticket starts no run
 * and returns nothing; a no that halts for User, and a run that could not run, wait for User's run again or move past.
 */
function hookRunStepsOf(facts: PlaybookFacts, newWorkIsHeld: boolean): PlaybookStep[] {
  return facts.tickets.flatMap((ticket): PlaybookStep[] => {
    const { waitsAt } = ticket;
    const nextHook = waitsAt?.nextHook;
    if (waitsAt === undefined || nextHook === undefined || ticketHasAHold(ticket, facts)) return [];
    const { standing } = nextHook;
    if (standing.standing === 'due') return newWorkIsHeld ? [] : [{ kind: 'launch-hook-run', ticketId: ticket.id, hookId: nextHook.hookId }];
    if (standing.standing !== 'said-no' || !HookRunUtil.noReturnsTheWorkAt(waitsAt.hookPoint, nextHook.whenItSaysNo)) return [];
    const count = nextHook.whenItSaysNo.kind === 'returns-the-work' ? nextHook.whenItSaysNo.atMostTimes : 0;
    if (nextHook.returnsSoFar >= count) return [{ kind: 'park', ticketId: ticket.id, cause: 'hook-returns-spent' }];
    return [{ kind: 'return-hook-work', ticketId: ticket.id, hookId: nextHook.hookId }];
  });
}

/**
 * A ticket at Approve the code starts its review once the branch is not behind, or once its bring-up ended; a bring-up User asked for
 * launches unless new work is held, and never for a held ticket. A ticket whose record is held is passed over by both, and keeps its place.
 */
function codeApprovalStepsOf(facts: PlaybookFacts, newWorkIsHeld: boolean): PlaybookStep[] {
  return facts.tickets.flatMap((ticket): PlaybookStep[] => {
    const { codeApproval } = ticket;
    if (codeApproval === undefined || (facts.recordHeldTicketIds ?? []).includes(ticket.id)) return [];
    if (codeApproval.reviewToStart !== null && codeApproval.branchCommit !== null) {
      return [{
        kind: 'start-code-review', ticketId: ticket.id, how: codeApproval.reviewToStart, commit: codeApproval.branchCommit, commitsBehind: codeApproval.commitsBehind
      }];
    }
    return codeApproval.bringUpIsAsked && !newWorkIsHeld && !ticketHasAHold(ticket, facts) ? [{ kind: 'launch-bring-up', ticketId: ticket.id }] : [];
  });
}

function ticketIdsOfStep(step: PlaybookStep): readonly string[] {
  if (step.kind === 'park') return [step.ticketId];
  return step.kind === 'open-incident' ? step.incident.ticketIds : [];
}

function nextStepsOf(playbookFacts: PlaybookFacts, limits: LifecycleLimits): PlaybookStep[] {
  const facts                   = indexedFactsOf(playbookFacts);
  const outageNow               = facts.hephaestusState !== 'paused' && outageIsDueWith(facts.logRecords, facts.launchesByJobId, limits);
  const versionOrUsageHolds     = usageLimitHolds(limits) || facts.observations.installVersionChanged;
  // A refused API key or sign-in refuses every session alike, so nothing starts until User answers the decision naming it.
  const authenticationHolds     = openDecisionOfKind(facts, 'api-authentication-failed') || openDecisionOfKind(facts, 'agent-sign-in-failed');
  // An Assistant stopped at its budget would only spend the next one: no Assistant boots until User answers.
  const assistantBudgetHolds    = facts.decisions.some((decision) => decision.kind === 'budget-reached' && decision.ticketIds.length === 0);
  const outageHolds             = outageNow || openDecisionOfKind(facts, 'outage') || authenticationHolds;
  const resumesAreHeld          = versionOrUsageHolds || !facts.pipelineIsSet || outageHolds;
  const newWorkIsHeld           = resumesAreHeld || facts.hephaestusState === 'paused';
  const bootsKeepFailing        = failedAssistantBootsOf(facts) >= limits.FAILED_ASSISTANT_BOOTS_BEFORE_DEFAULTING;
  const noAssistantCanComeUp = usageLimitHolds(limits) || authenticationHolds || assistantBudgetHolds || (bootsKeepFailing && !facts.observations.assistantHasAnswered);
  const assistantMayBoot     = !usageLimitHolds(limits) && !authenticationHolds && !assistantBudgetHolds && (!bootsKeepFailing || facts.observations.assistantBootRetryDue);
  const assistantIsLive      = facts.jobs.some((job) => job.kind === 'assistant');

  const steps: PlaybookStep[] = [];
  if (outageNow) steps.push({ kind: 'pause-hephaestus', cause: 'outage' }, boardDecisionStepOf('outage'));
  if (!facts.pipelineIsSet && !openDecisionOfKind(facts, 'checks-not-set')) steps.push(boardDecisionStepOf('checks-not-set'));
  steps.push(...retiredDecisionStepsOf(facts));
  // The pipeline agent sets the pipeline up, so neither the missing pipeline nor the pause holds its resume.
  steps.push(...crashBoundStepsOf(facts, limits, { resumesAreHeld, pipelineAgentResumesAreHeld: versionOrUsageHolds || outageHolds }));
  steps.push(...waiverAnswerStepsOf(facts));
  if (!assistantIsLive && facts.assistantIsOn && assistantMayBoot && !facts.observations.installVersionChanged) steps.push({ kind: 'boot-assistant' });
  const parkSteps    = parkStepsOf(facts, limits);
  const jobLostSteps = jobLostStepsOf(facts, limits);
  steps.push(...parkSteps, ...jobLostSteps, ...leaveHookPointStepsOf(facts), ...hookRunStepsOf(facts, newWorkIsHeld), ...codeApprovalStepsOf(facts, newWorkIsHeld));
  const ticketIdsSettledThisPass = new Set([...parkSteps, ...jobLostSteps].flatMap(ticketIdsOfStep));
  // Without a review phase the Airlocks queue a ticket in review once its branch HEAD's tree is gated green, so no step queues one.
  if (!newWorkIsHeld) steps.push(...launchStepsOf(facts, ticketIdsSettledThisPass));
  steps.push(...incidentDefaultStepsOf(facts, noAssistantCanComeUp));
  return steps;
}

/** The attempt and round a `launch-build` or `launch-review` on each ticket would carry now, read from the log as a pass reads it. */
function nextLaunchNumbersOf(tickets: readonly Pick<PlaybookTicket, 'id' | 'status'>[], logRecords: readonly LogRecord[]): ReadonlyMap<string, NextLaunchNumbers> {
  const facts: IndexedLog = { logRecords, launchesByJobId: jobLaunchesByJobIdOf(logRecords) };
  return new Map(tickets.map((ticket) => [ticket.id, { buildAttempt: nextBuildOf(ticket, facts).attempt, reviewRound: nextReviewRoundOf(ticket.id, facts) }]));
}

export const Playbook = {
  nextStepsOf,
  ticketDocumentFactsOf,
  resumePolicyOf,
  interruptionCauseOf,
  resumeWaitOf,
  resumeIsInstructed,
  lostLineAwaitsResume,
  assistantWaitsForInstruction,
  outageIsDue,
  handoffCycleResumesOf,
  nextLaunchNumbersOf,
  nextReviewRoundByHandOf,
} as const;
