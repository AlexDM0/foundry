/**
 * What a pipeline of the setup draft's shape means beside its steps: the hash that tells a setup's Apply whether the pipeline moved under
 * it, the instruction list a role reads, and the minimal pipeline a first setup starts from.
 */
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
import { DEFAULT_INSTRUCTIONS_OF_ROLE } from '../constants/PipelineDefaults.ts';
import { TicketBodyHashUtil }           from './TicketBodyHashUtil.ts';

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

export const PipelineUtil = Object.freeze({
  contentHashOf,
  minimalPipelineOf,
  resolvedInstructionsOf,
});
