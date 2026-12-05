/**
 * The setup record, `<data>/pipeline-setup.json`: one open setup of a board's pipeline, saved as each answer, finding and move happens so
 * every step can resume. The pipeline it sets up is the one draft of purpose `setup`; only an Apply writes a version from that draft.
 */
import type { DraftAnswer, DraftQuestionOption } from './Draft.ts';
import type { GateOutcome }                      from './Job.ts';
import type {
  AppliedThrough,
  PipelineAgent,
  PipelineBilling,
  PipelineGate,
  PipelineStep
} from './Pipeline.ts';
import type { BoardDocumentOnTheMainLine } from './PipelineDraftEdit.ts';
import type { PipelineSetupProblem }       from './PipelineSetupProblem.ts';

/** The setup record's stored format, the only one read: an older record is set up anew. */
export const PIPELINE_SETUP_FORMAT_VERSION = 7;

/** The steps a setup walks; the agent is chosen behind Billing, so no step is the agent's own. */
export type PipelineSetupStep = 'billing' | 'research' | 'constitution' | 'pipeline' | 'apply';

/** A later `done` step becomes `needs-recheck` when an earlier one changes, never `not-started`. */
export type PipelineSetupStepState = 'not-started' | 'in-progress' | 'done' | 'needs-recheck';

export type PipelineSetupStepStates = Record<PipelineSetupStep, PipelineSetupStepState>;

/** A step a log record may name: the steps of today, and `agent` and `design`, which earlier setups walked. */
export type LoggedSetupStep = PipelineSetupStep | 'agent' | 'design';

/** The mode a setup's opening logged: `setup` today, and `update` and `advise`, which earlier releases opened too. */
export type LoggedSetupMode = 'setup' | 'update' | 'advise';

export type ResearchFindingTopic = 'stack' | 'scripts' | 'conventions' | 'continuous-integration' | 'note';

export type GateCandidacy = 'gate' | 'not-a-gate' | 'unsure';

/** A script the research recorded; it is never run during the research. */
export interface ResearchScript {
  name:          string;
  run:           string;
  meaning:       string;
  gateCandidate: GateCandidacy;
  /** What the script needs besides the tree, such as a network or a service. */
  needs:         string[];
}

/** `F1`, `F2`, …: one thing the pipeline agent found in the repository. */
export interface ResearchFinding {
  findingId:    string;
  topic:        ResearchFindingTopic;
  label:        string;
  value:        string | null;
  sourcePaths:  string[];
  script:       ResearchScript | null;
  needsRecheck: boolean;
}

/** The steps the pipeline agent works on, where it asks and suggests a Continue. */
export type SetupQuestionStep = Extract<PipelineSetupStep, 'research' | 'constitution' | 'pipeline'>;

export type SetupQuestionSubjectKind = 'node' | 'gate' | 'rule' | 'finding';

/** What a question blocks: only that node, gate, rule or finding waits for its answer. */
export interface SetupQuestionSubject {
  kind:      SetupQuestionSubjectKind;
  reference: string;
}

/** `Q1`, `Q2`, …: a draft question's shape plus its step and subject. */
export interface SetupQuestion {
  questionId:  string;
  step:        SetupQuestionStep;
  subject:     SetupQuestionSubject | null;
  question:    string;
  context:     string;
  options:     DraftQuestionOption[];
  recommended: string[];
  multiple:    boolean;
  /** Null while the question is open. */
  answer:      DraftAnswer | null;
}

export type ApplyRequestState = 'committing' | 'held' | 'refused';

/**
 * Why the constitution commit holds or was refused: stored codes, worded only for display. `pipeline-moved`: the stored pipeline changed
 * by hand while the commit waited, so the commit does not land. `interrupted`: a start that waits found the commit cut short, so it holds
 * until User's `resume --all`.
 */
export type ApplyRequestReason =
  | 'interrupted'
  | 'not-on-target-branch'
  | 'dirty-checkout'
  | 'target-file-held'
  | 'git-failed'
  | 'constitution-commit-unsigned'
  | 'constitution-commit-unexpected-paths'
  | 'constitution-moved'
  | 'board-document-on-main'
  | 'pipeline-moved';

/** Why the main line holds the constitution commit: the reason and the files of the main checkout that stop the fast-forward. */
export interface ApplyHolding {
  reason:        ApplyRequestReason;
  blockingFiles: readonly string[];
}

/** Why the constitution commit was refused: the reason and, when git refused, git's own text. */
export interface ApplyRefusal {
  reason:     ApplyRequestReason;
  gitFailure: string | null;
}

/** Stage 1 of an Apply, waiting for the Airlock's commit of the board documents the setup's draft changes before the pipeline is stored. */
export interface ApplyRequest {
  /** The revision of the setup's draft the request applies. */
  draftRevision: number;
  resumesBoard:  boolean;
  /** The channel the Apply was asked through, which the version records. */
  through:       AppliedThrough;
  /** The Airlock's constitution commit job; null when no job holds the commit yet. */
  commitJobId:   string | null;
  state:         ApplyRequestState;
  /** Null while committing. */
  reason:        ApplyRequestReason | null;
}

/** A check User asked for: waiting for a slot, running, judged, unable to judge anything, or ended by a Hephaestus stop with no result. */
export type PipelineCheckState = 'queued' | 'running' | 'checked' | 'cannot-run' | 'stopped';

/** What a touched gate did in the two runs: `disagreeing` when the two runs differ. */
export type CheckedGateVerdict = 'green' | 'red' | 'cannot-run' | 'disagreeing';

export interface CheckedGate {
  name:                  string;
  outcomes:              GateOutcome[];
  /** Recorded and shown only, never deciding a verdict. */
  durationsMilliseconds: number[];
  verdict:               CheckedGateVerdict;
  /** The end of the last red or unrunnable run's output; empty when both runs passed. */
  output:                string;
}

/** The two runs of the draft's prepare steps and its touched gates in a fresh worktree of main. */
export interface PipelineCheckResult {
  /** The main commit the worktree held. */
  snapshotCommit: string;
  /** The first prepare step that did not exit 0 in each run, `null` where every one did; and the end of its output. */
  prepare:        { failedSteps: (string | null)[]; output: string };
  gates:          CheckedGate[];
}

/** User's check of the gates the draft touches: only those gates run, twice, and the result goes to the pipeline agent. */
export interface PipelineCheck {
  /** The draft revision whose gates the check runs: the request's, then the one the run started on. */
  draftRevision: number;
  /** The gates the draft changes or adds against the base pipeline, in draft order. */
  gateNames:     string[];
  state:         PipelineCheckState;
  /** Set only once `checked`. */
  result:        PipelineCheckResult | null;
  /** Why a `cannot-run` check judged nothing: a stored code or the refusal's own text; null in every other state. */
  reason:        string | null;
}

/** How a check run ended: judged with its result, or unable to judge anything, with the reason. */
export type PipelineCheckEnding =
  | { state: 'checked'; result: PipelineCheckResult }
  | { state: 'cannot-run'; reason: string };

/** What a check runs, read from the setup's draft in the hold that marks it running, as a run executes its steps and gates. */
export interface PipelineCheckStart {
  draftRevision: number;
  prepare:       PipelineStep[];
  gates:         PipelineGate[];
}

export interface SetupNextNumbers {
  finding:  number;
  question: number;
}

/** Why the setup holds no agent: the machine's program of the agent was not found or did not run, as the check before the hold found it. */
export interface SetupAgentNotFound {
  /** The check's stored code, such as `not-there`. */
  cause:       string;
  programPath: string | null;
}

export interface PipelineSetup {
  formatVersion:              typeof PIPELINE_SETUP_FORMAT_VERSION;
  /** `S1`, `S2`, …: never reused. */
  setupId:                    string;
  stepStates:                 PipelineSetupStepStates;
  /** The step the walk stands at: the one its Continue moves on. */
  currentStep:                PipelineSetupStep;
  /** The step a client shows, which "Back" and a finished step's link move, so coming back on any client opens the step left. */
  shownStep:                  PipelineSetupStep;
  /** When the shown step was opened, recorded and shown only: the resume line's date. */
  leftAt:                     string;
  /** Null until User chose one of the agent's ways to bill, and again once a change of agent to a vendor that does not bill that way cleared it. */
  billing:                    PipelineBilling | null;
  /** The agent the record's pipeline agent runs on and Apply stores; null while none was found or chosen. */
  agent:                      PipelineAgent | null;
  /** Why no agent was found when the setup opened; null once an agent is chosen, or when one was found. */
  agentNotFound:              SetupAgentNotFound | null;
  agentJobId:                 string | null;
  /** The main commit the agent's snapshot holds; how far main moved since is computed, never stored. */
  snapshotCommit:             string | null;
  /** The steps the agent finished its work on; a later finding, edit or question of the step takes it back. */
  readyToContinue:            SetupQuestionStep[];
  findings:                   ResearchFinding[];
  questions:                  SetupQuestion[];
  replacesUnreadablePipeline: boolean;
  applyRequest:               ApplyRequest | null;
  /** Absent until User first asks for a check; then the newest check, written only once set. */
  check?:                     PipelineCheck;
  nextNumbers:                SetupNextNumbers;
  /** Keys this build does not know, kept in order so a round trip stays byte-identical. */
  extra:                      Array<[string, unknown]>;
}

/**
 * What holds back a step's Continue: the agent has not finished its work for the step, or a question of it is open; on Billing, what the
 * agent's launch would lack. A client shows it before a press, and the press is refused with it.
 */
export type SetupContinueHold =
  | { kind: 'agent-not-started' }
  | { kind: 'agent-reading' }
  | { kind: 'agent-writing' }
  | { kind: 'agent-proposing' }
  | { kind: 'questions-open'; count: number }
  | { kind: 'agent-stopped' }
  | { kind: 'no-agent-program' }
  | { kind: 'billing-not-chosen' }
  | { kind: 'api-key-not-set'; keyVariableName: string }
  | { kind: 'cap-invalid' };

export type SetupContinueHoldKind = SetupContinueHold['kind'];

/** What the Board cannot read itself to judge a hold: whether the billing's API key is set in Hephaestus's environment, by its variable. */
export type BillingKeyReadingOf = (agent: Readonly<PipelineAgent>, billing: Readonly<PipelineBilling>) => { keyVariableName: string; isSet: boolean } | null;

/** What a turn end's Customs refused in the pipeline agent's snapshot: the check and its reason, as stored values. */
export interface SnapshotRefusal {
  check:  string;
  reason: string;
}

/** `pipeline-setup.json` as read: no open record, the record, or a file the board cannot use, which nothing writes over. */
export type PipelineSetupReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; setup: PipelineSetup }
  | { verdict: 'malformed'; problem: PipelineSetupProblem };

/** Main's `forge/constitution.md`: its repository path, its text byte for byte and its blob id. */
export interface MainConstitution {
  path:     string;
  markdown: string;
  blob:     string;
}

/** Why git could not answer for main's constitution: the main line names no commit, or git did not start or exited with its own message. */
export type MainConstitutionProblem =
  | { readonly code: 'main-line-unresolved'; readonly mainLine: string }
  | { readonly code: 'git-not-started'; readonly gitArguments: readonly string[] }
  | { readonly code: 'git-exited'; readonly gitArguments: readonly string[]; readonly exitCode: number; readonly gitMessage: string };

/** Main's `forge/constitution.md` as git answers for it: no such file, its text and blob, or a read git could not answer. */
export type MainConstitutionReading =
  | { verdict: 'absent' }
  | { verdict: 'read'; constitution: MainConstitution }
  | { verdict: 'unreadable'; problem: MainConstitutionProblem };

/** What main holds when an Apply reads it: its `forge/constitution.md`, and the other board documents the setup's draft changes. */
export interface ApplyMainReading {
  /** Null when main holds no `forge/constitution.md`. */
  mainConstitution:     MainConstitution | null;
  /** Each other board document the draft changes; one left out was not read, so main is not taken to hold its text, and only the commit judges it. */
  otherBoardDocuments?: readonly BoardDocumentOnTheMainLine[];
}

/** Stage 1 of an Apply: the draft revision User saw, whether the board resumes, its channel, and main as the caller read it. */
export interface ApplyRequesting extends ApplyMainReading {
  draftRevision: number;
  resumesBoard:  boolean;
  through:       AppliedThrough;
}

/**
 * Stage 2 of an Apply: what main holds once the board documents are there, the channel the version records, and the commit that put them
 * there, null when none was made.
 */
export interface ApplyFinishing extends ApplyMainReading {
  draftRevision:      number;
  resumesBoard:       boolean;
  through:            AppliedThrough;
  constitutionCommit: string | null;
}

/** The ways a vendor's agent bills, its default first, as the caller's agent adapters name them; none for a vendor no adapter runs. */
export type OfferedBillingModesOf = (vendor: string) => readonly PipelineBilling['mode'][];

/**
 * What opens a record: the agent the check before the hold found, or none with why, and the billing sent with it. A setup opens at Billing
 * while Billing holds its Continue; one whose agent and billing hold nothing opens at the research, its pipeline agent launched.
 */
export interface PipelineSetupOpening {
  agent:                      PipelineAgent | null;
  agentNotFound:              SetupAgentNotFound | null;
  billing:                    PipelineBilling | null;
  offeredBillingModesOf:      OfferedBillingModesOf;
  /** Absent reads every billing's key as set. */
  billingKeyReadingOf?:       BillingKeyReadingOf;
  replacesUnreadablePipeline: boolean;
}

export type ResearchFindingRecording = Omit<ResearchFinding, 'findingId' | 'needsRecheck'>;

export interface SetupQuestionAsking {
  step:               SetupQuestionStep;
  subject:            SetupQuestionSubject | null;
  question:           string;
  context:            string;
  optionTexts:        readonly string[];
  recommendedLetters: readonly string[];
  multiple:           boolean;
}

/** The chosen option letters, or free text. */
export type SetupQuestionReply = { letters: readonly string[] } | { text: string };
