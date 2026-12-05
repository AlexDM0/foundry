/**
 * The kinds of edit of the pipeline's one draft, each a closed shape that carries whole values: one saved dialog or one direct action. A
 * command carries one or more and counts as one change.
 */
import type { AgentStepKey }  from '../constants/PipelineDefaults.ts';
import type { HookPointName } from './HookPoint.ts';
import type {
  AppliedThrough,
  BoardDocument,
  BoardDocumentsCommitReason,
  CodeApprover,
  CopyableAgentStep,
  DeliversEntry,
  DraftAuthor,
  AgentHook,
  GateDefinition,
  GateFailureAction,
  GateId,
  HookId,
  LeftDialogOrigin,
  HowThePlanIsMade,
  PrepareStep,
  PrepareStepId,
  ScriptHook,
  ShowMe,
  SignOffHook,
  StepApprovalEntry,
  StepContextEntry,
  StepKey,
  TicketRoute
} from './Pipeline.ts';
import type { AgentEffort, AgentModel } from './Ticket.ts';


export type GateStepKey = Extract<StepKey, 'build-gates' | 'review-gates' | 'airlock-merge'>;

/** The approvals with a switch of their own; Approve the code has none, its switch is who approves the code. */
export type SwitchableApprovalStepKey = Extract<StepKey, 'approve-the-spec' | 'approve-the-plan-and-test-criteria' | 'approve-the-ticket'>;

export type ApprovalStepKey = SwitchableApprovalStepKey | Extract<StepKey, 'approve-the-code'>;

/** A gate's fields as its dialog shows them: all but the id forge issues and the mark only `gate add --forge-only` sets. */
export type GateFields = Omit<GateDefinition, 'gateId' | 'forgeOnly'>;

export type PrepareStepFields = Omit<PrepareStep, 'prepareStepId'>;

/** A hook's fields as its dialog shows them: the whole hook but the id forge issues. Saved, the work may pass from agent to script. */
export type HookFields = Omit<AgentHook, 'hookId'> | Omit<ScriptHook, 'hookId'> | Omit<SignOffHook, 'hookId'>;

/**
 * A saved agent step's dialog. The Ticket step carries no model or effort, which run nothing yet and keep their stored pair; each other
 * field belongs to the steps that hold it. An absent field keeps its stored value, so a dialog that does not show it never clears it.
 */
export interface SaveAgentStepEdit {
  kind:                     'save-agent-step';
  stepKey:                  AgentStepKey;
  name:                     string;
  model?:                   AgentModel;
  effort?:                  AgentEffort;
  thresholdLines?:          number;
  context?:                 StepContextEntry[];
  delivers?:                DeliversEntry[];
  turnsUntilFirstDelivery?: number;
  howThePlanIsMade?:        HowThePlanIsMade;
  boundTurns?:              number;
  readsTheCode?:            boolean;
}

/**
 * A saved gate step's dialog; Airlock merge alone carries the threshold of the re-review after a conflict. An absent `whenAGateFails` keeps
 * the stored choice.
 */
export interface SaveGateStepEdit {
  kind:                                 'save-gate-step';
  stepKey:                              GateStepKey;
  name:                                 string;
  placedGateIds:                        GateId[];
  reReviewAfterConflictThresholdLines?: number;
  whenAGateFails?:                      GateFailureAction;
}

/**
 * A saved approval's dialog. Absent lists, "Show me" or threshold keep their stored values; Approve the code alone carries the threshold. An
 * entry picked into one list that the other list held is moved there.
 */
export interface SaveApprovalStepEdit {
  kind:                                'save-approval-step';
  stepKey:                             ApprovalStepKey;
  name:                                string;
  mustSignOff?:                        StepApprovalEntry[];
  alsoSee?:                            StepApprovalEntry[];
  showMe?:                             ShowMe;
  askedAgainAfterMergeThresholdLines?: number;
}

/** The edits of the definition the draft holds, which the contract carries today. */
export type DefinitionDraftEdit =
  | { kind: 'set-ticket-route'; route: TicketRoute }
  | { kind: 'set-review-phase'; enabled: boolean }
  | { kind: 'set-code-approver'; codeApprover: CodeApprover }
  /** A gate step's switch: "Run build gates", "Run review gates", and on Airlock merge "Run merge gates". */
  | { kind: 'set-step-switch'; stepKey: SwitchableApprovalStepKey | GateStepKey; enabled: boolean }
  | SaveAgentStepEdit
  | SaveGateStepEdit
  | SaveApprovalStepEdit
  /** A new gate, placed last in `placeInGateStep`, or nowhere; `forgeOnly` is sent only by `gate add --forge-only`. */
  | { kind: 'define-gate'; gate: GateFields; placeInGateStep: GateStepKey | null; forgeOnly?: boolean }
  /** `forgeOnly` absent keeps the stored mark, so a dialog's Save never clears it. */
  | { kind: 'save-gate'; gateId: GateId; gate: GateFields; forgeOnly?: boolean }
  /** Its placements go with it. */
  | { kind: 'remove-gate'; gateId: GateId }
  | { kind: 'add-prepare-step'; prepareStep: PrepareStepFields }
  | { kind: 'save-prepare-step'; prepareStepId: PrepareStepId; prepareStep: PrepareStepFields }
  | { kind: 'remove-prepare-step'; prepareStepId: PrepareStepId }
  /** Every prepare step's id, in the new order: the `gate` verbs' reorder, which no screen offers. */
  | { kind: 'order-prepare-steps'; prepareStepIds: PrepareStepId[] }
  /** "Stored in": tickets filed after the version that holds it use it; a ticket already filed keeps its own. */
  | { kind: 'set-ticket-artifact-storage'; adapterId: string }
  /**
   * A new hook, appended to the hook point's list under the next id forge issues, or under the id its left "Add a hook" reserved, so the
   * instructions written for it on the way belong to it.
   */
  | { kind: 'add-hook'; hookPoint: HookPointName; hook: HookFields; reservedHookId?: HookId }
  | { kind: 'save-hook'; hookId: HookId; hook: HookFields }
  /** Placed at the end of the hook point's list, its own hook point too. */
  | { kind: 'move-hook'; hookId: HookId; toHookPoint: HookPointName }
  /** Its instructions stay under the board's documents, so a rollback to a version that held it brings it back whole. */
  | { kind: 'remove-hook'; hookId: HookId };

/**
 * The whole text of a board document, saved by User or by the pipeline agent beside the editor: it changes no definition, and only its
 * first save in the draft counts as a change.
 */
export interface WriteBoardDocumentEdit {
  kind:     'write-board-document';
  document: BoardDocument;
  markdown: string;
}

/** "Copy and change": the draft holds a copy of forge's default for the step, with the default's text and hash as its origin. */
export interface CopyInstructionsEdit {
  kind:      'copy-instructions';
  agentStep: CopyableAgentStep;
}

/** "Back to forge's default": the draft holds the step's copy no longer, and an update removes it and its origin from the main line. */
export interface ReturnInstructionsToDefaultEdit {
  kind:      'return-instructions-to-default';
  agentStep: CopyableAgentStep;
}

/** The edits of a board document: none changes the definition. */
export type BoardDocumentDraftEdit = WriteBoardDocumentEdit | CopyInstructionsEdit | ReturnInstructionsToDefaultEdit;

export type DraftEdit = DefinitionDraftEdit | BoardDocumentDraftEdit;

/** Forge's installed default of a step as a copy is made from it: its text and the content hash of its bytes. */
export interface DefaultInstructions {
  agentStep:   CopyableAgentStep;
  markdown:    string;
  contentHash: string;
}

/** A board document as the main line holds it while an edit is made: its text and blob, or `null` where the main line holds no such file. */
export interface BoardDocumentOnTheMainLine {
  document:   BoardDocument;
  onMainLine: { markdown: string; blob: string } | null;
}

/**
 * A dialog left for another, as its primary would send it: "Add a hook" names its reserved id once forge issued it, and none the first time
 * it is left.
 */
export type LeftDialogMove =
  | { kind: 'leave'; dialog: LeftDialogOrigin | { kind: 'add-a-hook'; hookPoint: HookPointName }; unsavedEdit: Readonly<Record<string, unknown>> }
  | { kind: 'drop'; dialog: LeftDialogOrigin };

/**
 * Forge's own moves of an update that waits for its board documents' commit, never a client's and never a change: "Update pipeline" asks
 * for it, and the main line's Airlock holds or refuses it.
 */
export type UpdateWaitMove =
  | { kind: 'ask' }
  | { kind: 'hold'; reason: BoardDocumentsCommitReason; blockingFiles: readonly string[] }
  | { kind: 'refuse'; reason: BoardDocumentsCommitReason; gitFailure: string | null };

/** One command's edits of the draft: who made them, through which channel, and the revision they were made on, `null` for a `gate` verb. */
export interface PipelineDraftEditRequest {
  by:                           DraftAuthor;
  through:                      AppliedThrough;
  revision:                     number | null;
  edits:                        readonly DraftEdit[];
  /** The main line's reading of each board document the edits write, which the caller reads, since the Board asks git nothing. */
  boardDocumentsOnTheMainLine?: readonly BoardDocumentOnTheMainLine[];
  /** Forge's default of each step the edits copy, which the caller reads, as it reads the main line's documents. */
  defaultInstructions?:         readonly DefaultInstructions[];
  /** In place of edits, which it leaves empty: a move of the update's wait for its board documents' commit. */
  updateWait?:                  UpdateWaitMove;
  /** In place of edits, which it leaves empty: a dialog kept or dropped, which is no change and raises no revision. */
  leftDialogMove?:              LeftDialogMove;
}
