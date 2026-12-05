/**
 * A forge's pipeline facts as Gaia holds them: the pipeline's record, the stored billing, the open setup record and its Apply refusal, the
 * gates' runs, cache marks and run times, and a step's choices. Values only: the forge words only its refusals.
 */
import type { BoardAgentTool, BoardPipelineAgent }       from './BoardAgent.ts';
import type { BoardGateId, BoardPipelineRecord }         from './BoardPipelineRecord.ts';
import type { BoardRefusal }                             from './BoardRefusal.ts';
import type { BoardQuestionAnswer, BoardQuestionOption } from './BoardTicket.ts';
import type {
  BoardAgentEffort,
  BoardAgentModel,
  BoardApplyRequestReason,
  BoardApplyRequestState,
  BoardCacheReport,
  BoardCheckedGateVerdict,
  BoardCheckState,
  BoardFindingTopic,
  BoardGateCandidacy,
  BoardGatePhase,
  BoardJobState,
  BoardPipelineAgentRole,
  BoardDocumentReadingRule,
  BoardProfileRunState,
  BoardSetupContinueHoldKind,
  BoardSetupQuestionStep,
  BoardSetupQuestionSubjectKind,
  BoardSetupStep,
  BoardSetupStepState,
  BoardStepEnding,
  BoardStepKind,
  BoardTicketDocumentKind,
} from './BoardVocabulary.ts';

export interface BoardAgentPair {
  readonly model:  BoardAgentModel;
  readonly effort: BoardAgentEffort;
}

export interface BoardPipelineStep {
  readonly name:   string;
  readonly run:    string;
  /** The folder the step runs in; `null` runs it in the project's folder. */
  readonly runsIn: string | null;
}

export interface BoardPipelineGate {
  readonly name:    string;
  readonly run:     string;
  readonly fix:     string | null;
  readonly runsIn:  string | null;
  readonly network: readonly string[];
  readonly writes:  readonly string[];
}

export type BoardInstruction =
  | { readonly kind: 'constitution' }
  | { readonly kind: 'default-brief'; readonly role: BoardPipelineAgentRole }
  | { readonly kind: 'file'; readonly path: string };

/** `null` where the pipeline names none, which the role's default fills. */
export interface BoardAgentStepSettings {
  readonly model:        BoardAgentModel | null;
  readonly effort:       BoardAgentEffort | null;
  readonly instructions: readonly BoardInstruction[] | null;
  /** On the builder and the reviewer only; absent is the role's default. */
  readonly documents?:   Readonly<Partial<Record<BoardTicketDocumentKind, BoardDocumentReadingRule>>>;
}

export interface BoardConditionalReReview {
  readonly thresholdLines: number;
}

export interface BoardPipelineReview {
  readonly name:     string;
  readonly reReview: BoardConditionalReReview | null;
}

export interface BoardPipelineAirlock {
  readonly reReview: BoardConditionalReReview | null;
}

export type BoardBilling =
  | { readonly mode: 'subscription' }
  | { readonly mode: 'api'; readonly maximumBudgetDollars: number | null };

export type BoardSetupStepStates = Readonly<Record<BoardSetupStep, BoardSetupStepState>>;

export interface BoardResearchScript {
  readonly name:          string;
  readonly run:           string;
  readonly meaning:       string;
  readonly gateCandidate: BoardGateCandidacy;
  readonly needs:         readonly string[];
}

export interface BoardResearchFinding {
  readonly findingId:    string;
  readonly topic:        BoardFindingTopic;
  readonly label:        string;
  readonly value:        string | null;
  readonly sourcePaths:  readonly string[];
  readonly script:       BoardResearchScript | null;
  readonly needsRecheck: boolean;
}

export interface BoardSetupQuestionSubject {
  readonly kind:      BoardSetupQuestionSubjectKind;
  readonly reference: string;
}

export interface BoardSetupQuestion {
  readonly questionId:  string;
  readonly step:        BoardSetupQuestionStep;
  readonly subject:     BoardSetupQuestionSubject | null;
  readonly question:    string;
  readonly context:     string;
  readonly options:     readonly BoardQuestionOption[];
  readonly recommended: readonly string[];
  readonly multiple:    boolean;
  readonly answer:      BoardQuestionAnswer | null;
}

export interface BoardCheckedGate {
  readonly name:    string;
  readonly verdict: BoardCheckedGateVerdict;
  readonly output:  string;
}

export interface BoardCheckResult {
  readonly snapshotCommit:     string;
  readonly prepareFailedSteps: readonly (string | null)[];
  readonly prepareOutput:      string;
  readonly gates:              readonly BoardCheckedGate[];
}

export interface BoardPipelineCheck {
  readonly draftRevision: number;
  readonly gateNames:     readonly string[];
  readonly state:         BoardCheckState;
  readonly result:        BoardCheckResult | null;
  readonly reason:        string | null;
}

/** Why the setup holds no agent: the check's code and the program path it checked. */
export interface BoardSetupAgentNotFound {
  readonly cause:       string;
  readonly programPath: string | null;
}

export interface BoardSetupRecord {
  readonly setupId:                    string;
  readonly stepStates:                 BoardSetupStepStates;
  /** The step the walk stands at, the one its Continue finishes. */
  readonly currentStep:                BoardSetupStep;
  /** The step a client shows, which "Back" and a finished step's link move. */
  readonly shownStep:                  BoardSetupStep;
  /** When the shown step was opened: the date a client says the setup was left. */
  readonly leftAt:                     string;
  /** Why no agent was found when the setup opened; `null` once one is chosen or found. */
  readonly agentNotFound:              BoardSetupAgentNotFound | null;
  /** `null` until chosen, and again once a change of agent to a vendor that does not bill that way cleared it. */
  readonly billing:                    BoardBilling | null;
  /** A first setup starts with it; an update over a pipeline without one has none. */
  readonly agent:                      BoardPipelineAgent | null;
  /** The design's tools, each found now. */
  readonly tools:                      readonly BoardAgentTool[];
  readonly agentJobId:                 string | null;
  readonly snapshotCommit:             string | null;
  readonly readyToContinue:            readonly BoardSetupStep[];
  readonly findings:                   readonly BoardResearchFinding[];
  readonly questions:                  readonly BoardSetupQuestion[];
  readonly draftRevision:              number;
  readonly replacesUnreadablePipeline: boolean;
  readonly check:                      BoardPipelineCheck | null;
}

export interface BoardSetupSummary {
  readonly stackItemCount:                number;
  readonly scriptCount:                   number;
  readonly answeredResearchQuestionCount: number;
  readonly prepareStepCount:              number;
  readonly gateCountByPhase:              Readonly<Record<BoardGatePhase, number>>;
  readonly userEditsKeptCount:            number;
}

export interface BoardConstitutionOutline {
  readonly sectionCount: number;
  readonly ruleCount:    number;
}

export interface BoardApplyState {
  readonly draftRevision:       number;
  readonly resumesBoard:        boolean;
  readonly state:               BoardApplyRequestState;
  readonly reason:              BoardApplyRequestReason | null;
  readonly blockingFiles:       readonly string[];
  readonly ticketIdHoldingMain: string | null;
}

/** What holds back the current step's Continue, as forge judges it; a view words it. */
export type BoardSetupContinueHold =
  | { readonly kind: Exclude<BoardSetupContinueHoldKind, 'questions-open' | 'api-key-not-set'> }
  | { readonly kind: 'questions-open'; readonly count: number }
  | { readonly kind: 'api-key-not-set'; readonly keyVariableName: string };

/** The billing's API key by its variable, and whether Hephaestus's environment sets it; never its value. */
export interface BoardSetupBillingKey {
  readonly keyVariableName: string;
  readonly isSet:           boolean;
}

/** What Apply commits to the main line as one commit, and the storage the setup's draft keeps tickets' artifacts in. */
export interface BoardSetupApplyFacts {
  readonly committedPaths:   readonly string[];
  /** `null` while no setup's draft can be read. */
  readonly storageAdapterId: string | null;
  /** The number of the version Apply stores the setup's draft under; `null` while no setup's draft can be read. */
  readonly versionNumber:    number | null;
}

export interface BoardPipelineSetup {
  readonly record:               BoardSetupRecord;
  readonly summary:              BoardSetupSummary;
  readonly openQuestionCount:    number;
  readonly agentJobState:        BoardJobState | null;
  readonly mainMovedByCommits:   number;
  readonly constitutionMarkdown: string | null;
  readonly constitutionOutline:  BoardConstitutionOutline | null;
  readonly applyState:           BoardApplyState | null;
  /** The refusal an Apply of the current draft meets now, as the forge serves it; `null` when it would proceed. */
  readonly applyRefusal:         BoardRefusal | null;
  /** What holds back the current step's Continue now; `null` when nothing does, and on Apply. */
  readonly continueHold:         BoardSetupContinueHold | null;
  /** `null` with no agent or billing, or a billing that needs no key. */
  readonly billingKey:           BoardSetupBillingKey | null;
  readonly apply:                BoardSetupApplyFacts;
}

/** The newest profile run of one gate in one phase, kept by the gate's id. */
export interface BoardGateProfileRun {
  readonly profileRunId:        string;
  /** The applied pipeline's or the draft's gate the run profiled, which a rename keeps. */
  readonly gateId:              BoardGateId;
  /** The name the run executed the gate under. */
  readonly gateName:            string;
  readonly phase:               BoardGatePhase;
  readonly state:               BoardProfileRunState;
  readonly elapsedMilliseconds: number | null;
  readonly cacheReport:         BoardCacheReport | null;
}

export interface BoardGateCacheMark {
  readonly gateName:    string;
  readonly phase:       BoardGatePhase;
  readonly cacheReport: BoardCacheReport;
}

/** The newest run of one step line, in the measure of the line's bound: a sleep does not count. */
export interface BoardStepRunTime {
  readonly stepKind:        BoardStepKind;
  readonly stepName:        string;
  /** `null` for an install step. */
  readonly phase:           BoardGatePhase | null;
  readonly runMilliseconds: number;
  readonly ending:          BoardStepEnding;
  readonly at:              string;
}

export interface BoardPipelineChoices {
  readonly models:  readonly BoardAgentModel[];
  readonly efforts: readonly BoardAgentEffort[];
}

/** Everything of a forge's board about its pipeline, in one place of the board. */
export interface BoardPipelineFacts {
  /** The applied version and where the one draft stands. */
  readonly record:         BoardPipelineRecord;
  /** The billing the forge's settings store, which every job launches under; `null` while none is stored. */
  readonly storedBilling:  BoardBilling | null;
  readonly setup:          BoardPipelineSetup | null;
  readonly profileRuns:    readonly BoardGateProfileRun[];
  readonly gateCacheMarks: readonly BoardGateCacheMark[];
  readonly stepRunTimes:   readonly BoardStepRunTime[];
  readonly choices:        BoardPipelineChoices;
  readonly agentDefaults:  BoardAgentPair;
}
