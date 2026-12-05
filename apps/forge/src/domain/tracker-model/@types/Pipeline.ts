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

/** Which version of a ticket document a role reads: `always` the approved head; `never` none. A stored `if-person-approved` reads as `always`. */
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
export const PIPELINE_DEFINITION_FORMAT_VERSION = 10;

export const BOARD_SETTINGS_FORMAT_VERSION = 1;

export const PIPELINE_DRAFT_FORMAT_VERSION = 3;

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

/** One entry of an agent step's Context: a file an earlier row delivers, by the exact text of its entry, or the constitution. */
export type StepContextEntry =
  | { kind: 'delivered-file'; fileName: string }
  | { kind: 'constitution' };

export const STEP_CONTEXT_ENTRY_KINDS: readonly StepContextEntry['kind'][] = Object.freeze(['delivered-file', 'constitution']);

/** What every agent step holds; its kind is the step's, never chosen. */
export interface AgentStep {
  name:     string;
  model:    AgentModel;
  effort:   AgentEffort;
  context:  StepContextEntry[];
  delivers: DeliversEntry[];
}

/** Spec and Ticket: bound in turns only until their first delivery. */
export interface DocumentAgentStep extends AgentStep {
  turnsUntilFirstDelivery: number;
}

/** Whether the planner writes the plan alone, or in a conversation with User. */
export type HowThePlanIsMade = 'the-planner-works-alone' | 'in-a-conversation-with-you';

export const HOW_THE_PLAN_IS_MADE_CHOICES: readonly HowThePlanIsMade[] = Object.freeze(['the-planner-works-alone', 'in-a-conversation-with-you']);

export interface PlanAgentStep extends DocumentAgentStep {
  howThePlanIsMade: HowThePlanIsMade;
}

/** A bound over the turns of the builder's session; "Builder fixes the merge" is the same session, resumed. */
export interface BuilderStep extends AgentStep {
  boundTurns: number;
}

/** Without "A snapshot of the code" the reviewer makes no fix, and the builder takes the work it returns. */
export interface ReviewerStep extends AgentStep {
  boundTurns:   number;
  readsTheCode: boolean;
}

/** Also the agent of the re-review after a conflict at Airlock merge. */
export interface ReReviewStep extends ReviewerStep {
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

/** What a gate step does at a red: returns the work to the last agent that worked on the code at most its count, or waits for User. */
export type GateFailureAction =
  | { kind: 'returns-the-work'; atMostTimes: number }
  | { kind: 'halts-for-you' };

export type GateFailureActionKind = GateFailureAction['kind'];

export const GATE_FAILURE_ACTION_KINDS: readonly GateFailureActionKind[] = Object.freeze(['returns-the-work', 'halts-for-you']);

/** A step that places gates, each by its id, in its own order. */
export interface GateStep {
  name:           string;
  placedGateIds:  GateId[];
  whenAGateFails: GateFailureAction;
}

/** Build gates and Review gates: "Run build gates" and "Run review gates" switch the step. */
export interface SwitchableGateStep extends GateStep {
  enabled: boolean;
}

/** Never off: its gates are the merge train, which "Run merge gates" switches. */
export interface AirlockMergeStep extends GateStep {
  runMergeGates:                       boolean;
  /** Kept while the review phase is off, and then not run. */
  reReviewAfterConflictThresholdLines: number;
}

/** Both routes are kept at once, so a route switch loses nothing. */
export interface TicketPhase {
  route:          TicketRoute;
  spec:           DocumentAgentStep;
  specApproval:   SwitchableApprovalStep;
  plan:           PlanAgentStep;
  planApproval:   SwitchableApprovalStep;
  ticket:         DocumentAgentStep;
  ticketApproval: SwitchableApprovalStep;
}

export interface BuildPhase {
  builder:    BuilderStep;
  buildGates: SwitchableGateStep;
}

export interface ReviewPhase {
  enabled:     boolean;
  reviewGates: SwitchableGateStep;
  reviewer:    ReviewerStep;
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
  formatVersion:        typeof PIPELINE_DEFINITION_FORMAT_VERSION;
  versionNumber:        number;
  appliedAt:            string;
  appliedBy:            UserId;
  application:          PipelineApplicationKind;
  appliedThrough:       AppliedThrough;
  /** Present on a rollback: the version whose definition this one copies. */
  rolledBackTo?:        number;
  identifiersIssued:    IssuedIdentifiers;
  definition:           PipelineDefinition;
  /** The commit that brought the board documents the version changed to the main line; null where it changed none. */
  boardDocumentsCommit: string | null;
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
  | 'remove-hook'
  | 'write-board-document'
  | 'copy-instructions'
  | 'return-instructions-to-default';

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
  'write-board-document',
  'copy-instructions',
  'return-instructions-to-default',
]);

export type PhaseWithASwitch = 'ticket' | 'review' | 'merge';

/** A row of the definition: what a dialog and a reader name. */
export type DefinitionRowReference =
  | { kind: 'step'; stepKey: StepKey }
  | { kind: 'hook'; hookId: HookId }
  | { kind: 'gate'; gateId: GateId }
  | { kind: 'prepare-step'; prepareStepId: PrepareStepId }
  | { kind: 'phase'; phase: PhaseWithASwitch };

/** A row a change names: one of the definition, or a board document the draft changes. */
export type RowReference = DefinitionRowReference | { kind: 'board-document'; document: BoardDocument };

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

/** The step agents whose instructions a board may copy and change. */
export type CopyableAgentStep = Extract<StepKey, 'spec' | 'ticket' | 'plan' | 'builder' | 'reviewer' | 're-review'>;

export const COPYABLE_AGENT_STEPS: readonly CopyableAgentStep[] = Object.freeze(['spec', 'ticket', 'plan', 'builder', 'reviewer', 're-review']);

/** A board document the draft may change: the constitution, a copy of a step agent's instructions, or an agent hook's own instructions. */
export type BoardDocument =
  | { kind: 'constitution' }
  | { kind: 'instructions-copy'; agentStep: CopyableAgentStep }
  | { kind: 'hook-instructions'; hookId: HookId };

export type BoardDocumentKind = BoardDocument['kind'];

export const BOARD_DOCUMENT_KINDS: readonly BoardDocumentKind[] = Object.freeze(['constitution', 'instructions-copy', 'hook-instructions']);

/**
 * What the draft does to a board document: its text written, a copy of forge's default with the default's text and hash it was copied from,
 * or its removal.
 */
export type BoardDocumentChangeOfText =
  | { kind: 'write'; markdown: string }
  | { kind: 'copy-from-default'; markdown: string; copiedFromDefaultMarkdown: string; copiedFromDefaultHash: string }
  | { kind: 'remove' };

export type BoardDocumentChangeOfTextKind = BoardDocumentChangeOfText['kind'];

export const BOARD_DOCUMENT_CHANGE_OF_TEXT_KINDS: readonly BoardDocumentChangeOfTextKind[] = Object.freeze(['write', 'copy-from-default', 'remove']);

/** No version's content: it reaches the main line only with the version "Update pipeline" applies. */
export interface BoardDocumentChange {
  document:            BoardDocument;
  change:              BoardDocumentChangeOfText;
  /** The main line's blob of the document when the change started; null where the main line held none. */
  mainBlobWhenStarted: string | null;
}

/** The dialog a left dialog was: a row's own, or one that adds a row and has none yet. */
export type LeftDialogOrigin =
  | { kind: 'row'; row: DefinitionRowReference }
  | { kind: 'add-a-hook'; hookPoint: HookPointName; reservedHookId: HookId }
  | { kind: 'new-gate'; placeInGateStep: Extract<StepKey, 'build-gates' | 'review-gates' | 'airlock-merge'> | null }
  | { kind: 'add-a-prepare-step' };

export type LeftDialogOriginKind = LeftDialogOrigin['kind'];

export const LEFT_DIALOG_ORIGIN_KINDS: readonly LeftDialogOriginKind[] = Object.freeze(['row', 'add-a-hook', 'new-gate', 'add-a-prepare-step']);

/**
 * A dialog that led to another, kept with its unsaved values so coming back shows it as it was left: no change, never counted, never
 * applied. The values are the edit its primary would send, unchecked until it is sent.
 */
export interface LeftDialog {
  dialog:      LeftDialogOrigin;
  unsavedEdit: Readonly<Record<string, unknown>>;
}

/** Why the main line holds the board documents' commit of an update, or refused it: stored codes, worded only for display. */
export type BoardDocumentsCommitReason =
  | 'not-on-target-branch'
  | 'dirty-checkout'
  | 'target-file-held'
  | 'git-failed'
  | 'constitution-commit-unsigned'
  | 'constitution-commit-unexpected-paths'
  | 'constitution-moved'
  | 'board-document-on-main';

export const BOARD_DOCUMENTS_COMMIT_REASONS: readonly BoardDocumentsCommitReason[] = Object.freeze([
  'not-on-target-branch',
  'dirty-checkout',
  'target-file-held',
  'git-failed',
  'constitution-commit-unsigned',
  'constitution-commit-unexpected-paths',
  'constitution-moved',
  'board-document-on-main',
]);

/** `waiting` for the main line's Airlock, `held` while the main checkout stops the commit's landing, `refused` once the commit could not be made. */
export type PipelineUpdateRequestState = 'waiting' | 'held' | 'refused';

export const PIPELINE_UPDATE_REQUEST_STATES: readonly PipelineUpdateRequestState[] = Object.freeze(['waiting', 'held', 'refused']);

/**
 * "Update pipeline" of a draft whose board documents differ from the main line: the version waits for their one commit, which the main
 * line's Airlock makes and lands, and is written in the hold that lands it. A refused request stays to say why, until the next edit or update.
 */
export interface PipelineUpdateRequest {
  through:       AppliedThrough;
  state:         PipelineUpdateRequestState;
  /** Null while waiting. */
  reason:        BoardDocumentsCommitReason | null;
  /** The main checkout's files that stop the landing while held; empty otherwise. */
  blockingFiles: string[];
  /** Git's own text of a refused commit; null otherwise. */
  gitFailure:    string | null;
}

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
  boardDocumentChanges:    BoardDocumentChange[];
  leftDialogs:             LeftDialog[];
  /** Written only while "Update pipeline" waits for the board documents' commit, or was refused it. */
  updateRequest?:          PipelineUpdateRequest;
  /** Written only once User started the pipeline agent beside a board document of the edit draft. */
  documentAgent?:          PipelineDocumentAgent;
}

/** How the pipeline agent beside a board document writes it: each write held for User's word, or saved at once. */
export type DocumentAgentWrites = 'ask-first' | 'auto-apply';

export const DOCUMENT_AGENT_WRITES: readonly DocumentAgentWrites[] = Object.freeze(['ask-first', 'auto-apply']);

/** The agent's write held under "Ask first", the whole text of its document, until User applies or discards it. */
export interface ProposedDocumentEdit {
  markdown: string;
  at:       string;
}

/** The pipeline agent User started beside one board document of the edit draft, with how it writes and its held write. */
export interface PipelineDocumentAgent {
  jobId:        string;
  document:     BoardDocument;
  writes:       DocumentAgentWrites;
  proposedEdit: ProposedDocumentEdit | null;
}

/** One row of the run order: a step, a fixed row, or the hook point between rows. */
export type RunOrderRow =
  | { kind: 'step'; stepKey: StepKey }
  | { kind: 'fixed-row'; fixedRowKey: FixedRowKey }
  | { kind: 'hook-point'; hookPoint: HookPointName };
