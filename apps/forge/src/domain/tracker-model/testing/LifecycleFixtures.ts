/** Synthetic facts, jobs and log records for the Playbook's specs, every value a test does not name set to the quiet default. */
import type {
  InterruptionCause,
  Job,
  JobKind,
  JobOutcome
} from '../@types/Job.ts';
import type { LifecycleLimits }                    from '../@types/LifecycleLimits.ts';
import type { LogRecord }                          from '../@types/LogRecord.ts';
import type { PlaybookObservations, PlaybookStep } from '../@types/PlaybookStep.ts';
import type { TicketStatus }                       from '../@types/Ticket.ts';
import type { PlaybookFacts, PlaybookTicket }      from '../Playbook.ts';

export const FIXTURE_AT = '2026-10-28T10:00:00+01:00';

export const FIXTURE_OBSERVATIONS: PlaybookObservations = {
  mainLine:                     'main',
  trackBranchPrefix:            'track-',
  installVersionChanged:        false,
  ticketIdsTouchingAgentConfig: [],
  closedDeliveryTurns:          [],
  budgetSpentDeliveryTurns:     [],
  assistantHasAnswered:         false,
  assistantBootRetryDue:        false,
};

/** The values `src/shared/constants/LifecycleLimits.ts` passes in, which the tracker model may not import. */
export const FIXTURE_LIMITS: LifecycleLimits = {
  FAILED_PASSES_BEFORE_PARKING:             2,
  CONSECUTIVE_DEAD_AGENTS_BEFORE_STOPPING:  2,
  ROUND_GRANTED_ON_REWORK_ALONE:            2,
  FINDINGS_SHRINK_FACTOR_PER_ROUND:         2,
  REWORK_ROUND_THRESHOLD_LINES:             750,
  CRASH_RESUMES_BEFORE_WAITING:             2,
  RED_HANDOFF_RESUMES_BEFORE_PARKING:       2,
  REPLACED_JOBS_BEFORE_JOB_LOST:            2,
  FAILED_ASSISTANT_BOOTS_BEFORE_DEFAULTING: 2,
  now:                                      FIXTURE_AT,
  usageResetsAt:                            null,
};

export function jobFixture(overrides: Partial<Job> & Pick<Job, 'id'>): Job {
  return {
    kind:               'build',
    role:               'builder',
    ticketIds:          [],
    parentJobId:        null,
    attempt:            1,
    target:             'main',
    state:              'running',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
    ...overrides,
  };
}

/** The live Assistant every fact set starts with, so a spec sees no `boot-assistant` it did not ask for. */
export const LIVE_ASSISTANT = jobFixture({
  id: 'J900', kind: 'assistant', role: 'assistant', target: null
});

export function ticketOf(id: string, status: TicketStatus, overrides: Partial<PlaybookTicket> = {}): PlaybookTicket {
  return {
    id, status, line: { kind: 'main-line' }, ...overrides
  };
}

export function factsWith(overrides: Partial<PlaybookFacts> = {}): PlaybookFacts {
  return {
    tickets:                     [],
    jobs:                        [LIVE_ASSISTANT],
    decisions:                   [],
    incidents:                   [],
    logRecords:                  [],
    readinessPositionByTicketId: new Map(),
    concurrencyLimit:            3,
    hephaestusState:             'running',
    pipelineIsSet:               true,
    assistantIsOn:               true,
    reviewIsSet:                 true,
    pipelineHasEntities:         false,
    entitiesWithReview:          [],
    concurrencyByEntity:         {},
    observations:                FIXTURE_OBSERVATIONS,
    ...overrides,
  };
}

/** A board whose Assistant is off, as a new board is, with none live unless the overrides keep one that still winds down. */
export function factsWithTheAssistantOff(overrides: Partial<PlaybookFacts> = {}): PlaybookFacts {
  return factsWith({ jobs: [], assistantIsOn: false, ...overrides });
}

/** A live Assistant asked to wind down because the board switched it off. */
export const WINDING_DOWN_ASSISTANT = jobFixture({
  id: 'J900', kind: 'assistant', role: 'assistant', target: null, stopRequest: 'wind-down'
});

export function launchedRecord(jobId: string, kind: JobKind, ticketIds: readonly string[], attempt: number = 1): LogRecord {
  return {
    kind:   'job-launched',
    jobId,
    fields: {
      kind, role: null, ticketIds, attempt, target: 'main', parentJobId: null,
    },
    at: FIXTURE_AT,
  };
}

/** A launch on a forge with entities: the job runs `stage` of its ticket in `entity`. */
export function stagedLaunchedRecord(jobId: string, kind: JobKind, ticketId: string, entity: string, stage: number, attempt: number = 1): LogRecord {
  const launched = launchedRecord(jobId, kind, [ticketId], attempt);
  return launched.kind === 'job-launched' ? { ...launched, fields: { ...launched.fields, entity, stage } } : launched;
}

export function endedRecord(jobId: string, outcome: JobOutcome): LogRecord {
  return {
    kind: 'job-ended', jobId, fields: { outcome, deniedPermissions: [] }, at: FIXTURE_AT,
  };
}

export function interruptedRecord(jobId: string, cause: InterruptionCause): LogRecord {
  return {
    kind: 'job-interrupted', jobId, fields: { cause, childInstance: 1 }, at: FIXTURE_AT,
  };
}

export function resumeInstructedRecord(jobId: string): LogRecord {
  return {
    kind: 'job-resume-instructed', jobId, fields: { childInstance: 1 }, at: FIXTURE_AT,
  };
}

export function ticketRecord(kind: 'ticket-started' | 'ticket-finished' | 'ticket-unheld' | 'ticket-committed', ticketId: string): LogRecord {
  return {
    kind, ticketId, fields: {}, at: FIXTURE_AT,
  };
}

/** A job of `kind` on the ticket that was launched and ended with `outcome`. */
export function finishedJobRecords(jobId: string, kind: JobKind, ticketId: string, outcome: JobOutcome, attempt: number = 1): LogRecord[] {
  return [launchedRecord(jobId, kind, [ticketId], attempt), endedRecord(jobId, outcome)];
}

export function launchedTicketIdsOf(steps: readonly PlaybookStep[]): string[] {
  return steps.flatMap((step) => (step.kind === 'launch-build' || step.kind === 'launch-review' ? [step.ticketId] : []));
}

export function stepKindsOf(steps: readonly PlaybookStep[]): string[] {
  return steps.map((step) => step.kind);
}
