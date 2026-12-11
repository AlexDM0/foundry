/**
 * What the applied pipeline means to the jobs that run on it: its gates and prepare steps as a run executes and records them, the review
 * and re-reviews it runs, its switches, and the hashes that say whether a green still holds. `null` is no pipeline applied, read as it always
 * was: no gates set and every default.
 */
import type { TicketDocumentKind }           from '../@types/EditedDocument.ts';
import { type GatePhase, type GateRunStamp } from '../@types/GatePhase.ts';
import type {
  AppliedPipeline,
  BoardSettingsRecord,
  ConditionalReReview,
  GateRunGate,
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
import { DEFAULT_APPROVALS, DEFAULT_TICKET_WRITING_ROUTE }    from '../constants/PipelineDefaults.ts';
import { TRACK_MERGE_REVIEW }                                 from '../constants/TrackFields.ts';
import { GateRunShapeUtil }                                   from './GateRunShapeUtil.ts';
import { PipelineDefinitionUtil }                             from './PipelineDefinitionUtil.ts';

const TICKET_WRITING_ROUTE_OF_ROUTE: Readonly<Record<TicketRoute, TicketWritingRoute>> = Object.freeze({
  'single-ticket':  'one-ticket',
  'spec-then-plan': 'spec-then-plan',
});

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

/** Every gate as a run executes it; a repeated name is given its id beside it, so a run's name stands for one gate. */
function runGatesOf(applied: Readonly<AppliedPipeline>): PipelineGate[] {
  return GateRunShapeUtil.runGatesOf(applied.definition);
}

function prepareStepsOf(applied: Readonly<AppliedPipeline> | null): PipelineStep[] {
  return applied === null ? [] : GateRunShapeUtil.runPrepareStepsOf(applied.definition);
}

/** The gates a run of the phase runs, in its order, as it executes them, each with its id: none while the phase's gate step is switched off. */
function identifiedGatesOfPhase(applied: Readonly<AppliedPipeline>, phase: GatePhase): GateRunGate[] {
  if (!PipelineDefinitionUtil.gateStepRunsItsGates(applied.definition, phase)) return [];
  const { placedGateIds } = PipelineDefinitionUtil.gateStepOfPhase(applied.definition, phase);
  const runGates = runGatesOf(applied);
  return placedGateIds.flatMap((gateId) => {
    const index = applied.definition.gates.findIndex((gate) => gate.gateId === gateId);
    const runGate = runGates[index];
    return runGate === undefined ? [] : [{ ...runGate, gateId }];
  });
}

/** As `identifiedGatesOfPhase`, without the ids, as an Airlock's merged tree run and a ticket's forecast read a gate. */
function gatesOfPhase(applied: Readonly<AppliedPipeline>, phase: GatePhase): PipelineGate[] {
  return identifiedGatesOfPhase(applied, phase).map(({ gateId: _gateId, ...runGate }) => runGate);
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
  return applied === null ? DEFAULT_TICKET_WRITING_ROUTE : TICKET_WRITING_ROUTE_OF_ROUTE[applied.definition.ticketPhase.route];
}

function documentReviewIsOn(applied: Readonly<AppliedPipeline> | null, document: TicketDocumentKind): boolean {
  return approvalIsOn(applied, document);
}

export const AppliedPipelineUtil = Object.freeze({
  approvalIsOn,
  conflictReReviewOf,
  documentReviewIsOn,
  gateRunStampOf,
  gatesOfPhase,
  identifiedGatesOfPhase,
  phaseHashOf,
  prepareStepsOf,
  readingOf,
  reviewOf,
  runGateNamed,
  runGatesOf,
  ticketReviewOf,
  ticketWritingRouteOf,
});
