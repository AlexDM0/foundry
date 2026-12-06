/**
 * For specs that set a board's pipeline up by its definition: forge's default definition changed as a spec needs it, the gates and prepare
 * steps a spec places, the version a first Apply stores of a definition, and the records the store would hand a board on which Apply stored
 * it with the board settings.
 */
import type { GatePhase } from '../domain/tracker-model/@types/GatePhase.ts';
import {
  type AppliedPipeline,
  BOARD_SETTINGS_FORMAT_VERSION,
  type BoardSettingsRecord,
  type CodeApprover,
  type GateDefinition,
  type GateId,
  type IssuedIdentifiers,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  type PipelineDefinition,
  type PipelineGate,
  type PipelinePhaseOrders,
  type PipelineStep,
  type PipelineVersionRecord,
  type PrepareStep,
  type PrepareStepId,
  type TicketRoute
} from '../domain/tracker-model/@types/Pipeline.ts';
import type { StoredPipelineRecords } from '../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { Board }                 from '../domain/tracker-model/Board.ts';
import { noStoredPipelineRecords }    from '../domain/tracker-model/BoardRecords.ts';
import { GateRunShapeUtil }           from '../domain/tracker-model/utils/GateRunShapeUtil.ts';
import { PipelineDefinitionUtil }     from '../domain/tracker-model/utils/PipelineDefinitionUtil.ts';

/** The board settings a spec stores, beside the format every record carries. */
export type ExampleBoardSettings = Omit<BoardSettingsRecord, 'formatVersion'>;

/** A gate that reaches no network, writes nothing outside its worktree and runs in the project's folder, unless `fields` says otherwise. */
export function exampleGateOf(gateId: GateId, name: string, command: string, fields: Partial<Omit<GateDefinition, 'gateId' | 'name' | 'command'>> = {}): GateDefinition {
  return {
    gateId,
    name,
    folder:                null,
    command,
    fixCommand:            null,
    network:               { kind: 'does-not-reach' },
    writesOutsideWorktree: [],
    definedBy:             [],
    forgeOnly:             false,
    ...fields,
  };
}

export function examplePrepareStepOf(prepareStepId: PrepareStepId, name: string, command: string, folder: string | null = null): PrepareStep {
  return {
    prepareStepId, name, folder, command, network: { kind: 'does-not-reach' }
  };
}

/** Forge's default definition, a copy the spec may change, with `change` made to it. */
export function definitionWith(change: (definition: PipelineDefinition) => void = () => undefined): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  change(definition);
  return definition;
}

/** The switches of a definition a spec turns, each named as the definition names it; one not given keeps forge's default. */
export interface DefinitionSwitches {
  route?:              TicketRoute;
  ticketApprovalIsOn?: boolean;
  specApprovalIsOn?:   boolean;
  planApprovalIsOn?:   boolean;
  reviewPhaseIsOn?:    boolean;
  codeApprover?:       CodeApprover;
}

/** `base` is changed in place and returned, so a spec turns the switches of a definition it built. */
export function switchedDefinitionOf(switches: Readonly<DefinitionSwitches>, base: PipelineDefinition = PipelineDefinitionUtil.defaultDefinitionOf()): PipelineDefinition {
  const { ticketPhase, reviewPhase, mergePhase } = base;
  if (switches.route !== undefined) ticketPhase.route = switches.route;
  if (switches.ticketApprovalIsOn !== undefined) ticketPhase.ticketApproval.enabled = switches.ticketApprovalIsOn;
  if (switches.specApprovalIsOn !== undefined) ticketPhase.specApproval.enabled = switches.specApprovalIsOn;
  if (switches.planApprovalIsOn !== undefined) ticketPhase.planApproval.enabled = switches.planApprovalIsOn;
  if (switches.reviewPhaseIsOn !== undefined) reviewPhase.enabled = switches.reviewPhaseIsOn;
  if (switches.codeApprover !== undefined) mergePhase.codeApprover = switches.codeApprover;
  return base;
}

/** The gates defined and each gate step's placements, by id, in run order; a phase not named places none. */
export function definitionWithGates(
  gates: readonly GateDefinition[], placedGateIdsOfPhase: Partial<Record<GatePhase, readonly GateId[]>>, change: (definition: PipelineDefinition) => void = () => undefined,
): PipelineDefinition {
  return definitionWith((definition) => {
    definition.gates = gates.map((gate) => structuredClone(gate));
    definition.buildPhase.buildGates.placedGateIds = [...(placedGateIdsOfPhase.build ?? [])];
    definition.reviewPhase.reviewGates.placedGateIds = [...(placedGateIdsOfPhase.review ?? [])];
    definition.mergePhase.airlockMerge.placedGateIds = [...(placedGateIdsOfPhase.merge ?? [])];
    change(definition);
  });
}

/** The gate step of every phase places every gate, in definition order. */
export function definitionWithGatesInEveryPhase(gates: readonly GateDefinition[], change: (definition: PipelineDefinition) => void = () => undefined): PipelineDefinition {
  const gateIds = gates.map((gate) => gate.gateId);
  return definitionWithGates(gates, { build: gateIds, review: gateIds, merge: gateIds }, change);
}

/** One gate, `verify`, placed in every phase, with the switches turned: the pipeline most board specs run. */
export function verifiedDefinitionOf(switches: Readonly<DefinitionSwitches> = {}): PipelineDefinition {
  return switchedDefinitionOf(switches, definitionWithGatesInEveryPhase([exampleGateOf('gate-1', 'verify', 'bun run verify')]));
}

function highestNumberOf(identifiers: readonly string[], counter: keyof IssuedIdentifiers): number {
  return Math.max(0, ...identifiers.map((identifier) => PipelineDefinitionUtil.numberOfIdentifier(identifier, counter) ?? 0));
}

/** The counters a definition's own identifiers need, so the next identifier issued is new to it. */
export function identifiersIssuedOf(definition: Readonly<PipelineDefinition>): IssuedIdentifiers {
  return {
    hooks:        highestNumberOf(Object.values(definition.hookPoints).flatMap((hooks) => hooks.map((hook) => hook.hookId)), 'hooks'),
    gates:        highestNumberOf(definition.gates.map((gate) => gate.gateId), 'gates'),
    prepareSteps: highestNumberOf(definition.prepareSteps.map((step) => step.prepareStepId), 'prepareSteps'),
  };
}

/** The version a first Apply of `definition` stores, numbered and timed as asked. */
export function firstVersionOf(definition: Readonly<PipelineDefinition>, versionNumber = 1, appliedAt = ''): PipelineVersionRecord {
  return {
    formatVersion:        PIPELINE_DEFINITION_FORMAT_VERSION,
    versionNumber,
    appliedAt,
    appliedBy:            'USER',
    application:          'apply-pipeline',
    appliedThrough:       'command-line',
    identifiersIssued:    identifiersIssuedOf(definition),
    definition:           structuredClone(definition) as PipelineDefinition,
    boardDocumentsCommit: null,
  };
}

export function boardSettingsOf(settings: Readonly<ExampleBoardSettings> = {}): BoardSettingsRecord {
  return { formatVersion: BOARD_SETTINGS_FORMAT_VERSION, ...structuredClone(settings) as ExampleBoardSettings };
}

/** `null` is no version applied. */
export function pipelineRecordsOf(definition: Readonly<PipelineDefinition> | null, settings: Readonly<ExampleBoardSettings> = {}): StoredPipelineRecords {
  if (definition === null) return noStoredPipelineRecords();
  return {
    versionsReading:      { verdict: 'readable', versions: [firstVersionOf(definition)] },
    draftReading:         { verdict: 'absent' },
    boardSettingsReading: { verdict: 'readable', boardSettings: boardSettingsOf(settings) },
  };
}

/** The pipeline a board runs once Apply stored `definition` with the board settings. */
export function appliedPipelineOf(definition: Readonly<PipelineDefinition>, settings: Readonly<ExampleBoardSettings> = {}): AppliedPipeline {
  return { definition: structuredClone(definition) as PipelineDefinition, boardSettings: boardSettingsOf(settings) };
}

export interface RunShape {
  prepare: PipelineStep[];
  gates:   PipelineGate[];
  phases:  PipelinePhaseOrders;
}

/** A definition as a gate run reads it: its prepare steps and gates, and each phase's placed gates by run name. */
export function runShapeOf(definition: Readonly<PipelineDefinition>): RunShape {
  const { gateNameOfId } = GateRunShapeUtil.runNamesOf(definition);
  const namesOf = (phase: GatePhase): string[] => PipelineDefinitionUtil.gateStepOfPhase(definition, phase).placedGateIds.flatMap((gateId) => gateNameOfId.get(gateId) ?? []);
  return {
    prepare: GateRunShapeUtil.runPrepareStepsOf(definition),
    gates:   GateRunShapeUtil.runGatesOf(definition),
    phases:  { build: namesOf('build'), review: namesOf('review'), merge: namesOf('merge') },
  };
}

/** The applied version as a gate run reads it; `null` while none is applied. */
export function appliedRunShapeOf(board: Pick<Board, 'appliedPipeline'>): RunShape | null {
  const applied = board.appliedPipeline();
  return applied === null ? null : runShapeOf(applied.definition);
}

/** Whether a hold applies a version or writes the board settings. */
export function pipelineRecordsChanged(board: Pick<Board, 'pipelineRecordWrites'>): boolean {
  const writes = board.pipelineRecordWrites();
  return writes.appliedVersion !== null || writes.boardSettings !== null;
}
