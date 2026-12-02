/** The board settings kinds of the control contract: the concurrency limit and the gate pipeline the `gate` verbs write. */
import { PipelineFile }                       from '../../adapters/pipeline/PipelineFile.ts';
import type { DefinitionProblemOf }           from '../../domain/tracker-model/PipelineDraftMoves.ts';
import { CONCURRENCY_LIMIT_CEILING_AGENTS }   from '../../domain/tracker-model/constants/ConcurrencyLimits.ts';
import { BoardSettingsUtil }                  from '../../domain/tracker-model/utils/BoardSettingsUtil.ts';
import type { ControlCommandOf as CommandOf } from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }                   from '../../shared/OperationRefusal.ts';
import type { BoardTransaction }              from '../tracker/BoardTransaction.ts';

/** The file a refusal of an unreadable pipeline names: the version file or board settings judged, else the pipeline's own path. */
function unreadablePipelineLocationOf(change: BoardTransaction): string {
  const { versionsReading, boardSettingsReading } = change.board.pipelineRecordReadings();
  if (versionsReading.verdict === 'older' || versionsReading.verdict === 'malformed') return versionsReading.location;
  if (boardSettingsReading.verdict === 'older' || boardSettingsReading.verdict === 'malformed') return boardSettingsReading.location;
  return change.records.locationOf({ record: 'pipeline' });
}

/** An older or damaged pipeline is never written over: it is set up again, which replaces every version file. */
export function requireReadablePipeline(change: BoardTransaction): void {
  const { unreadablePipeline } = change;
  if (unreadablePipeline === null) return;
  const filePath = unreadablePipelineLocationOf(change);
  if (unreadablePipeline.verdict === 'older') throw new OperationRefusal('refused', { kind: 'older-pipeline', filePath });
  throw new OperationRefusal('refused', { kind: 'malformed-pipeline', filePath, problem: unreadablePipeline.problem });
}

/** The store's own check of an edited definition, so a draft or a version forge cannot read back is never written. */
export const definitionProblemOf: DefinitionProblemOf = (definition) => {
  const reading = PipelineFile.definitionReadingOf(definition, 'definition');
  return reading.verdict === 'malformed' ? reading.problem : null;
};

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

/** Off lets a live Assistant finish its turn: its wind-down is asked in the same hold, and the pass closes its input once it is idle. */
function setAssistant(command: CommandOf<'pipeline-assistant-set'>, change: BoardTransaction): ReturnType<BoardTransaction['board']['setAssistant']> {
  const changed = change.board.setAssistant(command.on, change.at);
  if (command.on) return changed;
  return { ...changed, logged: [...changed.logged, ...change.board.windDownAssistants(change.at).logged] };
}

export const SETTING_CONTROLS = {
  'concurrency-set':           setConcurrencyLimit,
  'pipeline-prepare-step-set': (command: CommandOf<'pipeline-prepare-step-set'>, change: BoardTransaction) => inReadablePipeline(
    change,
    () => change.board.setPrepareStep(command.step, change.at, definitionProblemOf),
  ),
  'pipeline-gate-add': (command: CommandOf<'pipeline-gate-add'>, change: BoardTransaction) => inReadablePipeline(
    change,
    () => change.board.addGate(command.gate, change.at, command.phases ?? null, definitionProblemOf),
  ),
  'pipeline-gate-order': (command: CommandOf<'pipeline-gate-order'>, change: BoardTransaction) => inReadablePipeline(
    change,
    () => change.board.orderPhaseGates(command.phase, command.names, change.at, definitionProblemOf),
  ),
  'pipeline-gates-none': (_command: CommandOf<'pipeline-gates-none'>, change: BoardTransaction) => inReadablePipeline(
    change,
    () => change.board.setNoGates(change.at, definitionProblemOf),
  ),
  'pipeline-gate-remove': (command: CommandOf<'pipeline-gate-remove'>, change: BoardTransaction) => inReadablePipeline(
    change,
    () => change.board.removeGate(command.name, change.at, definitionProblemOf),
  ),
  'pipeline-approval-set': (command: CommandOf<'pipeline-approval-set'>, change: BoardTransaction) => inReadablePipeline(
    change,
    () => change.board.setApproval(command.approval, command.on, change.at, definitionProblemOf),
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
