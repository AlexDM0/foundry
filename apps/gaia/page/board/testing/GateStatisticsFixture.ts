/** The gates' statistics and the prepare steps' run a forge serves in its board's `pipelineRecord`, before any run. Test-only. */
import type {
  BoardGateStatisticsDocument,
  BoardGatesStatisticsDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPrepareStepsRunDocument
} from '../../@types/board/BoardPipelineRecordDocuments.ts';

/** How many of a gate's newest runs its figures read at most, as forge serves it. */
const RUNS_COUNTED_AT_MOST = 30;

export const EXAMPLE_PREPARE_STEPS_RUN: BoardPrepareStepsRunDocument = 'once-per-worktree-and-after-each-merge-of-the-main-line';

export const NO_GATE_STATISTICS: BoardGatesStatisticsDocument = { runsCountedAtMost: RUNS_COUNTED_AT_MOST, gates: [] };

/** Each gate of the definition with no run and no benchmark yet. */
export function gateStatisticsBeforeAnyRunOf(definition: BoardPipelineRecordDefinitionDocument): BoardGatesStatisticsDocument {
  return {
    runsCountedAtMost: RUNS_COUNTED_AT_MOST,
    gates:             definition.gates.map(({ gateId }): BoardGateStatisticsDocument => ({
      gateId, source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0
    })),
  };
}
