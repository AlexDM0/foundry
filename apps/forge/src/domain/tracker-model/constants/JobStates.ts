import type {
  GateOutcome,
  InterruptionCause,
  JobKind,
  JobOutcome,
  JobRole,
  JobState,
  RetiredJobKind,
  RetiredJobOutcome,
  JobNotLaunchedCause,
  JobStopMode,
  LandingKind,
  LostLineKind,
  HephaestusStopReason,
  AirlockPhase,
  PipelineStepEnding,
  PipelineStepKind,
  StartKind,
  StartOrigin
} from '../@types/Job.ts';

export const JOB_KINDS = [
  'build',
  'review',
  'merge',
  'merge-agent',
  'constitution-commit',
  'assistant',
  'product-owner',
  'pipeline-agent',
  'document-agent',
  'agent-hook',
  'script-hook',
  'bring-up',
] as const satisfies readonly JobKind[];

/** Kinds a `log.jsonl` from before tracks holds: read, never launched, never reopened. */
export const RETIRED_JOB_KINDS = ['refresh'] as const satisfies readonly RetiredJobKind[];

export const JOB_ROLES = [
  'builder',
  'reviewer',
  're-reviewer',
  'conflict-re-reviewer',
  'assistant',
  'product-owner',
  'pipeline-agent',
  'spec-agent',
  'plan-agent',
  'ticket-writer',
  'editing-agent',
  'hook-agent',
] as const satisfies readonly JobRole[];

export const JOB_STATES = [
  'launching',
  'preparing',
  'running',
  'waiting-for-answer',
  'interrupted',
  'awaiting-answer',
  'in-customs',
  'gating',
  'merging-main',
  'merging',
  'landing',
  'stopping',
] as const satisfies readonly JobState[];

/** States the contract's list still holds that no job enters: a stored job in one is refused, and no step reads it. */
export const RETIRED_JOB_STATES: readonly JobState[] = ['merging-main'];

/** The states a job enters, the only ones a stored job may be in. */
export const ENTERED_JOB_STATES: readonly JobState[] = JOB_STATES.filter((state) => !RETIRED_JOB_STATES.includes(state));

export const JOB_OUTCOMES = [
  'built',
  'reviewed',
  'round-granted',
  'does-not-hold',
  'resolved',
  'cannot-resolve',
  'landed',
  'integrated',
  'committed',
  'wound-down',
  'failed',
  'blocked',
  'replaced',
  'stopped',
  'closed',
  'said-yes',
  'said-no',
  'could-not-run',
  'brought-up-to-date',
  'bring-up-abandoned',
] as const satisfies readonly JobOutcome[];

/** Outcomes a `log.jsonl` from before tracks holds: read, never written. */
export const RETIRED_JOB_OUTCOMES = ['refreshed'] as const satisfies readonly RetiredJobOutcome[];

export const INTERRUPTION_CAUSES = [
  'talos-lost',
  'agent-crashed',
  'reboot',
  'answer-delivery',
  'usage-limit',
  'handoff-red',
  'forced-stop-refused',
  'authentication-failed',
  'talos-paused',
  'lease-ended',
  'network-outage',
  'forge-stopped',
  'forge-crashed',
] as const satisfies readonly InterruptionCause[];

/** The interruption of a job whose lost child left a child tree that refused the forced stop: never resumed, the stop tried again. */
export const FORCED_STOP_REFUSED_INTERRUPTION = 'forced-stop-refused' satisfies InterruptionCause;

/** The interruption of a handoff whose gate or Customs check went red, which resumes the same session to fix it. */
export const HANDOFF_RED_INTERRUPTION = 'handoff-red' satisfies InterruptionCause;

/** The interruptions a resume counts in `crashResumes`; a reboot, an answer delivery or a usage limit is nobody's crash. */
export const CRASH_INTERRUPTION_CAUSES = ['talos-lost', 'agent-crashed'] as const satisfies readonly InterruptionCause[];

export const AIRLOCK_PHASES = ['merge-in', 'resolving', 're-reviewing', 'gating', 'fixing', 'committing', 'landing'] as const satisfies readonly AirlockPhase[];

export const HEPHAESTUS_STOP_REASONS = ['stopped', 'handed-over'] as const satisfies readonly HephaestusStopReason[];

export const START_KINDS = ['first-start', 'handover', 'stopped-on-purpose', 'machine-went-down', 'crashed'] as const satisfies readonly StartKind[];

export const START_ORIGINS = ['user', 'successor'] as const satisfies readonly StartOrigin[];

export const JOB_STOP_MODES = ['stop', 'wind-down', 'fresh'] as const satisfies readonly JobStopMode[];

export const JOB_NOT_LAUNCHED_CAUSES = [
  'no-agent-chosen',
  'other-vendor',
  'no-machine-program',
  'billing-not-offered',
  'relative-path',
  'inside-forbidden-root',
  'batch-target',
  'not-there',
  'not-executable',
  'no-adapter',
] as const satisfies readonly JobNotLaunchedCause[];

export const LANDING_KINDS = ['landed', 'integrated'] as const satisfies readonly LandingKind[];

export const GATE_OUTCOMES = ['passed', 'failed', 'cannot-run'] as const satisfies readonly GateOutcome[];

export const PIPELINE_STEP_KINDS = ['prepare', 'gate'] as const satisfies readonly PipelineStepKind[];

export const LOST_LINE_KINDS = ['gate', 'install'] as const satisfies readonly LostLineKind[];

export const PIPELINE_STEP_ENDINGS = ['passed', 'failed', 'cannot-run', 'time-bound'] as const satisfies readonly PipelineStepEnding[];

export const JOB_ID_PREFIX = 'J';

/** The number the first job a tracker launches takes, `J1`: the lowest `nextJobId` a progress file may store. */
export const FIRST_JOB_NUMBER = 1;

/** The child instance a job's first launch spawns; a resume spawns the next one. */
export const FIRST_CHILD_INSTANCE = 1;

/**
 * The cause every review whose reviewer had no snapshot of the code ends with: such a reviewer never had the code, so it is never the agent
 * that last had it, and its review that does not hold returns the work to the builder.
 */
export const REVIEWED_WITHOUT_THE_CODE_CAUSE = 'reviewed-without-the-code';
