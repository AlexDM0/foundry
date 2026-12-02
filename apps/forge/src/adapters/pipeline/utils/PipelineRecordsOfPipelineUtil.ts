/**
 * Today's `Pipeline`, as a move that has not moved to the draft leaves it, mapped into the record that replaces it: a definition with its
 * identifiers, built on the applied one, and the board settings. The inverse of `PipelineFromDefinitionUtil`, for the store to write.
 */
import type {
  AgentStep,
  AgentStepSettings,
  BoardSettingsRecord,
  GateDefinition,
  GateId,
  IssuedIdentifiers,
  Pipeline,
  PipelineDefinition,
  PipelineGate,
  PipelineStep,
  PrepareStep,
  PrepareStepId
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import { BOARD_SETTINGS_FORMAT_VERSION } from '../../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }        from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }    from '../../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';

export interface DefinitionBase {
  definition:        PipelineDefinition;
  identifiersIssued: IssuedIdentifiers;
}

/** The names the bridge gave the base's gates and prepare steps, each to the id it stands for, so an unchanged row keeps its id. */
function rowsOfNamesHandedOn(base: Readonly<PipelineDefinition>): { gateOfNameHandedOn: Map<string, GateDefinition>; prepareStepOfNameHandedOn: Map<string, PrepareStep> } {
  const bridged = PipelineFromDefinitionUtil.pipelineOf(base, null);
  return {
    gateOfNameHandedOn:        new Map(base.gates.map((gate, index) => [bridged.gates[index]?.name ?? gate.name, gate] as const)),
    prepareStepOfNameHandedOn: new Map(base.prepareSteps.map((step, index) => [bridged.prepare[index]?.name ?? step.name, step] as const)),
  };
}

function gateDefinitionOf(gate: Readonly<PipelineGate>, gateId: GateId, name: string): GateDefinition {
  const domains = gate.network ?? [];
  return {
    gateId,
    name,
    folder:                gate.in ?? null,
    command:               gate.run,
    fixCommand:            gate.fix ?? null,
    network:               domains.length === 0 ? { kind: 'does-not-reach' } : { kind: 'reaches', domains: [...domains] },
    writesOutsideWorktree: [...(gate.writes ?? [])],
    definedBy:             [...(gate.definedBy ?? [])],
    forgeOnly:             gate.forgeOnly === true,
  };
}

/** Today's prepare step has no network of its own, so a kept step keeps the one it had and a new one reaches nothing. */
function prepareStepOf(step: Readonly<PipelineStep>, kept: Readonly<PrepareStep> | undefined, prepareStepId: PrepareStepId): PrepareStep {
  return {
    prepareStepId,
    name:    kept?.name ?? step.name,
    folder:  step.in ?? null,
    command: step.run,
    network: kept?.network ?? { kind: 'does-not-reach' },
  };
}

function agentStepOf(settings: Readonly<AgentStepSettings> | undefined, base: Readonly<AgentStep>): AgentStep {
  return { name: base.name, model: settings?.model ?? base.model, effort: settings?.effort ?? base.effort };
}

/** Every field of section 6 of the record's design, read backwards; what today's file cannot say is kept from the base. */
function definitionOf(pipeline: Readonly<Pipeline>, base: Readonly<DefinitionBase>): DefinitionBase {
  let identifiersIssued = { ...base.identifiersIssued };
  const { gateOfNameHandedOn, prepareStepOfNameHandedOn } = rowsOfNamesHandedOn(base.definition);

  const gates = pipeline.gates.map((gate) => {
    const kept = gateOfNameHandedOn.get(gate.name);
    if (kept !== undefined) return gateDefinitionOf(gate, kept.gateId, kept.name);
    const issued = PipelineDefinitionUtil.nextIdentifierOf(identifiersIssued, 'gates');
    ({ identifiersIssued } = issued);
    return gateDefinitionOf(gate, issued.identifier, gate.name);
  });
  const gateIdOfPipelineName = new Map(pipeline.gates.map((gate, index) => [gate.name, gates[index]?.gateId] as const));
  const placedGateIdsOf = (names: readonly string[]): GateId[] => names.flatMap((name) => gateIdOfPipelineName.get(name) ?? []);

  const prepareSteps = pipeline.prepare.map((step) => {
    const kept = prepareStepOfNameHandedOn.get(step.name);
    if (kept !== undefined) return prepareStepOf(step, kept, kept.prepareStepId);
    const issued = PipelineDefinitionUtil.nextIdentifierOf(identifiersIssued, 'prepareSteps');
    ({ identifiersIssued } = issued);
    return prepareStepOf(step, undefined, issued.identifier);
  });

  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = base.definition;
  const {
    agents, approvals, review, airlock
  } = pipeline;
  const definition: PipelineDefinition = {
    ticketPhase: {
      route:          pipeline.ticketWriting === 'spec-then-plan' ? 'spec-then-plan' : 'single-ticket',
      spec:           agentStepOf(agents?.specAgent, ticketPhase.spec),
      specApproval:   { ...ticketPhase.specApproval, enabled: approvals?.spec !== false },
      plan:           agentStepOf(agents?.planAgent, ticketPhase.plan),
      planApproval:   { ...ticketPhase.planApproval, enabled: approvals?.plan !== false },
      ticket:         { ...ticketPhase.ticket },
      ticketApproval: { ...ticketPhase.ticketApproval, enabled: approvals?.tickets !== false },
    },
    buildPhase: {
      builder:    agentStepOf(agents?.builder, buildPhase.builder),
      buildGates: { ...buildPhase.buildGates, placedGateIds: placedGateIdsOf(pipeline.phases.build) },
    },
    reviewPhase: {
      enabled:     review !== undefined,
      reviewGates: { ...reviewPhase.reviewGates, placedGateIds: placedGateIdsOf(pipeline.phases.review) },
      reviewer:    { ...agentStepOf(agents?.reviewer, reviewPhase.reviewer), name: review?.name ?? reviewPhase.reviewer.name },
      reReview:    {
        ...agentStepOf(agents?.reReviewer, reviewPhase.reReview),
        thresholdLines: review?.reReview?.thresholdLines ?? reviewPhase.reReview.thresholdLines,
      },
    },
    mergePhase: {
      codeApprover: approvals?.merge === true ? 'you-approve-the-code' : 'airlock-only',
      codeApproval: { ...mergePhase.codeApproval },
      airlockMerge: {
        ...mergePhase.airlockMerge,
        placedGateIds:                       placedGateIdsOf(pipeline.phases.merge),
        reReviewAfterConflictThresholdLines: airlock?.reReview?.thresholdLines ?? mergePhase.airlockMerge.reReviewAfterConflictThresholdLines,
      },
    },
    gates,
    prepareSteps,
  };
  return { definition, identifiersIssued };
}

function boardSettingsOf(pipeline: Readonly<Pipeline>): BoardSettingsRecord {
  return {
    formatVersion: BOARD_SETTINGS_FORMAT_VERSION,
    ...(pipeline.billing === undefined ? {} : { billing: structuredClone(pipeline.billing) }),
    ...(pipeline.agent === undefined ? {} : { agent: structuredClone(pipeline.agent) }),
    ...(pipeline.tools === undefined ? {} : { tools: pipeline.tools.map((tool) => ({ ...tool })) }),
    ...(pipeline.assistant === undefined ? {} : { assistant: pipeline.assistant }),
    ...(pipeline.reach === undefined ? {} : { reach: [...pipeline.reach] }),
  };
}

export const PipelineRecordsOfPipelineUtil = Object.freeze({ definitionOf, boardSettingsOf });
