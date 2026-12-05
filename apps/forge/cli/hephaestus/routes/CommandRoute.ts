/**
 * `POST /api/commands` behind the token: a `ControlCommand` applied in a hold of its own, answered 200, or 400, 409 or 423 with the refusal and
 * the sentence the command line prints. Runtime commands go to Hephaestus itself, held or not; a command about the forge's agent runs its program
 * before the hold.
 */
import type { ForgeRefusalDocument } from 'forge-contracts/ForgeRefusalDocument';

import { BoardCommandMappingUtil }                                            from '../../../src/adapters/board-commands/utils/BoardCommandMappingUtil.ts';
import { BoardCommandReadingUtil }                                            from '../../../src/adapters/board-commands/utils/BoardCommandReadingUtil.ts';
import { PipelineDraftRefusalMappingUtil }                                    from '../../../src/adapters/board-document/utils/PipelineDraftRefusalMappingUtil.ts';
import { PipelineRecordMappingUtil, type PipelineRecordCommandOutcome }       from '../../../src/adapters/board-document/utils/PipelineRecordMappingUtil.ts';
import { MachineConfigFile }                                                  from '../../../src/adapters/machine-config/MachineConfigFile.ts';
import { RefusalDocumentUtil }                                                from '../../../src/adapters/utils/RefusalDocumentUtil.ts';
import type { PipelineChanged, PipelineDraftChanged, PipelineVersionApplied } from '../../../src/domain/tracker-model/@types/BoardChanges.ts';
import type { PipelineDefinition, PipelineDraftRecord }                       from '../../../src/domain/tracker-model/@types/Pipeline.ts';
import type { PipelineDraftEditRequest }                                      from '../../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { StoredPipelineRecords }                                         from '../../../src/domain/tracker-model/@types/PipelineRecordReadings.ts';
import { refusalIsBoardRefusal }                                              from '../../../src/domain/tracker-model/BoardRefusal.ts';
import { NO_IDENTIFIERS_ISSUED }                                              from '../../../src/domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionEditUtil }                                         from '../../../src/domain/tracker-model/utils/PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionUtil }                                             from '../../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }                                         from '../../../src/domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import { type AgentCommandPreparationContext, AgentCommandPreparation }       from '../../../src/services/control/AgentCommandPreparation.ts';
import { AgentPrograms }                                                      from '../../../src/services/control/AgentPrograms.ts';
import { CONTROL_COMMAND_KINDS }                                              from '../../../src/services/control/ControlService.ts';
import { definitionProblemOf }                                                from '../../../src/services/control/SettingControls.ts';
import type { AgentProgramChecks }                                            from '../../../src/services/hephaestus/AgentProgramChecks.ts';
import { HephaestusServer, type RouteAnswer }                                 from '../../../src/services/hephaestus/HephaestusServer.ts';
import { MachineAgentLimit }                                                  from '../../../src/services/hephaestus/MachineAgentLimit.ts';
import type { BoardStore }                                                    from '../../../src/services/store/BoardStore.ts';
import { readingBoardOfContents }                                             from '../../../src/services/tracker/BoardOfContents.ts';
import { registeredRepositoryRootsIn }                                        from '../../../src/services/tracker/RegisteredRepositoryRoots.ts';
import type { Workspace }                                                     from '../../../src/services/tracker/Workspace.ts';
import type { ControlCommand, ControlCommandOf }                              from '../../../src/shared/@types/ControlCommand.ts';
import type { ControlContext }                                                from '../../../src/shared/@types/ControlContext.ts';
import type { MachineConfigUnwritableProblem }                                from '../../../src/shared/@types/MachineConfigProblem.ts';
import { OperationRefusal }                                                   from '../../../src/shared/OperationRefusal.ts';
import { SERVED_CONTRACT_VERSIONS }                                           from '../../../src/shared/constants/HephaestusApiContracts.ts';
import { agentCommandPreparationContextOf, preparedForgeAt }                  from '../../AgentCommandContext.ts';
import type { CommandContext }                                                from '../../CommandContext.ts';
import { insideHephaestusControlContextOf }                                   from '../../CommandControlContext.ts';
import { registerWrittenTracker }                                             from '../../RegisterWrittenTracker.ts';
import type { ArgumentParser }                                                from '../../arguments/ArgumentParser.ts';
import { BY_HAND_COMMAND_KINDS }                                              from '../../constants/JobVerbs.ts';
import { OptionValueUtil }                                                    from '../../utils/OptionValueUtil.ts';
import { OutputUtil }                                                         from '../../utils/OutputUtil.ts';

export type RuntimeHephaestusCommand =
  | { kind: 'hephaestus-stop' | 'hephaestus-restart'; now: boolean }
  | { kind: 'talos-restart' };

/** `nothing-to-do` when the live Hephaestus had nothing to act on, as a `talos-restart` with no Talos that takes the quit. */
export type RuntimeCommandOutcome = 'done' | 'nothing-to-do';

export interface CommandRouteRequest {
  commandArguments:     ArgumentParser;
  context:              CommandContext;
  workspace:            Workspace;
  /** Hephaestus's one store; a command goes through its command face, never inside a transaction of the pass. */
  boardStore:           BoardStore;
  launchesHeld:         () => boolean;
  onRuntimeCommand:     (command: RuntimeHephaestusCommand) => Promise<RuntimeCommandOutcome>;
  /** After a command was applied, so the pass acts on it at once; forced when the change is outside the board the pass fingerprints. */
  wake:                 (forced?: boolean) => void;
  /** The CPU count the machine agent limit is capped at; the runtime's when not given. */
  machineAgentCeiling?: number;
  /** Hephaestus's newest run of each agent program, which a command's own run of a program updates. */
  agentProgramChecks?:  AgentProgramChecks;
}

/** A command a client posts came through the API, which a pipeline version and a draft change record. */
function controlContextOf(request: CommandRouteRequest): ControlContext {
  return { ...insideHephaestusControlContextOf(request.context.agentAdapter), commandChannel: 'api' };
}

const PIPELINE_RECORD_COMMAND_KINDS: readonly PipelineRecordCommandOutcome['kind'][] = [
  'pipeline-edit', 'pipeline-edit-check', 'pipeline-update', 'pipeline-discard', 'pipeline-rollback', 'pipeline-dialog-leave', 'pipeline-dialog-drop'
];

function isPipelineRecordCommandKind(kind: string): kind is PipelineRecordCommandOutcome['kind'] {
  return (PIPELINE_RECORD_COMMAND_KINDS as readonly string[]).includes(kind);
}

/** A `gate` verb answers the pipeline it leaves in the shape it always answered, the setup draft's. */
function gateVerbResultOf(result: unknown): unknown {
  if (typeof result !== 'object' || result === null || !('appliedPipeline' in result)) return result;
  const { appliedPipeline, ...rest } = result as PipelineChanged;
  return { ...rest, pipeline: PipelineFromDefinitionUtil.setupShapeOf(appliedPipeline) };
}

/** What a command of the one draft left; an update whose board documents wait for their commit leaves the draft, not a version. */
function outcomeOf(kind: PipelineRecordCommandOutcome['kind'], result: PipelineVersionApplied | PipelineDraftChanged): PipelineRecordCommandOutcome {
  if ('version' in result) return { kind: kind === 'pipeline-rollback' ? kind : 'pipeline-update', version: result.version };
  // Only an update answers a draft in place of a version, and it keeps the draft it waits on.
  if (kind === 'pipeline-update' || kind === 'pipeline-rollback') return { kind: 'pipeline-update', draft: result.draft as PipelineDraftRecord };
  return { kind, draft: result.draft };
}

/** A command of the one draft answers the contract's draft or version; every other kind its applier's own result. */
function resultOf(command: ControlCommand, result: unknown, boardStore: BoardStore): unknown {
  const { kind } = command;
  if (!isPipelineRecordCommandKind(kind)) return gateVerbResultOf(result);
  const board = readingBoardOfContents(boardStore.reads.requireBoard());
  return PipelineRecordMappingUtil.commandResultOf(outcomeOf(kind, result as PipelineVersionApplied | PipelineDraftChanged), (draft) => board.pipelineDraftDiffers(draft));
}

const RUNTIME_COMMAND_KINDS: readonly RuntimeHephaestusCommand['kind'][] = ['hephaestus-stop', 'hephaestus-restart', 'talos-restart'];

/** Every kind the route takes: the control service's but the by-hand kinds. */
export const COMMAND_ROUTE_KINDS: readonly string[] = Object.freeze(
  CONTROL_COMMAND_KINDS.filter((kind) => !(BY_HAND_COMMAND_KINDS as readonly string[]).includes(kind))
);

const CONTROL_VERSION = SERVED_CONTRACT_VERSIONS.control;

export const MALFORMED_BODY_TEXT = 'The command body is not a control command this Hephaestus knows, or a field of it has the wrong type, so nothing was done.';

const INSTALL_HELD_REFUSAL = 'launches-held-by-install-change';

const INSTALL_HELD_TEXT = 'The install version changed, so launches are held until the board is updated.';

/** A refusal as the control contract answers it: the refusal document's code, fields and sentence. */
function refusalBodyOf({ code, fields, sentence }: ForgeRefusalDocument): Record<string, unknown> {
  return {
    controlVersion: CONTROL_VERSION, refusal: code, fields, text: sentence
  };
}

const MALFORMED: RouteAnswer = HephaestusServer.routeAnswerOf('malformed-body', refusalBodyOf({ code: 'malformed-body', fields: {}, sentence: MALFORMED_BODY_TEXT }));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const JOB_STOP_ALL_MODES: readonly ControlCommandOf<'job-stop-all'>['mode'][] = ['stop', 'wind-down'];

function resumeTargetIsWellTyped(target: unknown): boolean {
  if (target === 'all' || target === 'network-outage') return true;
  if (!isRecord(target)) return false;
  return typeof target['jobId'] === 'string' || typeof target['ticketReference'] === 'string';
}

/**
 * The fields checked before any hold, a field of the wrong type answering 400: the board kinds of the control contract. A board command kind
 * of the contract is read whole by `BoardCommandReadingUtil` instead. A value of the right type that a rule refuses, such as a concurrency
 * limit above the ceiling, answers 409 from the applier.
 */
const FIELDS_CHECK_OF_KIND: Readonly<Record<string, (body: Record<string, unknown>) => boolean>> = {
  'concurrency-set':         (body) => typeof body['limit'] === 'number',
  'job-stop-all':            (body) => (JOB_STOP_ALL_MODES as readonly unknown[]).includes(body['mode']),
  'interrupted-work-resume': (body) => resumeTargetIsWellTyped(body['target']),
};

function fieldsAreWellTyped(kind: string, body: Record<string, unknown>): boolean {
  return !Object.hasOwn(FIELDS_CHECK_OF_KIND, kind) || FIELDS_CHECK_OF_KIND[kind]?.(body) === true;
}

/** A board command kind is read into the contract's command and mapped into forge's; `null` when it does not read. */
function controlCommandOfBody(kind: string, body: Record<string, unknown>): ControlCommand | null {
  if (!BoardCommandReadingUtil.isBoardCommandKind(kind)) return body as unknown as ControlCommand;
  const boardCommand = BoardCommandReadingUtil.boardCommandOf(body);
  return boardCommand === null ? null : BoardCommandMappingUtil.controlCommandOf(boardCommand);
}

function appliedAnswerOf(applied: { outcome: string; result?: unknown }): RouteAnswer {
  return HephaestusServer.routeAnswerOf('answered', { controlVersion: CONTROL_VERSION, ...applied });
}

function refusedAnswerOf(refusal: OperationRefusal): RouteAnswer {
  return HephaestusServer.routeAnswerOf('refused', refusalBodyOf(RefusalDocumentUtil.refusalDocumentOf(refusal)));
}

/** As a write refuses it: versions or board settings forge cannot read are set up again, never built on. */
function refuseUnreadablePipeline(records: Readonly<StoredPipelineRecords>): void {
  for (const reading of [records.versionsReading, records.boardSettingsReading]) {
    if (reading.verdict === 'older') throw new OperationRefusal('refused', { kind: 'older-pipeline', filePath: reading.location });
    if (reading.verdict === 'malformed') throw new OperationRefusal('refused', { kind: 'malformed-pipeline', filePath: reading.location, problem: reading.problem });
  }
}

type DraftEditCommand = ControlCommandOf<'pipeline-edit' | 'pipeline-edit-check'>;

function draftEditRequestOf(command: DraftEditCommand): PipelineDraftEditRequest {
  return {
    by: 'user', through: 'api', revision: command.revision, edits: command.edits
  };
}

/**
 * The definition the edits make on the open draft, else on the applied version, else on forge's default, up to the first edit refused for
 * what it made, so a refusal's field path indexes into it; `null` when an edit names a row that is not there.
 */
function editedDefinitionOf(command: DraftEditCommand, request: CommandRouteRequest): Readonly<PipelineDefinition> | null {
  try {
    const board = readingBoardOfContents(request.boardStore.reads.requireBoard());
    const draft = board.pipelineDraft();
    const version = draft === null ? board.appliedPipelineVersion() : null;
    const base = draft?.definition ?? version?.definition ?? PipelineDefinitionUtil.defaultDefinitionOf();
    const identifiersIssued = draft?.identifiersIssued ?? version?.identifiersIssued ?? NO_IDENTIFIERS_ISSUED;
    return PipelineDefinitionEditUtil.uncheckedDefinitionAfterEdits(base, identifiersIssued, command.edits);
  } catch (thrown) {
    if (thrown instanceof OperationRefusal || refusalIsBoardRefusal(thrown)) return null;
    throw thrown;
  }
}

/** The stored draft "Update pipeline" judged, which its refusal's field path indexes into. */
function storedDraftDefinitionOf(request: CommandRouteRequest): Readonly<PipelineDefinition> | null {
  try {
    return readingBoardOfContents(request.boardStore.reads.requireBoard()).pipelineDraft()?.definition ?? null;
  } catch (thrown) {
    if (thrown instanceof OperationRefusal || refusalIsBoardRefusal(thrown)) return null;
    throw thrown;
  }
}

/** A refused edit of the draft, or a refused "Update pipeline", names the row and the field it falls at, so a client shows it there. */
function placedRefusalAnswerOf(refusal: OperationRefusal, refusedDefinitionOf: () => Readonly<PipelineDefinition> | null): RouteAnswer {
  const { detail } = refusal;
  const place = detail?.kind === 'board-refusal' ? PipelineDraftRefusalMappingUtil.placeOf(detail.boardRefusal, refusedDefinitionOf) : null;
  if (place === null) return refusedAnswerOf(refusal);
  const document = RefusalDocumentUtil.refusalDocumentOf(refusal);
  return HephaestusServer.routeAnswerOf('refused', refusalBodyOf({ ...document, fields: { ...document.fields, place } }));
}

/** A check stores nothing, so it is answered on a read: no hold, no wake, and not refused while launches are held. */
function draftEditCheckAnswerOf(command: ControlCommandOf<'pipeline-edit-check'>, request: CommandRouteRequest): RouteAnswer {
  try {
    const contents = request.boardStore.reads.requireBoard();
    refuseUnreadablePipeline(contents.pipelineRecords);
    const board = readingBoardOfContents(contents);
    const at    = OptionValueUtil.atStampFrom(request.commandArguments, request.context.now());
    const draft = board.pipelineDraftAfterEdits(draftEditRequestOf(command), definitionProblemOf, at);
    const result = PipelineRecordMappingUtil.commandResultOf({ kind: 'pipeline-edit-check', draft }, (checked) => board.pipelineDraftDiffers(checked));
    return appliedAnswerOf({ outcome: 'done', result });
  } catch (thrown) {
    const refusal = refusalIsBoardRefusal(thrown) ? new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: thrown.detail }) : thrown;
    if (refusal instanceof OperationRefusal) return placedRefusalAnswerOf(refusal, () => editedDefinitionOf(command, request));
    throw thrown;
  }
}

function machineAgentLimitAnswerOf(body: Record<string, unknown>, request: CommandRouteRequest): RouteAnswer {
  const { limit } = body;
  if (typeof limit !== 'number') return MALFORMED;
  const monitorFolder = request.context.platformPorts.dataFolders.monitorFolderOf(request.context.homeDirectory);
  try {
    const outcome = MachineAgentLimit.setIn(monitorFolder, limit, request.machineAgentCeiling ?? MachineAgentLimit.cpuCeiling());
    request.wake();
    return appliedAnswerOf({ outcome, result: { kind: 'machine-agent-limit-set', limit } });
  } catch (thrown) {
    if (thrown instanceof OperationRefusal) return refusedAnswerOf(thrown);
    throw thrown;
  }
}

/** `programForbiddenRoots`: where else than the forge's repository the program may not lie. */
function preparationContextOf(request: CommandRouteRequest, programForbiddenRoots: readonly string[] = []): AgentCommandPreparationContext {
  const { agentProgramChecks } = request;
  const forge = preparedForgeAt(request.context, request.workspace.rootDirectory, request.boardStore.reads);
  return agentCommandPreparationContextOf(
    request.context,
    { ...forge, programForbiddenRoots: [...new Set([...forge.programForbiddenRoots, ...programForbiddenRoots])] },
    agentProgramChecks === undefined ? undefined : (check) => agentProgramChecks.record(check),
  );
}

/** The machine's program of a vendor, kept only once it runs; every forge that follows it reads it at its next launch. */
async function machineAgentProgramAnswerOf(body: Record<string, unknown>, request: CommandRouteRequest): Promise<RouteAnswer> {
  const { vendor, programPath } = body;
  if (typeof vendor !== 'string' || typeof programPath !== 'string') return MALFORMED;
  try {
    const monitorFolder = request.context.platformPorts.dataFolders.monitorFolderOf(request.context.homeDirectory);
    // Every forge that follows the machine's program runs it, so it may lie in no repository of a forge on this machine.
    await AgentCommandPreparation.requireRunningProgram(vendor, programPath, preparationContextOf(request, registeredRepositoryRootsIn(monitorFolder)));
    const written = MachineConfigFile.writeAgentProgram(monitorFolder, vendor, programPath);
    if (written !== 'written') {
      const problem: MachineConfigUnwritableProblem = written.verdict === 'newer-version'
        ? { code: 'version-newer', field: 'version', version: written.version }
        : written.problem;
      throw new OperationRefusal('refused', { kind: 'machine-config-unwritable', filePath: MachineConfigFile.pathIn(monitorFolder), problem });
    }
    // The machine's config is not in the pass's fingerprint, so only a forced pass tries a job not launched for its program again.
    request.wake(true);
    return appliedAnswerOf({ outcome: 'done', result: { kind: 'machine-agent-program-set', vendor, programPath } });
  } catch (thrown) {
    if (thrown instanceof OperationRefusal) return refusedAnswerOf(thrown);
    throw thrown;
  }
}

/** The program the forge names now, which User's look again runs before every refused launch is tried again. */
function namedProgramPathOf(request: CommandRouteRequest): string | null {
  const agent = readingBoardOfContents(request.boardStore.reads.requireBoard()).agentOfForge();
  if (agent === null) return null;
  const monitorFolder = request.context.platformPorts.dataFolders.monitorFolderOf(request.context.homeDirectory);
  return AgentPrograms.chosenPathOf(agent.program, MachineConfigFile.programPathOf(MachineConfigFile.read(monitorFolder), agent.vendor));
}

function isRuntimeKind(kind: string): kind is RuntimeHephaestusCommand['kind'] {
  return (RUNTIME_COMMAND_KINDS as readonly string[]).includes(kind);
}

/** `talos-restart` carries no field; a stop or a restart of Hephaestus reads `now`, absent being `false`. `null` for a `now` of the wrong type. */
function runtimeCommandOf(kind: RuntimeHephaestusCommand['kind'], body: Record<string, unknown>): RuntimeHephaestusCommand | null {
  if (kind === 'talos-restart') return { kind };
  const { now } = body;
  if (now !== undefined && typeof now !== 'boolean') return null;
  return { kind, now: now === true };
}

export async function answerControlCommand(body: unknown, request: CommandRouteRequest): Promise<RouteAnswer> {
  if (!isRecord(body) || typeof body['kind'] !== 'string' || !COMMAND_ROUTE_KINDS.includes(body['kind'])) return MALFORMED;
  const { kind } = body;
  if (isRuntimeKind(kind)) {
    const runtimeCommand = runtimeCommandOf(kind, body);
    if (runtimeCommand === null) return MALFORMED;
    try {
      return appliedAnswerOf({ outcome: await request.onRuntimeCommand(runtimeCommand), result: { kind } });
    } catch (thrown) {
      // A restart whose preflight failed is refused, with the serving Hephaestus still driving.
      if (thrown instanceof OperationRefusal) return refusedAnswerOf(thrown);
      throw thrown;
    }
  }
  if (kind === 'machine-agent-limit-set') return machineAgentLimitAnswerOf(body, request);
  if (kind === 'machine-agent-program-set') return machineAgentProgramAnswerOf(body, request);
  if (!fieldsAreWellTyped(kind, body)) return MALFORMED;
  const command = controlCommandOfBody(kind, body);
  if (command === null) return MALFORMED;
  if (command.kind === 'pipeline-edit-check') return draftEditCheckAnswerOf(command, request);
  if (request.launchesHeld()) {
    return HephaestusServer.routeAnswerOf('launches-held', refusalBodyOf({ code: INSTALL_HELD_REFUSAL, fields: {}, sentence: INSTALL_HELD_TEXT }));
  }
  const { context, workspace, boardStore } = request;
  try {
    const preparationContext = preparationContextOf(request);
    if (command.kind === 'agent-look-again') await AgentCommandPreparation.lookAgain(namedProgramPathOf(request), preparationContext);
    const prepared = await AgentCommandPreparation.preparedCommandOf(command, preparationContext);
    const at      = OptionValueUtil.atStampFrom(request.commandArguments, context.now());
    const written = await boardStore.commands.apply({ command: prepared, at, context: controlContextOf(request) });
    OutputUtil.reportIgnoredTicketFiles(context, written.unreadableRecords.tickets);
    OutputUtil.reportIgnoredEpicFiles(context, written.unreadableRecords.epics);
    OutputUtil.reportIgnoredArtifactSessionRecords(context, written.unreadableRecords.artifactSessions);
    await registerWrittenTracker(context, workspace);
    request.wake();
    return appliedAnswerOf({ outcome: written.outcome, result: resultOf(command, written.result, boardStore) });
  } catch (thrown) {
    if (thrown instanceof OperationRefusal && command.kind === 'pipeline-edit') return placedRefusalAnswerOf(thrown, () => editedDefinitionOf(command, request));
    if (thrown instanceof OperationRefusal && command.kind === 'pipeline-update') return placedRefusalAnswerOf(thrown, () => storedDraftDefinitionOf(request));
    if (thrown instanceof OperationRefusal) return refusedAnswerOf(thrown);
    // An applier reading a field the body lacks fails on its shape, before anything was written.
    if (thrown instanceof TypeError) return MALFORMED;
    throw thrown;
  }
}
