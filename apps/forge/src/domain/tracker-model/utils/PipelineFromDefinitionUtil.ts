/**
 * Today's `Pipeline` made from an applied definition and the board settings, for the readers that have not moved to the new record yet.
 * Each field maps back as the new record took it from `pipeline.json`, so those readers behave as before.
 */
import type {
  AgentStep,
  AgentStepSettings,
  BoardSettingsRecord,
  GateDefinition,
  GateId,
  Pipeline,
  PipelineAgentRole,
  PipelineDefinition,
  PipelineGate,
  PipelineStep,
  PipelineVersionRecord,
  PrepareStep,
  TicketRoute,
  TicketWritingRoute
} from '../@types/Pipeline.ts';
import { PIPELINE_FORMAT_VERSION } from '../@types/Pipeline.ts';

const TICKET_WRITING_ROUTE_OF_ROUTE: Readonly<Record<TicketRoute, TicketWritingRoute>> = Object.freeze({
  'single-ticket':  'one-ticket',
  'spec-then-plan': 'spec-then-plan',
});

/**
 * Today's readers find a gate or a prepare step by its name, which may now repeat: a later holder of a name is given its id beside it, so
 * each name the bridge hands on is one row's.
 */
function bridgedNamesOf(definition: Readonly<PipelineDefinition>): { prepareStepNames: string[]; gateNameOfId: Map<GateId, string> } {
  const namesGiven = new Set<string>();
  const bridgedNameOf = (name: string, identifier: string): string => {
    const bridgedName = namesGiven.has(name) ? `${name} (${identifier})` : name;
    namesGiven.add(bridgedName);
    return bridgedName;
  };
  const prepareStepNames = definition.prepareSteps.map((prepareStep) => bridgedNameOf(prepareStep.name, prepareStep.prepareStepId));
  const gateNameOfId = new Map(definition.gates.map((gate) => [gate.gateId, bridgedNameOf(gate.name, gate.gateId)] as const));
  return { prepareStepNames, gateNameOfId };
}

function prepareStepOf(prepareStep: Readonly<PrepareStep>, name: string): PipelineStep {
  return { name, run: prepareStep.command, ...(prepareStep.folder === null ? {} : { in: prepareStep.folder }) };
}

function gateOf(gate: Readonly<GateDefinition>, name: string): PipelineGate {
  return {
    name,
    run: gate.command,
    ...(gate.fixCommand === null ? {} : { fix: gate.fixCommand }),
    ...(gate.folder === null ? {} : { in: gate.folder }),
    ...(gate.definedBy.length === 0 ? {} : { definedBy: [...gate.definedBy] }),
    ...(gate.network.kind === 'reaches' ? { network: [...gate.network.domains] } : {}),
    ...(gate.writesOutsideWorktree.length === 0 ? {} : { writes: [...gate.writesOutsideWorktree] }),
    ...(gate.forgeOnly ? { forgeOnly: true as const } : {}),
  };
}

function agentSettingsOf(step: Readonly<AgentStep>): AgentStepSettings {
  return { model: step.model, effort: step.effort };
}

/**
 * No job runs the Ticket step's agent yet: the product owner writes a single ticket on forge's fixed model and effort, so the Ticket step's
 * pair is handed to no role.
 */
function agentsOf(definition: Readonly<PipelineDefinition>): Partial<Record<PipelineAgentRole, AgentStepSettings>> {
  const { ticketPhase, buildPhase, reviewPhase } = definition;
  return {
    specAgent:          agentSettingsOf(ticketPhase.spec),
    planAgent:          agentSettingsOf(ticketPhase.plan),
    builder:            agentSettingsOf(buildPhase.builder),
    reviewer:           agentSettingsOf(reviewPhase.reviewer),
    reReviewer:         agentSettingsOf(reviewPhase.reReview),
    conflictReReviewer: agentSettingsOf(reviewPhase.reReview),
  };
}

/** The settings each kept beside the pipeline in `pipeline.json`. */
function boardSettingsFieldsOf(boardSettings: Readonly<BoardSettingsRecord> | null): Partial<Pipeline> {
  if (boardSettings === null) return {};
  return {
    ...(boardSettings.billing === undefined ? {} : { billing: boardSettings.billing }),
    ...(boardSettings.reach === undefined ? {} : { reach: [...boardSettings.reach] }),
    ...(boardSettings.assistant === undefined ? {} : { assistant: boardSettings.assistant }),
    ...(boardSettings.agent === undefined ? {} : { agent: boardSettings.agent }),
    ...(boardSettings.tools === undefined ? {} : { tools: boardSettings.tools.map((tool) => ({ ...tool })) }),
  };
}

/**
 * The review and both re-reviews exist only while the review phase is on: a conflict's re-review is off when review is off. The code's
 * approval is User's only under `you-approve-the-code`.
 */
function pipelineOf(definition: Readonly<PipelineDefinition>, boardSettings: Readonly<BoardSettingsRecord> | null): Pipeline {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  const { prepareStepNames, gateNameOfId } = bridgedNamesOf(definition);
  const gateNamesOf = (placedGateIds: readonly GateId[]): string[] => placedGateIds.flatMap((gateId) => {
    const name = gateNameOfId.get(gateId);
    return name === undefined ? [] : [name];
  });
  return {
    version: PIPELINE_FORMAT_VERSION,
    prepare: definition.prepareSteps.map((prepareStep, index) => prepareStepOf(prepareStep, prepareStepNames[index] ?? prepareStep.name)),
    gates:   definition.gates.map((gate) => gateOf(gate, gateNameOfId.get(gate.gateId) ?? gate.name)),
    phases:  {
      build:  gateNamesOf(buildPhase.buildGates.placedGateIds),
      review: gateNamesOf(reviewPhase.reviewGates.placedGateIds),
      merge:  gateNamesOf(mergePhase.airlockMerge.placedGateIds),
    },
    ...(reviewPhase.enabled ? {
      review:  { name: reviewPhase.reviewer.name, reReview: { thresholdLines: reviewPhase.reReview.thresholdLines } },
      airlock: { reReview: { thresholdLines: mergePhase.airlockMerge.reReviewAfterConflictThresholdLines } },
    } : {}),
    agents:    agentsOf(definition),
    approvals: {
      tickets: ticketPhase.ticketApproval.enabled,
      spec:    ticketPhase.specApproval.enabled,
      plan:    ticketPhase.planApproval.enabled,
      merge:   mergePhase.codeApprover === 'you-approve-the-code',
    },
    ticketWriting: TICKET_WRITING_ROUTE_OF_ROUTE[ticketPhase.route],
    ...boardSettingsFieldsOf(boardSettings),
  };
}

/** No version applied is no pipeline, as an absent `pipeline.json` was, whatever the board settings hold. */
function appliedPipelineOf(appliedVersion: Readonly<PipelineVersionRecord> | null, boardSettings: Readonly<BoardSettingsRecord> | null): Pipeline | null {
  return appliedVersion === null ? null : pipelineOf(appliedVersion.definition, boardSettings);
}

export const PipelineFromDefinitionUtil = Object.freeze({ appliedPipelineOf, pipelineOf });
