/**
 * What the applied pipeline means to the jobs that run on it: its gates and prepare steps as a run executes and records them, the review
 * and re-reviews it runs, its switches, each agent step's model and effort, and the hashes that say whether a green still holds. `null` is no
 * pipeline applied, read as it always was: no gates set and every default.
 */
import type { TicketDocumentKind }                        from '../@types/EditedDocument.ts';
import { GATE_PHASES, type GatePhase, type GateRunStamp } from '../@types/GatePhase.ts';
import type {
  AgentStep,
  AppliedPipeline,
  BoardSettingsRecord,
  ConditionalReReview,
  DocumentReadingRule,
  PipelineAgentRole,
  PipelineApproval,
  PipelineGate,
  PipelineReview,
  PipelineStep,
  TicketRoute,
  TicketWritingRoute
} from '../@types/Pipeline.ts';
import { BOARD_SETTINGS_FORMAT_VERSION }                      from '../@types/Pipeline.ts';
import type { AppliedPipelineReading, StoredPipelineRecords } from '../@types/PipelineRecordReadings.ts';
import type { TrackMergeKind }                                from '../@types/Track.ts';
import { DEFAULT_APPROVALS }                                  from '../constants/PipelineDefaults.ts';
import { TRACK_MERGE_REVIEW }                                 from '../constants/TrackFields.ts';
import { PipelineDefinitionUtil }                             from './PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }                         from './PipelineFromDefinitionUtil.ts';
import { type TicketWorkAgentRole, TicketWritingUtil }        from './TicketWritingUtil.ts';

/** A gate as a run executes it, with the phases that place it, in the phases' order. */
export interface CataloguedRunGate {
  gate:   PipelineGate;
  phases: GatePhase[];
}

const TICKET_WRITING_ROUTE_OF_ROUTE: Readonly<Record<TicketRoute, TicketWritingRoute>> = Object.freeze({
  'single-ticket':  'one-ticket',
  'spec-then-plan': 'spec-then-plan',
});

const NO_BOARD_SETTINGS: Readonly<BoardSettingsRecord> = Object.freeze({ formatVersion: BOARD_SETTINGS_FORMAT_VERSION });

/** The applied version with the board settings; an older file of either is judged before a damaged one. */
function readingOf(records: Readonly<StoredPipelineRecords>): AppliedPipelineReading {
  const { versionsReading, boardSettingsReading } = records;
  if (versionsReading.verdict === 'older') return versionsReading;
  if (boardSettingsReading.verdict === 'older') return boardSettingsReading;
  if (versionsReading.verdict === 'malformed') return versionsReading;
  if (boardSettingsReading.verdict === 'malformed') return boardSettingsReading;
  const appliedVersion = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1) ?? null : null;
  if (appliedVersion === null) return { verdict: 'absent' };
  const boardSettings: BoardSettingsRecord = boardSettingsReading.verdict === 'readable' ? boardSettingsReading.boardSettings : { formatVersion: BOARD_SETTINGS_FORMAT_VERSION };
  return { verdict: 'readable', appliedPipeline: { definition: appliedVersion.definition, boardSettings } };
}

function boardSettingsOf(applied: Readonly<AppliedPipeline> | null): Readonly<BoardSettingsRecord> {
  return applied?.boardSettings ?? NO_BOARD_SETTINGS;
}

/** Every gate as a run executes it; a repeated name is given its id beside it, so a run's name stands for one gate. */
function runGatesOf(applied: Readonly<AppliedPipeline>): PipelineGate[] {
  const { gateNameOfId } = PipelineFromDefinitionUtil.runNamesOf(applied.definition);
  return applied.definition.gates.map((gate) => PipelineFromDefinitionUtil.gateOf(gate, gateNameOfId.get(gate.gateId) ?? gate.name));
}

function prepareStepsOf(applied: Readonly<AppliedPipeline> | null): PipelineStep[] {
  if (applied === null) return [];
  const { prepareStepNames } = PipelineFromDefinitionUtil.runNamesOf(applied.definition);
  return applied.definition.prepareSteps.map((step, index) => PipelineFromDefinitionUtil.prepareStepOf(step, prepareStepNames[index] ?? step.name));
}

/** The gates a run of the phase runs, in its order, as it executes them: none while the phase's gate step is switched off. */
function gatesOfPhase(applied: Readonly<AppliedPipeline>, phase: GatePhase): PipelineGate[] {
  if (!PipelineDefinitionUtil.gateStepRunsItsGates(applied.definition, phase)) return [];
  const { placedGateIds } = PipelineDefinitionUtil.gateStepOfPhase(applied.definition, phase);
  const runGates = runGatesOf(applied);
  return placedGateIds.flatMap((gateId) => {
    const index = applied.definition.gates.findIndex((gate) => gate.gateId === gateId);
    const runGate = runGates[index];
    return runGate === undefined ? [] : [runGate];
  });
}

/** Every gate in definition order, each once, whatever phases place it. */
function gateCatalogueOf(applied: Readonly<AppliedPipeline>): CataloguedRunGate[] {
  const runGates = runGatesOf(applied);
  return applied.definition.gates.flatMap((gate, index) => {
    const runGate = runGates[index];
    if (runGate === undefined) return [];
    return [{ gate: runGate, phases: GATE_PHASES.filter((phase) => PipelineDefinitionUtil.gateStepOfPhase(applied.definition, phase).placedGateIds.includes(gate.gateId)) }];
  });
}

/** The gate a run of the applied pipeline names, by its run name. */
function runGateNamed(applied: Readonly<AppliedPipeline> | null, gateName: string): PipelineGate | undefined {
  return applied === null ? undefined : runGatesOf(applied).find((gate) => gate.name === gateName);
}

function phaseHashOf(applied: Readonly<AppliedPipeline>, phase: GatePhase): string {
  return PipelineDefinitionUtil.phaseHashOf(applied.definition, phase);
}

function gateRunStampOf(applied: Readonly<AppliedPipeline>, phase: GatePhase): GateRunStamp {
  return PipelineDefinitionUtil.gateRunStampOf(applied.definition, phase);
}

/** The folders outside the worktree that the gates write, each once. */
function writablePathsOf(applied: Readonly<AppliedPipeline> | null): string[] {
  return applied === null ? [] : [...new Set(applied.definition.gates.flatMap((gate) => gate.writesOutsideWorktree))];
}

/** The review the pipeline runs, with its re-review; `null` while the review phase is off. */
function reviewOf(applied: Readonly<AppliedPipeline> | null): Readonly<PipelineReview> | null {
  const reviewPhase = applied?.definition.reviewPhase;
  if (reviewPhase?.enabled !== true) return null;
  return { name: reviewPhase.reviewer.name, reReview: { thresholdLines: reviewPhase.reReview.thresholdLines } };
}

/**
 * The review a ticket's build goes on to, null when it runs none: the pipeline's own. A track-merge ticket always runs one, the merge
 * review where its pipeline runs none.
 */
function ticketReviewOf(applied: Readonly<AppliedPipeline> | null, trackMerge: TrackMergeKind | undefined): Readonly<PipelineReview> | null {
  const ownReview = reviewOf(applied);
  if (ownReview !== null) return ownReview;
  return trackMerge === undefined ? null : TRACK_MERGE_REVIEW;
}

/** The re-review after a conflict with the moved main line; off while the review phase is off. */
function conflictReReviewOf(applied: Readonly<AppliedPipeline> | null): Readonly<ConditionalReReview> | null {
  if (applied?.definition.reviewPhase.enabled !== true) return null;
  return { thresholdLines: applied.definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines };
}

/** No pipeline applied reads each switch's default: the ticket review on, the code's approval off. */
function approvalIsOn(applied: Readonly<AppliedPipeline> | null, approval: PipelineApproval): boolean {
  if (applied === null) return DEFAULT_APPROVALS[approval];
  const { ticketPhase, mergePhase } = applied.definition;
  switch (approval) {
    case 'tickets': return ticketPhase.ticketApproval.enabled;
    case 'spec':    return ticketPhase.specApproval.enabled;
    case 'plan':    return ticketPhase.planApproval.enabled;
    case 'merge':   return mergePhase.codeApprover === 'you-approve-the-code';
  }
}

function ticketWritingRouteOf(applied: Readonly<AppliedPipeline> | null): TicketWritingRoute {
  return applied === null ? TicketWritingUtil.routeOf(null) : TICKET_WRITING_ROUTE_OF_ROUTE[applied.definition.ticketPhase.route];
}

function documentReviewIsOn(applied: Readonly<AppliedPipeline> | null, document: TicketDocumentKind): boolean {
  return approvalIsOn(applied, document);
}

/** A version holds no reading rules: every role reads by its default. */
function documentReadingRuleOf(role: TicketWorkAgentRole, document: TicketDocumentKind): DocumentReadingRule {
  return TicketWritingUtil.documentReadingRuleOf(null, role, document);
}

/** The agent step a role launches on; the product owner, the pipeline agent and the Assistant run on forge's fixed pair. */
function agentStepOfRole(applied: Readonly<AppliedPipeline> | null, role: PipelineAgentRole): Readonly<AgentStep> | null {
  if (applied === null) return null;
  const { ticketPhase, buildPhase, reviewPhase } = applied.definition;
  switch (role) {
    case 'specAgent':          return ticketPhase.spec;
    case 'planAgent':          return ticketPhase.plan;
    case 'builder':            return buildPhase.builder;
    case 'reviewer':           return reviewPhase.reviewer;
    case 'reReviewer':         return reviewPhase.reReview;
    case 'conflictReReviewer': return reviewPhase.reReview;
    case 'productOwner':
    case 'pipelineAgent':
    case 'assistant':          return null;
  }
}

export const AppliedPipelineUtil = Object.freeze({
  agentStepOfRole,
  approvalIsOn,
  boardSettingsOf,
  conflictReReviewOf,
  documentReadingRuleOf,
  documentReviewIsOn,
  gateCatalogueOf,
  gateRunStampOf,
  gatesOfPhase,
  phaseHashOf,
  prepareStepsOf,
  readingOf,
  reviewOf,
  runGateNamed,
  runGatesOf,
  ticketReviewOf,
  ticketWritingRouteOf,
  writablePathsOf,
});
