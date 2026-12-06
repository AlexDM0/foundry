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

/** Each gate of the definition with its benchmark's time before any run, the times in the definition's gate order. */
export function gateStatisticsOfABenchmarkOf(definition: BoardPipelineRecordDefinitionDocument, milliseconds: readonly number[]): BoardGatesStatisticsDocument {
  return {
    runsCountedAtMost: RUNS_COUNTED_AT_MOST,
    gates:             definition.gates.map(({ gateId }, i): BoardGateStatisticsDocument => ({
      gateId, source: 'benchmark', typicalMilliseconds: milliseconds[i] ?? null, redCount: 0, runsCounted: 0,
    })),
  };
}

/** Each gate of the definition over its newest 30 runs, its typical time and red count in the definition's gate order. */
export function gateStatisticsOfThirtyRunsOf(
  definition: BoardPipelineRecordDefinitionDocument,
  figures: readonly { readonly milliseconds: number; readonly redCount: number }[],
): BoardGatesStatisticsDocument {
  return {
    runsCountedAtMost: RUNS_COUNTED_AT_MOST,
    gates:             definition.gates.map(({ gateId }, i): BoardGateStatisticsDocument => ({
      gateId, source: 'runs', typicalMilliseconds: figures[i]?.milliseconds ?? null, redCount: figures[i]?.redCount ?? 0, runsCounted: RUNS_COUNTED_AT_MOST,
    })),
  };
}
