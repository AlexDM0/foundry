/**
 * The pipeline record as forge serves it from forge 6.0: its definition, the applied versions, the one draft with its count of changes, and
 * the typed edits a command sends to that draft, each addition dated by the forge version that brought it (`README.md` lists them).
 * Values only: a view words every key, kind and channel.
 */
import type { AgentEffort, AgentModel } from '../constants/BoardVocabulary.ts';

export type TicketRouteDocument = 'single-ticket' | 'spec-then-plan';

export type CodeApproverDocument = 'you-approve-the-code' | 'airlock-only';

/** Issued by forge and never given to a second gate, so a name may repeat. */
export type GateIdDocument = `gate-${number}`;

export type PrepareStepIdDocument = `prepare-${number}`;

/** Issued by forge and never given to a second hook; it names the hook's instructions, so a rename keeps them. From forge 6.2. */
export type HookIdDocument = `hook-${number}`;

/** The seven places between the pipeline's rows where hooks run, in run order. From forge 6.2. */
export type HookPointNameDocument =
  | 'after-the-spec-or-ticket-step'
  | 'after-the-plan'
  | 'after-the-ticket'
  | 'after-the-build'
  | 'after-the-review'
  | 'after-approve-the-code'
  | 'after-the-merge';

/** Each step of forge by a key no rename moves. */
export type StepKeyDocument =
  | 'spec' | 'approve-the-spec' | 'plan' | 'approve-the-plan-and-test-criteria'
  | 'ticket' | 'approve-the-ticket'
  | 'builder' | 'build-gates'
  | 'review-gates' | 'reviewer' | 're-review'
  | 'approve-the-code' | 'airlock-merge';

export type AgentStepKeyDocument = Extract<StepKeyDocument, 'spec' | 'plan' | 'ticket' | 'builder' | 'reviewer' | 're-review'>;

/** The six step agents whose instructions a board may copy; the product owner, the pipeline agent and the Assistant are not. From forge 7.5. */
export type CopyableAgentStepDocument = AgentStepKeyDocument;

export type GateStepKeyDocument = Extract<StepKeyDocument, 'build-gates' | 'review-gates' | 'airlock-merge'>;

export type SwitchableApprovalStepKeyDocument = Extract<StepKeyDocument, 'approve-the-spec' | 'approve-the-plan-and-test-criteria' | 'approve-the-ticket'>;

export type ApprovalStepKeyDocument = SwitchableApprovalStepKeyDocument | Extract<StepKeyDocument, 'approve-the-code'>;

export type DeliversExpectationKindDocument = 'exactly-one' | 'at-least-one' | 'any-number';

/** How many files an entry expects; `atMost` is `null` for no bound. */
export type DeliversExpectationDocument =
  | { readonly kind: 'exactly-one' }
  | { readonly kind: 'at-least-one'; readonly atMost: number | null }
  | { readonly kind: 'any-number'; readonly atMost: number | null };

/** One file name a step delivers, in which `*` stands for any run of characters; a file belongs to the first entry it matches. From forge 6.1. */
export interface DeliversEntryDocument {
  readonly fileName: string;
  readonly expects:  DeliversExpectationDocument;
}

/** One entry of an agent step's Context: a file an earlier row delivers, by the exact text of its entry, or the constitution. From forge 7.3. */
export type StepContextEntryDocument =
  | { readonly kind: 'delivered-file'; readonly fileName: string }
  | { readonly kind: 'constitution' };

export interface AgentStepDocument {
  readonly name:     string;
  readonly model:    AgentModel;
  readonly effort:   AgentEffort;
  /** From forge 7.3: what the step's agent is given; an entry whose only deliverer is off or on the route not taken is kept, dormant. */
  readonly context:  readonly StepContextEntryDocument[];
  /** From forge 6.1. */
  readonly delivers: readonly DeliversEntryDocument[];
}

/** Spec, Ticket and Plan: bound in turns only until their first delivery. From forge 7.3. */
export interface DocumentAgentStepDocument extends AgentStepDocument {
  readonly turnsUntilFirstDelivery: number;
}

/** Whether the planner writes the plan alone, or in a conversation with User. From forge 7.3. */
export type HowThePlanIsMadeDocument = 'the-planner-works-alone' | 'in-a-conversation-with-you';

export interface PlanAgentStepDocument extends DocumentAgentStepDocument {
  readonly howThePlanIsMade: HowThePlanIsMadeDocument;
}

/** From forge 7.3: a bound over the turns of the builder's session, which "Builder fixes the merge" resumes. A bound over 200 is stored. */
export interface BuilderStepDocument extends AgentStepDocument {
  readonly boundTurns: number;
}

/** From forge 7.3: without "A snapshot of the code" (`readsTheCode`) the reviewer makes no fix, and the builder takes the work it returns. */
export interface ReviewerStepDocument extends AgentStepDocument {
  readonly boundTurns:   number;
  readonly readsTheCode: boolean;
}

export interface ReReviewStepDocument extends ReviewerStepDocument {
  /** A fix over this many lines is re-reviewed. */
  readonly thresholdLines: number;
}

/** What the person is shown of a file asked again: the change since their last sign-off, or the whole file. From forge 6.4. */
export type ShowMeDocument = 'what-changed-since-signed-off' | 'the-whole-artifact';

/** One entry of an approval step's lists: a file an earlier row delivers, by the exact text of its entry, or the constitution. From forge 6.4. */
export type ApprovalEntryDocument =
  | { readonly kind: 'delivered-file'; readonly fileName: string }
  | { readonly kind: 'constitution' };

/** One entry of a hook done by User's lists: also the code of the ticket, from the build on. From forge 6.4. */
export type SignOffHookEntryDocument = ApprovalEntryDocument | { readonly kind: 'the-code' };

/**
 * The two lists of an approval and what it shows of a file asked again: no file is in both, and "You must sign off" holds one at least, but
 * at Approve the code, whose fixed row signs off the code.
 */
export interface ApprovalListsDocument<Entry extends SignOffHookEntryDocument> {
  readonly mustSignOff: readonly Entry[];
  readonly alsoSee:     readonly Entry[];
  readonly showMe:      ShowMeDocument;
}

/** From forge 6.4 with its lists. */
export interface ApprovalStepDocument extends ApprovalListsDocument<ApprovalEntryDocument> {
  readonly name: string;
}

export interface SwitchableApprovalStepDocument extends ApprovalStepDocument {
  readonly enabled: boolean;
}

/** Its fixed rows, the code of the ticket to sign off and the notes of earlier reviews to see, are always there, so its lists hold neither. */
export interface CodeApprovalStepDocument extends ApprovalStepDocument {
  /** From forge 6.4: an agent's change at the merge over this many lines asks the person again. */
  readonly askedAgainAfterMergeThresholdLines: number;
}

/** What a gate step does at a red: returns the work to the last agent that worked on the code at most its count, or waits for User. */
export type GateFailureActionDocument =
  | { readonly kind: 'returns-the-work'; readonly atMostTimes: number }
  | { readonly kind: 'halts-for-you' };

/** A step that places gates, each by its id, in its run order; from forge 7.3 with what a red does. */
export interface GateStepDocument {
  readonly name:           string;
  readonly placedGateIds:  readonly GateIdDocument[];
  /** From forge 7.3. */
  readonly whenAGateFails: GateFailureActionDocument;
}

/** Build gates and Review gates, which "Run build gates" and "Run review gates" switch. From forge 7.3. */
export interface SwitchableGateStepDocument extends GateStepDocument {
  readonly enabled: boolean;
}

/** Never off: its gates are the merge train, which "Run merge gates" switches. */
export interface AirlockMergeStepDocument extends GateStepDocument {
  /** From forge 7.3. */
  readonly runMergeGates:                       boolean;
  readonly reReviewAfterConflictThresholdLines: number;
}

/** Both routes are kept; `route` says which one runs. */
export interface TicketPhaseDocument {
  readonly route:          TicketRouteDocument;
  readonly spec:           DocumentAgentStepDocument;
  readonly specApproval:   SwitchableApprovalStepDocument;
  readonly plan:           PlanAgentStepDocument;
  readonly planApproval:   SwitchableApprovalStepDocument;
  readonly ticket:         DocumentAgentStepDocument;
  readonly ticketApproval: SwitchableApprovalStepDocument;
}

export interface BuildPhaseDocument {
  readonly builder:    BuilderStepDocument;
  readonly buildGates: SwitchableGateStepDocument;
}

export interface ReviewPhaseDocument {
  readonly enabled:     boolean;
  readonly reviewGates: SwitchableGateStepDocument;
  readonly reviewer:    ReviewerStepDocument;
  readonly reReview:    ReReviewStepDocument;
}

export interface MergePhaseDocument {
  readonly codeApprover: CodeApproverDocument;
  /** Kept, and not run, while the Airlock alone approves the merge. */
  readonly codeApproval: CodeApprovalStepDocument;
  readonly airlockMerge: AirlockMergeStepDocument;
}

export type NetworkReachDocument =
  | { readonly kind: 'does-not-reach' }
  | { readonly kind: 'reaches'; readonly domains: readonly string[] };

/** A gate placed in no gate step runs nowhere. */
export interface GateDefinitionDocument {
  readonly gateId:                GateIdDocument;
  readonly name:                  string;
  /** `null` runs it in the project's folder; a folder leading with `/` is from the repository's root. */
  readonly folder:                string | null;
  readonly command:               string;
  readonly fixCommand:            string | null;
  readonly network:               NetworkReachDocument;
  readonly writesOutsideWorktree: readonly string[];
  readonly definedBy:             readonly string[];
  readonly forgeOnly:             boolean;
}

export interface PrepareStepDefinitionDocument {
  readonly prepareStepId: PrepareStepIdDocument;
  readonly name:          string;
  readonly folder:        string | null;
  readonly command:       string;
  readonly network:       NetworkReachDocument;
}

/** A file forge keeps itself: the ticket's `meta.json`, and the notes of the reviews of the code, `code-approval-notes-<N>.md`. From forge 6.4. */
export type KeptByForgeFileDocument = 'meta.json' | 'code-approval-notes';

/**
 * One entry of an agent hook's Context or a script hook's Reads: a file an earlier row delivers, by the exact text of its entry, the
 * constitution, or, from forge 6.4, a file forge keeps, with the source "Kept by forge" and never in a list by default.
 */
export type ContextEntryDocument =
  | { readonly kind: 'delivered-file'; readonly fileName: string }
  | { readonly kind: 'constitution' }
  | { readonly kind: 'kept-by-forge'; readonly file: KeptByForgeFileDocument };

/** What a hook gets of the code: none, a snapshot of the commit handed over, or, for an agent hook, the ticket's worktree. */
export type AgentHookCodeAccessDocument = 'none' | 'snapshot' | 'worktree';

export type ScriptHookCodeAccessDocument = Exclude<AgentHookCodeAccessDocument, 'worktree'>;

/** What a hook's no does; a hook that returns the work does so at most its own count. */
export type WhenItSaysNoDocument =
  | { readonly kind: 'never-blocks' }
  | { readonly kind: 'returns-the-work'; readonly atMostTimes: number }
  | { readonly kind: 'halts-for-you' };

/** Its instructions are the board's document `forge/agents/<hookId>.md` on the main line; no secret ever reaches it. */
export interface AgentHookDocument {
  readonly hookId:       HookIdDocument;
  readonly name:         string;
  readonly workDoneBy:   'agent';
  readonly model:        AgentModel;
  readonly effort:       AgentEffort;
  readonly context:      readonly ContextEntryDocument[];
  readonly codeAccess:   AgentHookCodeAccessDocument;
  readonly delivers:     readonly DeliversEntryDocument[];
  readonly network:      NetworkReachDocument;
  readonly boundTurns:   number;
  readonly whenItSaysNo: WhenItSaysNoDocument;
}

/** Its program comes from the main line or the machine; a secret is the name of a machine variable, never its value. */
export interface ScriptHookDocument {
  readonly hookId:       HookIdDocument;
  readonly name:         string;
  readonly workDoneBy:   'script';
  readonly command:      string;
  readonly reads:        readonly ContextEntryDocument[];
  readonly codeAccess:   ScriptHookCodeAccessDocument;
  readonly delivers:     readonly DeliversEntryDocument[];
  readonly network:      NetworkReachDocument;
  readonly boundMinutes: number;
  readonly secrets:      readonly string[];
  readonly whenItSaysNo: WhenItSaysNoDocument;
}

/** From forge 6.4: the lists of an approval, with no bound, no network and no no; the ticket halts at it until its files are signed off. */
export interface SignOffHookDocument extends ApprovalListsDocument<SignOffHookEntryDocument> {
  readonly hookId:     HookIdDocument;
  readonly name:       string;
  readonly workDoneBy: 'you';
}

export type HookDocument = AgentHookDocument | ScriptHookDocument | SignOffHookDocument;

/** Each hook point's hooks in the order they run; a hook point whose step or phase is off keeps its list. */
export type HookPointListsDocument = { readonly [HookPoint in HookPointNameDocument]: readonly HookDocument[] };

/** Where a ticket's artifacts are stored: an installed storage by its id; a ticket keeps the one of the version it was filed under. */
export interface TicketArtifactStorageChoiceDocument {
  readonly adapterId: string;
}

/** The pipeline itself, as a version and the draft hold it. */
export interface PipelineRecordDefinitionDocument {
  readonly ticketPhase:           TicketPhaseDocument;
  readonly buildPhase:            BuildPhaseDocument;
  readonly reviewPhase:           ReviewPhaseDocument;
  readonly mergePhase:            MergePhaseDocument;
  /** From forge 6.2. */
  readonly hookPoints:            HookPointListsDocument;
  readonly gates:                 readonly GateDefinitionDocument[];
  /** In run order. */
  readonly prepareSteps:          readonly PrepareStepDefinitionDocument[];
  /** From forge 6.1. */
  readonly ticketArtifactStorage: TicketArtifactStorageChoiceDocument;
}

export type PipelineApplicationKindDocument = 'apply-pipeline' | 'update-pipeline' | 'rollback';

/** How a version or a change came, never a client's name. */
export type AppliedThroughDocument = 'command-line' | 'api';

/** One applied version without its definition. */
export interface PipelineVersionSummaryDocument {
  readonly versionNumber:        number;
  readonly appliedAt:            string;
  readonly appliedBy:            'USER';
  readonly application:          PipelineApplicationKindDocument;
  readonly appliedThrough:       AppliedThroughDocument;
  /** On a rollback, the version whose definition this one copies; `null` otherwise. */
  readonly rolledBackTo:         number | null;
  /** From forge 7.5: the main line's commit of the board documents this version's update landed; `null` where it committed none. */
  readonly boardDocumentsCommit: string | null;
}

export interface PipelineVersionDocument extends PipelineVersionSummaryDocument {
  readonly definition: PipelineRecordDefinitionDocument;
}

/** A record of an earlier format, which is set up again, or one that cannot be read, with the reason worded by forge. */
export type UnreadablePipelineRecordDocument =
  | { readonly readingVerdict: 'older' }
  | { readonly readingVerdict: 'malformed'; readonly reason: string };

/**
 * `GET /api/v1/pipeline/versions/{versionNumber}`: the version, or the verdict on versions forge cannot read; a number no readable list
 * holds is 404 `unknown-pipeline-version`.
 */
export type PipelineVersionReadingDocument =
  | { readonly readingVerdict: 'readable'; readonly version: PipelineVersionDocument }
  | UnreadablePipelineRecordDocument;

/** `GET /api/v1/pipeline/versions`: every applied version, lowest number first, so the applied one is last. */
export type PipelineVersionsDocument =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly versions: readonly PipelineVersionSummaryDocument[]; readonly appliedVersionNumber: number }
  | UnreadablePipelineRecordDocument;

export type PhaseWithASwitchDocument = 'ticket' | 'review' | 'merge';

export type RowReferenceDocument =
  | { readonly kind: 'step'; readonly stepKey: StepKeyDocument }
  /** From forge 6.2. */
  | { readonly kind: 'hook'; readonly hookId: HookIdDocument }
  | { readonly kind: 'gate'; readonly gateId: GateIdDocument }
  | { readonly kind: 'prepare-step'; readonly prepareStepId: PrepareStepIdDocument }
  | { readonly kind: 'phase'; readonly phase: PhaseWithASwitchDocument };

/**
 * Where a refused edit of the draft falls, served as `fields.place`: the row a client shows it at and the field under it (an entry of a list
 * as `<list>[<n>]`, such as `delivers[<n>]` or `context[<n>]`), or `null` for each that none names; the tickets' storage is the field
 * `ticketArtifactStorage` with no row. From forge 7.3 a refused `pipeline-update` is placed in the stored draft; no other refusal of no edit is.
 */
export type PipelineDraftRefusalPlaceDocument = {
  readonly row:   RowReferenceDocument | null;
  readonly field: string | null;
};

export type DraftEditKindDocument = DraftEditDocument['kind'];

/** A row a draft's change names: a row of the definition, or from forge 7.7 the board document a write, a copy or a return changed. */
export type DraftChangeRowDocument = RowReferenceDocument | { readonly kind: 'board-document'; readonly document: BoardDocumentDocument };

/** One saved dialog or one direct action. */
export interface DraftChangeDocument {
  readonly changeNumber: number;
  readonly by:           'user' | 'pipeline-agent';
  readonly through:      AppliedThroughDocument;
  readonly editKinds:    readonly DraftEditKindDocument[];
  readonly rows:         readonly DraftChangeRowDocument[];
  readonly at:           string;
}

export type PipelineDraftPurposeDocument = 'edit' | 'setup';

/** A board document the draft may change: the constitution, a step's copy of forge's default instructions, or an agent hook's own. From forge 7.5. */
export type BoardDocumentDocument =
  | { readonly kind: 'constitution' }
  | { readonly kind: 'instructions-copy'; readonly agentStep: CopyableAgentStepDocument }
  | { readonly kind: 'hook-instructions'; readonly hookId: HookIdDocument };

/** What the draft does to a board document: writes its text, makes a copy of forge's default, or removes it. From forge 7.5. */
export type BoardDocumentChangeKindDocument = 'write' | 'copy-from-default' | 'remove';

/** A board document the draft changes; its text is served by `GET /api/v1/pipeline/board-documents`. From forge 7.5. */
export interface BoardDocumentChangeDocument {
  readonly document: BoardDocumentDocument;
  readonly change:   BoardDocumentChangeKindDocument;
}

/** The dialog a left dialog was: a row's own, or one that adds a row and has none yet. From forge 7.5. */
export type LeftDialogOriginDocument =
  | { readonly kind: 'row'; readonly row: RowReferenceDocument }
  | { readonly kind: 'add-a-hook'; readonly hookPoint: HookPointNameDocument; readonly reservedHookId: HookIdDocument }
  | { readonly kind: 'new-gate'; readonly placeInGateStep: GateStepKeyDocument | null }
  | { readonly kind: 'add-a-prepare-step' };

/** The edit a left dialog's primary would send, its `kind` a draft edit's; unchecked but for its kind until it is sent. From forge 7.5. */
export type UnsavedEditDocument = { readonly [field: string]: unknown };

/**
 * A dialog left for another, with the unsaved values its primary would send, so coming back shows it as it was left: no change, never
 * counted, never applied. From forge 7.5.
 */
export interface LeftDialogDocument {
  readonly dialog:      LeftDialogOriginDocument;
  readonly unsavedEdit: UnsavedEditDocument;
}

/** Why the main line holds the board documents' commit of an update, or refused it, as a code a view words. From forge 7.5. */
export type BoardDocumentsCommitReasonDocument =
  | 'not-on-target-branch'
  | 'dirty-checkout'
  | 'target-file-held'
  | 'git-failed'
  | 'constitution-commit-unsigned'
  | 'constitution-commit-unexpected-paths'
  | 'constitution-moved'
  | 'board-document-on-main';

/**
 * "Update pipeline" of a draft whose board documents differ from the main line: `waiting` for the main line's Airlock to commit them,
 * `held` while the main checkout stops the commit's landing, `refused` once it could not be made. From forge 7.5.
 */
export interface PipelineUpdateRequestDocument {
  readonly through:       AppliedThroughDocument;
  readonly state:         'waiting' | 'held' | 'refused';
  /** `null` while waiting. */
  readonly reason:        BoardDocumentsCommitReasonDocument | null;
  /** The main checkout's files that stop the landing while held; empty otherwise. */
  readonly blockingFiles: readonly string[];
  /** Git's own text of a refused commit; `null` otherwise. */
  readonly gitFailure:    string | null;
}

/** The one draft: of edit mode, or of a setup, which only an Apply applies. */
export interface PipelineDraftDocument {
  readonly purpose:              PipelineDraftPurposeDocument;
  /** The version the draft copies; `null` where no version exists. */
  readonly baseVersionNumber:    number | null;
  /** The revision an edit names; an edit of an earlier one is refused. */
  readonly revision:             number;
  readonly definition:           PipelineRecordDefinitionDocument;
  readonly changes:              readonly DraftChangeDocument[];
  /** "Discard N changes?": zero whenever the draft no longer differs from its base. */
  readonly changeCount:          number;
  /** Update and Discard are offered only while the draft differs from its base. */
  readonly differs:              boolean;
  /** From forge 7.5: the board documents "Update pipeline" commits with the version. */
  readonly boardDocumentChanges: readonly BoardDocumentChangeDocument[];
  /** From forge 7.5. */
  readonly leftDialogs:          readonly LeftDialogDocument[];
  /** From forge 7.5: the update that waits for its board documents' commit, or was refused it; `null` otherwise. */
  readonly updateRequest:        PipelineUpdateRequestDocument | null;
  /** From forge 7.7: the pipeline agent beside one board document of the draft; `null` while none was started. */
  readonly documentAgent:        PipelineDocumentAgentDocument | null;
}

/** How the pipeline agent beside a board document writes it: each write held for the user's word, or saved at once. From forge 7.7. */
export type DocumentAgentWritesDocument = 'ask-first' | 'auto-apply';

/** The agent's write held under "Ask first": the whole text of its document, until the user applies or discards it. From forge 7.7. */
export interface ProposedDocumentEditDocument {
  readonly markdown: string;
  readonly at:       string;
}

/** The pipeline agent beside a board document of the draft: its job, the document, how it writes and its held write. From forge 7.7. */
export interface PipelineDocumentAgentDocument {
  readonly jobId:        string;
  readonly document:     BoardDocumentDocument;
  readonly writes:       DocumentAgentWritesDocument;
  readonly proposedEdit: ProposedDocumentEditDocument | null;
}

/** `GET /api/v1/pipeline/draft`. */
export type PipelineDraftReadingDocument =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly draft: PipelineDraftDocument }
  | UnreadablePipelineRecordDocument;

/** Where the draft stands, without its definition. */
export interface PipelineDraftSummaryDocument {
  readonly purpose:           PipelineDraftPurposeDocument;
  readonly baseVersionNumber: number | null;
  readonly revision:          number;
  readonly changeCount:       number;
  readonly differs:           boolean;
}

/** What forge's rules let a hook do at one hook point, judged on a new hook there, so a dialog offers no choice forge refuses. */
export interface HookPointOffersDocument {
  readonly readsTheCode:     boolean;
  /** "May change the code", for an agent hook. */
  readonly changesTheCode:   boolean;
  readonly returnsTheWork:   boolean;
  readonly haltsForYou:      boolean;
  /** From forge 6.4: a hook done by User may stand here; after the merge none may, since it would hold a ticket already on main. */
  readonly doneByYou:        boolean;
  /** From forge 6.4: a hook done by User may name the code of the ticket. */
  readonly signsOffTheCode:  boolean;
  /** From forge 6.4: the files forge keeps that an agent's Context or a script's Reads may name here, in the order a menu ends with them. */
  readonly keptByForgeFiles: readonly KeptByForgeFileDocument[];
}

/** A new hook's fields as its dialog starts them, the count a new "Returns the work" starts at, and what each hook point offers. From forge 6.2. */
export interface HookRulesDocument {
  readonly newAgentHook:      Omit<AgentHookFieldsDocument, 'name'>;
  readonly newScriptHook:     Omit<ScriptHookFieldsDocument, 'name'>;
  /** From forge 6.4. */
  readonly newSignOffHook:    Omit<SignOffHookFieldsDocument, 'name'>;
  readonly returnCount:       number;
  readonly offersAtHookPoint: { readonly [HookPoint in HookPointNameDocument]: HookPointOffersDocument };
}

/** Where a gate's statistics come from: its runs, before any run its benchmark, or neither yet. From forge 7.4. */
export type GateStatisticsSourceDocument = 'runs' | 'benchmark' | 'none';

/** One gate over its newest runs, or a gate of the setup's draft over its benchmark; a run that could not run counts for nothing. From forge 7.4. */
export interface GateStatisticsDocument {
  readonly gateId:              GateIdDocument;
  readonly source:              GateStatisticsSourceDocument;
  /** The median time of the runs counted, or the benchmark's time; `null` with neither. Recorded and shown only. */
  readonly typicalMilliseconds: number | null;
  readonly redCount:            number;
  readonly runsCounted:         number;
}

/**
 * Each gate of the applied version in its order, from forge 7.7 then each gate of the setup's draft the applied version lacks, and how many
 * newest runs a gate's figures read. From forge 7.4.
 */
export interface GatesStatisticsDocument {
  readonly runsCountedAtMost: number;
  readonly gates:             readonly GateStatisticsDocument[];
}

/**
 * One prepare step of the applied version over its newest runs, a job's install included, as many as a gate's figures read: `none` before
 * any run. A run that did not pass is a failed setup, never a red gate. From forge 7.8.
 */
export interface PrepareStepStatisticsDocument {
  readonly prepareStepId:       PrepareStepIdDocument;
  readonly source:              'runs' | 'none';
  /** The median time of the runs counted; `null` with none. Recorded and shown only. */
  readonly typicalMilliseconds: number | null;
  readonly failedCount:         number;
  readonly runsCounted:         number;
}

/** When each prepare step runs: once per worktree, and again after each merge of the main line into it. From forge 7.4. */
export type PrepareStepsRunDocument = 'once-per-worktree-and-after-each-merge-of-the-main-line';

/**
 * The board document's part: the applied version with its definition, where the draft stands, the rules of a new hook, and from forge 7.4
 * the gates' statistics and when the prepare steps run.
 */
export interface BoardPipelineRecordDocument {
  readonly appliedVersion:
    | { readonly readingVerdict: 'absent' }
    | { readonly readingVerdict: 'readable'; readonly version: PipelineVersionDocument }
    | UnreadablePipelineRecordDocument;
  readonly draft:
    | { readonly readingVerdict: 'absent' }
    | { readonly readingVerdict: 'readable'; readonly draft: PipelineDraftSummaryDocument }
    | UnreadablePipelineRecordDocument;
  /** From forge 6.2. */
  readonly hookRules:             HookRulesDocument;
  /** From forge 7.4. */
  readonly gateStatistics:        GatesStatisticsDocument;
  /** From forge 7.8: each prepare step of the applied version in its order, none with no version applied. */
  readonly prepareStepStatistics: readonly PrepareStepStatisticsDocument[];
  /** From forge 7.4. */
  readonly prepareStepsRun:       PrepareStepsRunDocument;
}

export type GateFieldsDocument = Omit<GateDefinitionDocument, 'gateId' | 'forgeOnly'>;

export type PrepareStepFieldsDocument = Omit<PrepareStepDefinitionDocument, 'prepareStepId'>;

export type AgentHookFieldsDocument = Omit<AgentHookDocument, 'hookId'>;

export type ScriptHookFieldsDocument = Omit<ScriptHookDocument, 'hookId'>;

export type SignOffHookFieldsDocument = Omit<SignOffHookDocument, 'hookId'>;

/** A hook's fields as its dialog shows them: the whole hook but the id forge issues. Saved, the work may pass to another kind. */
export type HookFieldsDocument = AgentHookFieldsDocument | ScriptHookFieldsDocument | SignOffHookFieldsDocument;

/** One edit of the draft, a closed shape carrying whole values; a command's edits count as one change. */
export type DraftEditDocument =
  | { readonly kind: 'set-ticket-route'; readonly route: TicketRouteDocument }
  | { readonly kind: 'set-review-phase'; readonly enabled: boolean }
  | { readonly kind: 'set-code-approver'; readonly codeApprover: CodeApproverDocument }
  /** From forge 7.3 also a gate step's switch: Airlock merge's sets "Run merge gates". */
  | { readonly kind: 'set-step-switch'; readonly stepKey: SwitchableApprovalStepKeyDocument | GateStepKeyDocument; readonly enabled: boolean }
  /**
   * An absent field keeps the stored value. `model` and `effort` on every agent step but `ticket`, which keeps its stored pair; `thresholdLines`
   * on `re-review` only; from forge 7.3 `turnsUntilFirstDelivery` on `spec`, `ticket` and `plan`, `howThePlanIsMade` on `plan`, `boundTurns`
   * on `builder`, `reviewer` and `re-review`, and `readsTheCode` on the last two. A field sent to a step that does not hold it is refused
   * `draft-edit-field-not-of-its-step`.
   */
  | {
    readonly kind:                     'save-agent-step';
    readonly stepKey:                  AgentStepKeyDocument;
    readonly name:                     string;
    readonly model?:                   AgentModel;
    readonly effort?:                  AgentEffort;
    readonly thresholdLines?:          number;
    readonly context?:                 readonly StepContextEntryDocument[];
    readonly delivers?:                readonly DeliversEntryDocument[];
    readonly turnsUntilFirstDelivery?: number;
    readonly howThePlanIsMade?:        HowThePlanIsMadeDocument;
    readonly boundTurns?:              number;
    readonly readsTheCode?:            boolean;
  }
  /**
   * `reReviewAfterConflictThresholdLines` is required on `airlock-merge` and absent on the other gate steps; from forge 7.3 an absent
   * `whenAGateFails` keeps the stored choice.
   */
  | {
    readonly kind:                                 'save-gate-step';
    readonly stepKey:                              GateStepKeyDocument;
    readonly name:                                 string;
    readonly placedGateIds:                        readonly GateIdDocument[];
    readonly reReviewAfterConflictThresholdLines?: number;
    readonly whenAGateFails?:                      GateFailureActionDocument;
  }
  /**
   * From forge 6.4 with its lists: an absent field keeps the stored value; the threshold on `approve-the-code` only. An entry picked into
   * one list that the other list held is moved there, so a dialog may send both lists as they stand.
   */
  | {
    readonly kind:                                'save-approval-step';
    readonly stepKey:                             ApprovalStepKeyDocument;
    readonly name:                                string;
    readonly mustSignOff?:                        readonly ApprovalEntryDocument[];
    readonly alsoSee?:                            readonly ApprovalEntryDocument[];
    readonly showMe?:                             ShowMeDocument;
    readonly askedAgainAfterMergeThresholdLines?: number;
  }
  /** A new gate, placed last in `placeInGateStep`, or nowhere. */
  | { readonly kind: 'define-gate'; readonly gate: GateFieldsDocument; readonly placeInGateStep: GateStepKeyDocument | null; readonly forgeOnly?: boolean }
  /** An absent `forgeOnly` keeps the stored mark. */
  | { readonly kind: 'save-gate'; readonly gateId: GateIdDocument; readonly gate: GateFieldsDocument; readonly forgeOnly?: boolean }
  | { readonly kind: 'remove-gate'; readonly gateId: GateIdDocument }
  | { readonly kind: 'add-prepare-step'; readonly prepareStep: PrepareStepFieldsDocument }
  | { readonly kind: 'save-prepare-step'; readonly prepareStepId: PrepareStepIdDocument; readonly prepareStep: PrepareStepFieldsDocument }
  | { readonly kind: 'remove-prepare-step'; readonly prepareStepId: PrepareStepIdDocument }
  /** Every prepare step's id in the new order. */
  | { readonly kind: 'order-prepare-steps'; readonly prepareStepIds: readonly PrepareStepIdDocument[] }
  /** "Stored in", from forge 6.1: tickets filed after the version that holds it use it; a ticket already filed keeps its own. */
  | { readonly kind: 'set-ticket-artifact-storage'; readonly adapterId: string }
  /**
   * From forge 6.2: a new hook, appended to the hook point's list under the next id forge issues; from forge 7.5 under the id its left "Add a
   * hook" reserved, so the instructions written for it on the way belong to it.
   */
  | { readonly kind: 'add-hook'; readonly hookPoint: HookPointNameDocument; readonly hook: HookFieldsDocument; readonly reservedHookId?: HookIdDocument }
  /** The whole hook; its kind of work may change. */
  | { readonly kind: 'save-hook'; readonly hookId: HookIdDocument; readonly hook: HookFieldsDocument }
  /** Placed last at the hook point, a dormant one or its own too. */
  | { readonly kind: 'move-hook'; readonly hookId: HookIdDocument; readonly toHookPoint: HookPointNameDocument }
  /** Its instructions stay under `forge/agents/`. */
  | { readonly kind: 'remove-hook'; readonly hookId: HookIdDocument }
  /** From forge 7.5: a board document's whole text; it changes no definition, and only its first save in the draft counts as a change. */
  | { readonly kind: 'write-board-document'; readonly document: BoardDocumentDocument; readonly markdown: string }
  /** From forge 7.5, "Copy and change": the draft holds a copy of forge's default for the step, with the default's text as its origin. */
  | { readonly kind: 'copy-instructions'; readonly agentStep: CopyableAgentStepDocument }
  /** From forge 7.5, "Back to forge's default": the draft holds the step's copy no longer, and an update removes it and its origin. */
  | { readonly kind: 'return-instructions-to-default'; readonly agentStep: CopyableAgentStepDocument };

/** A dialog left for another, as its primary would send it: "Add a hook" names its reserved id once forge issued it. From forge 7.5. */
export type LeftDialogLeaveDocument = {
  readonly kind:        'leave';
  readonly dialog:      LeftDialogOriginDocument | { readonly kind: 'add-a-hook'; readonly hookPoint: HookPointNameDocument };
  readonly unsavedEdit: UnsavedEditDocument;
};

/** The commands of the one draft and its versions, from forge 6.0. */
export type ForgePipelineRecordCommand =
  /** `revision` is the draft's as read, `0` while none is open. */
  | { readonly kind: 'pipeline-edit'; readonly revision: number; readonly edits: readonly DraftEditDocument[] }
  /** The draft the edits would leave, or the refusal they would meet; nothing is stored. */
  | { readonly kind: 'pipeline-edit-check'; readonly revision: number; readonly edits: readonly DraftEditDocument[] }
  | { readonly kind: 'pipeline-update' }
  | { readonly kind: 'pipeline-discard' }
  /** `discardsDraft` only after the view warned that the draft's changes go; without it a draft with changes refuses the rollback. */
  | { readonly kind: 'pipeline-rollback'; readonly versionNumber: number; readonly discardsDraft?: boolean }
  /** From forge 7.5: a dialog left for another with its unsaved values, which is no change and raises no revision. */
  | { readonly kind: 'pipeline-dialog-leave'; readonly move: LeftDialogLeaveDocument }
  /** From forge 7.5: a left dialog saved, cancelled or closed. No change. */
  | { readonly kind: 'pipeline-dialog-drop'; readonly move: { readonly kind: 'drop'; readonly dialog: LeftDialogOriginDocument } };

/**
 * The `result` of a command of the one draft: the draft it left, `null` once removed, or the version it applied. From forge 7.5 an update of
 * a draft whose board documents differ from the main line answers the draft, whose `updateRequest` waits for their commit.
 */
export type PipelineRecordCommandResultDocument =
  | {
    readonly kind:  'pipeline-edit' | 'pipeline-edit-check' | 'pipeline-discard' | 'pipeline-dialog-leave' | 'pipeline-dialog-drop';
    readonly draft: PipelineDraftDocument | null;
  }
  | { readonly kind: 'pipeline-update'; readonly draft: PipelineDraftDocument }
  | { readonly kind: 'pipeline-update' | 'pipeline-rollback'; readonly version: PipelineVersionDocument };
