/** The setup record's closed vocabularies, its id prefixes and its bounds, shared by the Board's moves and the stored file's read. */
import type { PipelineBilling } from '../@types/Pipeline.ts';
import type {
  ApplyRequestReason,
  ApplyRequestState,
  CheckedGateVerdict,
  GateCandidacy,
  LoggedSetupMode,
  LoggedSetupStep,
  PipelineCheckState,
  PipelineSetupStep,
  PipelineSetupStepState,
  ResearchFindingTopic,
  SetupContinueHoldKind,
  SetupQuestionStep,
  SetupQuestionSubjectKind
} from '../@types/PipelineSetup.ts';

/** The steps in the order the setup walks them. */
export const PIPELINE_SETUP_STEPS = ['billing', 'research', 'constitution', 'pipeline', 'apply'] as const satisfies readonly PipelineSetupStep[];

/** Every step a log record may name, the retired ones of earlier releases included, so an older log stays readable. */
export const LOGGED_SETUP_STEPS = ['agent', 'billing', 'research', 'constitution', 'design', 'pipeline', 'apply'] as const satisfies readonly LoggedSetupStep[];

/** Every mode a setup's opening logged, the retired ones of earlier releases included; a new opening logs `setup`. */
export const LOGGED_SETUP_MODES = ['setup', 'update', 'advise'] as const satisfies readonly LoggedSetupMode[];

export const PIPELINE_SETUP_STEP_STATES = ['not-started', 'in-progress', 'done', 'needs-recheck'] as const satisfies readonly PipelineSetupStepState[];

export const PIPELINE_BILLING_MODES = ['subscription', 'api'] as const satisfies readonly PipelineBilling['mode'][];

export const RESEARCH_FINDING_TOPICS = ['stack', 'scripts', 'conventions', 'continuous-integration', 'note'] as const satisfies readonly ResearchFindingTopic[];

export const GATE_CANDIDACIES = ['gate', 'not-a-gate', 'unsure'] as const satisfies readonly GateCandidacy[];

export const SETUP_QUESTION_STEPS = ['research', 'constitution', 'pipeline'] as const satisfies readonly SetupQuestionStep[];

export const SETUP_QUESTION_SUBJECT_KINDS = ['node', 'gate', 'rule', 'finding'] as const satisfies readonly SetupQuestionSubjectKind[];

export const APPLY_REQUEST_STATES = ['committing', 'held', 'refused'] as const satisfies readonly ApplyRequestState[];

export const APPLY_REQUEST_REASONS = [
  'interrupted',
  'not-on-target-branch',
  'dirty-checkout',
  'target-file-held',
  'git-failed',
  'constitution-commit-unsigned',
  'constitution-commit-unexpected-paths',
  'constitution-moved',
  'board-document-on-main',
  'pipeline-moved',
] as const satisfies readonly ApplyRequestReason[];

/** A request held for this reason waits for User's `resume --all`; no sweep commits it again by itself. */
export const INTERRUPTED_APPLY_REASON = 'interrupted' satisfies ApplyRequestReason;

/** While a request is in these states, the revision being committed must not change, so every other move refuses. */
export const PENDING_APPLY_REQUEST_STATES = ['committing', 'held'] as const satisfies readonly ApplyRequestState[];

export const PIPELINE_CHECK_STATES = ['queued', 'running', 'checked', 'cannot-run', 'stopped'] as const satisfies readonly PipelineCheckState[];

/** While a check is in these states, a second request refuses `pipeline-check-running`. */
export const UNFINISHED_PIPELINE_CHECK_STATES = ['queued', 'running'] as const satisfies readonly PipelineCheckState[];

export const CHECKED_GATE_VERDICTS = ['green', 'red', 'cannot-run', 'disagreeing'] as const satisfies readonly CheckedGateVerdict[];

/** The stored reason of a check whose run found no gate the draft touches any more. */
export const NO_TOUCHED_GATE_REASON = 'no-touched-gate';

/** The most of a gate's or the prepare steps' output a check stores, in characters, kept from the end. */
export const CHECK_OUTPUT_LIMIT_CHARACTERS = 4_000;

/** The number the first setup a tracker opens takes, `S1`: the lowest `nextSetupId` a progress file may store. */
export const FIRST_SETUP_NUMBER = 1;

/** The number a record's first finding and question take: `F1`, `Q1`. */
export const FIRST_SETUP_ITEM_NUMBER = 1;

export const SETUP_ID_PREFIX = 'S';

export const FINDING_ID_PREFIX = 'F';

export const SETUP_QUESTION_ID_PREFIX = 'Q';

/** A setup question's options are lettered in the order given: two to four of them, and no Other option. */
export const SETUP_QUESTION_OPTION_LETTERS = ['a', 'b', 'c', 'd'] as const;

export const MINIMUM_SETUP_QUESTION_OPTIONS = 2;

/** The longest constitution the pipeline agent or User may store, in characters. */
export const CONSTITUTION_LIMIT_CHARACTERS = 20_000;

export const SETUP_CONTINUE_HOLD_KINDS = [
  'agent-not-started',
  'agent-reading',
  'agent-writing',
  'agent-proposing',
  'questions-open',
  'agent-stopped',
  'no-agent-program',
  'billing-not-chosen',
  'api-key-not-set',
  'cap-invalid',
] as const satisfies readonly SetupContinueHoldKind[];

/** The hold of a step whose agent is still at its work, by the work the step asks of it. */
export const WORKING_HOLD_OF_STEP = Object.freeze({
  research:     'agent-reading',
  constitution: 'agent-writing',
  pipeline:     'agent-proposing',
} as const satisfies Record<SetupQuestionStep, SetupContinueHoldKind>);
