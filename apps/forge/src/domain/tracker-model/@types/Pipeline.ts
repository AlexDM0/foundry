/**
 * The board's pipeline record: the applied versions of a definition, the one draft and the board settings. Beside it, the shape a setup
 * record's draft keeps, whose gates and steps are also the shape a gate run executes and records.
 */
import type { TicketDocumentKind }      from './EditedDocument.ts';
import type { GatePhase }               from './GatePhase.ts';
import type { HookPointName }           from './HookPoint.ts';
import type { AgentEffort, AgentModel } from './Ticket.ts';
import type { StorageAdapterId }        from './TicketArtifact.ts';

/** The format of a setup record's draft; a draft of any other is refused. */
export const PIPELINE_FORMAT_VERSION = 5;

export interface PipelineStep {
  name: string;
  run:  string;
  /** The folder the step runs in, as a gate's `in` names one; absent runs it in the project's folder. */
  in?:  string;
}

export interface PipelineGate {
  name:       string;
  run:        string;
  /** The shell line that repairs what the gate reports, such as a formatter; absent when the gate has none. */
  fix?:       string;
  /**
   * The folder the gate runs in, relative to the project's folder in the worktree, or to the worktree's root when it leads with `/`;
   * absent runs it in the project's folder.
   */
  in?:        string;
  /** The git pathspec-style patterns of the files that define the gate. */
  definedBy?: string[];
  /** The domains the gate may reach. */
  network?:   string[];
  /** The folders the gate may write besides the worktree and temp, absolute or `~/`. */
  writes?:    string[];
  /** Run by the forge alone, never by an agent in its worktree. */
  forgeOnly?: true;
}

/** The gate names of each phase, in run order. A gate is defined once and may run in several phases. */
export type PipelinePhaseOrders = Record<GatePhase, string[]>;

export type PipelineAgentRole =
  | 'productOwner'
  | 'specAgent'
  | 'planAgent'
  | 'builder'
  | 'reviewer'
  | 'reReviewer'
  | 'conflictReReviewer'
  | 'pipelineAgent'
  | 'assistant';

/** The roles in the order the flow draws their steps. */
export const PIPELINE_AGENT_ROLES: readonly PipelineAgentRole[] = Object.freeze([
  'productOwner', 'specAgent', 'planAgent', 'builder', 'reviewer', 'reReviewer', 'conflictReReviewer', 'pipelineAgent', 'assistant',
]);

export type InstructionEntry =
  | { kind: 'constitution' }
  | { kind: 'default-brief'; role: PipelineAgentRole }
  /** A tracked path, or a path under the data folder. */
  | { kind: 'file'; path: string };

/**
 * Which version of a ticket document a role reads: `always` the approved head; `if-person-approved` the newest version a person approved,
 * only while it was approved on the spec version given; `never` none.
 */
export type DocumentReadingRule = 'always' | 'if-person-approved' | 'never';

export interface AgentStepSettings {
  model?:        AgentModel;
  effort?:       AgentEffort;
  /** Read top to bottom; absent is the role's default list. */
  instructions?: InstructionEntry[];
  /** On the builder and the reviewer only; absent is the role's default (`DEFAULT_DOCUMENTS_OF_ROLE`). */
  documents?:    Partial<Record<TicketDocumentKind, DocumentReadingRule>>;
}

/** Present means on: a re-review runs when the fixes change more than `thresholdLines` lines. */
export interface ConditionalReReview {
  thresholdLines: number;
}

export interface PipelineReview {
  name:      string;
  reReview?: ConditionalReReview;
}

export interface PipelineAirlock {
  reReview?: ConditionalReReview;
}

export interface PipelineConstitution {
  path: string;
}

/**
 * A human gate User may switch on or off: `tickets` is the ticket review before an agent can pick a ticket up; `merge` is User's accept
 * of a reviewed ticket before its Airlock, on every target; `spec` and `plan` are User's review of each ticket document.
 */
export type PipelineApproval = 'tickets' | 'merge' | 'spec' | 'plan';

/** How a ticket is written: the product owner's one ticket body, or a spec and a plan, each with its own agent. */
export type TicketWritingRoute = 'one-ticket' | 'spec-then-plan';

export const TICKET_WRITING_ROUTES: readonly TicketWritingRoute[] = Object.freeze(['one-ticket', 'spec-then-plan']);

/**
 * How the agents Hephaestus starts are billed: `subscription` by the login, `api` by the Console account of the API key Hephaestus's
 * environment holds. `maxBudgetUsd` caps each launch of a session. No key or command is ever stored here.
 */
export type PipelineBilling =
  | { mode: 'subscription' }
  | { mode: 'api'; maxBudgetUsd?: number };

/** How a forge names its agent's program: the machine's program of its vendor, or a path for this forge alone, kept as found. */
export type AgentProgramChoice = { follows: 'machine' } | { pinned: string };

/** The agent every job of the forge runs: its vendor, as the agent adapter names itself, and the program that vendor's sessions start. */
export interface PipelineAgent {
  vendor:  string;
  program: AgentProgramChoice;
}

/** A program the forge's agents may run, by its name and the absolute path it was found at, kept as found and never resolved. */
export interface PipelineTool {
  name: string;
  path: string;
}

export interface Pipeline {
  version:        typeof PIPELINE_FORMAT_VERSION;
  prepare:        PipelineStep[];
  /** Every gate, defined once; an empty list is no gates on purpose, which counts as set. */
  gates:          PipelineGate[];
  phases:         PipelinePhaseOrders;
  /** Present: the review phase is on. */
  review?:        PipelineReview;
  /** The merge train. */
  airlock?:       PipelineAirlock;
  constitution?:  PipelineConstitution;
  agents?:        Partial<Record<PipelineAgentRole, AgentStepSettings>>;
  /** An absent `tickets`, `spec` or `plan` approval is on; an absent `merge` approval is off. */
  approvals?:     Partial<Record<PipelineApproval, boolean>>;
  /** Absent bills by subscription; not part of the pipeline hash, as `approvals` is not. */
  billing?:       PipelineBilling;
  /** The repository paths besides the project a ticket may change, each leading with `/`; absent reaches none. */
  reach?:         string[];
  /** Present: the board turned the Assistant on. Absent is off; not part of the pipeline hash, as `approvals` is not. */
  assistant?:     true;
  /** Absent: no agent is chosen, and no job launches. Not part of the pipeline hash, as `billing` is not. */
  agent?:         PipelineAgent;
  /**
   * The programs whose folders an agent's search path holds; absent follows the pipeline, each program its gates, prepare steps and
   * merge train run, found at each launch. Not part of the pipeline hash, as `billing` is not.
   */
  tools?:         PipelineTool[];
  /** Absent is `one-ticket`. */
  ticketWriting?: TicketWritingRoute;
}

/** The format of a pipeline version and of the definition a draft holds; a stored file of any other is refused. */
export const PIPELINE_DEFINITION_FORMAT_VERSION = 9;

export const BOARD_SETTINGS_FORMAT_VERSION = 1;

export const PIPELINE_DRAFT_FORMAT_VERSION = 1;

/** The steps of forge, each a named field of its phase, keyed so that no rename moves it. */
export type StepKey =
  | 'spec' | 'approve-the-spec' | 'plan' | 'approve-the-plan-and-test-criteria'
  | 'ticket' | 'approve-the-ticket'
  | 'builder' | 'build-gates'
  | 'review-gates' | 'reviewer' | 're-review'
  | 'approve-the-code' | 'airlock-merge';

export const STEP_KEYS: readonly StepKey[] = Object.freeze([
  'spec',
  'approve-the-spec',
  'plan',
  'approve-the-plan-and-test-criteria',
  'ticket',
  'approve-the-ticket',
  'builder',
  'build-gates',
  'review-gates',
  'reviewer',
  're-review',
  'approve-the-code',
  'airlock-merge',
]);

/** Rows with no setting: never stored, named only where the run order, a refusal or the log needs them. */
export type FixedRowKey = 'merge-main-into-the-tree-in-build' | 'builder-fixes-the-merge' | 'merge-main-into-the-tree-in-review' | 'done-on-main';

export type HookId = `hook-${number}`;
export type GateId = `gate-${number}`;
export type PrepareStepId = `prepare-${number}`;

/** The last number forge issued of each identifier; never lowered, so no identifier is given to a second thing. */
export interface IssuedIdentifiers {
  hooks:        number;
  gates:        number;
  prepareSteps: number;
}

/** The identifier each counter of `IssuedIdentifiers` numbers. */
export interface IdentifierOfCounter {
  hooks:        HookId;
  gates:        GateId;
  prepareSteps: PrepareStepId;
}

export type TicketRoute = 'single-ticket' | 'spec-then-plan';

export const TICKET_ROUTES: readonly TicketRoute[] = Object.freeze(['single-ticket', 'spec-then-plan']);

export type CodeApprover = 'you-approve-the-code' | 'airlock-only';

export const CODE_APPROVERS: readonly CodeApprover[] = Object.freeze(['you-approve-the-code', 'airlock-only']);

/** How many files one Delivers entry expects; an absent `atMost` limit is written `null`, no limit. */
export type DeliversExpectation =
  | { kind: 'exactly-one' }
  | { kind: 'at-least-one'; atMost: number | null }
  | { kind: 'any-number'; atMost: number | null };

export type DeliversExpectationKind = DeliversExpectation['kind'];

export const DELIVERS_EXPECTATION_KINDS: readonly DeliversExpectationKind[] = Object.freeze(['exactly-one', 'at-least-one', 'any-number']);

/** One file name a step delivers, in which `*` stands for any run of characters; a file belongs to the first entry it matches. */
export interface DeliversEntry {
  fileName: string;
  expects:  DeliversExpectation;
}

/** Where a ticket's artifacts are stored: an installed storage, read for a ticket from the version it was filed under. */
export interface TicketArtifactStorageChoice {
  adapterId: StorageAdapterId;
}

/** What every agent step holds; its kind is the step's, never chosen. */
export interface AgentStep {
  name:     string;
  model:    AgentModel;
  effort:   AgentEffort;
  delivers: DeliversEntry[];
}

export interface ReReviewStep extends AgentStep {
  /** A fix over this many lines is re-reviewed. */
  thresholdLines: number;
}

/**
 * One entry of an approval's lists: a file an earlier row delivers, by the exact text of its entry, the constitution, or the code of the
 * ticket, which only a sign-off hook where the code exists may name.
 */
export type ApprovalEntry =
  | { kind: 'delivered-file'; fileName: string }
  | { kind: 'constitution' }
  | { kind: 'the-code' };

export type ApprovalEntryKind = ApprovalEntry['kind'];

/** An approval step's entries: its step stands where no code is, or holds the code as a fixed row of its own. */
export type StepApprovalEntry = Exclude<ApprovalEntry, { kind: 'the-code' }>;

export const STEP_APPROVAL_ENTRY_KINDS: readonly StepApprovalEntry['kind'][] = Object.freeze(['delivered-file', 'constitution']);

export const APPROVAL_ENTRY_KINDS: readonly ApprovalEntryKind[] = Object.freeze(['delivered-file', 'constitution', 'the-code']);

/** What the person is shown of a file asked again: the change since their last sign-off, or the whole file. */
export type ShowMe = 'what-changed-since-signed-off' | 'the-whole-artifact';

export const SHOW_ME_CHOICES: readonly ShowMe[] = Object.freeze(['what-changed-since-signed-off', 'the-whole-artifact']);

/** The two lists of an approval: what the person must sign off, and what they may read beside it; no file is in both. */
export interface ApprovalLists<Entry extends ApprovalEntry> {
  mustSignOff: Entry[];
  alsoSee:     Entry[];
  showMe:      ShowMe;
}

export interface ApprovalStep extends ApprovalLists<StepApprovalEntry> {
  name: string;
}

export interface SwitchableApprovalStep extends ApprovalStep {
  enabled: boolean;
}

/**
 * Its fixed rows, the code of the ticket and the notes of earlier reviews, are always there, so its lists hold neither; no switch of a
 * second review is stored.
 */
export interface CodeApprovalStep extends ApprovalStep {
  /** A merge of the main line that changes more lines than this asks the person again. */
  askedAgainAfterMergeThresholdLines: number;
}

/** A step that only places gates, each by its id, in its own order. */
export interface GateStep {
  name:          string;
  placedGateIds: GateId[];
}

/** Never off: its gates are the merge train. */
export interface AirlockMergeStep extends GateStep {
  /** Kept while the review phase is off, and then not run. */
  reReviewAfterConflictThresholdLines: number;
}

/** Both routes are kept at once, so a route switch loses nothing. */
export interface TicketPhase {
  route:          TicketRoute;
  spec:           AgentStep;
  specApproval:   SwitchableApprovalStep;
  plan:           AgentStep;
  planApproval:   SwitchableApprovalStep;
  ticket:         AgentStep;
  ticketApproval: SwitchableApprovalStep;
}

export interface BuildPhase {
  builder:    AgentStep;
  buildGates: GateStep;
}

export interface ReviewPhase {
  enabled:     boolean;
  reviewGates: GateStep;
  reviewer:    AgentStep;
  reReview:    ReReviewStep;
}

export interface MergePhase {
  codeApprover: CodeApprover;
  /** Kept, dormant, while the Airlock alone approves the merge. */
  codeApproval: CodeApprovalStep;
  airlockMerge: AirlockMergeStep;
}

export type NetworkReach =
  | { kind: 'does-not-reach' }
  | { kind: 'reaches'; domains: string[] };

/** One command, defined once and placed by id in any gate step; a gate placed nowhere runs nowhere. */
export interface GateDefinition {
  gateId:                GateId;
  name:                  string;
  /** Null runs it in the project's folder; a folder leading with `/` is from the repository's root. */
  folder:                string | null;
  command:               string;
  fixCommand:            string | null;
  network:               NetworkReach;
  /** Absolute or `~/`. */
  writesOutsideWorktree: string[];
  definedBy:             string[];
  forgeOnly:             boolean;
}

/** Runs once per worktree, and again after every merge of the main line into it, in list order. */
export interface PrepareStep {
  prepareStepId: PrepareStepId;
  name:          string;
  folder:        string | null;
  command:       string;
  network:       NetworkReach;
}

/** A file forge keeps itself: the ticket's record, and the notes of the reviews of the code, `code-approval-notes-<N>.md`. */
export type KeptByForgeFile = 'meta.json' | 'code-approval-notes';

export const KEPT_BY_FORGE_FILES: readonly KeptByForgeFile[] = Object.freeze(['meta.json', 'code-approval-notes']);

/**
 * One entry of an agent hook's Context or a script hook's Reads: a file an earlier row delivers, by the exact text of its entry, the
 * constitution, or a file forge keeps, which only a hook may name.
 */
export type ContextEntry =
  | { kind: 'delivered-file'; fileName: string }
  | { kind: 'constitution' }
  | { kind: 'kept-by-forge'; file: KeptByForgeFile };

export type ContextEntryKind = ContextEntry['kind'];

export const CONTEXT_ENTRY_KINDS: readonly ContextEntryKind[] = Object.freeze(['delivered-file', 'constitution', 'kept-by-forge']);

/** What a hook gets of the code: none, a snapshot of the commit handed over, or, for an agent hook, the ticket's worktree. */
export type AgentHookCodeAccess = 'none' | 'snapshot' | 'worktree';

export type ScriptHookCodeAccess = Exclude<AgentHookCodeAccess, 'worktree'>;

export const AGENT_HOOK_CODE_ACCESSES: readonly AgentHookCodeAccess[] = Object.freeze(['none', 'snapshot', 'worktree']);

export const SCRIPT_HOOK_CODE_ACCESSES: readonly ScriptHookCodeAccess[] = Object.freeze(['none', 'snapshot']);

/** What a hook's no does; a hook that returns the work does so at most its own count. */
export type WhenItSaysNo =
  | { kind: 'never-blocks' }
  | { kind: 'returns-the-work'; atMostTimes: number }
  | { kind: 'halts-for-you' };

export type WhenItSaysNoKind = WhenItSaysNo['kind'];

export const WHEN_IT_SAYS_NO_KINDS: readonly WhenItSaysNoKind[] = Object.freeze(['never-blocks', 'returns-the-work', 'halts-for-you']);

/** Its instructions are the board's document named by its id, so a rename keeps them; no secret ever reaches it. */
export interface AgentHook {
  hookId:       HookId;
  name:         string;
  workDoneBy:   'agent';
  model:        AgentModel;
  effort:       AgentEffort;
  context:      ContextEntry[];
  codeAccess:   AgentHookCodeAccess;
  delivers:     DeliversEntry[];
  network:      NetworkReach;
  boundTurns:   number;
  whenItSaysNo: WhenItSaysNo;
}

/** Its program comes from the main line or the machine; a secret is the name of a machine variable, never its value. */
export interface ScriptHook {
  hookId:       HookId;
  name:         string;
  workDoneBy:   'script';
  command:      string;
  reads:        ContextEntry[];
  codeAccess:   ScriptHookCodeAccess;
  delivers:     DeliversEntry[];
  network:      NetworkReach;
  boundMinutes: number;
  secrets:      string[];
  whenItSaysNo: WhenItSaysNo;
}

/** A hook done by User: the lists of an approval, with no bound, no network and no no; it may name the code where the code exists. */
export interface SignOffHook extends ApprovalLists<ApprovalEntry> {
  hookId:     HookId;
  name:       string;
  workDoneBy: 'you';
}

/** A hook whose work runs as a job: an agent's or a script's. */
export type Hook = AgentHook | ScriptHook;

/** Any hook a hook point holds: one whose work runs as a job, or one done by User. */
export type HookAtAHookPoint = Hook | SignOffHook;

export type HookWorkDoneBy = HookAtAHookPoint['workDoneBy'];

export const HOOK_WORK_DONE_BY: readonly HookWorkDoneBy[] = Object.freeze(['agent', 'script', 'you']);

/** Each hook point's hooks in the order they run; a dormant hook point keeps its list. */
export type HookPointLists = Record<HookPointName, HookAtAHookPoint[]>;

/** The pipeline itself: the content of a version and of the draft. */
export interface PipelineDefinition {
  ticketPhase:           TicketPhase;
  buildPhase:            BuildPhase;
  reviewPhase:           ReviewPhase;
  mergePhase:            MergePhase;
  hookPoints:            HookPointLists;
  gates:                 GateDefinition[];
  prepareSteps:          PrepareStep[];
  ticketArtifactStorage: TicketArtifactStorageChoice;
}

export type PipelineApplicationKind = 'apply-pipeline' | 'update-pipeline' | 'rollback';

export const PIPELINE_APPLICATION_KINDS: readonly PipelineApplicationKind[] = Object.freeze(['apply-pipeline', 'update-pipeline', 'rollback']);

/** Who acted, until people have an identity. */
export type UserId = 'USER';

/** Never a client's name. */
export type AppliedThrough = 'command-line' | 'api';

export const APPLIED_THROUGH_CHANNELS: readonly AppliedThrough[] = Object.freeze(['command-line', 'api']);

/** One applied version, written once and never rewritten; the applied version is the highest number. */
export interface PipelineVersionRecord {
  formatVersion:     typeof PIPELINE_DEFINITION_FORMAT_VERSION;
  versionNumber:     number;
  appliedAt:         string;
  appliedBy:         UserId;
  application:       PipelineApplicationKind;
  appliedThrough:    AppliedThrough;
  /** Present on a rollback: the version whose definition this one copies. */
  rolledBackTo?:     number;
  identifiersIssued: IssuedIdentifiers;
  definition:        PipelineDefinition;
}

/** The forge's settings that no version holds: set by their own commands, outside any draft. */
export interface BoardSettingsRecord {
  formatVersion: typeof BOARD_SETTINGS_FORMAT_VERSION;
  billing?:      PipelineBilling;
  agent?:        PipelineAgent;
  tools?:        PipelineTool[];
  assistant?:    true;
  /** Repository paths leading with `/`. */
  reach?:        string[];
}

/** The pipeline a board runs now: the applied version's definition, and the board settings beside it, empty where none are stored. */
export interface AppliedPipeline {
  definition:    PipelineDefinition;
  boardSettings: BoardSettingsRecord;
}

export type DraftEditKind =
  | 'set-ticket-route'
  | 'set-review-phase'
  | 'set-code-approver'
  | 'set-step-switch'
  | 'save-agent-step'
  | 'save-gate-step'
  | 'save-approval-step'
  | 'define-gate'
  | 'save-gate'
  | 'remove-gate'
  | 'add-prepare-step'
  | 'save-prepare-step'
  | 'remove-prepare-step'
  | 'order-prepare-steps'
  | 'set-ticket-artifact-storage'
  | 'add-hook'
  | 'save-hook'
  | 'move-hook'
  | 'remove-hook';

export const DRAFT_EDIT_KINDS: readonly DraftEditKind[] = Object.freeze([
  'set-ticket-route',
  'set-review-phase',
  'set-code-approver',
  'set-step-switch',
  'save-agent-step',
  'save-gate-step',
  'save-approval-step',
  'define-gate',
  'save-gate',
  'remove-gate',
  'add-prepare-step',
  'save-prepare-step',
  'remove-prepare-step',
  'order-prepare-steps',
  'set-ticket-artifact-storage',
  'add-hook',
  'save-hook',
  'move-hook',
  'remove-hook',
]);

export type PhaseWithASwitch = 'ticket' | 'review' | 'merge';

export type RowReference =
  | { kind: 'step'; stepKey: StepKey }
  | { kind: 'hook'; hookId: HookId }
  | { kind: 'gate'; gateId: GateId }
  | { kind: 'prepare-step'; prepareStepId: PrepareStepId }
  | { kind: 'phase'; phase: PhaseWithASwitch };

export type DraftAuthor = 'user' | 'pipeline-agent';

/** One saved dialog or one direct action. */
export interface DraftChange {
  changeNumber: number;
  by:           DraftAuthor;
  through:      AppliedThrough;
  editKinds:    DraftEditKind[];
  rows:         RowReference[];
  at:           string;
}

export type PipelineDraftPurpose = 'edit' | 'setup';

/** The one draft of edit mode, setup and the `gate` verbs; it holds a whole definition, so one of another definition format is refused. */
export interface PipelineDraftRecord {
  formatVersion:           typeof PIPELINE_DRAFT_FORMAT_VERSION;
  definitionFormatVersion: typeof PIPELINE_DEFINITION_FORMAT_VERSION;
  purpose:                 PipelineDraftPurpose;
  /** Null where no version exists: the draft then starts from the default definition. */
  baseVersionNumber:       number | null;
  /** Raised by every edit; an edit of an earlier revision is refused. */
  revision:                number;
  identifiersIssued:       IssuedIdentifiers;
  definition:              PipelineDefinition;
  /** Emptied whenever the draft no longer differs from its base. */
  changes:                 DraftChange[];
}

/** One row of the run order: a step, a fixed row, or the hook point between rows. */
export type RunOrderRow =
  | { kind: 'step'; stepKey: StepKey }
  | { kind: 'fixed-row'; fixedRowKey: FixedRowKey }
  | { kind: 'hook-point'; hookPoint: HookPointName };
