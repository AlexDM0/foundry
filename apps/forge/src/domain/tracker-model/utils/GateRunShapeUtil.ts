/**
 * A definition's gates and prepare steps in the shape a gate run executes and records them, each under its run name: a later holder of a
 * name is given its id beside it, so each run name is one row's.
 */
import type {
  GateDefinition,
  GateId,
  PipelineDefinition,
  PipelineGate,
  PipelineStep,
  PrepareStep
} from '../@types/Pipeline.ts';

export interface RunNames {
  prepareStepNames: string[];
  gateNameOfId:     Map<GateId, string>;
}

function runNamesOf(definition: Readonly<PipelineDefinition>): RunNames {
  const namesGiven = new Set<string>();
  const runNameOf = (name: string, identifier: string): string => {
    const runName = namesGiven.has(name) ? `${name} (${identifier})` : name;
    namesGiven.add(runName);
    return runName;
  };
  const prepareStepNames = definition.prepareSteps.map((prepareStep) => runNameOf(prepareStep.name, prepareStep.prepareStepId));
  const gateNameOfId = new Map(definition.gates.map((gate) => [gate.gateId, runNameOf(gate.name, gate.gateId)] as const));
  return { prepareStepNames, gateNameOfId };
}

function runGateOf(gate: Readonly<GateDefinition>, runName: string): PipelineGate {
  return {
    name: runName,
    run:  gate.command,
    ...(gate.fixCommand === null ? {} : { fix: gate.fixCommand }),
    ...(gate.folder === null ? {} : { in: gate.folder }),
    ...(gate.definedBy.length === 0 ? {} : { definedBy: [...gate.definedBy] }),
    ...(gate.network.kind === 'reaches' ? { network: [...gate.network.domains] } : {}),
    ...(gate.writesOutsideWorktree.length === 0 ? {} : { writes: [...gate.writesOutsideWorktree] }),
    ...(gate.forgeOnly ? { forgeOnly: true as const } : {}),
  };
}

function runPrepareStepOf(prepareStep: Readonly<PrepareStep>, runName: string): PipelineStep {
  return { name: runName, run: prepareStep.command, ...(prepareStep.folder === null ? {} : { in: prepareStep.folder }) };
}

/** `gates` are the definition's own, every one by default, each under the run name the whole definition gives it. */
function runGatesOf(definition: Readonly<PipelineDefinition>, gates: readonly Readonly<GateDefinition>[] = definition.gates): PipelineGate[] {
  const { gateNameOfId } = runNamesOf(definition);
  return gates.map((gate) => runGateOf(gate, gateNameOfId.get(gate.gateId) ?? gate.name));
}

function runPrepareStepsOf(definition: Readonly<PipelineDefinition>): PipelineStep[] {
  const { prepareStepNames } = runNamesOf(definition);
  return definition.prepareSteps.map((prepareStep, index) => runPrepareStepOf(prepareStep, prepareStepNames[index] ?? prepareStep.name));
}

export const GateRunShapeUtil = Object.freeze({
  runGatesOf,
  runNamesOf,
  runPrepareStepsOf,
});
