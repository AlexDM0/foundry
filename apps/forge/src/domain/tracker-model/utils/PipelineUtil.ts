/**
 * What the stored pipeline means beside its steps: the hashes that say what judged a row and whether the file moved, the gates of each
 * phase, the instruction list a role reads and the folders its gates write. The steps stay structured: each runs as its own process, and a
 * display line is the shell grammar's to render.
 */
import { GATE_PHASES, type GatePhase, type GateRunStamp } from '../@types/GatePhase.ts';
import type {
  AgentStepSettings,
  InstructionEntry,
  Pipeline,
  PipelineAgentRole,
  PipelineGate,
  PipelineReview,
  PipelineStep
} from '../@types/Pipeline.ts';
import { PIPELINE_FORMAT_VERSION }      from '../@types/Pipeline.ts';
import type { TrackMergeKind }          from '../@types/Track.ts';
import { DEFAULT_INSTRUCTIONS_OF_ROLE } from '../constants/PipelineDefaults.ts';
import { TRACK_MERGE_REVIEW }           from '../constants/TrackFields.ts';
import { TicketBodyHashUtil }           from './TicketBodyHashUtil.ts';

/** A gate defined once, with the phases that run it, in the phases' order. */
export interface CataloguedGate {
  gate:   PipelineGate;
  phases: GatePhase[];
}

/** A step with no `in` hashes as it did before steps had one, so adding the key moves no green of a pipeline that never sets it. */
function canonicalStepOf(step: Readonly<PipelineStep>): object {
  return step.in === undefined ? { name: step.name, run: step.run } : { name: step.name, run: step.run, in: step.in };
}

function canonicalGateOf(gate: Readonly<PipelineGate>): object {
  return {
    name:      gate.name,
    run:       gate.run,
    fix:       gate.fix ?? null,
    in:        gate.in ?? null,
    definedBy: gate.definedBy ?? [],
    network:   gate.network ?? [],
    writes:    gate.writes ?? [],
    forgeOnly: gate.forgeOnly ?? false,
  };
}

function canonicalInstructionOf(entry: Readonly<InstructionEntry>): object {
  if (entry.kind === 'constitution') return { kind: entry.kind };
  if (entry.kind === 'default-brief') return { kind: entry.kind, role: entry.role };
  return { kind: entry.kind, path: entry.path };
}

/** Settings with no `documents` hash as they did before a role could read ticket documents, so no stored hash moves. */
function canonicalAgentSettingsOf(settings: Readonly<AgentStepSettings>): object {
  const { documents } = settings;
  return {
    model:        settings.model ?? null,
    effort:       settings.effort ?? null,
    instructions: settings.instructions?.map(canonicalInstructionOf) ?? null,
    ...(documents === undefined ? {} : { documents: { spec: documents.spec ?? null, plan: documents.plan ?? null } }),
  };
}

function canonicalReviewOf(review: Readonly<PipelineReview> | undefined): object | null {
  return review === undefined ? null : { name: review.name, reReview: review.reReview?.thresholdLines ?? null };
}

function canonicalAgentsOf(agents: Readonly<Partial<Record<PipelineAgentRole, AgentStepSettings>>> | undefined): object {
  return Object.entries(agents ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([role, settings]) => [role, canonicalAgentSettingsOf(settings)]);
}

/** Every key but the version, the approvals, the Assistant's switch and the billing, in a fixed order, `agents` sorted by role. */
function canonicalShapeOf(pipeline: Readonly<Pipeline>): object {
  return {
    prepare:      pipeline.prepare.map(canonicalStepOf),
    gates:        pipeline.gates.map(canonicalGateOf),
    phases:       { build: pipeline.phases.build, review: pipeline.phases.review, merge: pipeline.phases.merge },
    review:       canonicalReviewOf(pipeline.review),
    airlock:      pipeline.airlock === undefined ? null : { reReview: pipeline.airlock.reReview?.thresholdLines ?? null },
    constitution: pipeline.constitution?.path ?? null,
    agents:       canonicalAgentsOf(pipeline.agents),
    reach:        pipeline.reach ?? [],
  };
}

/** The gates a phase runs, in its order; a name with no definition is left out, which a readable file never holds. */
function gatesOfPhase(pipeline: Readonly<Pipeline>, phase: GatePhase): PipelineGate[] {
  return pipeline.phases[phase].flatMap((name) => pipeline.gates.filter((gate) => gate.name === name));
}

/** Every gate in definition order, each once, whatever phases run it. */
function gateCatalogueOf(pipeline: Readonly<Pipeline>): CataloguedGate[] {
  return pipeline.gates.map((gate) => ({ gate, phases: GATE_PHASES.filter((phase) => pipeline.phases[phase].includes(gate.name)) }));
}

/**
 * The green hash of a phase: the prepare steps and that phase's gates in run order, every option filled. Agent settings, instructions,
 * the constitution, re-review, approvals and billing stay out of it, so editing them never makes a green stale.
 */
function phaseHashOf(pipeline: Readonly<Pipeline>, phase: GatePhase): string {
  const canonical = {
    prepare: pipeline.prepare.map(canonicalStepOf),
    gates:   gatesOfPhase(pipeline, phase).map(canonicalGateOf),
  };
  return TicketBodyHashUtil.bodyHashOf(JSON.stringify(canonical));
}

/** The stamp a gate run of `phase` under this pipeline records on a row: the phase and its hash now. */
function gateRunStampOf(pipeline: Readonly<Pipeline>, phase: GatePhase): GateRunStamp {
  return { phase, phaseHash: phaseHashOf(pipeline, phase) };
}

/** The `tickets` and `merge` switches always; `spec` and `plan` only once set, so a pipeline that sets neither keeps its hash. */
function canonicalApprovalsOf(approvals: Readonly<Pipeline['approvals']>): object {
  return {
    tickets: approvals?.tickets ?? null,
    merge:   approvals?.merge ?? null,
    ...(approvals?.spec === undefined ? {} : { spec: approvals.spec }),
    ...(approvals?.plan === undefined ? {} : { plan: approvals.plan }),
  };
}

/**
 * Every key but `billing`, in a fixed order: what tells Apply that someone changed the stored pipeline under it. `ticketWriting` only
 * once set, so a pipeline that never sets it keeps its hash.
 */
function contentHashOf(pipeline: Readonly<Pipeline>): string {
  const canonical = {
    version:   PIPELINE_FORMAT_VERSION,
    shape:     canonicalShapeOf(pipeline),
    approvals: canonicalApprovalsOf(pipeline.approvals),
    assistant: pipeline.assistant === true,
    ...(pipeline.ticketWriting === undefined ? {} : { ticketWriting: pipeline.ticketWriting }),
  };
  return TicketBodyHashUtil.bodyHashOf(JSON.stringify(canonical));
}

/** The role's own list, or its default list where it names none; an explicit empty list stays empty, for the caller to replace. */
function resolvedInstructionsOf(pipeline: Readonly<Pipeline> | null, role: PipelineAgentRole): readonly InstructionEntry[] {
  return pipeline?.agents?.[role]?.instructions ?? DEFAULT_INSTRUCTIONS_OF_ROLE[role];
}

/** No review, no re-review and no gates: valid, and it counts as set. */
function minimalPipelineOf(): Pipeline {
  return {
    version: PIPELINE_FORMAT_VERSION, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
  };
}

function writablePathsOf(pipeline: Readonly<Pipeline>): string[] {
  return [...new Set(gateCatalogueOf(pipeline).flatMap(({ gate }) => gate.writes ?? []))];
}

/**
 * The review a ticket's build goes on to, null when it runs none: the pipeline's own. A track-merge ticket always runs one, the merge
 * review where its pipeline names none.
 */
function ticketReviewOf(pipeline: Readonly<Pipeline> | null, trackMerge: TrackMergeKind | undefined): Readonly<PipelineReview> | null {
  const ownReview = pipeline?.review;
  if (ownReview !== undefined) return ownReview;
  return trackMerge === undefined ? null : TRACK_MERGE_REVIEW;
}

export const PipelineUtil = Object.freeze({
  contentHashOf,
  gateCatalogueOf,
  gateRunStampOf,
  gatesOfPhase,
  minimalPipelineOf,
  phaseHashOf,
  resolvedInstructionsOf,
  ticketReviewOf,
  writablePathsOf,
});
