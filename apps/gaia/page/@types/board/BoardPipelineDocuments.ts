/**
 * A forge's pipeline facts as the page reads them: the pipeline's record, the stored billing, the open setup record, the refusals, the
 * gates' runs and a step's choices. Values only: the forge words only its refusals and the label of a refusal's fix.
 */
import type { BoardAgentToolDocument, BoardPipelineAgentDocument, BoardToolRequestDocument } from './BoardAgentDocuments.ts';
import type { BoardGateIdDocument, BoardPipelineRecordDocument }                             from './BoardPipelineRecordDocuments.ts';
import type { BoardForgeRefusalDocument }                                                    from './BoardRelayDocuments.ts';
import type { BoardQuestionAnswerDocument, BoardQuestionOptionDocument }                     from './BoardTicketDocuments.ts';
import type {
  BoardAgentEffort,
  BoardAgentModel,
  BoardApplyRequestReason,
  BoardApplyRequestState,
  BoardCacheReport,
  BoardCheckedGateVerdict,
  BoardCheckState,
  BoardEditAuthor,
  BoardFindingTopic,
  BoardGateCandidacy,
  BoardGatePhase,
  BoardJobState,
  BoardPipelineAgentRole,
  BoardDocumentReadingRule,
  BoardPipelineApproval,
  BoardProfileRunState,
  BoardSetupContinueHoldKind,
  BoardSetupMode,
  BoardSetupQuestionStep,
  BoardSetupQuestionSubjectKind,
  BoardSetupStep,
  BoardSetupStepState,
  BoardSourceAnnotationKind,
  BoardStepEnding,
  BoardStepKind,
  BoardTicketDocumentKind,
  BoardTicketWritingRoute,
} from './BoardVocabulary.ts';

export interface BoardAgentPairDocument {
  readonly model:  BoardAgentModel;
  readonly effort: BoardAgentEffort;
}

export interface BoardPipelineStepDocument {
  readonly name:   string;
  readonly run:    string;
  /** The folder the step runs in; `null` runs it in the project's folder. */
  readonly runsIn: string | null;
}

export interface BoardPipelineGateDocument {
  readonly name:    string;
  readonly run:     string;
  readonly fix:     string | null;
  readonly runsIn:  string | null;
  readonly network: readonly string[];
  readonly writes:  readonly string[];
}

export type BoardInstructionDocument =
  | { readonly kind: 'constitution' }
  | { readonly kind: 'default-brief'; readonly role: BoardPipelineAgentRole }
  | { readonly kind: 'file'; readonly path: string };

/** `null` where the pipeline names none, which the role's default fills. */
export interface BoardAgentStepSettingsDocument {
  readonly model:        BoardAgentModel | null;
  readonly effort:       BoardAgentEffort | null;
  readonly instructions: readonly BoardInstructionDocument[] | null;
  /** On the builder and the reviewer only; absent is the role's default. */
  readonly documents?:   Readonly<Partial<Record<BoardTicketDocumentKind, BoardDocumentReadingRule>>>;
}

export interface BoardConditionalReReviewDocument {
  readonly thresholdLines: number;
}

export interface BoardPipelineReviewDocument {
  readonly name:     string;
  readonly reReview: BoardConditionalReReviewDocument | null;
}

export interface BoardPipelineAirlockDocument {
  readonly reReview: BoardConditionalReReviewDocument | null;
}

export type BoardBillingDocument =
  | { readonly mode: 'subscription' }
  | { readonly mode: 'api'; readonly maximumBudgetDollars: number | null };

export type BoardSetupStepStatesDocument = Readonly<Record<BoardSetupStep, BoardSetupStepState>>;

export interface BoardResearchScriptDocument {
  readonly name:          string;
  readonly run:           string;
  readonly meaning:       string;
  readonly gateCandidate: BoardGateCandidacy;
  readonly needs:         readonly string[];
}

export interface BoardResearchFindingDocument {
  readonly findingId:    string;
  readonly topic:        BoardFindingTopic;
  readonly label:        string;
  readonly value:        string | null;
  readonly sourcePaths:  readonly string[];
  readonly script:       BoardResearchScriptDocument | null;
  readonly needsRecheck: boolean;
}

export interface BoardSetupQuestionSubjectDocument {
  readonly kind:      BoardSetupQuestionSubjectKind;
  readonly reference: string;
}

export interface BoardSetupQuestionDocument {
  readonly questionId:  string;
  readonly step:        BoardSetupQuestionStep;
  readonly subject:     BoardSetupQuestionSubjectDocument | null;
  readonly question:    string;
  readonly context:     string;
  readonly options:     readonly BoardQuestionOptionDocument[];
  readonly recommended: readonly string[];
  readonly multiple:    boolean;
  readonly answer:      BoardQuestionAnswerDocument | null;
}

export interface BoardSourceAnnotationDocument {
  readonly lineText:   string;
  readonly occurrence: number;
  readonly kind:       BoardSourceAnnotationKind;
  readonly path:       string | null;
}

export interface BoardConstitutionSourcesDocument {
  readonly contributing:     boolean;
  readonly research:         boolean;
  readonly installedDefault: boolean;
}

export interface BoardConstitutionDraftDocument {
  readonly markdown:    string;
  readonly annotations: readonly BoardSourceAnnotationDocument[];
  readonly draftedFrom: BoardConstitutionSourcesDocument;
  readonly revision:    number;
}

export interface BoardSetupEditDocument {
  readonly editId:  string;
  readonly by:      BoardEditAuthor;
  /** The draft field the forge names, such as `gate:unit` or `role:builder`. */
  readonly field:   string;
  readonly summary: string;
  readonly undone:  boolean;
}

export interface BoardCheckedGateDocument {
  readonly name:    string;
  readonly verdict: BoardCheckedGateVerdict;
  readonly output:  string;
}

export interface BoardCheckResultDocument {
  readonly snapshotCommit:     string;
  readonly prepareFailedSteps: readonly (string | null)[];
  readonly prepareOutput:      string;
  readonly gates:              readonly BoardCheckedGateDocument[];
}

export interface BoardPipelineCheckDocument {
  readonly draftRevision: number;
  readonly gateNames:     readonly string[];
  readonly state:         BoardCheckState;
  readonly result:        BoardCheckResultDocument | null;
  readonly reason:        string | null;
}

/** Why the setup holds no agent: the check's code and the program path it checked. */
export interface BoardSetupAgentNotFoundDocument {
  readonly cause:       string;
  readonly programPath: string | null;
}

export interface BoardSetupRecordDocument {
  readonly setupId:                    string;
  readonly mode:                       BoardSetupMode;
  readonly stepStates:                 BoardSetupStepStatesDocument;
  /** The step the walk stands at, the one its Continue finishes. */
  readonly currentStep:                BoardSetupStep;
  /** The step to show, which "Back" and a finished step's link move with `move: 'open'`, so coming back opens the step left. */
  readonly shownStep:                  BoardSetupStep;
  /** When the shown step was opened: the date the resume line names. */
  readonly leftAt:                     string;
  /** Why no agent was found when the setup opened; `null` once one is chosen or found. */
  readonly agentNotFound:              BoardSetupAgentNotFoundDocument | null;
  /** `null` until chosen, and again once a change of agent to a vendor that does not bill that way cleared it. */
  readonly billing:                    BoardBillingDocument | null;
  /** A first setup starts with it; an update over a pipeline without one has none. */
  readonly agent:                      BoardPipelineAgentDocument | null;
  /** The design's tools, each found now. */
  readonly tools:                      readonly BoardAgentToolDocument[];
  readonly agentJobId:                 string | null;
  readonly snapshotCommit:             string | null;
  readonly readyToContinue:            readonly BoardSetupStep[];
  readonly findings:                   readonly BoardResearchFindingDocument[];
  readonly questions:                  readonly BoardSetupQuestionDocument[];
  readonly constitution:               BoardConstitutionDraftDocument | null;
  readonly draftRevision:              number;
  readonly edits:                      readonly BoardSetupEditDocument[];
  readonly replacesUnreadablePipeline: boolean;
  readonly check:                      BoardPipelineCheckDocument | null;
}

export interface BoardSetupSummaryDocument {
  readonly stackItemCount:                number;
  readonly scriptCount:                   number;
  readonly answeredResearchQuestionCount: number;
  readonly prepareStepCount:              number;
  readonly gateCountByPhase:              Readonly<Record<BoardGatePhase, number>>;
  readonly userEditsKeptCount:            number;
}

export interface BoardConstitutionOutlineDocument {
  readonly sectionCount: number;
  readonly ruleCount:    number;
}

export interface BoardApplyStateDocument {
  readonly draftRevision:       number;
  readonly resumesBoard:        boolean;
  readonly state:               BoardApplyRequestState;
  readonly reason:              BoardApplyRequestReason | null;
  readonly blockingFiles:       readonly string[];
  readonly ticketIdHoldingMain: string | null;
}

export type BoardStepsDraftEditDocument =
  | { readonly target: 'gate'; readonly name: string; readonly value: BoardPipelineGateDocument | null }
  | { readonly target: 'phase-order'; readonly phase: BoardGatePhase; readonly names: readonly string[] }
  | { readonly target: 'prepare'; readonly name: string; readonly value: BoardPipelineStepDocument | null }
  | { readonly target: 'prepare-order'; readonly names: readonly string[] }
  | { readonly target: 'review'; readonly value: BoardPipelineReviewDocument | null }
  | { readonly target: 'constitution'; readonly constitutionPath: string | null };

/** One typed edit of the draft; a `null` value removes what it names. */
export type BoardDraftEditDocument =
  | BoardStepsDraftEditDocument
  | { readonly target: 'role'; readonly role: BoardPipelineAgentRole; readonly value: BoardAgentStepSettingsDocument | null }
  | { readonly target: 'airlock'; readonly value: BoardPipelineAirlockDocument | null }
  /** `null` follows the draft's programs again. */
  | { readonly target: 'tools'; readonly value: readonly BoardToolRequestDocument[] | null }
  | { readonly target: 'approval'; readonly approval: BoardPipelineApproval; readonly value: boolean | null }
  | { readonly target: 'ticket-writing'; readonly value: BoardTicketWritingRoute | null };

/** What holds back the current step's Continue, as forge judges it; the footer words it. */
export type BoardSetupContinueHoldDocument =
  | { readonly kind: Exclude<BoardSetupContinueHoldKind, 'questions-open' | 'api-key-not-set'> }
  | { readonly kind: 'questions-open'; readonly count: number }
  | { readonly kind: 'api-key-not-set'; readonly keyVariableName: string };

/** The billing's API key by its variable, and whether the forge's environment sets it; never its value. */
export interface BoardSetupBillingKeyDocument {
  readonly keyVariableName: string;
  readonly isSet:           boolean;
}

/** What Apply commits to the main line as one commit, and the storage the setup's draft keeps tickets' artifacts in. */
export interface BoardSetupApplyFactsDocument {
  readonly committedPaths:   readonly string[];
  /** The storage's id, which the installed storages name and describe; `null` while no setup's draft can be read. */
  readonly storageAdapterId: string | null;
}

export interface BoardPipelineSetupDocument {
  readonly record:              BoardSetupRecordDocument;
  readonly summary:             BoardSetupSummaryDocument;
  readonly openQuestionCount:   number;
  readonly agentJobState:       BoardJobState | null;
  readonly mainMovedByCommits:  number;
  readonly constitutionHtml:    string | null;
  readonly constitutionOutline: BoardConstitutionOutlineDocument | null;
  readonly annotations:         readonly BoardSourceAnnotationDocument[];
  readonly readByRoles:         readonly BoardPipelineAgentRole[];
  readonly applyState:          BoardApplyStateDocument | null;
  /** The refusal an Apply of the current draft meets now, as the forge serves it; `null` when it would proceed. */
  readonly applyRefusal:        BoardForgeRefusalDocument | null;
  /** What holds back the current step's Continue now; `null` when nothing does, and on Apply. */
  readonly continueHold:        BoardSetupContinueHoldDocument | null;
  /** `null` with no agent or billing, or a billing that needs no key. */
  readonly billingKey:          BoardSetupBillingKeyDocument | null;
  readonly apply:               BoardSetupApplyFactsDocument;
}

/** The newest profile run of one gate in one phase, kept by the gate's id. */
export interface BoardGateProfileRunDocument {
  readonly profileRunId:        string;
  /** The applied pipeline's or the draft's gate the run profiled, which a rename keeps. */
  readonly gateId:              BoardGateIdDocument;
  /** The name the run executed the gate under. */
  readonly gateName:            string;
  readonly phase:               BoardGatePhase;
  readonly state:               BoardProfileRunState;
  readonly elapsedMilliseconds: number | null;
  readonly cacheReport:         BoardCacheReport | null;
}

export interface BoardGateCacheMarkDocument {
  readonly gateName:    string;
  readonly phase:       BoardGatePhase;
  readonly cacheReport: BoardCacheReport;
}

/** The newest run of one step line, in the measure of the line's bound: a sleep does not count. */
export interface BoardStepRunTimeDocument {
  readonly stepKind:        BoardStepKind;
  readonly stepName:        string;
  /** `null` for an install step. */
  readonly phase:           BoardGatePhase | null;
  readonly runMilliseconds: number;
  readonly ending:          BoardStepEnding;
  readonly at:              string;
}

export interface BoardPipelineChoicesDocument {
  readonly models:  readonly BoardAgentModel[];
  readonly efforts: readonly BoardAgentEffort[];
}

/** Everything of a forge's board about its pipeline, in one place of the board. */
export interface BoardPipelineFactsDocument {
  /** The applied version and where the one draft stands. */
  readonly record:         BoardPipelineRecordDocument;
  /** The billing the forge's settings store, which every job launches under; `null` while none is stored. */
  readonly storedBilling:  BoardBillingDocument | null;
  readonly setup:          BoardPipelineSetupDocument | null;
  readonly profileRuns:    readonly BoardGateProfileRunDocument[];
  readonly gateCacheMarks: readonly BoardGateCacheMarkDocument[];
  readonly stepRunTimes:   readonly BoardStepRunTimeDocument[];
  readonly choices:        BoardPipelineChoicesDocument;
  readonly agentDefaults:  BoardAgentPairDocument;
}
