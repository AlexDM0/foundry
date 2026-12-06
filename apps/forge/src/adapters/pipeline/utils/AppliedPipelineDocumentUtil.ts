/**
 * The applied pipeline as the `gate` verbs print it and the API answers a `gate` command: its prepare steps and gates as a run executes
 * them, each phase's gates by run name, its review and switches, and the board settings, with the hashes that say what moved.
 */
import { GATE_PHASES, type GatePhase } from '../../../domain/tracker-model/@types/GatePhase.ts';
import type {
  AppliedPipeline,
  BoardSettingsRecord,
  ConditionalReReview,
  PipelineAgent,
  PipelineApproval,
  PipelineBilling,
  PipelineGate,
  PipelinePhaseOrders,
  PipelineReview,
  PipelineStep,
  PipelineTool,
  TicketWritingRoute
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import { AppliedPipelineUtil }    from '../../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { GateRunShapeUtil }       from '../../../domain/tracker-model/utils/GateRunShapeUtil.ts';
import { PipelineDefinitionUtil } from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { TicketBodyHashUtil }     from '../../../domain/tracker-model/utils/TicketBodyHashUtil.ts';

const APPROVALS: readonly PipelineApproval[] = ['tickets', 'spec', 'plan', 'merge'];

export interface AppliedPipelineDocument {
  prepare:       PipelineStep[];
  gates:         PipelineGate[];
  /** The gates each phase's gate step places, by run name, in run order, whether or not the step is switched on. */
  phases:        PipelinePhaseOrders;
  /** Present while the review phase is on. */
  review?:       PipelineReview;
  /** The re-review after a conflict at the merge; present while the review phase is on. */
  airlock?:      { reReview: ConditionalReReview };
  approvals:     Record<PipelineApproval, boolean>;
  ticketWriting: TicketWritingRoute;
  billing?:      PipelineBilling;
  agent?:        PipelineAgent;
  tools?:        PipelineTool[];
  assistant:     boolean;
  reach?:        string[];
}

export interface AppliedPipelineHashes {
  /** Moves with any change of the version or the board settings but the billing. */
  contentHash: string;
  phaseHashes: Record<GatePhase, string>;
}

function phasesOf(applied: Readonly<AppliedPipeline>): PipelinePhaseOrders {
  const { definition } = applied;
  const { gateNameOfId } = GateRunShapeUtil.runNamesOf(definition);
  const namesOf = (phase: GatePhase): string[] => PipelineDefinitionUtil.gateStepOfPhase(definition, phase).placedGateIds.flatMap((gateId) => gateNameOfId.get(gateId) ?? []);
  return { build: namesOf('build'), review: namesOf('review'), merge: namesOf('merge') };
}

function settingsFieldsOf(boardSettings: Readonly<BoardSettingsRecord>): Pick<AppliedPipelineDocument, 'billing' | 'agent' | 'tools' | 'reach'> {
  return {
    ...(boardSettings.billing === undefined ? {} : { billing: structuredClone(boardSettings.billing) }),
    ...(boardSettings.agent === undefined ? {} : { agent: structuredClone(boardSettings.agent) }),
    ...(boardSettings.tools === undefined ? {} : { tools: boardSettings.tools.map((tool) => ({ ...tool })) }),
    ...(boardSettings.reach === undefined ? {} : { reach: [...boardSettings.reach] }),
  };
}

function documentOf(applied: Readonly<AppliedPipeline>): AppliedPipelineDocument {
  const review = AppliedPipelineUtil.reviewOf(applied);
  const conflictReReview = AppliedPipelineUtil.conflictReReviewOf(applied);
  return {
    prepare:       AppliedPipelineUtil.prepareStepsOf(applied),
    gates:         AppliedPipelineUtil.runGatesOf(applied),
    phases:        phasesOf(applied),
    ...(review === null ? {} : { review: structuredClone(review) as PipelineReview }),
    ...(conflictReReview === null ? {} : { airlock: { reReview: { ...conflictReReview } } }),
    approvals:     Object.fromEntries(APPROVALS.map((approval) => [approval, AppliedPipelineUtil.approvalIsOn(applied, approval)])) as Record<PipelineApproval, boolean>,
    ticketWriting: AppliedPipelineUtil.ticketWritingRouteOf(applied),
    ...settingsFieldsOf(applied.boardSettings),
    assistant:     applied.boardSettings.assistant === true,
  };
}

function hashesOf(applied: Readonly<AppliedPipeline>): AppliedPipelineHashes {
  const { billing: _billing, ...settingsButBilling } = settingsFieldsOf(applied.boardSettings);
  const settings = { ...settingsButBilling, assistant: applied.boardSettings.assistant === true };
  return {
    contentHash: TicketBodyHashUtil.bodyHashOf(JSON.stringify({ definition: PipelineDefinitionUtil.contentHashOf(applied.definition), settings })),
    phaseHashes: Object.fromEntries(GATE_PHASES.map((phase) => [phase, AppliedPipelineUtil.phaseHashOf(applied, phase)])) as Record<GatePhase, string>,
  };
}

export const AppliedPipelineDocumentUtil = Object.freeze({ documentOf, hashesOf });
