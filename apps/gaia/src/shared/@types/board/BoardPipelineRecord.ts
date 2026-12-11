/**
 * A forge's pipeline record as Gaia holds it: the definition a version and the draft hold with each approval's lists and each hook point's
 * hooks, the applied versions, the one draft with its count of changes, the rules of a new hook, the typed edits and commands of that
 * draft, and where a refused edit falls. Values only: a view words every step key and kind.
 */
import type { BoardAgentEffort, BoardAgentModel, BoardDocumentAgentWrites } from './BoardVocabulary.ts';

export type BoardTicketRoute = 'single-ticket' | 'spec-then-plan';

export type BoardCodeApprover = 'you-approve-the-code' | 'airlock-only';

/** Issued by the forge and never given to a second gate, so a name may repeat. */
export type BoardGateId = `gate-${number}`;

export type BoardPrepareStepId = `prepare-${number}`;

/** Issued by the forge and never given to a second hook; it names the hook's instructions, so a rename keeps them. */
export type BoardHookId = `hook-${number}`;

/** The seven places between the pipeline's rows where hooks run, in run order. */
export type BoardHookPointName =
  | 'after-the-spec-or-ticket-step'
  | 'after-the-plan'
  | 'after-the-ticket'
  | 'after-the-build'
  | 'after-the-review'
  | 'after-approve-the-code'
  | 'after-the-merge';

/** Each step of the pipeline by a key no rename moves. */
export type BoardStepKey =
  | 'spec' | 'approve-the-spec' | 'plan' | 'approve-the-plan-and-test-criteria'
  | 'ticket' | 'approve-the-ticket'
  | 'builder' | 'build-gates'
  | 'review-gates' | 'reviewer' | 're-review'
  | 'approve-the-code' | 'airlock-merge';

export type BoardAgentStepKey = Extract<BoardStepKey, 'spec' | 'plan' | 'ticket' | 'builder' | 'reviewer' | 're-review'>;

/** The six step agents whose instructions a board may copy. */
export type BoardCopyableAgentStep = BoardAgentStepKey;

export type BoardGateStepKey = Extract<BoardStepKey, 'build-gates' | 'review-gates' | 'airlock-merge'>;

export type BoardSwitchableApprovalStepKey = Extract<BoardStepKey, 'approve-the-spec' | 'approve-the-plan-and-test-criteria' | 'approve-the-ticket'>;

export type BoardApprovalStepKey = BoardSwitchableApprovalStepKey | Extract<BoardStepKey, 'approve-the-code'>;

/** How many files a Delivers entry expects; `atMost` is `null` for no bound. */
export type BoardDeliversExpectation =
  | { readonly kind: 'exactly-one' }
  | { readonly kind: 'at-least-one'; readonly atMost: number | null }
  | { readonly kind: 'any-number'; readonly atMost: number | null };

/** One file name a step delivers, in which `*` stands for any run of characters. */
export interface BoardDeliversEntry {
  readonly fileName: string;
  readonly expects:  BoardDeliversExpectation;
}

/** One entry of an agent step's Context: a file an earlier row delivers, by the exact text of its entry, or the constitution. */
export type BoardStepContextEntry = { readonly kind: 'delivered-file'; readonly fileName: string } | { readonly kind: 'constitution' };

export interface BoardAgentStep {
  readonly name:     string;
  readonly model:    BoardAgentModel;
  readonly effort:   BoardAgentEffort;
  /** What the step's agent is given; an entry whose only deliverer is off or on the route not taken is kept, dormant. */
  readonly context:  readonly BoardStepContextEntry[];
  readonly delivers: readonly BoardDeliversEntry[];
}

/** Spec, Ticket and Plan: bound in turns only until their first delivery. */
export interface BoardDocumentAgentStep extends BoardAgentStep {
  readonly turnsUntilFirstDelivery: number;
}

/** Whether the planner writes the plan alone, or in a conversation with User. */
export type BoardHowThePlanIsMade = 'the-planner-works-alone' | 'in-a-conversation-with-you';

export interface BoardPlanAgentStep extends BoardDocumentAgentStep {
  readonly howThePlanIsMade: BoardHowThePlanIsMade;
}

/** A bound over the turns of the builder's session, which "Builder fixes the merge" resumes; a bound over 200 is stored. */
export interface BoardBuilderStep extends BoardAgentStep {
  readonly boundTurns: number;
}

/** Without "A snapshot of the code" (`readsTheCode`) the reviewer makes no fix, and the builder takes the work it returns. */
export interface BoardReviewerStep extends BoardAgentStep {
  readonly boundTurns:   number;
  readonly readsTheCode: boolean;
}

export interface BoardReReviewStep extends BoardReviewerStep {
  /** A fix over this many lines is re-reviewed. */
  readonly thresholdLines: number;
}

/** What the person is shown of a file asked again: the change since their last sign-off, or the whole file. */
export type BoardShowMe = 'what-changed-since-signed-off' | 'the-whole-artifact';

/** One entry of an approval step's lists: a file an earlier row delivers, by the exact text of its entry, or the constitution. */
export type BoardApprovalEntry = { readonly kind: 'delivered-file'; readonly fileName: string } | { readonly kind: 'constitution' };

/** One entry of a hook done by User's lists: also the code of the ticket, from the build on. */
export type BoardSignOffHookEntry = BoardApprovalEntry | { readonly kind: 'the-code' };

/**
 * The two lists of an approval and what it shows of a file asked again: no file is in both, and "You must sign off" holds one at least, but
 * at Approve the code, whose fixed row signs off the code.
 */
export interface BoardApprovalLists<Entry extends BoardSignOffHookEntry> {
  readonly mustSignOff: readonly Entry[];
  readonly alsoSee:     readonly Entry[];
  readonly showMe:      BoardShowMe;
}

export interface BoardApprovalStep extends BoardApprovalLists<BoardApprovalEntry> {
  readonly name: string;
}

export interface BoardSwitchableApprovalStep extends BoardApprovalStep {
  readonly enabled: boolean;
}

/** Its fixed rows, the code of the ticket to sign off and the notes of earlier reviews to see, are always there, so its lists hold neither. */
export interface BoardCodeApprovalStep extends BoardApprovalStep {
  /** An agent's change at the merge over this many lines asks the person again. */
  readonly askedAgainAfterMergeThresholdLines: number;
}

/** What a gate step does at a red: returns the work to the last agent that worked on the code at most its count, or waits for User. */
export type BoardGateFailureAction = { readonly kind: 'returns-the-work'; readonly atMostTimes: number } | { readonly kind: 'halts-for-you' };

/** A step that places gates, each by its id, in its run order, and says what a red does. */
export interface BoardGateStep {
  readonly name:           string;
  readonly placedGateIds:  readonly BoardGateId[];
  readonly whenAGateFails: BoardGateFailureAction;
}

/** Build gates and Review gates, which "Run build gates" and "Run review gates" switch. */
export interface BoardSwitchableGateStep extends BoardGateStep {
  readonly enabled: boolean;
}

/** Never off: its gates are the merge train, which "Run merge gates" switches. */
export interface BoardAirlockMergeStep extends BoardGateStep {
  readonly runMergeGates:                       boolean;
  readonly reReviewAfterConflictThresholdLines: number;
}

/** Both routes are kept; `route` says which one runs. */
export interface BoardTicketPhase {
  readonly route:          BoardTicketRoute;
  readonly spec:           BoardDocumentAgentStep;
  readonly specApproval:   BoardSwitchableApprovalStep;
  readonly plan:           BoardPlanAgentStep;
  readonly planApproval:   BoardSwitchableApprovalStep;
  readonly ticket:         BoardDocumentAgentStep;
  readonly ticketApproval: BoardSwitchableApprovalStep;
}

export interface BoardBuildPhase {
  readonly builder:    BoardBuilderStep;
  readonly buildGates: BoardSwitchableGateStep;
}

export interface BoardReviewPhase {
  readonly enabled:     boolean;
  readonly reviewGates: BoardSwitchableGateStep;
  readonly reviewer:    BoardReviewerStep;
  readonly reReview:    BoardReReviewStep;
}

export interface BoardMergePhase {
  readonly codeApprover: BoardCodeApprover;
  /** Kept, and not run, while the Airlock alone approves the merge. */
  readonly codeApproval: BoardCodeApprovalStep;
  readonly airlockMerge: BoardAirlockMergeStep;
}

export type BoardNetworkReach = { readonly kind: 'does-not-reach' } | { readonly kind: 'reaches'; readonly domains: readonly string[] };

/** A gate placed in no gate step runs nowhere. */
export interface BoardGateDefinition {
  readonly gateId:                BoardGateId;
  readonly name:                  string;
  /** `null` runs it in the project's folder; a folder leading with `/` is from the repository's root. */
  readonly folder:                string | null;
  readonly command:               string;
  readonly fixCommand:            string | null;
  readonly network:               BoardNetworkReach;
  readonly writesOutsideWorktree: readonly string[];
  readonly definedBy:             readonly string[];
  readonly forgeOnly:             boolean;
}

export interface BoardPrepareStepDefinition {
  readonly prepareStepId: BoardPrepareStepId;
  readonly name:          string;
  readonly folder:        string | null;
  readonly command:       string;
  readonly network:       BoardNetworkReach;
}

/** A file the forge keeps itself: the ticket's `meta.json`, and the notes of the reviews of the code. */
export type BoardKeptByForgeFile = 'meta.json' | 'code-approval-notes';

/**
 * One entry of an agent hook's Context or a script hook's Reads: a file an earlier row delivers, by the exact text of its entry, the
 * constitution, or a file the forge keeps, never in a list by default.
 */
export type BoardContextEntry =
  | { readonly kind: 'delivered-file'; readonly fileName: string }
  | { readonly kind: 'constitution' }
  | { readonly kind: 'kept-by-forge'; readonly file: BoardKeptByForgeFile };

/** What a hook gets of the code: none, a snapshot of the commit handed over, or, for an agent hook, the ticket's worktree. */
export type BoardAgentHookCodeAccess = 'none' | 'snapshot' | 'worktree';

export type BoardScriptHookCodeAccess = Exclude<BoardAgentHookCodeAccess, 'worktree'>;

/** What a hook's no does; a hook that returns the work does so at most its own count. */
export type BoardWhenItSaysNo =
  | { readonly kind: 'never-blocks' }
  | { readonly kind: 'returns-the-work'; readonly atMostTimes: number }
  | { readonly kind: 'halts-for-you' };

export interface BoardAgentHookFields {
  readonly name:         string;
  readonly workDoneBy:   'agent';
  readonly model:        BoardAgentModel;
  readonly effort:       BoardAgentEffort;
  readonly context:      readonly BoardContextEntry[];
  readonly codeAccess:   BoardAgentHookCodeAccess;
  readonly delivers:     readonly BoardDeliversEntry[];
  readonly network:      BoardNetworkReach;
  readonly boundTurns:   number;
  readonly whenItSaysNo: BoardWhenItSaysNo;
}

/** A secret is the name of a machine variable, never its value. */
export interface BoardScriptHookFields {
  readonly name:         string;
  readonly workDoneBy:   'script';
  readonly command:      string;
  readonly reads:        readonly BoardContextEntry[];
  readonly codeAccess:   BoardScriptHookCodeAccess;
  readonly delivers:     readonly BoardDeliversEntry[];
  readonly network:      BoardNetworkReach;
  readonly boundMinutes: number;
  readonly secrets:      readonly string[];
  readonly whenItSaysNo: BoardWhenItSaysNo;
}

/** The lists of an approval, with no bound, no network and no no: the ticket halts at it until its files are signed off. */
export interface BoardSignOffHookFields extends BoardApprovalLists<BoardSignOffHookEntry> {
  readonly name:       string;
  readonly workDoneBy: 'you';
}

/** A hook's fields as its dialog shows them: the whole hook but the id the forge issues. */
export type BoardHookFields = BoardAgentHookFields | BoardScriptHookFields | BoardSignOffHookFields;

export type BoardHook = BoardHookFields & { readonly hookId: BoardHookId };

/** Each hook point's hooks in the order they run; a hook point whose step or phase is off keeps its list. */
export type BoardHookPointLists = { readonly [HookPoint in BoardHookPointName]: readonly BoardHook[] };

/** What the forge's rules let a new hook do at one hook point. */
export interface BoardHookPointOffers {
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
  readonly keptByForgeFiles: readonly BoardKeptByForgeFile[];
}

/** A new hook's fields as its dialog starts them, the count a new "Returns the work" starts at, and what each hook point offers. */
export interface BoardHookRules {
  readonly newAgentHook:      Omit<BoardAgentHookFields, 'name'>;
  readonly newScriptHook:     Omit<BoardScriptHookFields, 'name'>;
  readonly newSignOffHook:    Omit<BoardSignOffHookFields, 'name'>;
  readonly returnCount:       number;
  readonly offersAtHookPoint: { readonly [HookPoint in BoardHookPointName]: BoardHookPointOffers };
}

/** The pipeline itself, as a version and the draft hold it. */
export interface BoardPipelineRecordDefinition {
  readonly ticketPhase:           BoardTicketPhase;
  readonly buildPhase:            BoardBuildPhase;
  readonly reviewPhase:           BoardReviewPhase;
  readonly mergePhase:            BoardMergePhase;
  readonly hookPoints:            BoardHookPointLists;
  readonly gates:                 readonly BoardGateDefinition[];
  /** In run order. */
  readonly prepareSteps:          readonly BoardPrepareStepDefinition[];
  /** Where a ticket's artifacts are stored: an installed storage by its id. */
  readonly ticketArtifactStorage: { readonly adapterId: string };
}

/** The four phases of a definition, and of the pipeline one ticket runs on. */
export type BoardPipelinePhases = Pick<BoardPipelineRecordDefinition, 'ticketPhase' | 'buildPhase' | 'reviewPhase' | 'mergePhase'>;

export type BoardPipelineApplicationKind = 'apply-pipeline' | 'update-pipeline' | 'rollback';

/** How a version or a change came, never a client's name. */
export type BoardAppliedThrough = 'command-line' | 'api';

/** One applied version without its definition; User applied every one. */
export interface BoardPipelineVersionSummary {
  readonly versionNumber:        number;
  readonly appliedAt:            string;
  readonly application:          BoardPipelineApplicationKind;
  readonly appliedThrough:       BoardAppliedThrough;
  /** On a rollback, the version whose definition this one copies; `null` otherwise. */
  readonly rolledBackTo:         number | null;
  /** The main line's commit of the board artifacts this version's update landed; `null` where it committed none. */
  readonly boardDocumentsCommit: string | null;
}

export interface BoardPipelineVersion extends BoardPipelineVersionSummary {
  readonly definition: BoardPipelineRecordDefinition;
}

/** A record of an earlier format, which is set up again, or one the forge cannot read, with the reason the forge worded. */
export type BoardUnreadablePipelineRecord = { readonly readingVerdict: 'older' } | { readonly readingVerdict: 'malformed'; readonly reason: string };

/** Every applied version, lowest number first, so the applied one is last. */
export type BoardPipelineVersions =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly versions: readonly BoardPipelineVersionSummary[]; readonly appliedVersionNumber: number }
  | BoardUnreadablePipelineRecord;

export type BoardPipelineVersionReading = { readonly readingVerdict: 'readable'; readonly version: BoardPipelineVersion } | BoardUnreadablePipelineRecord;

export type BoardPhaseWithASwitch = 'ticket' | 'review' | 'merge';

export type BoardRowReference =
  | { readonly kind: 'step'; readonly stepKey: BoardStepKey }
  | { readonly kind: 'hook'; readonly hookId: BoardHookId }
  | { readonly kind: 'gate'; readonly gateId: BoardGateId }
  | { readonly kind: 'prepare-step'; readonly prepareStepId: BoardPrepareStepId }
  | { readonly kind: 'phase'; readonly phase: BoardPhaseWithASwitch };

/** Where a refused edit of the draft falls: the row a view shows it at and the field under it, `null` for each that none is named. */
export interface BoardPipelineDraftRefusalPlace {
  readonly row:   BoardRowReference | null;
  readonly field: string | null;
}

export type BoardDraftChangeAuthor = 'user' | 'pipeline-agent';

/** A row a change names: a row of the definition, or the board artifact a write, a copy or a return changed. */
export type BoardDraftChangeRow = BoardRowReference | { readonly kind: 'artifact'; readonly artifact: BoardArtifactReference };

/** One saved dialog or one direct action. */
export interface BoardPipelineDraftChange {
  readonly changeNumber: number;
  readonly by:           BoardDraftChangeAuthor;
  readonly through:      BoardAppliedThrough;
  readonly editKinds:    readonly BoardPipelineDraftEditKind[];
  readonly rows:         readonly BoardDraftChangeRow[];
  readonly at:           string;
}

export type BoardPipelineDraftPurpose = 'edit' | 'setup';

/** A board artifact the draft may change: the constitution, a step's copy of the forge's default instructions, or an agent hook's own. */
export type BoardArtifactReference =
  | { readonly kind: 'constitution' }
  | { readonly kind: 'instructions-copy'; readonly agentStep: BoardCopyableAgentStep }
  | { readonly kind: 'hook-instructions'; readonly hookId: BoardHookId };

/** What the draft does to a board artifact: writes its text, makes a copy of the forge's default, or removes it. */
export type BoardArtifactChangeKind = 'write' | 'copy-from-default' | 'remove';

export interface BoardArtifactChange {
  readonly artifact: BoardArtifactReference;
  readonly change:   BoardArtifactChangeKind;
}

/** The dialog a left dialog was: a row's own, or one that adds a row and has none yet. */
export type BoardLeftDialogOrigin =
  | { readonly kind: 'row'; readonly row: BoardRowReference }
  | { readonly kind: 'add-a-hook'; readonly hookPoint: BoardHookPointName; readonly reservedHookId: BoardHookId }
  | { readonly kind: 'new-gate'; readonly placeInGateStep: BoardGateStepKey | null }
  | { readonly kind: 'add-a-prepare-step' };

/** A dialog left for another, with the unsaved values its primary would send: no change, never counted, never applied. */
export interface BoardLeftDialog {
  readonly dialog:      BoardLeftDialogOrigin;
  readonly unsavedEdit: Readonly<Record<string, unknown>>;
}

/** Why the main line holds the board artifacts' commit of an update, or refused it, as a code a view words. */
export type BoardArtifactsCommitReason =
  | 'not-on-target-branch'
  | 'dirty-checkout'
  | 'target-file-held'
  | 'git-failed'
  | 'constitution-commit-unsigned'
  | 'constitution-commit-unexpected-paths'
  | 'constitution-moved'
  | 'board-document-on-main';

/** "Update pipeline" waiting for the main line's Airlock to commit the board artifacts, held while the main checkout stops it, or refused. */
export interface BoardPipelineUpdateRequest {
  readonly through:       BoardAppliedThrough;
  readonly state:         'waiting' | 'held' | 'refused';
  readonly reason:        BoardArtifactsCommitReason | null;
  readonly blockingFiles: readonly string[];
  /** Git's own text of a refused commit; `null` otherwise. */
  readonly gitFailure:    string | null;
}

/** Where the one draft stands, without its definition. */
export interface BoardPipelineDraftSummary {
  readonly purpose:           BoardPipelineDraftPurpose;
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
export interface BoardPipelineDraft extends BoardPipelineDraftSummary {
  readonly definition:      BoardPipelineRecordDefinition;
  readonly changes:         readonly BoardPipelineDraftChange[];
  /** The board artifacts "Update pipeline" commits with the version. */
  readonly artifactChanges: readonly BoardArtifactChange[];
  readonly leftDialogs:     readonly BoardLeftDialog[];
  /** The update that waits for its board artifacts' commit, or was refused it; `null` otherwise. */
  readonly updateRequest:   BoardPipelineUpdateRequest | null;
  /** The pipeline agent beside one board artifact of the draft; `null` while none was started. */
  readonly artifactAgent:   BoardArtifactAgent | null;
}

/** The pipeline agent beside a board artifact: its job, the artifact, how it writes and the write it holds under "Ask first". */
export interface BoardArtifactAgent {
  readonly jobId:        string;
  readonly artifact:     BoardArtifactReference;
  readonly writes:       BoardDocumentAgentWrites;
  readonly proposedEdit: { readonly markdown: string; readonly at: string } | null;
}

export type BoardPipelineDraftReading =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly draft: BoardPipelineDraft }
  | BoardUnreadablePipelineRecord;

export type BoardAppliedPipelineVersion =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly version: BoardPipelineVersion }
  | BoardUnreadablePipelineRecord;

export type BoardPipelineDraftStanding =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'readable'; readonly draft: BoardPipelineDraftSummary }
  | BoardUnreadablePipelineRecord;

/** Where a gate's statistics come from: its runs, before any run its benchmark, or neither yet. */
export type BoardGateStatisticsSource = 'runs' | 'benchmark' | 'none';

/** One gate over its newest runs, or a gate of the setup's draft over its benchmark; a run that could not run counts for nothing. */
export interface BoardGateStatistics {
  readonly gateId:              BoardGateId;
  readonly source:              BoardGateStatisticsSource;
  /** The median time of the runs counted, or the benchmark's time; `null` with neither. */
  readonly typicalMilliseconds: number | null;
  readonly redCount:            number;
  readonly runsCounted:         number;
}

/**
 * Each gate of the applied version in its order, then each gate of the setup's draft the applied version lacks, and how many newest runs a
 * gate's figures read at most.
 */
export interface BoardGatesStatistics {
  readonly runsCountedAtMost: number;
  readonly gates:             readonly BoardGateStatistics[];
}

/** One prepare step of the applied version over its newest runs, a job's install included; a run that did not pass is a failed setup. */
export interface BoardPrepareStepStatistics {
  readonly prepareStepId:       BoardPrepareStepId;
  readonly source:              'runs' | 'none';
  /** The median time of the runs counted; `null` with none. */
  readonly typicalMilliseconds: number | null;
  readonly failedCount:         number;
  readonly runsCounted:         number;
}

/** When each prepare step runs: once per worktree, and again after each merge of the main line into it. */
export type BoardPrepareStepsRun = 'once-per-worktree-and-after-each-merge-of-the-main-line';

/**
 * The board's part of the record: the applied version with its definition, where the draft stands, the rules of a new hook, the gates'
 * statistics and when the prepare steps run.
 */
export interface BoardPipelineRecord {
  readonly appliedVersion:        BoardAppliedPipelineVersion;
  readonly draft:                 BoardPipelineDraftStanding;
  readonly hookRules:             BoardHookRules;
  readonly gateStatistics:        BoardGatesStatistics;
  /** Each prepare step of the applied version in its order. */
  readonly prepareStepStatistics: readonly BoardPrepareStepStatistics[];
  readonly prepareStepsRun:       BoardPrepareStepsRun;
}

export type BoardGateFields = Omit<BoardGateDefinition, 'gateId' | 'forgeOnly'>;

export type BoardPrepareStepFields = Omit<BoardPrepareStepDefinition, 'prepareStepId'>;

/** One edit of the draft, a closed shape carrying whole values; a command's edits count as one change. A `null` leaves the stored value. */
export type BoardPipelineDraftEdit =
  | { readonly kind: 'set-ticket-route'; readonly route: BoardTicketRoute }
  | { readonly kind: 'set-review-phase'; readonly enabled: boolean }
  | { readonly kind: 'set-code-approver'; readonly codeApprover: BoardCodeApprover }
  /** An approval's switch, or a gate step's: Airlock merge's is "Run merge gates". */
  | { readonly kind: 'set-step-switch'; readonly stepKey: BoardSwitchableApprovalStepKey | BoardGateStepKey; readonly enabled: boolean }
  /**
   * A `null` keeps the stored value. `model` and `effort` on every agent step but `ticket`, which keeps its stored pair; `thresholdLines` on
   * `re-review` only; `turnsUntilFirstDelivery` on `spec`, `ticket` and `plan`; `howThePlanIsMade` on `plan`; `boundTurns` on `builder`,
   * `reviewer` and `re-review`; `readsTheCode` on the last two.
   */
  | {
    readonly kind:                    'save-agent-step';
    readonly stepKey:                 BoardAgentStepKey;
    readonly name:                    string;
    readonly model:                   BoardAgentModel | null;
    readonly effort:                  BoardAgentEffort | null;
    readonly thresholdLines:          number | null;
    readonly context:                 readonly BoardStepContextEntry[] | null;
    readonly delivers:                readonly BoardDeliversEntry[] | null;
    readonly turnsUntilFirstDelivery: number | null;
    readonly howThePlanIsMade:        BoardHowThePlanIsMade | null;
    readonly boundTurns:              number | null;
    readonly readsTheCode:            boolean | null;
  }
  /** `reReviewAfterConflictThresholdLines` is required on `airlock-merge` and `null` on the other gate steps; forge refuses either otherwise. */
  | {
    readonly kind:                                'save-gate-step';
    readonly stepKey:                             BoardGateStepKey;
    readonly name:                                string;
    readonly placedGateIds:                       readonly BoardGateId[];
    readonly reReviewAfterConflictThresholdLines: number | null;
    readonly whenAGateFails:                      BoardGateFailureAction | null;
  }
  /** `askedAgainAfterMergeThresholdLines` on `approve-the-code` only; an entry picked into one list that the other held is moved there. */
  | {
    readonly kind:                               'save-approval-step';
    readonly stepKey:                            BoardApprovalStepKey;
    readonly name:                               string;
    readonly mustSignOff:                        readonly BoardApprovalEntry[] | null;
    readonly alsoSee:                            readonly BoardApprovalEntry[] | null;
    readonly showMe:                             BoardShowMe | null;
    readonly askedAgainAfterMergeThresholdLines: number | null;
  }
  /** A new gate, placed last in `placeInGateStep`, or nowhere. */
  | { readonly kind: 'define-gate'; readonly gate: BoardGateFields; readonly placeInGateStep: BoardGateStepKey | null; readonly forgeOnly: boolean | null }
  | { readonly kind: 'save-gate'; readonly gateId: BoardGateId; readonly gate: BoardGateFields; readonly forgeOnly: boolean | null }
  | { readonly kind: 'remove-gate'; readonly gateId: BoardGateId }
  | { readonly kind: 'add-prepare-step'; readonly prepareStep: BoardPrepareStepFields }
  | { readonly kind: 'save-prepare-step'; readonly prepareStepId: BoardPrepareStepId; readonly prepareStep: BoardPrepareStepFields }
  | { readonly kind: 'remove-prepare-step'; readonly prepareStepId: BoardPrepareStepId }
  /** Every prepare step's id in the new order. */
  | { readonly kind: 'order-prepare-steps'; readonly prepareStepIds: readonly BoardPrepareStepId[] }
  /** "Stored in": tickets filed after the version that holds it use it. */
  | { readonly kind: 'set-ticket-artifact-storage'; readonly adapterId: string }
  /** A new hook, appended under the next id the forge issues, or under the id its left "Add a hook" reserved. */
  | { readonly kind: 'add-hook'; readonly hookPoint: BoardHookPointName; readonly hook: BoardHookFields; readonly reservedHookId?: BoardHookId }
  /** The whole hook; its kind of work may change. */
  | { readonly kind: 'save-hook'; readonly hookId: BoardHookId; readonly hook: BoardHookFields }
  /** Placed last at the hook point. */
  | { readonly kind: 'move-hook'; readonly hookId: BoardHookId; readonly toHookPoint: BoardHookPointName }
  /** Its instructions stay on the forge's main line. */
  | { readonly kind: 'remove-hook'; readonly hookId: BoardHookId }
  /** A board artifact's whole text; it changes no definition, and only its first save in the draft counts as a change. */
  | { readonly kind: 'write-board-document'; readonly document: BoardArtifactReference; readonly markdown: string }
  /** "Copy and change": the draft holds a copy of the forge's default for the step. */
  | { readonly kind: 'copy-instructions'; readonly agentStep: BoardCopyableAgentStep }
  /** "Back to forge's default": the draft holds the step's copy no longer. */
  | { readonly kind: 'return-instructions-to-default'; readonly agentStep: BoardCopyableAgentStep };

export type BoardPipelineDraftEditKind = BoardPipelineDraftEdit['kind'];

/** The commands of the one draft and its versions, each under the forge's own kind name. */
export type BoardPipelineRecordCommand =
  /** `revision` is the draft's as read, `0` while none is open. */
  | { readonly kind: 'pipeline-edit'; readonly revision: number; readonly edits: readonly BoardPipelineDraftEdit[] }
  /** The draft the edits would leave, or the refusal they would meet; nothing is stored. */
  | { readonly kind: 'pipeline-edit-check'; readonly revision: number; readonly edits: readonly BoardPipelineDraftEdit[] }
  | { readonly kind: 'pipeline-update' }
  | { readonly kind: 'pipeline-discard' }
  /** `discardsDraft` only after the view warned that the draft's changes go. */
  | { readonly kind: 'pipeline-rollback'; readonly versionNumber: number; readonly discardsDraft: boolean }
  /** A dialog left for another with its unsaved values; "Add a hook" left the first time names no reserved id. No change. */
  | {
    readonly kind:        'pipeline-dialog-leave';
    readonly dialog:      BoardLeftDialogOrigin | { readonly kind: 'add-a-hook'; readonly hookPoint: BoardHookPointName; readonly reservedHookId: null };
    readonly unsavedEdit: Readonly<Record<string, unknown>>;
  }
  /** A left dialog saved, cancelled or closed. No change. */
  | { readonly kind: 'pipeline-dialog-drop'; readonly dialog: BoardLeftDialogOrigin };

export type BoardPipelineRecordCommandKind = BoardPipelineRecordCommand['kind'];

/**
 * What an applied command of the draft left: the draft, `null` once removed, or the version it applied; an update whose board artifacts
 * wait for their commit leaves the draft.
 */
export type BoardPipelineRecordCommandResult =
  | { readonly kind: 'pipeline-edit' | 'pipeline-edit-check' | 'pipeline-discard' | 'pipeline-dialog-leave' | 'pipeline-dialog-drop'; readonly draft: BoardPipelineDraft | null }
  | { readonly kind: 'pipeline-update'; readonly draft: BoardPipelineDraft }
  | { readonly kind: 'pipeline-update' | 'pipeline-rollback'; readonly version: BoardPipelineVersion };
