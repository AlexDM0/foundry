/**
 * The board document's pipeline facts: the stored pipeline, the open setup record and the gates' runs. Values only, never words: a view
 * words every kind, role and label, but a refusal's sentence and its fix's label, which are forge's.
 */
import type {
  AgentEffort,
  AgentModel,
  DocumentReadingRule,
  GatePhase,
  JobState,
  PipelineAgentRole,
  TicketDocumentKind,
  TicketWritingRoute
} from '../constants/BoardVocabulary.ts';
import type { AgentToolDocument, PipelineAgentDocument, PipelineToolDocument } from './BoardAgentDocuments.ts';
import type { ForgeRefusalDocument }                                           from './ForgeRefusalDocument.ts';
import type { GateIdDocument, TicketArtifactStorageChoiceDocument }            from './PipelineRecordDocuments.ts';


export interface AgentPairDocument {
  readonly model:  AgentModel;
  readonly effort: AgentEffort;
}

export interface PipelineStepDocument {
  readonly name: string;
  readonly run:  string;
  /** The folder the step runs in; absent runs it in the project's folder. */
  readonly in?:  string;
}

export interface PipelineGateDocument {
  readonly name:       string;
  readonly run:        string;
  /** The shell line that repairs what the gate reports, such as a formatter. */
  readonly fix?:       string;
  /** The folder the gate runs in, relative to the project's folder, or to the repository's root when it leads with `/`. */
  readonly in?:        string;
  /** The pathspec patterns of the files that define the gate. */
  readonly definedBy?: readonly string[];
  /** The domains the gate may reach. */
  readonly network?:   readonly string[];
  /** The folders the gate may write besides the worktree and temp. */
  readonly writes?:    readonly string[];
  /** Run by the forge alone, never by an agent in its worktree. */
  readonly forgeOnly?: true;
}

/** The gate names of each phase, in run order. */
export type PipelinePhaseOrdersDocument = Readonly<Record<GatePhase, readonly string[]>>;

export type InstructionEntryDocument =
  | { readonly kind: 'constitution' }
  | { readonly kind: 'default-brief'; readonly role: PipelineAgentRole }
  | { readonly kind: 'file'; readonly path: string };

export interface AgentStepSettingsDocument {
  readonly model?:        AgentModel;
  readonly effort?:       AgentEffort;
  /** Read top to bottom; absent is the role's default list. */
  readonly instructions?: readonly InstructionEntryDocument[];
  /** On the builder and the reviewer only: which version of each ticket document the role reads; absent is the role's default. */
  readonly documents?:    Readonly<Partial<Record<TicketDocumentKind, DocumentReadingRule>>>;
}

/** Present means on: a re-review runs when the fixes change more than `thresholdLines` lines. */
export interface ConditionalReReviewDocument {
  readonly thresholdLines: number;
}

export interface PipelineReviewDocument {
  readonly name:      string;
  readonly reReview?: ConditionalReReviewDocument;
}

export interface PipelineAirlockDocument {
  readonly reReview?: ConditionalReReviewDocument;
}

export interface PipelineConstitutionDocument {
  readonly path: string;
}

/**
 * A human gate: `tickets` is the ticket review before an agent can pick a ticket up; `merge` the user's accept before the Airlock; `spec`
 * and `plan` the user's review of each ticket document in the spec-then-plan route.
 */
export type PipelineApproval = 'tickets' | 'merge' | 'spec' | 'plan';

/** How the agents are billed: by the login, or by an API key's account, `maxBudgetUsd` capping each launch of a session. */
export type PipelineBillingDocument =
  | { readonly mode: 'subscription' }
  | { readonly mode: 'api'; readonly maxBudgetUsd?: number };

/** A pipeline as the forge holds it. */
export interface PipelineDefinitionDocument {
  readonly version:        number;
  readonly prepare:        readonly PipelineStepDocument[];
  /** Every gate, defined once; an empty list is no gates on purpose. */
  readonly gates:          readonly PipelineGateDocument[];
  readonly phases:         PipelinePhaseOrdersDocument;
  readonly review?:        PipelineReviewDocument;
  readonly airlock?:       PipelineAirlockDocument;
  readonly constitution?:  PipelineConstitutionDocument;
  readonly agents?:        Readonly<Partial<Record<PipelineAgentRole, AgentStepSettingsDocument>>>;
  /** An absent `tickets`, `spec` or `plan` approval is on; an absent `merge` approval is off. */
  readonly approvals?:     Readonly<Partial<Record<PipelineApproval, boolean>>>;
  /** Absent bills by subscription. */
  readonly billing?:       PipelineBillingDocument;
  readonly reach?:         readonly string[];
  /** Present: the board turned the Assistant on; absent is off. */
  readonly assistant?:     true;
  /** Absent is `one-ticket`. */
  readonly ticketWriting?: TicketWritingRoute;
  /** Absent: no agent is chosen, and no job launches. */
  readonly agent?:         PipelineAgentDocument;
  /** Absent: the tools follow the pipeline's programs, found at each launch. */
  readonly tools?:         readonly PipelineToolDocument[];
}

/** The applied version, from forge 6.0; the newest Apply before it. */
export interface BoardPipelineApplicationDocument {
  /** The applied version's number. */
  readonly appliedRevision:    number;
  readonly appliedAt:          string;
  readonly appliedBy:          'user';
  /** The constitution commit the Apply that wrote the applied version landed on main; `null` when it made none, or an Update or rollback wrote it. */
  readonly constitutionCommit: string | null;
}

/** The stored pipeline as read: none, one an older forge wrote, one the forge cannot read, or the pipeline. */
export type BoardAppliedPipelineDocument =
  | { readonly readingVerdict: 'absent' }
  | { readonly readingVerdict: 'older'; readonly fileText: string }
  | { readonly readingVerdict: 'malformed'; readonly reason: string; readonly fileText: string }
  | {
    readonly readingVerdict: 'readable';
    readonly pipeline:       PipelineDefinitionDocument;
    readonly contentHash:    string;
    /** The stored text, to show as it is. */
    readonly fileText:       string;
    /** `null` only while no version is stored. */
    readonly application:    BoardPipelineApplicationDocument | null;
  };

/** From forge 7.7 a setup walks `billing`, `research`, `constitution`, `pipeline` and `apply`, its agent chosen behind Billing. */
export type PipelineSetupStep = 'billing' | 'research' | 'constitution' | 'pipeline' | 'apply';

/** A later `done` step becomes `needs-recheck` when an earlier one reopens. */
export type PipelineSetupStepState = 'not-started' | 'in-progress' | 'done' | 'needs-recheck';

export type PipelineSetupStepStatesDocument = Readonly<Record<PipelineSetupStep, PipelineSetupStepState>>;

export type ResearchFindingTopic = 'stack' | 'scripts' | 'conventions' | 'continuous-integration' | 'note';

export type GateCandidacy = 'gate' | 'not-a-gate' | 'unsure';

/** A script the research recorded; it is never run during the research. */
export interface ResearchScriptDocument {
  readonly name:          string;
  readonly run:           string;
  readonly meaning:       string;
  readonly gateCandidate: GateCandidacy;
  /** What the script needs besides the tree, such as a network or a service. */
  readonly needs:         readonly string[];
}

/** `F1`, `F2`, …: one thing the pipeline agent found in the repository. */
export interface ResearchFindingDocument {
  readonly findingId:    string;
  readonly topic:        ResearchFindingTopic;
  readonly label:        string;
  readonly value:        string | null;
  readonly sourcePaths:  readonly string[];
  readonly script:       ResearchScriptDocument | null;
  readonly needsRecheck: boolean;
}

/** The steps the pipeline agent works on, where it asks and suggests a Continue. */
export type SetupQuestionStep = Extract<PipelineSetupStep, 'research' | 'constitution' | 'pipeline'>;

/** What a question blocks: only that node, gate, rule or finding waits for its answer. */
export interface SetupQuestionSubjectDocument {
  readonly kind:      'node' | 'gate' | 'rule' | 'finding';
  readonly reference: string;
}

export interface SetupQuestionOptionDocument {
  /** `a` to `d`, in the order the options were given. */
  readonly letter: string;
  readonly text:   string;
}

/** The chosen option letters in the order given, or free text: never both. */
export type SetupQuestionAnswerDocument =
  | { readonly letters: readonly string[]; readonly answeredAt: string }
  | { readonly text: string; readonly answeredAt: string };

/** `Q1`, `Q2`, …: a question of the pipeline agent with its step and subject. */
export interface SetupQuestionDocument {
  readonly questionId:  string;
  readonly step:        SetupQuestionStep;
  readonly subject:     SetupQuestionSubjectDocument | null;
  readonly question:    string;
  readonly context:     string;
  readonly options:     readonly SetupQuestionOptionDocument[];
  readonly recommended: readonly string[];
  readonly multiple:    boolean;
  /** `null` while the question is open. */
  readonly answer:      SetupQuestionAnswerDocument | null;
}

export type ApplyRequestState = 'committing' | 'held' | 'refused';

/** Why the constitution commit holds or was refused, as a code a view words. */
export type ApplyRequestReason =
  | 'interrupted'
  | 'not-on-target-branch'
  | 'dirty-checkout'
  | 'target-file-held'
  | 'git-failed'
  | 'constitution-commit-unsigned'
  | 'constitution-commit-unexpected-paths'
  | 'constitution-moved'
  | 'pipeline-moved';

/** An Apply waiting for the Airlock's commit of the constitution before the pipeline is stored. */
export interface ApplyRequestDocument {
  readonly draftRevision: number;
  readonly resumesBoard:  boolean;
  /** `null` while no job holds the commit. */
  readonly commitJobId:   string | null;
  readonly state:         ApplyRequestState;
  /** `null` while committing. */
  readonly reason:        ApplyRequestReason | null;
}

/** A check the user asked for: waiting for a slot, running, judged, unable to judge anything, or ended by a stop with no result. */
export type PipelineCheckState = 'queued' | 'running' | 'checked' | 'cannot-run' | 'stopped';

/** What a touched gate did in the two runs: `disagreeing` when the two runs differ. */
export type CheckedGateVerdict = 'green' | 'red' | 'cannot-run' | 'disagreeing';

export interface CheckedGateDocument {
  readonly name:                  string;
  readonly outcomes:              readonly ('passed' | 'failed' | 'cannot-run')[];
  /** Recorded and shown only. */
  readonly durationsMilliseconds: readonly number[];
  readonly verdict:               CheckedGateVerdict;
  /** The end of the last red or unrunnable run's output; empty when both runs passed. */
  readonly output:                string;
}

/** The two runs of the draft's prepare steps and its touched gates in a fresh worktree of the main line. */
export interface PipelineCheckResultDocument {
  readonly snapshotCommit: string;
  /** The first prepare step that did not exit 0 in each run, `null` where every one did; and the end of its output. */
  readonly prepare:        { readonly failedSteps: readonly (string | null)[]; readonly output: string };
  readonly gates:          readonly CheckedGateDocument[];
}

/** The user's check of the gates the draft touches: only those gates run, twice. */
export interface PipelineCheckDocument {
  readonly draftRevision: number;
  /** The gates the draft changes or adds, in draft order. */
  readonly gateNames:     readonly string[];
  readonly state:         PipelineCheckState;
  /** Set only once `checked`. */
  readonly result:        PipelineCheckResultDocument | null;
  /** Why a `cannot-run` check judged nothing; `null` in every other state. */
  readonly reason:        string | null;
}

/** Why the setup holds no agent: the machine's program was not found or did not run, with the check's code and the path it checked. From forge 7.7. */
export interface SetupAgentNotFoundDocument {
  readonly cause:       string;
  readonly programPath: string | null;
}

/**
 * The open setup record of the pipeline agent. The setup's pipeline and constitution are the one draft of purpose `setup`, served at
 * `GET /api/v1/pipeline/draft`.
 */
export interface PipelineSetupRecordDocument {
  /** `S1`, `S2`, …: never reused. */
  readonly setupId:                    string;
  readonly stepStates:                 PipelineSetupStepStatesDocument;
  /** The step the walk stands at, the one its Continue finishes. */
  readonly currentStep:                PipelineSetupStep;
  /** From forge 7.7: the step a client shows, which "Back" and a finished step's link move, so coming back opens the step left. */
  readonly shownStep:                  PipelineSetupStep;
  /** From forge 7.7: when the shown step was opened, shown only, as the date a client says the setup was left. */
  readonly leftAt:                     string;
  /** From forge 7.7: why no agent was found when the setup opened; `null` once an agent is chosen, or when one was found. */
  readonly agentNotFound:              SetupAgentNotFoundDocument | null;
  /**
   * `null` until the user chose one of the agent's ways to bill, and again once a change of agent to a vendor that does not bill that way
   * cleared it. From forge 4.3.
   */
  readonly billing:                    PipelineBillingDocument | null;
  /** The agent the record's pipeline agent runs on and Apply stores; a first setup starts with it, an update over a pipeline without one has none. */
  readonly agent:                      PipelineAgentDocument | null;
  /** The design's tools: each program the draft runs, else the stored pipeline's, found now, and the draft's own list where it keeps one. */
  readonly tools:                      readonly AgentToolDocument[];
  readonly agentJobId:                 string | null;
  /** The main line's commit the agent's snapshot holds. */
  readonly snapshotCommit:             string | null;
  /** The agent's suggestion to continue; it never moves a step. */
  readonly readyToContinue:            readonly PipelineSetupStep[];
  readonly findings:                   readonly ResearchFindingDocument[];
  readonly questions:                  readonly SetupQuestionDocument[];
  readonly draftRevision:              number;
  readonly replacesUnreadablePipeline: boolean;
  readonly applyRequest:               ApplyRequestDocument | null;
  /** `null` until the user first asks for a check. */
  readonly check:                      PipelineCheckDocument | null;
}

/** What a view summarises each setup step with, as counts. */
export interface PipelineSetupSummaryDocument {
  readonly stackItemCount:                number;
  readonly scriptCount:                   number;
  /** Only the research step's answered questions. */
  readonly answeredResearchQuestionCount: number;
  readonly prepareStepCount:              number;
  readonly gateCountByPhase:              Readonly<Record<GatePhase, number>>;
  /** The changes of the setup's draft the user made. */
  readonly userEditsKeptCount:            number;
}

/** The `##` lines and the top-level `-` items of the constitution's markdown. */
export interface ConstitutionOutlineDocument {
  readonly sectionCount: number;
  readonly ruleCount:    number;
}

/**
 * What holds back the current step's Continue, a press of which is refused `setup-continue-held` with it: the agent has not finished its
 * work for the step, or a question of the step is open; on Billing, what the agent's launch would lack. From forge 7.7.
 */
export type SetupContinueHoldDocument =
  | { readonly kind: 'agent-not-started' }
  | { readonly kind: 'agent-reading' }
  | { readonly kind: 'agent-writing' }
  | { readonly kind: 'agent-proposing' }
  | { readonly kind: 'questions-open'; readonly count: number }
  | { readonly kind: 'agent-stopped' }
  | { readonly kind: 'no-agent-program' }
  | { readonly kind: 'billing-not-chosen' }
  | { readonly kind: 'api-key-not-set'; readonly keyVariableName: string }
  | { readonly kind: 'cap-invalid' };

/** The API key the record's billing needs, by its vendor's variable, and whether Hephaestus's environment sets it; never its value. From forge 7.7. */
export interface SetupBillingKeyDocument {
  readonly keyVariableName: string;
  readonly isSet:           boolean;
}

/** What "Apply pipeline" commits and where tickets are kept: the setup draft's board documents' paths and its storage. From forge 7.7. */
export interface SetupApplyFactsDocument {
  /** Each repository path the one commit to the main line writes or removes, in the draft's order; empty when Apply commits nothing. */
  readonly committedPaths:        readonly string[];
  /** The storage the setup's draft names, which `GET /api/v1/artifact-storages` describes; `null` while no setup's draft can be read. */
  readonly ticketArtifactStorage: TicketArtifactStorageChoiceDocument | null;
}

/** The pending Apply, with what holds it: the files that block the main checkout and the ticket whose Airlock holds the main line. */
export interface ApplyStateDocument extends ApplyRequestDocument {
  readonly blockingFiles:       readonly string[];
  readonly ticketIdHoldingMain: string | null;
}

/** The open record and what the forge reads around it. */
export interface BoardPipelineSetupDocument {
  readonly record:               PipelineSetupRecordDocument;
  readonly summary:              PipelineSetupSummaryDocument;
  readonly openQuestionCount:    number;
  /** `null` when no agent job is on the board. */
  readonly agentJobState:        JobState | null;
  /** The main line's commits since the snapshot. */
  readonly mainMovedByCommits:   number;
  /** The constitution's Markdown as stored; `null` with no constitution. */
  readonly constitutionMarkdown: string | null;
  readonly constitutionOutline:  ConstitutionOutlineDocument | null;
  readonly applyState:           ApplyStateDocument | null;
  /** The refusal an Apply of the current draft meets now, as the command would answer it; `null` when it would proceed. */
  readonly applyRefusal:         ForgeRefusalDocument | null;
  /** From forge 7.7: what holds back the current step's Continue now; `null` when nothing does, and on Apply, which has no Continue. */
  readonly continueHold:         SetupContinueHoldDocument | null;
  /** From forge 7.7: `null` while the record has no agent or billing, or its billing needs no key. */
  readonly billingKey:           SetupBillingKeyDocument | null;
  /** From forge 7.7. */
  readonly apply:                SetupApplyFactsDocument;
}

export type GateProfileRunState = 'queued' | 'running' | 'passed' | 'red' | 'cannot-run' | 'timed-out' | 'stopped';

/** What a gate reported of its own tool's cache: every task replayed from it, some, or none. */
export type GateCacheReport = 'hit' | 'partial' | 'miss';

/** The newest profile run of one gate in one phase, kept by the gate's id; a run starts only on the user's press. */
export interface BoardGateProfileRunDocument {
  readonly profileRunId:        string;
  /** From forge 7.4: the id of the applied pipeline's or the draft's gate the run profiled, which a rename keeps. */
  readonly gateId:              GateIdDocument;
  /** The name the run executed the gate under. */
  readonly gateName:            string;
  readonly phase:               GatePhase;
  readonly state:               GateProfileRunState;
  /** Recorded and shown only; `null` until the run started. */
  readonly elapsedMilliseconds: number | null;
  /** `null` while the gate reported nothing of its cache. */
  readonly cacheReport:         GateCacheReport | null;
}

/** What the newest run of a gate in a phase reported of its cache, a job's gate run or a profile run, whichever ended last. */
export interface BoardGateCacheMarkDocument {
  readonly gateName:    string;
  readonly phase:       GatePhase;
  readonly cacheReport: GateCacheReport;
}

/** How a step line ended: `time-bound` when it was stopped at its bound, else as its run was judged. */
export type PipelineStepEnding = 'passed' | 'failed' | 'time-bound';

/** The newest run of one step line, by step kind, step name and phase, so a slow step can be found and made faster. */
export interface BoardPipelineStepRunTimeDocument {
  /** A prepare step, a job's install included, or a gate. */
  readonly stepKind:        'prepare' | 'gate';
  readonly stepName:        string;
  /** The gate run's phase; absent for an install step. */
  readonly phase?:          GatePhase;
  /** Recorded and shown only, in the measure of the line's bound: a sleep does not count. */
  readonly runMilliseconds: number;
  readonly ending:          PipelineStepEnding;
  readonly at:              string;
}
