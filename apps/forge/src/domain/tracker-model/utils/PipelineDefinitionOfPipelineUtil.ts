/**
 * Today's `Pipeline` mapped into the record that replaces it: a definition with its identifiers, built on the applied one, and the board
 * settings. The inverse of `PipelineFromDefinitionUtil`, so the Board compares a setup's draft with the applied version in the form it is
 * stored in, and a Board handed only today's pipeline reads it as its version.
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
} from '../@types/Pipeline.ts';
import { BOARD_SETTINGS_FORMAT_VERSION } from '../@types/Pipeline.ts';
import { PipelineDefinitionUtil }        from './PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }    from './PipelineFromDefinitionUtil.ts';

export interface DefinitionBase {
  definition:        PipelineDefinition;
  identifiersIssued: IssuedIdentifiers;
}

/** The run names of the base's gates and prepare steps, each to the id it stands for, so an unchanged row keeps its id. */
function rowsOfNamesHandedOn(base: Readonly<PipelineDefinition>): { gateOfNameHandedOn: Map<string, GateDefinition>; prepareStepOfNameHandedOn: Map<string, PrepareStep> } {
  const runShape = PipelineFromDefinitionUtil.pipelineOf(base, null);
  return {
    gateOfNameHandedOn:        new Map(base.gates.map((gate, index) => [runShape.gates[index]?.name ?? gate.name, gate] as const)),
    prepareStepOfNameHandedOn: new Map(base.prepareSteps.map((step, index) => [runShape.prepare[index]?.name ?? step.name, step] as const)),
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
function prepareStepOf(step: Readonly<PipelineStep>, kept: Readonly<PrepareStep> | undefined, prepareStepId: PrepareStepId, name: string): PrepareStep {
  return {
    prepareStepId,
    name,
    folder:  step.in ?? null,
    command: step.run,
    network: kept?.network ?? { kind: 'does-not-reach' },
  };
}

/** Today's pipeline says only an agent's model and effort; every other field of the step is kept from the base. */
function agentStepOf<Step extends AgentStep>(settings: Readonly<AgentStepSettings> | undefined, base: Readonly<Step>): Step {
  return { ...structuredClone(base) as Step, model: settings?.model ?? base.model, effort: settings?.effort ?? base.effort };
}

interface KeptRow<Row> {
  row:  Row;
  /** The base row's name where the name matched, which keeps a repeated name's run name; the new name where the row was renamed. */
  name: string;
}

/**
 * Each row of today's pipeline to the base row it continues: by its name, else, where it was renamed, by its command when exactly one base
 * row left unmatched runs that command; `undefined` for a new row.
 */
function keptRowsOf<Row extends { name: string; command: string }>(
  rows: ReadonlyArray<{ name: string; run: string }>, rowOfNameHandedOn: ReadonlyMap<string, Row>,
): Array<KeptRow<Row> | undefined> {
  const namesOfRows = new Set(rows.map((row) => row.name));
  const renamedCandidates = [...rowOfNameHandedOn].filter(([nameHandedOn]) => !namesOfRows.has(nameHandedOn)).map(([, row]) => row);
  const claimed = new Set<Row>();
  return rows.map((row) => {
    const keptByName = rowOfNameHandedOn.get(row.name);
    if (keptByName !== undefined) return { row: keptByName, name: keptByName.name };
    const sameCommand = renamedCandidates.filter((candidate) => candidate.command === row.run && !claimed.has(candidate));
    const renamed = sameCommand.length === 1 ? sameCommand[0] : undefined;
    if (renamed === undefined) return undefined;
    claimed.add(renamed);
    return { row: renamed, name: row.name };
  });
}

/** Every field of the definition, mapped back from today's `Pipeline`; what it cannot say is kept from the base. */
function definitionOf(pipeline: Readonly<Pipeline>, base: Readonly<DefinitionBase>): DefinitionBase {
  let identifiersIssued = { ...base.identifiersIssued };
  const { gateOfNameHandedOn, prepareStepOfNameHandedOn } = rowsOfNamesHandedOn(base.definition);

  const keptGates = keptRowsOf(pipeline.gates, gateOfNameHandedOn);
  const gates = pipeline.gates.map((gate, index) => {
    const kept = keptGates[index];
    if (kept !== undefined) return gateDefinitionOf(gate, kept.row.gateId, kept.name);
    const issued = PipelineDefinitionUtil.nextIdentifierOf(identifiersIssued, 'gates');
    ({ identifiersIssued } = issued);
    return gateDefinitionOf(gate, issued.identifier, gate.name);
  });
  const gateIdOfPipelineName = new Map(pipeline.gates.map((gate, index) => [gate.name, gates[index]?.gateId] as const));
  const placedGateIdsOf = (names: readonly string[]): GateId[] => names.flatMap((name) => gateIdOfPipelineName.get(name) ?? []);

  const keptPrepareSteps = keptRowsOf(pipeline.prepare, prepareStepOfNameHandedOn);
  const prepareSteps = pipeline.prepare.map((step, index) => {
    const kept = keptPrepareSteps[index];
    if (kept !== undefined) return prepareStepOf(step, kept.row, kept.row.prepareStepId, kept.name);
    const issued = PipelineDefinitionUtil.nextIdentifierOf(identifiersIssued, 'prepareSteps');
    ({ identifiersIssued } = issued);
    return prepareStepOf(step, undefined, issued.identifier, step.name);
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
    hookPoints:            structuredClone(base.definition.hookPoints),
    gates,
    prepareSteps,
    ticketArtifactStorage: { ...base.definition.ticketArtifactStorage },
  };
  return { definition, identifiersIssued };
}

/** A pipeline as the store reads it back once stored: the definition made from it, read again as today's `Pipeline`. */
function storedFormOf(pipeline: Readonly<Pipeline>, base: Readonly<DefinitionBase>): Pipeline {
  return PipelineFromDefinitionUtil.pipelineOf(definitionOf(pipeline, base).definition, boardSettingsOf(pipeline));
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

export const PipelineDefinitionOfPipelineUtil = Object.freeze({ boardSettingsOf, definitionOf, storedFormOf });
