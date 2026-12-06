/**
 * The board settings kinds of the control contract: the concurrency limit and the gate pipeline the `gate` verbs write; and the checks of
 * "Update pipeline" with the channel a version records, which the pipeline's and the setup's controls share.
 */
import { PipelineFile }                             from '../../adapters/pipeline/PipelineFile.ts';
import type { Logged }                              from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { AppliedThrough, BoardDocumentChange } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DefinitionProblemOf }                 from '../../domain/tracker-model/PipelineDraftMoves.ts';
import { CONCURRENCY_LIMIT_CEILING_AGENTS }         from '../../domain/tracker-model/constants/ConcurrencyLimits.ts';
import { ApprovalRulesUtil }                        from '../../domain/tracker-model/utils/ApprovalRulesUtil.ts';
import { BoardSettingsUtil }                        from '../../domain/tracker-model/utils/BoardSettingsUtil.ts';
import { DeliveringRowsUtil }                       from '../../domain/tracker-model/utils/DeliveringRowsUtil.ts';
import { HookRulesUtil }                            from '../../domain/tracker-model/utils/HookRulesUtil.ts';
import { ReaderRulesUtil }                          from '../../domain/tracker-model/utils/ReaderRulesUtil.ts';
import type { ControlCommandOf as CommandOf }       from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                      from '../../shared/@types/ControlContext.ts';
import { OperationRefusal }                         from '../../shared/OperationRefusal.ts';
import { INSTALLED_ARTIFACT_STORAGES }              from '../artifact-storage/InstalledArtifactStorages.ts';
import type { BoardTransaction }                    from '../tracker/BoardTransaction.ts';
import { hookInstructionsProblemOf }                from './HookInstructionsCheck.ts';
import { messagedToTheSetupAgentOf }                from './SetupAgentMessages.ts';

/** An older or damaged pipeline is never written over: it is set up again, which replaces every version file. */
export function requireReadablePipeline(change: BoardTransaction): void {
  const { unreadablePipeline } = change;
  if (unreadablePipeline === null) return;
  const filePath = unreadablePipeline.location;
  if (unreadablePipeline.verdict === 'older') throw new OperationRefusal('refused', { kind: 'older-pipeline', filePath });
  throw new OperationRefusal('refused', { kind: 'malformed-pipeline', filePath, problem: unreadablePipeline.problem });
}

/**
 * The store's own check of an edited definition, so a draft or a version forge cannot read back is never written; then what a dialog refuses
 * of the Delivers lists, and a storage this machine has not installed.
 */
export const definitionProblemOf: DefinitionProblemOf = (definition) => {
  const reading = PipelineFile.definitionReadingOf(definition, 'definition');
  if (reading.verdict === 'malformed') return reading.problem;
  const deliversProblem = DeliveringRowsUtil.deliversProblemOf(definition);
  if (deliversProblem !== null) return deliversProblem;
  const installedAdapterIds = INSTALLED_ARTIFACT_STORAGES.map((storage) => storage.adapterId);
  const { adapterId } = definition.ticketArtifactStorage;
  if (installedAdapterIds.includes(adapterId)) return null;
  return {
    code: 'storage-not-installed', field: 'definition.ticketArtifactStorage.adapterId', adapterId, installedAdapterIds
  };
};

/** "Update pipeline" refuses, beside every check of an edit, two rows whose Delivers could deliver one name. */
export const updateProblemOf: DefinitionProblemOf = (definition) => (
  definitionProblemOf(definition) ?? DeliveringRowsUtil.crossRowProblemOf(definition, { wildcardClashes: true })
);

/** The checks of "Update pipeline" and of Apply: the update's, the hooks', the approvals', the steps' Context, then each agent hook's instructions. */
export function draftUpdateProblemOf(boardDocumentChanges: readonly BoardDocumentChange[], change: BoardTransaction, context: ControlContext): DefinitionProblemOf {
  return (definition) => updateProblemOf(definition)
    ?? HookRulesUtil.updateProblemOf(definition)
    ?? ApprovalRulesUtil.updateProblemOf(definition)
    ?? ReaderRulesUtil.updateProblemOf(definition)
    ?? hookInstructionsProblemOf(definition, boardDocumentChanges, change, context);
}

/** The channel a version records; a relayed verb and the command line are both `command-line`. */
export function commandChannelOf(context: ControlContext): AppliedThrough {
  return context.commandChannel ?? 'command-line';
}

/**
 * A `gate` verb applies the whole draft as the next version, so it meets "Update pipeline"'s checks in their order, an agent hook with no
 * instructions on the main line last; a draft that changes board documents is refused before, since only "Update pipeline" commits them.
 */
export function gateVerbProblemOf(change: BoardTransaction, context: ControlContext): DefinitionProblemOf {
  return (definition) => definitionProblemOf(definition)
    ?? HookRulesUtil.updateProblemOf(definition)
    ?? ApprovalRulesUtil.updateProblemOf(definition)
    ?? ReaderRulesUtil.updateProblemOf(definition)
    ?? hookInstructionsProblemOf(definition, [], change, context);
}

/** The `concurrency` verb checks its argument itself; a command posted to the API reaches the board only through this check. */
function setConcurrencyLimit(command: CommandOf<'concurrency-set'>, change: BoardTransaction): ReturnType<BoardTransaction['board']['setConcurrencyLimit']> {
  const { limit } = command;
  if (!BoardSettingsUtil.concurrencyLimitIsWellFormed(limit) || limit > CONCURRENCY_LIMIT_CEILING_AGENTS) {
    throw new OperationRefusal('refused', { kind: 'concurrency-limit-out-of-range', limit, ceiling: CONCURRENCY_LIMIT_CEILING_AGENTS });
  }
  return change.board.setConcurrencyLimit(limit, change.at);
}

function inReadablePipeline<Result>(change: BoardTransaction, apply: () => Result): Result {
  requireReadablePipeline(change);
  return apply();
}

/** A `gate` verb during a setup edits the setup's draft, which the setup's pipeline agent hears as it hears `pipeline edit`. */
function gateVerbOf<Changed extends Logged>(change: BoardTransaction, context: ControlContext, apply: () => Changed): Changed {
  return messagedToTheSetupAgentOf(inReadablePipeline(change, apply), change, context, []);
}

/** Off lets a live Assistant finish its turn: its wind-down is asked in the same hold, and the pass closes its input once it is idle. */
function setAssistant(command: CommandOf<'pipeline-assistant-set'>, change: BoardTransaction): ReturnType<BoardTransaction['board']['setAssistant']> {
  const changed = change.board.setAssistant(command.on, change.at);
  if (command.on) return changed;
  return { ...changed, logged: [...changed.logged, ...change.board.windDownAssistants(change.at).logged] };
}

export const SETTING_CONTROLS = {
  'concurrency-set':           setConcurrencyLimit,
  'pipeline-prepare-step-set': (command: CommandOf<'pipeline-prepare-step-set'>, change: BoardTransaction, context: ControlContext) => gateVerbOf(
    change,
    context,
    () => change.board.setPrepareStep(command.step, change.at, gateVerbProblemOf(change, context)),
  ),
  'pipeline-gate-add': (command: CommandOf<'pipeline-gate-add'>, change: BoardTransaction, context: ControlContext) => gateVerbOf(
    change,
    context,
    () => change.board.addGate(command.gate, change.at, command.phases ?? null, gateVerbProblemOf(change, context)),
  ),
  'pipeline-gate-order': (command: CommandOf<'pipeline-gate-order'>, change: BoardTransaction, context: ControlContext) => gateVerbOf(
    change,
    context,
    () => change.board.orderPhaseGates(command.phase, command.names, change.at, gateVerbProblemOf(change, context)),
  ),
  'pipeline-gates-none': (_command: CommandOf<'pipeline-gates-none'>, change: BoardTransaction, context: ControlContext) => gateVerbOf(
    change,
    context,
    () => change.board.setNoGates(change.at, gateVerbProblemOf(change, context)),
  ),
  'pipeline-gate-remove': (command: CommandOf<'pipeline-gate-remove'>, change: BoardTransaction, context: ControlContext) => gateVerbOf(
    change,
    context,
    () => change.board.removeGate(command.name, change.at, gateVerbProblemOf(change, context)),
  ),
  'pipeline-approval-set': (command: CommandOf<'pipeline-approval-set'>, change: BoardTransaction, context: ControlContext) => gateVerbOf(
    change,
    context,
    () => change.board.setApproval(command.approval, command.on, change.at, gateVerbProblemOf(change, context)),
  ),
  'pipeline-assistant-set': (command: CommandOf<'pipeline-assistant-set'>, change: BoardTransaction) => inReadablePipeline(
    change,
    () => setAssistant(command, change),
  ),
  'pipeline-reach-set': (command: CommandOf<'pipeline-reach-set'>, change: BoardTransaction) => inReadablePipeline(
    change,
    () => change.board.setReach(command.paths, change.at),
  ),
} as const;
