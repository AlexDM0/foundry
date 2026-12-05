/**
 * The pipeline facts Hephaestus serves on its board state for a client's pipeline view: values only, never words, so the view models
 * word every kind, role and label, and a client keeps no copy of the rules that decide which nodes, slots and marks exist.
 */
import type { BoardRefusalDetail } from '../BoardRefusal.ts';
import type { PipelineDraftField } from '../utils/PipelineChangeUtil.ts';
import type { GatePhase }          from './GatePhase.ts';
import type {
  GateCacheReport,
  JobState,
  PipelineStepEnding,
  PipelineStepKind
} from './Job.ts';
import type {
  GateId,
  InstructionEntry,
  Pipeline,
  PipelineAgentRole,
  PipelineDraftPurpose,
  PipelineVersionRecord,
  PrepareStepId
} from './Pipeline.ts';
import type { PipelineProblem } from './PipelineProblem.ts';
import type {
  ApplyRequest,
  MainConstitutionProblem,
  PipelineSetup,
  SetupContinueHold
} from './PipelineSetup.ts';
import type { AgentEffort, AgentModel, AgentPair } from './Ticket.ts';

export type PipelineReadingVerdict = 'absent' | 'readable' | 'older' | 'malformed';

/** The applied version; its constitution commit only when an Apply wrote that version. */
export interface PipelineApplication {
  /** The applied version's number, as the stored versions hold it. */
  appliedRevision:    number;
  appliedAt:          string;
  appliedBy:          'user';
  /** The constitution commit the Apply that wrote the applied version landed on main; null when it made none or no Apply wrote it. */
  constitutionCommit: string | null;
}

export type AppliedPipelineFacts =
  | { readingVerdict: 'absent' }
  | { readingVerdict: 'older'; fileText: string }
  | { readingVerdict: 'malformed'; problem: PipelineProblem; fileText: string }
  | {
    readingVerdict: 'readable';
    pipeline:       Pipeline;
    contentHash:    string;
    /** The stored text, for "View pipeline.json". */
    fileText:       string;
    /** Null while no version is stored. */
    application:    PipelineApplication | null;
  };

/** What A0bResume summarises each step with, as counts. */
export interface PipelineSetupSummary {
  stackItemCount:                number;
  scriptCount:                   number;
  /** Only the research step's answered questions: the research row counts what the research settled. */
  answeredResearchQuestionCount: number;
  prepareStepCount:              number;
  gateCountByPhase:              Record<GatePhase, number>;
  /** The draft edits by User that are not undone. */
  userEditsKeptCount:            number;
}

/** The `##` lines and the top-level `-` items of the constitution's markdown. */
export interface ConstitutionOutline {
  sectionCount: number;
  ruleCount:    number;
}

/** A source a line of the constitution named, with the zero-based index of its line: none since the constitution has no sources. */
export interface ResolvedSourceAnnotation {
  lineText:   string;
  occurrence: number;
  kind:       'contributing' | 'research' | 'installed-default';
  path:       string | null;
  lineIndex:  number;
}

/** The pending Apply, with what holds it: the files that block the main checkout and the ticket whose Airlock holds main. */
export interface ApplyStateFacts extends ApplyRequest {
  blockingFiles:       string[];
  ticketIdHoldingMain: string | null;
}

/** The refusal an Apply of the current draft meets now: the Board's, or main's constitution that git could not read, which an Apply refuses too. */
export type ApplyRefusalFacts =
  | { kind: 'board-refusal'; boardRefusal: BoardRefusalDetail }
  | { kind: 'main-constitution-unreadable'; problem: MainConstitutionProblem };

export interface PipelineSetupFacts {
  record:               PipelineSetup;
  /** The revision of the setup's draft, which an Apply names; 0 while no setup's draft can be read. */
  draftRevision:        number;
  /** The setup's draft as a pipeline, which the contract still carries on the record; null while no setup's draft can be read. */
  draftPipeline:        Pipeline | null;
  summary:              PipelineSetupSummary;
  openQuestionCount:    number;
  /** Null when no agent job is on the board: it ended, or none started. */
  agentJobState:        JobState | null;
  /** Main's commits since the snapshot; computed on each read, never stored. */
  mainMovedByCommits:   number;
  /** The constitution's Markdown as stored; null with no constitution. */
  constitutionMarkdown: string | null;
  constitutionOutline:  ConstitutionOutline | null;
  annotations:          ResolvedSourceAnnotation[];
  /** The roles whose instruction lists hold the constitution. */
  readByRoles:          PipelineAgentRole[];
  applyState:           ApplyStateFacts | null;
  /** Read against main's texts as this state read them; `null` when an Apply would proceed. */
  applyRefusal:         ApplyRefusalFacts | null;
  /** What holds back the current step's Continue now, as a press would be refused; `null` when nothing does. */
  continueHold:         SetupContinueHold | null;
  /** The API key the record's billing needs and whether it is set; `null` with no agent or billing, or a billing that needs no key. */
  billingKey:           { keyVariableName: string; isSet: boolean } | null;
  /** The repository paths Apply's one commit writes or removes: the setup draft's board documents, in its order. */
  committedPaths:       string[];
  /** The tickets' storage the setup's draft names; null while no setup's draft can be read. */
  storageAdapterId:     string | null;
}

export type PipelineNodeKind =
  | 'ticket-creation'
  | 'human-ticket-review'
  | 'spec-writing'
  | 'human-spec-review'
  | 'plan-writing'
  | 'human-plan-review'
  | 'builder'
  | 'gates'
  | 'review'
  | 're-review'
  | 'merge-main-into-tree'
  | 'human-code-review'
  | 'ready-for-airlock'
  | 'airlock'
  | 'fast-forward-main';

/** `proposed` while the agent's proposal is not applied; `changed`, `new` and `removed` against the applied pipeline while editing. */
export type PipelineNodeMark = 'unchanged' | 'proposed' | 'changed' | 'new' | 'removed';

/** Where a merge of main into the ticket's tree sits: before review, or in the merge train. */
export type MergePlacement = 'before-review' | 'airlock';

/** Whose model and effort a merge step's derived meter shows: the ticket's last worker, or the builder. */
export type DerivedSettingsSource = 'last-worker' | 'builder';

export type PipelineSwitchState = 'on' | 'off';

/** One row of an agent step's instruction list, resolved to the file it reads. */
export interface ResolvedInstructionEntry {
  entry:       InstructionEntry;
  fileName:    string;
  /** The roles whose lists hold this entry. */
  readByRoles: PipelineAgentRole[];
  /** The file's text read on main, cut at the preview limit; null when the file is not there. */
  text:        string | null;
  textIsCut:   boolean;
}

/**
 * What a double-click or Enter on a node opens: an agent step's dialog, the review or merge step's dialog (a `-re-review` target focuses
 * its re-review section), or the gates area at the node's phase tab. A node with no target opens nothing.
 */
export type PipelineNodeDialogTarget =
  | 'agent-step'
  | 'review-step'
  | 'review-step-re-review'
  | 'merge-step'
  | 'merge-step-re-review'
  | 'gates-tab';

export interface PipelineGateChip {
  gateName: string;
  mark:     PipelineNodeMark;
}

export interface PipelineFlowNode {
  nodeId:             string;
  nodeKind:           PipelineNodeKind;
  role:               PipelineAgentRole | null;
  /** The resolved model and effort of an agent step, or the derived pair of a merge step; null on other nodes. */
  settings:           AgentPair | null;
  instructionEntries: ResolvedInstructionEntry[];
  derivedFrom:        DerivedSettingsSource | null;
  /** Only on a `merge-main-into-tree` node. */
  mergePlacement:     MergePlacement | null;
  /** Only on a `gates` node. */
  phase:              GatePhase | null;
  conditional:        boolean;
  /** Only on a conditional re-review node. */
  thresholdLines:     number | null;
  /** Only on a switch node: Human ticket review and Human code review. */
  switchState:        PipelineSwitchState | null;
  gateChips:          PipelineGateChip[];
  mark:               PipelineNodeMark;
  dialogTarget:       PipelineNodeDialogTarget | null;
  questionIds:        string[];
}

export type PipelineEdgeTone = 'forward' | 'rollback' | 'loop';

/** The label of an edge, worded by the client; `null` draws no label. */
export type PipelineEdgeLabelKind =
  | 'all-green'
  | 'red-builder-fixes'
  | 'conflict-or-red-builder-fixes'
  | 'red-reviewer-fixes'
  | 'red-last-worker-fixes'
  | 'gates-again-after-re-review';

export interface PipelineFlowEdge {
  edgeId:    string;
  from:      string;
  to:        string;
  tone:      PipelineEdgeTone;
  labelKind: PipelineEdgeLabelKind | null;
  /** On the path a ticket takes now; the live flow animates it. */
  active:    boolean;
}

export type PipelineInsertableStep =
  | 'build-gates'
  | 'review'
  | 'human-code-review'
  | 'review-gates'
  | 're-review'
  | 'merge-gates'
  | 'airlock-re-review';

/** A + where a step is missing; the steps that fit on one line share one slot. */
export interface PipelineInsertSlot {
  slotId:       string;
  after:        string;
  offeredSteps: PipelineInsertableStep[];
}

export type PipelineOccupantKind = 'ticket' | 'draft';

/** A ticket, or a filing draft being written, on the node of its current step. */
export interface PipelineOccupant {
  occupantKind: PipelineOccupantKind;
  occupantId:   string;
  nodeId:       string;
  jobId:        string | null;
  since:        string;
}

export type PipelineGateRowKind = 'prepare' | 'gate';

/** One row of a phase's tab in the gates area; prepare rows come first. */
export interface PipelineGateRow {
  rowKind:      PipelineGateRowKind;
  name:         string;
  run:          string;
  fix:          string | null;
  in:           string | null;
  network:      string[];
  /** The other phases the gate runs in; empty for a prepare row. */
  alsoInPhases: GatePhase[];
  mark:         PipelineNodeMark;
}

export type PipelineChangeKind = 'changed' | 'new' | 'removed';

/** One row of the change list between the applied pipeline (or the minimal one) and the draft. */
export interface PipelineChange {
  field:      PipelineDraftField;
  changeKind: PipelineChangeKind;
  /** The newest edit that is not undone on this field; Undo sends it. Null when no edit made the change. */
  editId:     string | null;
}

export type PipelineFlowStage = 'proposal' | 'live' | 'editing';

export interface PipelineFlowFacts {
  nodes:             PipelineFlowNode[];
  edges:             PipelineFlowEdge[];
  insertSlots:       PipelineInsertSlot[];
  occupants:         PipelineOccupant[];
  gateRows:          Record<GatePhase, PipelineGateRow[]>;
  changeList:        PipelineChange[];
  ticketIdsInFlight: string[];
  toolbarStage:      PipelineFlowStage;
}

export type GateProfileRunState = 'queued' | 'running' | 'passed' | 'red' | 'cannot-run' | 'timed-out' | 'stopped';

/** The newest profile run of one gate in one phase, kept by the gate's id; a run starts only on User's press. */
export interface GateProfileRunFacts {
  profileRunId:        string;
  gateId:              GateId;
  /** The name the run executed the gate under. */
  gateName:            string;
  phase:               GatePhase;
  state:               GateProfileRunState;
  /** Recorded and shown only; null until the run started. */
  elapsedMilliseconds: number | null;
  /** What the gate reported of its cache when the run ended; null while it reported nothing. */
  cacheReport:         GateCacheReport | null;
}

/**
 * What the newest run of a gate in a phase reported of its cache, a job's gate run or a profile run, whichever ended last; a gate whose
 * newest run reported nothing has none. The mark is kept by gate and phase.
 */
export interface GateCacheMarkFacts {
  gateName:    string;
  phase:       GatePhase;
  cacheReport: GateCacheReport;
}

/**
 * The newest run of one step line, kept by step kind, step name and phase, from its `pipeline-step-ran` record: what the pipeline overview
 * shows, so a slow step can be found and made faster.
 */
export interface PipelineStepRunTimeFacts {
  stepKind:        PipelineStepKind;
  stepName:        string;
  /** The gate run's phase; absent for an install step. */
  phase?:          GatePhase;
  /** Recorded and shown only, in the measure of the line's bound. */
  runMilliseconds: number;
  ending:          PipelineStepEnding;
  /** The stamp of the record it comes from. */
  at:              string;
}

/** Every model and effort a step may take, in order; an effort's meter level is its position plus one. */
export interface PipelineChoices {
  models:  AgentModel[];
  efforts: AgentEffort[];
}

/** One gate of the applied version over its newest judged runs, or before any run its benchmark; `none` with neither. */
export interface GateStatisticsFacts {
  gateId:              GateId;
  source:              'runs' | 'benchmark' | 'none';
  /** The median time of the runs counted, or the benchmark's time; `null` with neither. */
  typicalMilliseconds: number | null;
  redCount:            number;
  runsCounted:         number;
}

/**
 * One prepare step of the applied version over its newest runs, a job's install included; `none` before one. A prepare step has no benchmark,
 * and a run of it that did not pass is a setup failure, never a red gate.
 */
export interface PrepareStepStatisticsFacts {
  prepareStepId:       PrepareStepId;
  source:              'runs' | 'none';
  /** The median time of the runs counted; `null` with none. */
  typicalMilliseconds: number | null;
  failedCount:         number;
  runsCounted:         number;
}

/** Each gate of the applied version in its order, and how many of a gate's newest runs its figures read at most. */
export interface GatesStatisticsFacts {
  runsCountedAtMost: number;
  gates:             GateStatisticsFacts[];
}

/** A record forge cannot read, without the file it was judged by: the state is sent to every client. */
export type UnreadablePipelineRecordFacts =
  | { verdict: 'older' }
  | { verdict: 'malformed'; problem: PipelineProblem };

/** Where the one draft stands, without its definition or its changes, which the draft's endpoint serves. */
export interface PipelineDraftSummaryFacts {
  purpose:           PipelineDraftPurpose;
  baseVersionNumber: number | null;
  revision:          number;
  changeCount:       number;
  differs:           boolean;
}

/** What the board state carries of the pipeline record on every change: the applied version and where the draft stands. */
export interface PipelineRecordFacts {
  appliedVersion: { verdict: 'absent' } | { verdict: 'readable'; version: PipelineVersionRecord } | UnreadablePipelineRecordFacts;
  draft:          { verdict: 'absent' } | { verdict: 'readable'; summary: PipelineDraftSummaryFacts } | UnreadablePipelineRecordFacts;
}
