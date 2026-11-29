/**
 * What the stored pipeline means beside its steps: the hashes that say what judged a row and whether the file moved, the gates of each
 * phase, the instruction list a role reads, the folders its gates write, and the single pipeline of an entity. The steps stay structured:
 * each runs as its own process, and a display line is the shell grammar's to render.
 */
import { GATE_PHASES, type GatePhase, type GateRunStamp } from '../@types/GatePhase.ts';
import type {
  AgentStepSettings,
  EntityKey,
  ForgeLevelAgentRole,
  InstructionEntry,
  Pipeline,
  PipelineAgentRole,
  PipelineEntity,
  PipelineGate,
  PipelineReview,
  PipelineStep,
  PipelineTrackGates
} from '../@types/Pipeline.ts';
import { FORGE_LEVEL_AGENT_ROLES, PIPELINE_AGENT_ROLES, PIPELINE_FORMAT_VERSION } from '../@types/Pipeline.ts';
import type { TrackMergeKind }                                                    from '../@types/Track.ts';
import { DEFAULT_INSTRUCTIONS_OF_ROLE }                                           from '../constants/PipelineDefaults.ts';
import { TRACK_MERGE_REVIEW }                                                     from '../constants/TrackFields.ts';
import { TicketBodyHashUtil }                                                     from './TicketBodyHashUtil.ts';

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

/** Every key of an entity, each option filled, so a hand edit that only reorders keys or writes out a default keeps the hash. */
function canonicalEntityOf(entity: Readonly<PipelineEntity>): object {
  return {
    kind:         entity.kind,
    home:         entity.home,
    summary:      entity.summary ?? null,
    constitution: entity.constitution?.path ?? null,
    prepare:      entity.prepare.map(canonicalStepOf),
    gates:        entity.gates.map(canonicalGateOf),
    phases:       { build: entity.phases.build, review: entity.phases.review, merge: entity.phases.merge },
    review:       canonicalReviewOf(entity.review),
    agents:       canonicalAgentsOf(entity.agents),
    whitelist:    entity.whitelist ?? [],
    reach:        entity.reach ?? [],
    dependsOn:    entity.dependsOn ?? [],
    concurrency:  entity.concurrency ?? null,
  };
}

/** Sorted by key in code-unit order, which no locale changes, so the order of the file moves no hash. */
function canonicalEntitiesOf(entities: Readonly<Record<EntityKey, PipelineEntity>>): object {
  return Object.entries(entities).sort(([a], [b]) => (a < b ? -1 : 1)).map(([entityKey, entity]) => [entityKey, canonicalEntityOf(entity)]);
}

/**
 * Every key but the version, the approvals, the Assistant's switch and the billing, in a fixed order, `agents` sorted by role; `entities`
 * only where the pipeline holds them, so a pipeline with no entity and one with an empty set stay apart.
 */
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
    ...(pipeline.entities === undefined ? {} : { entities: canonicalEntitiesOf(pipeline.entities) }),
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

/** The green hash of an entity's phase, as its single pipeline hashes it; `null` when the pipeline has no entity of that key. */
function entityPhaseHashOf(pipeline: Readonly<Pipeline>, entityKey: EntityKey, phase: GatePhase): string | null {
  const entityPipeline = pipelineOfEntity(pipeline, entityKey);
  return entityPipeline === null ? null : phaseHashOf(entityPipeline, phase);
}

/**
 * The stamp a gate run of some entities' gates in `phase` records: the forge's own phase hash, as a run without entities records it, and
 * the phase hash of each of those entities the pipeline holds.
 */
function entitiesGateRunStampOf(pipeline: Readonly<Pipeline>, phase: GatePhase, entityKeys: readonly EntityKey[]): GateRunStamp {
  const entityPhaseHashes: Record<EntityKey, string> = {};
  for (const entityKey of entityKeys) {
    const entityPhaseHash = entityPhaseHashOf(pipeline, entityKey, phase);
    if (entityPhaseHash !== null) entityPhaseHashes[entityKey] = entityPhaseHash;
  }
  return { ...gateRunStampOf(pipeline, phase), entityPhaseHashes };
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

function roleIsForgeLevel(role: PipelineAgentRole): role is ForgeLevelAgentRole {
  return (FORGE_LEVEL_AGENT_ROLES as readonly PipelineAgentRole[]).includes(role);
}

/** The forge's settings for the roles it sets once, the entity's for the rest, in the order the flow draws the roles. */
function agentsOfEntity(pipeline: Readonly<Pipeline>, entity: Readonly<PipelineEntity>): Partial<Record<PipelineAgentRole, AgentStepSettings>> {
  const agents: Partial<Record<PipelineAgentRole, AgentStepSettings>> = {};
  for (const role of PIPELINE_AGENT_ROLES) {
    const settings = roleIsForgeLevel(role) ? pipeline.agents?.[role] : entity.agents?.[role];
    if (settings !== undefined) agents[role] = settings;
  }
  return agents;
}

/**
 * The entity as an ordinary single pipeline: its own steps, gates, phases, review, constitution, reach and agents, with the forge's merge
 * train, approvals, billing, ticket writing route and forge-level agents. Null when the pipeline has no entity of that key.
 */
function pipelineOfEntity(pipeline: Readonly<Pipeline>, entityKey: EntityKey): Pipeline | null {
  const { entities } = pipeline;
  const entity       = entities !== undefined && Object.hasOwn(entities, entityKey) ? entities[entityKey] : undefined;
  if (entity === undefined) return null;
  const agents = agentsOfEntity(pipeline, entity);
  return {
    version: PIPELINE_FORMAT_VERSION,
    prepare: entity.prepare,
    gates:   entity.gates,
    phases:  entity.phases,
    ...(entity.review === undefined ? {} : { review: entity.review }),
    ...(pipeline.airlock === undefined ? {} : { airlock: pipeline.airlock }),
    ...(entity.constitution === undefined ? {} : { constitution: entity.constitution }),
    ...(Object.keys(agents).length === 0 ? {} : { agents }),
    ...(pipeline.approvals === undefined ? {} : { approvals: pipeline.approvals }),
    ...(pipeline.billing === undefined ? {} : { billing: pipeline.billing }),
    ...(entity.reach === undefined ? {} : { reach: entity.reach }),
    ...(pipeline.ticketWriting === undefined ? {} : { ticketWriting: pipeline.ticketWriting }),
  };
}

/** The stored set of a proto-track, or undefined when the pipeline stores none under that key. */
function storedTrackGatesOf(pipeline: Readonly<Pipeline>, epicKey: string): Readonly<PipelineTrackGates> | undefined {
  const { tracks } = pipeline;
  return tracks !== undefined && Object.hasOwn(tracks, epicKey) ? tracks[epicKey] : undefined;
}

/** The pipeline with a proto-track's gates and phases in place of the board's; the board's when the key is null or has no set. */
function trackPipelineOf(pipeline: Readonly<Pipeline>, protoTrackKey: string | null): Readonly<Pipeline> {
  if (protoTrackKey === null) return pipeline;
  const trackGates = storedTrackGatesOf(pipeline, protoTrackKey);
  return trackGates === undefined ? pipeline : { ...pipeline, gates: trackGates.gates, phases: trackGates.phases };
}

/** The board's gates and phases, copied: a new proto-track's set. */
function trackGatesCopiedFromTheBoard(pipeline: Readonly<Pipeline>): PipelineTrackGates {
  return structuredClone({ gates: pipeline.gates, phases: pipeline.phases });
}

/** The hash of the set a proto-track runs, the board's copy when none is stored, so a set that is copied anew hashes as the board's did. */
function trackContentHashOf(pipeline: Readonly<Pipeline>, epicKey: string): string {
  const { gates, phases } = trackPipelineOf(pipeline, epicKey);
  const canonical = {
    gates:  gates.map(canonicalGateOf),
    phases: { build: phases.build, review: phases.review, merge: phases.merge },
  };
  return TicketBodyHashUtil.bodyHashOf(JSON.stringify(canonical));
}

/**
 * The single pipeline a ticket's own work reads its gates, prepare steps and review from: on a pipeline with entities its entity's, the
 * top level for a ticket of no entity or of one the pipeline no longer holds; else the pipeline with its proto-track's set, if any.
 */
function ticketPipelineOf(pipeline: Readonly<Pipeline>, entityKey: EntityKey | undefined, protoTrackKey: string | null): Readonly<Pipeline> {
  if (pipeline.entities === undefined) return trackPipelineOf(pipeline, protoTrackKey);
  if (entityKey === undefined) return pipeline;
  return pipelineOfEntity(pipeline, entityKey) ?? pipeline;
}

/** A ticket of an entity the pipeline no longer holds runs no review, though its gates fall back to the top level's. */
function ownReviewOf(pipeline: Readonly<Pipeline>, entityKey: EntityKey | undefined): Readonly<PipelineReview> | undefined {
  if (pipeline.entities === undefined || entityKey === undefined) return pipeline.review;
  return pipelineOfEntity(pipeline, entityKey)?.review;
}

/**
 * The review a ticket's build goes on to, null when it runs none: on a pipeline with entities its entity's decides, on any other the
 * pipeline's own. A track-merge ticket always runs one, the merge review where its pipeline names none.
 */
function ticketReviewOf(
  pipeline: Readonly<Pipeline> | null, entityKey: EntityKey | undefined, trackMerge: TrackMergeKind | undefined
): Readonly<PipelineReview> | null {
  const ownReview = pipeline === null ? undefined : ownReviewOf(pipeline, entityKey);
  if (ownReview !== undefined) return ownReview;
  return trackMerge === undefined ? null : TRACK_MERGE_REVIEW;
}

export const PipelineUtil = Object.freeze({
  contentHashOf,
  entitiesGateRunStampOf,
  entityPhaseHashOf,
  gateCatalogueOf,
  gateRunStampOf,
  gatesOfPhase,
  minimalPipelineOf,
  phaseHashOf,
  pipelineOfEntity,
  resolvedInstructionsOf,
  ticketPipelineOf,
  ticketReviewOf,
  trackContentHashOf,
  trackGatesCopiedFromTheBoard,
  trackPipelineOf,
  writablePathsOf,
});
