/**
 * A forge's pipeline record as the page reads it: the definition with its approvals' lists and hooks, the versions, the one draft, the
 * rules of a new hook, the typed edits and commands of that draft and where a refused edit falls, and the answers of Gaia's three routes
 * of the record. Values only: a view words every step key, kind and channel.
 */
import type { PAGE_CONTRACT_VERSIONS }                                      from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardAgentEffort, BoardAgentModel, BoardDocumentAgentWrites } from './BoardVocabulary.ts';

export type BoardTicketRouteDocument = 'single-ticket' | 'spec-then-plan';

export type BoardCodeApproverDocument = 'you-approve-the-code' | 'airlock-only';

/** Issued by the forge and never given to a second gate, so a name may repeat. */
export type BoardGateIdDocument = `gate-${number}`;

export type BoardPrepareStepIdDocument = `prepare-${number}`;

/** Issued by the forge and never given to a second hook; it names the hook's instructions, so a rename keeps them. */
export type BoardHookIdDocument = `hook-${number}`;

/** The seven places between the pipeline's rows where hooks run, in run order. */
export type BoardHookPointNameDocument =
  | 'after-the-spec-or-ticket-step'
  | 'after-the-plan'
  | 'after-the-ticket'
  | 'after-the-build'
  | 'after-the-review'
  | 'after-approve-the-code'
  | 'after-the-merge';

/** Each step of the pipeline by a key no rename moves. */
export type BoardStepKeyDocument =
  | 'spec' | 'approve-the-spec' | 'plan' | 'approve-the-plan-and-test-criteria'
  | 'ticket' | 'approve-the-ticket'
  | 'builder' | 'build-gates'
  | 'review-gates' | 'reviewer' | 're-review'
  | 'approve-the-code' | 'airlock-merge';

export type BoardAgentStepKeyDocument = Extract<BoardStepKeyDocument, 'spec' | 'plan' | 'ticket' | 'builder' | 'reviewer' | 're-review'>;

/** The six step agents whose instructions a board may copy. */
export type BoardCopyableAgentStepDocument = BoardAgentStepKeyDocument;

export type BoardGateStepKeyDocument = Extract<BoardStepKeyDocument, 'build-gates' | 'review-gates' | 'airlock-merge'>;

export type BoardSwitchableApprovalStepKeyDocument = Extract<BoardStepKeyDocument, 'approve-the-spec' | 'approve-the-plan-and-test-criteria' | 'approve-the-ticket'>;

export type BoardApprovalStepKeyDocument = BoardSwitchableApprovalStepKeyDocument | Extract<BoardStepKeyDocument, 'approve-the-code'>;

/** How many files a Delivers entry expects; `atMost` is `null` for no bound. */
export type BoardDeliversExpectationDocument =
  | { readonly kind: 'exactly-one' }
  | { readonly kind: 'at-least-one'; readonly atMost: number | null }
  | { readonly kind: 'any-number'; readonly atMost: number | null };

/** One file name a step delivers, in which `*` stands for any run of characters; a file belongs to the first entry it matches. */
export interface BoardDeliversEntryDocument {
  readonly fileName: string;
  readonly expects:  BoardDeliversExpectationDocument;
}

/** One entry of an agent step's Context: a file an earlier row delivers, by the exact text of its entry, or the constitution. */
export type BoardStepContextEntryDocument = { readonly kind: 'delivered-file'; readonly fileName: string } | { readonly kind: 'constitution' };

export interface BoardAgentStepDocument {
  readonly name:     string;
  readonly model:    BoardAgentModel;
  readonly effort:   BoardAgentEffort;
  /** What the step's agent is given; an entry whose only deliverer is off or on the route not taken is kept, dormant. */
  readonly context:  readonly BoardStepContextEntryDocument[];
  readonly delivers: readonly BoardDeliversEntryDocument[];
}

/** Spec, Ticket and Plan: bound in turns only until their first delivery. */
export interface BoardDocumentAgentStepDocument extends BoardAgentStepDocument {
  readonly turnsUntilFirstDelivery: number;
}

/** Whether the planner writes the plan alone, or in a conversation with User. */
export type BoardHowThePlanIsMadeDocument = 'the-planner-works-alone' | 'in-a-conversation-with-you';

export interface BoardPlanAgentStepDocument extends BoardDocumentAgentStepDocument {
  readonly howThePlanIsMade: BoardHowThePlanIsMadeDocument;
}

/** A bound over the turns of the builder's session, which "Builder fixes the merge" resumes; a bound over 200 is stored. */
export interface BoardBuilderStepDocument extends BoardAgentStepDocument {
  readonly boundTurns: number;
}

/** Without "A snapshot of the code" (`readsTheCode`) the reviewer makes no fix, and the builder takes the work it returns. */
export interface BoardReviewerStepDocument extends BoardAgentStepDocument {
  readonly boundTurns:   number;
  readonly readsTheCode: boolean;
}

export interface BoardReReviewStepDocument extends BoardReviewerStepDocument {
  /** A fix over this many lines is re-reviewed. */
  readonly thresholdLines: number;
}

/** What the person is shown of a file asked again: the change since their last sign-off, or the whole file. */
export type BoardShowMeDocument = 'what-changed-since-signed-off' | 'the-whole-artifact';

/** One entry of an approval step's lists: a file an earlier row delivers, by the exact text of its entry, or the constitution. */
export type BoardApprovalEntryDocument = { readonly kind: 'delivered-file'; readonly fileName: string } | { readonly kind: 'constitution' };

/** One entry of a hook done by User's lists: also the code of the ticket, from the build on. */
export type BoardSignOffHookEntryDocument = BoardApprovalEntryDocument | { readonly kind: 'the-code' };

/**
 * The two lists of an approval and what it shows of a file asked again: no file is in both, and "You must sign off" holds one at least, but
 * at Approve the code, whose fixed row signs off the code.
 */
export interface BoardApprovalListsDocument<Entry extends BoardSignOffHookEntryDocument> {
  readonly mustSignOff: readonly Entry[];
  readonly alsoSee:     readonly Entry[];
  readonly showMe:      BoardShowMeDocument;
}

export interface BoardApprovalStepDocument extends BoardApprovalListsDocument<BoardApprovalEntryDocument> {
  readonly name: string;
}

export interface BoardSwitchableApprovalStepDocument extends BoardApprovalStepDocument {
  readonly enabled: boolean;
}

/** Its fixed rows, the code of the ticket to sign off and the notes of earlier reviews to see, are always there, so its lists hold neither. */
export interface BoardCodeApprovalStepDocument extends BoardApprovalStepDocument {
  /** An agent's change at the merge over this many lines asks the person again. */
  readonly askedAgainAfterMergeThresholdLines: number;
}

/** What a gate step does at a red: returns the work to the last agent that worked on the code at most its count, or waits for User. */
export type BoardGateFailureActionDocument = { readonly kind: 'returns-the-work'; readonly atMostTimes: number } | { readonly kind: 'halts-for-you' };

/** A step that places gates, each by its id, in its run order, and says what a red does. */
export interface BoardGateStepDocument {
  readonly name:           string;
  readonly placedGateIds:  readonly BoardGateIdDocument[];
  readonly whenAGateFails: BoardGateFailureActionDocument;
}

/** Build gates and Review gates, which "Run build gates" and "Run review gates" switch. */
export interface BoardSwitchableGateStepDocument extends BoardGateStepDocument {
  readonly enabled: boolean;
}

/** Never off: its gates are the merge train, which "Run merge gates" switches. */
export interface BoardAirlockMergeStepDocument extends BoardGateStepDocument {
  readonly runMergeGates:                       boolean;
  readonly reReviewAfterConflictThresholdLines: number;
}

/** Both routes are kept; `route` says which one runs. */
export interface BoardTicketPhaseDocument {
  readonly route:          BoardTicketRouteDocument;
  readonly spec:           BoardDocumentAgentStepDocument;
  readonly specApproval:   BoardSwitchableApprovalStepDocument;
  readonly plan:           BoardPlanAgentStepDocument;
  readonly planApproval:   BoardSwitchableApprovalStepDocument;
  readonly ticket:         BoardDocumentAgentStepDocument;
  readonly ticketApproval: BoardSwitchableApprovalStepDocument;
}

export interface BoardBuildPhaseDocument {
  readonly builder:    BoardBuilderStepDocument;
  readonly buildGates: BoardSwitchableGateStepDocument;
}

export interface BoardReviewPhaseDocument {
  readonly enabled:     boolean;
  readonly reviewGates: BoardSwitchableGateStepDocument;
  readonly reviewer:    BoardReviewerStepDocument;
  readonly reReview:    BoardReReviewStepDocument;
}

export interface BoardMergePhaseDocument {
  readonly codeApprover: BoardCodeApproverDocument;
  /** Kept, and not run, while the Airlock alone approves the merge. */
  readonly codeApproval: BoardCodeApprovalStepDocument;
  readonly airlockMerge: BoardAirlockMergeStepDocument;
}

export type BoardNetworkReachDocument = { readonly kind: 'does-not-reach' } | { readonly kind: 'reaches'; readonly domains: readonly string[] };

/** A gate placed in no gate step runs nowhere. */
export interface BoardGateDefinitionDocument {
  readonly gateId:                BoardGateIdDocument;
  readonly name:                  string;
  /** `null` runs it in the project's folder; a folder leading with `/` is from the repository's root. */
  readonly folder:                string | null;
  readonly command:               string;
  readonly fixCommand:            string | null;
  readonly network:               BoardNetworkReachDocument;
  readonly writesOutsideWorktree: readonly string[];
  readonly definedBy:             readonly string[];
  readonly forgeOnly:             boolean;
}

export interface BoardPrepareStepDefinitionDocument {
  readonly prepareStepId: BoardPrepareStepIdDocument;
  readonly name:          string;
  readonly folder:        string | null;
  readonly command:       string;
  readonly network:       BoardNetworkReachDocument;
}

/** A file the forge keeps itself: the ticket's `meta.json`, and the notes of the reviews of the code. */
export type BoardKeptByForgeFileDocument = 'meta.json' | 'code-approval-notes';

/**
 * One entry of an agent hook's Context or a script hook's Reads: a file an earlier row delivers, by the exact text of its entry, the
 * constitution, or a file the forge keeps, with the source "Kept by forge" and never in a list by default.
 */
export type BoardContextEntryDocument =
  | { readonly kind: 'delivered-file'; readonly fileName: string }
  | { readonly kind: 'constitution' }
  | { readonly kind: 'kept-by-forge'; readonly file: BoardKeptByForgeFileDocument };

/** What a hook gets of the code: none, a snapshot of the commit handed over, or, for an agent hook, the ticket's worktree. */
export type BoardAgentHookCodeAccessDocument = 'none' | 'snapshot' | 'worktree';

export type BoardScriptHookCodeAccessDocument = Exclude<BoardAgentHookCodeAccessDocument, 'worktree'>;

/** What a hook's no does; a hook that returns the work does so at most its own count. */
export type BoardWhenItSaysNoDocument =
  | { readonly kind: 'never-blocks' }
  | { readonly kind: 'returns-the-work'; readonly atMostTimes: number }
  | { readonly kind: 'halts-for-you' };

/** Its instructions are the board's document named by its id on the forge's main line; no secret ever reaches it. */
export interface BoardAgentHookFieldsDocument {
  readonly name:         string;
  readonly workDoneBy:   'agent';
  readonly model:        BoardAgentModel;
  readonly effort:       BoardAgentEffort;
  readonly context:      readonly BoardContextEntryDocument[];
  readonly codeAccess:   BoardAgentHookCodeAccessDocument;
  readonly delivers:     readonly BoardDeliversEntryDocument[];
  readonly network:      BoardNetworkReachDocument;
  readonly boundTurns:   number;
  readonly whenItSaysNo: BoardWhenItSaysNoDocument;
}

/** Its program comes from the main line or the machine; a secret is the name of a machine variable, never its value. */
export interface BoardScriptHookFieldsDocument {
  readonly name:         string;
  readonly workDoneBy:   'script';
  readonly command:      string;
  readonly reads:        readonly BoardContextEntryDocument[];
  readonly codeAccess:   BoardScriptHookCodeAccessDocument;
  readonly delivers:     readonly BoardDeliversEntryDocument[];
  readonly network:      BoardNetworkReachDocument;
  readonly boundMinutes: number;
  readonly secrets:      readonly string[];
  readonly whenItSaysNo: BoardWhenItSaysNoDocument;
}

/** The lists of an approval, with no bound, no network and no no: the ticket halts at it until its files are signed off. */
export interface BoardSignOffHookFieldsDocument extends BoardApprovalListsDocument<BoardSignOffHookEntryDocument> {
  readonly name:       string;
  readonly workDoneBy: 'you';
}

/** A hook's fields as its dialog shows them: the whole hook but the id the forge issues. Saved, the work may pass to another kind. */
export type BoardHookFieldsDocument = BoardAgentHookFieldsDocument | BoardScriptHookFieldsDocument | BoardSignOffHookFieldsDocument;

export type BoardHookDocument = BoardHookFieldsDocument & { readonly hookId: BoardHookIdDocument };

/** Each hook point's hooks in the order they run; a hook point whose step or phase is off keeps its list. */
export type BoardHookPointListsDocument = { readonly [HookPoint in BoardHookPointNameDocument]: readonly BoardHookDocument[] };

/** What the forge's rules let a new hook do at one hook point, so a dialog offers no choice the forge refuses. */
export interface BoardHookPointOffersDocument {
  readonly readsTheCode:     boolean;
  /** "May change the code", for an agent hook. */
  readonly changesTheCode:   boolean;
  readonly returnsTheWork:   boolean;
  readonly haltsForYou:      boolean;
  /** A hook done by User may stand here: not after the merge. */
  readonly doneByYou:        boolean;
  /** A hook done by User may name the code of the ticket. */
  readonly signsOffTheCode:  boolean;
  /** The files the forge keeps that an agent's Context or a script's Reads may name here, in the order a menu ends with them. */
  readonly keptByForgeFiles: readonly BoardKeptByForgeFileDocument[];
}

/** A new hook's fields as its dialog starts them, the count a new "Returns the work" starts at, and what each hook point offers. */
export interface BoardHookRulesDocument {
  readonly newAgentHook:      Omit<BoardAgentHookFieldsDocument, 'name'>;
  readonly newScriptHook:     Omit<BoardScriptHookFieldsDocument, 'name'>;
  readonly newSignOffHook:    Omit<BoardSignOffHookFieldsDocument, 'name'>;
  readonly returnCount:       number;
  readonly offersAtHookPoint: { readonly [HookPoint in BoardHookPointNameDocument]: BoardHookPointOffersDocument };
}

/** The pipeline itself, as a version and the draft hold it. */
export interface BoardPipelineRecordDefinitionDocument {
  readonly ticketPhase:           BoardTicketPhaseDocument;
  readonly buildPhase:            BoardBuildPhaseDocument;
  readonly reviewPhase:           BoardReviewPhaseDocument;
  readonly mergePhase:            BoardMergePhaseDocument;
  readonly hookPoints:            BoardHookPointListsDocument;
  readonly gates:                 readonly BoardGateDefinitionDocument[];
  /** In run order. */
  readonly prepareSteps:          readonly BoardPrepareStepDefinitionDocument[];
  /** Where a ticket's artifacts are stored: an installed storage by its id; a ticket keeps the one of the version it was filed under. */
  readonly ticketArtifactStorage: { readonly adapterId: string };
}

/** The four phases of a definition, and of the pipeline one ticket runs on. */
export type BoardPipelinePhasesDocument = Pick<BoardPipelineRecordDefinitionDocument, 'ticketPhase' | 'buildPhase' | 'reviewPhase' | 'mergePhase'>;

export type BoardPipelineApplicationKindDocument = 'apply-pipeline' | 'update-pipeline' | 'rollback';

/** How a version or a change came, never a client's name. */
export type BoardAppliedThroughDocument = 'command-line' | 'api';

/** One applied version without its definition; User applied every one. */
export interface BoardPipelineVersionSummaryDocument {
  readonly versionNumber:        number;
  readonly appliedAt:            string;
  readonly application:          BoardPipelineApplicationKindDocument;
  readonly appliedThrough:       BoardAppliedThroughDocument;
  /** On a rollback, the version whose definition this one copies; `null` otherwise. */
  readonly rolledBackTo:         number | null;
  /** The main line's commit of the board artifacts this version's update landed; `null` where it committed none. */
  readonly boardDocumentsCommit: string | null;
}

export interface BoardPipelineVersionDocument extends BoardPipelineVersionSummaryDocument {
  readonly definition: BoardPipelineRecordDefinitionDocument;
}

/** A record of an earlier format, which is set up again, or one the forge cannot read, with the reason the forge worded. */
export type BoardUnreadablePipelineRecordDocument = { readonly readingVerdict: 'older' } | { readonly readingVerdict: 'malformed'; readonly reason: string };

/** Every applied version, lowest number first, so the applied one is last. */
export type BoardPipelineVersionsDocument =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly versions: readonly BoardPipelineVersionSummaryDocument[]; readonly appliedVersionNumber: number }
  | BoardUnreadablePipelineRecordDocument;

export type BoardPipelineVersionReadingDocument = { readonly readingVerdict: 'readable'; readonly version: BoardPipelineVersionDocument } | BoardUnreadablePipelineRecordDocument;

export type BoardPhaseWithASwitchDocument = 'ticket' | 'review' | 'merge';

export type BoardRowReferenceDocument =
  | { readonly kind: 'step'; readonly stepKey: BoardStepKeyDocument }
  | { readonly kind: 'hook'; readonly hookId: BoardHookIdDocument }
  | { readonly kind: 'gate'; readonly gateId: BoardGateIdDocument }
  | { readonly kind: 'prepare-step'; readonly prepareStepId: BoardPrepareStepIdDocument }
  | { readonly kind: 'phase'; readonly phase: BoardPhaseWithASwitchDocument };

/** Where a refused edit of the draft falls: the row a view shows it at and the field under it, `null` for each that none is named. */
export interface BoardPipelineDraftRefusalPlaceDocument {
  readonly row:   BoardRowReferenceDocument | null;
  readonly field: string | null;
}

export type BoardDraftChangeAuthorDocument = 'user' | 'pipeline-agent';

/** A row a change names: a row of the definition, or the board artifact a write, a copy or a return changed. */
export type BoardDraftChangeRowDocument = BoardRowReferenceDocument | { readonly kind: 'artifact'; readonly artifact: BoardArtifactReferenceDocument };

/** One saved dialog or one direct action. */
export interface BoardPipelineDraftChangeDocument {
  readonly changeNumber: number;
  readonly by:           BoardDraftChangeAuthorDocument;
  readonly through:      BoardAppliedThroughDocument;
  readonly editKinds:    readonly BoardPipelineDraftEditKindDocument[];
  readonly rows:         readonly BoardDraftChangeRowDocument[];
  readonly at:           string;
}

export type BoardPipelineDraftPurposeDocument = 'edit' | 'setup';

/** A board artifact the draft may change: the constitution, a step's copy of the forge's default instructions, or an agent hook's own. */
export type BoardArtifactReferenceDocument =
  | { readonly kind: 'constitution' }
  | { readonly kind: 'instructions-copy'; readonly agentStep: BoardCopyableAgentStepDocument }
  | { readonly kind: 'hook-instructions'; readonly hookId: BoardHookIdDocument };

/** What the draft does to a board artifact: writes its text, makes a copy of the forge's default, or removes it. */
export type BoardArtifactChangeKindDocument = 'write' | 'copy-from-default' | 'remove';

export interface BoardArtifactChangeDocument {
  readonly artifact: BoardArtifactReferenceDocument;
  readonly change:   BoardArtifactChangeKindDocument;
}

/** The dialog a left dialog was: a row's own, or one that adds a row and has none yet. */
export type BoardLeftDialogOriginDocument =
  | { readonly kind: 'row'; readonly row: BoardRowReferenceDocument }
  | { readonly kind: 'add-a-hook'; readonly hookPoint: BoardHookPointNameDocument; readonly reservedHookId: BoardHookIdDocument }
  | { readonly kind: 'new-gate'; readonly placeInGateStep: BoardGateStepKeyDocument | null }
  | { readonly kind: 'add-a-prepare-step' };

/** A dialog left for another, with the unsaved values its primary would send: no change, never counted, never applied. */
export interface BoardLeftDialogDocument {
  readonly dialog:      BoardLeftDialogOriginDocument;
  readonly unsavedEdit: Readonly<Record<string, unknown>>;
}

/** Why the main line holds the board artifacts' commit of an update, or refused it, as a code a view words. */
export type BoardArtifactsCommitReasonDocument =
  | 'not-on-target-branch'
  | 'dirty-checkout'
  | 'target-file-held'
  | 'git-failed'
  | 'constitution-commit-unsigned'
  | 'constitution-commit-unexpected-paths'
  | 'constitution-moved'
  | 'board-document-on-main';

/** "Update pipeline" waiting for the main line's Airlock to commit the board artifacts, held while the main checkout stops it, or refused. */
export interface BoardPipelineUpdateRequestDocument {
  readonly through:       BoardAppliedThroughDocument;
  readonly state:         'waiting' | 'held' | 'refused';
  readonly reason:        BoardArtifactsCommitReasonDocument | null;
  readonly blockingFiles: readonly string[];
  /** Git's own text of a refused commit; `null` otherwise. */
  readonly gitFailure:    string | null;
}

/** Where the one draft stands, without its definition. */
export interface BoardPipelineDraftSummaryDocument {
  readonly purpose:           BoardPipelineDraftPurposeDocument;
  /** The version the draft copies; `null` where no version exists. */
  readonly baseVersionNumber: number | null;
  /** The revision an edit names; an edit of an earlier one is refused. */
  readonly revision:          number;
  /** "Discard N changes?": zero whenever the draft no longer differs from its base. */
  readonly changeCount:       number;
  /** Update and Discard are offered only while the draft differs from its base. */
  readonly differs:           boolean;
}

/** The one draft: of edit mode, or of a setup, which only an Apply applies. */
export interface BoardPipelineDraftDocument extends BoardPipelineDraftSummaryDocument {
  readonly definition:      BoardPipelineRecordDefinitionDocument;
  readonly changes:         readonly BoardPipelineDraftChangeDocument[];
  /** The board artifacts "Update pipeline" commits with the version. */
  readonly artifactChanges: readonly BoardArtifactChangeDocument[];
  readonly leftDialogs:     readonly BoardLeftDialogDocument[];
  /** The update that waits for its board artifacts' commit, or was refused it; `null` otherwise. */
  readonly updateRequest:   BoardPipelineUpdateRequestDocument | null;
  /** The pipeline agent beside one board artifact of the draft; `null` while none was started. */
  readonly artifactAgent:   BoardArtifactAgentDocument | null;
}

/** The pipeline agent beside a board artifact: its job, the artifact, how it writes and the write it holds under "Ask first". */
export interface BoardArtifactAgentDocument {
  readonly jobId:        string;
  readonly artifact:     BoardArtifactReferenceDocument;
  readonly writes:       BoardDocumentAgentWrites;
  /** The whole text the agent proposes for the artifact, as markdown; `null` while it holds none. */
  readonly proposedEdit: { readonly markdown: string; readonly at: string } | null;
}

export type BoardPipelineDraftReadingDocument =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly draft: BoardPipelineDraftDocument }
  | BoardUnreadablePipelineRecordDocument;

export type BoardAppliedPipelineVersionDocument =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly version: BoardPipelineVersionDocument }
  | BoardUnreadablePipelineRecordDocument;

export type BoardPipelineDraftStandingDocument =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly draft: BoardPipelineDraftSummaryDocument }
  | BoardUnreadablePipelineRecordDocument;

/** Where a gate's statistics come from: its runs, before any run its benchmark, or neither yet. */
export type BoardGateStatisticsSourceDocument = 'runs' | 'benchmark' | 'none';

/** One gate over its newest runs, or a gate of the setup's draft over its benchmark; a run that could not run counts for nothing. */
export interface BoardGateStatisticsDocument {
  readonly gateId:              BoardGateIdDocument;
  readonly source:              BoardGateStatisticsSourceDocument;
  /** The median time of the runs counted, or the benchmark's time; `null` with neither. */
  readonly typicalMilliseconds: number | null;
  readonly redCount:            number;
  readonly runsCounted:         number;
}

/**
 * Each gate of the applied version in its order, then each gate of the setup's draft the applied version lacks, and how many newest runs a
 * gate's figures read at most.
 */
export interface BoardGatesStatisticsDocument {
  readonly runsCountedAtMost: number;
  readonly gates:             readonly BoardGateStatisticsDocument[];
}

/** One prepare step of the applied version over its newest runs, a job's install included; a run that did not pass is a failed setup. */
export interface BoardPrepareStepStatisticsDocument {
  readonly prepareStepId:       BoardPrepareStepIdDocument;
  readonly source:              'runs' | 'none';
  /** The median time of the runs counted; `null` with none. */
  readonly typicalMilliseconds: number | null;
  readonly failedCount:         number;
  readonly runsCounted:         number;
}

/** When each prepare step runs: once per worktree, and again after each merge of the main line into it. */
export type BoardPrepareStepsRunDocument = 'once-per-worktree-and-after-each-merge-of-the-main-line';

/**
 * The board's part of the record: the applied version with its definition, where the draft stands, the rules of a new hook, the gates'
 * statistics and when the prepare steps run.
 */
export interface BoardPipelineRecordDocument {
  readonly appliedVersion:        BoardAppliedPipelineVersionDocument;
  readonly draft:                 BoardPipelineDraftStandingDocument;
  readonly hookRules:             BoardHookRulesDocument;
  readonly gateStatistics:        BoardGatesStatisticsDocument;
  /** Each prepare step of the applied version in its order. */
  readonly prepareStepStatistics: readonly BoardPrepareStepStatisticsDocument[];
  readonly prepareStepsRun:       BoardPrepareStepsRunDocument;
}

export type BoardGateFieldsDocument = Omit<BoardGateDefinitionDocument, 'gateId' | 'forgeOnly'>;

export type BoardPrepareStepFieldsDocument = Omit<BoardPrepareStepDefinitionDocument, 'prepareStepId'>;

/** One edit of the draft, a closed shape carrying whole values; a command's edits count as one change. A `null` leaves the stored value. */
export type BoardPipelineDraftEditDocument =
  | { readonly kind: 'set-ticket-route'; readonly route: BoardTicketRouteDocument }
  | { readonly kind: 'set-review-phase'; readonly enabled: boolean }
  | { readonly kind: 'set-code-approver'; readonly codeApprover: BoardCodeApproverDocument }
  /** An approval's switch, or a gate step's: Airlock merge's is "Run merge gates". */
  | { readonly kind: 'set-step-switch'; readonly stepKey: BoardSwitchableApprovalStepKeyDocument | BoardGateStepKeyDocument; readonly enabled: boolean }
  /**
   * A `null` keeps the stored value. `model` and `effort` on every agent step but `ticket`, which keeps its stored pair; `thresholdLines` on
   * `re-review` only; `turnsUntilFirstDelivery` on `spec`, `ticket` and `plan`; `howThePlanIsMade` on `plan`; `boundTurns` on `builder`,
   * `reviewer` and `re-review`; `readsTheCode` on the last two.
   */
  | {
    readonly kind:                    'save-agent-step';
    readonly stepKey:                 BoardAgentStepKeyDocument;
    readonly name:                    string;
    readonly model:                   BoardAgentModel | null;
    readonly effort:                  BoardAgentEffort | null;
    readonly thresholdLines:          number | null;
    readonly context:                 readonly BoardStepContextEntryDocument[] | null;
    readonly delivers:                readonly BoardDeliversEntryDocument[] | null;
    readonly turnsUntilFirstDelivery: number | null;
    readonly howThePlanIsMade:        BoardHowThePlanIsMadeDocument | null;
    readonly boundTurns:              number | null;
    readonly readsTheCode:            boolean | null;
  }
  /** `reReviewAfterConflictThresholdLines` is required on `airlock-merge` and `null` on the other gate steps; forge refuses either otherwise. */
  | {
    readonly kind:                                'save-gate-step';
    readonly stepKey:                             BoardGateStepKeyDocument;
    readonly name:                                string;
    readonly placedGateIds:                       readonly BoardGateIdDocument[];
    readonly reReviewAfterConflictThresholdLines: number | null;
    readonly whenAGateFails:                      BoardGateFailureActionDocument | null;
  }
  /**
   * `null` keeps the stored list, "Show me" or threshold; the threshold on `approve-the-code` only. An entry picked into one list that the
   * other held is moved there, so a dialog may send both lists as they stand.
   */
  | {
    readonly kind:                               'save-approval-step';
    readonly stepKey:                            BoardApprovalStepKeyDocument;
    readonly name:                               string;
    readonly mustSignOff:                        readonly BoardApprovalEntryDocument[] | null;
    readonly alsoSee:                            readonly BoardApprovalEntryDocument[] | null;
    readonly showMe:                             BoardShowMeDocument | null;
    readonly askedAgainAfterMergeThresholdLines: number | null;
  }
  /** A new gate, placed last in `placeInGateStep`, or nowhere. */
  | { readonly kind: 'define-gate'; readonly gate: BoardGateFieldsDocument; readonly placeInGateStep: BoardGateStepKeyDocument | null; readonly forgeOnly: boolean | null }
  | { readonly kind: 'save-gate'; readonly gateId: BoardGateIdDocument; readonly gate: BoardGateFieldsDocument; readonly forgeOnly: boolean | null }
  | { readonly kind: 'remove-gate'; readonly gateId: BoardGateIdDocument }
  | { readonly kind: 'add-prepare-step'; readonly prepareStep: BoardPrepareStepFieldsDocument }
  | { readonly kind: 'save-prepare-step'; readonly prepareStepId: BoardPrepareStepIdDocument; readonly prepareStep: BoardPrepareStepFieldsDocument }
  | { readonly kind: 'remove-prepare-step'; readonly prepareStepId: BoardPrepareStepIdDocument }
  /** Every prepare step's id in the new order. */
  | { readonly kind: 'order-prepare-steps'; readonly prepareStepIds: readonly BoardPrepareStepIdDocument[] }
  /** "Stored in": tickets filed after the version that holds it use it; a ticket already filed keeps its own. */
  | { readonly kind: 'set-ticket-artifact-storage'; readonly adapterId: string }
  /** A new hook, appended under the next id the forge issues, or under the id its left "Add a hook" reserved. */
  | { readonly kind: 'add-hook'; readonly hookPoint: BoardHookPointNameDocument; readonly hook: BoardHookFieldsDocument; readonly reservedHookId?: BoardHookIdDocument }
  /** The whole hook; its kind of work may change. */
  | { readonly kind: 'save-hook'; readonly hookId: BoardHookIdDocument; readonly hook: BoardHookFieldsDocument }
  /** Placed last at the hook point, a hook point whose step or phase is off too. */
  | { readonly kind: 'move-hook'; readonly hookId: BoardHookIdDocument; readonly toHookPoint: BoardHookPointNameDocument }
  /** Its instructions stay on the forge's main line. */
  | { readonly kind: 'remove-hook'; readonly hookId: BoardHookIdDocument }
  /** A board artifact's whole text; it changes no definition, and only its first save in the draft counts as a change. */
  | { readonly kind: 'write-board-document'; readonly document: BoardArtifactReferenceDocument; readonly markdown: string }
  /** "Copy and change": the draft holds a copy of the forge's default for the step. */
  | { readonly kind: 'copy-instructions'; readonly agentStep: BoardCopyableAgentStepDocument }
  /** "Back to forge's default": the draft holds the step's copy no longer. */
  | { readonly kind: 'return-instructions-to-default'; readonly agentStep: BoardCopyableAgentStepDocument };

export type BoardPipelineDraftEditKindDocument = BoardPipelineDraftEditDocument['kind'];

/** The commands of the one draft and its versions, each under the forge's own kind name. */
export type BoardPipelineRecordCommandDocument =
  /** `revision` is the draft's as read, `0` while none is open. */
  | { readonly kind: 'pipeline-edit'; readonly revision: number; readonly edits: readonly BoardPipelineDraftEditDocument[] }
  /** The draft the edits would leave, or the refusal they would meet; nothing is stored. */
  | { readonly kind: 'pipeline-edit-check'; readonly revision: number; readonly edits: readonly BoardPipelineDraftEditDocument[] }
  | { readonly kind: 'pipeline-update' }
  | { readonly kind: 'pipeline-discard' }
  /** `discardsDraft` only after the view warned that the draft's changes go. */
  | { readonly kind: 'pipeline-rollback'; readonly versionNumber: number; readonly discardsDraft: boolean }
  /** A dialog left for another with its unsaved values; "Add a hook" left the first time names no reserved id. No change. */
  | {
    readonly kind:        'pipeline-dialog-leave';
    readonly dialog:      BoardLeftDialogOriginDocument | { readonly kind: 'add-a-hook'; readonly hookPoint: BoardHookPointNameDocument; readonly reservedHookId: null };
    readonly unsavedEdit: Readonly<Record<string, unknown>>;
  }
  /** A left dialog saved, cancelled or closed. No change. */
  | { readonly kind: 'pipeline-dialog-drop'; readonly dialog: BoardLeftDialogOriginDocument };

export type BoardPipelineRecordCommandKindDocument = BoardPipelineRecordCommandDocument['kind'];

/**
 * What an applied command of the draft left: the draft, `null` once removed, or the version it applied; an update whose board artifacts
 * wait for their commit leaves the draft.
 */
export type BoardPipelineRecordCommandResultDocument =
  | {
    readonly kind:  'pipeline-edit' | 'pipeline-edit-check' | 'pipeline-discard' | 'pipeline-dialog-leave' | 'pipeline-dialog-drop';
    readonly draft: BoardPipelineDraftDocument | null;
  }
  | { readonly kind: 'pipeline-update'; readonly draft: BoardPipelineDraftDocument }
  | { readonly kind: 'pipeline-update' | 'pipeline-rollback'; readonly version: BoardPipelineVersionDocument };

type PipelineRecordVersionKey = { readonly pipelineRecordVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaPipelineRecord };

/** `GET /api/v1/forges/<trackerId>/pipeline/versions`. */
export type PipelineVersionsAnswerDocument = PipelineRecordVersionKey & { readonly versions: BoardPipelineVersionsDocument };

/** `GET /api/v1/forges/<trackerId>/pipeline/versions/<versionNumber>`. */
export type PipelineVersionAnswerDocument = PipelineRecordVersionKey & { readonly version: BoardPipelineVersionReadingDocument };

/** `GET /api/v1/forges/<trackerId>/pipeline/draft`. */
export type PipelineDraftAnswerDocument = PipelineRecordVersionKey & { readonly draft: BoardPipelineDraftReadingDocument };
