/**
 * A gate's figure, pure, as the Gates panel and a gate step's dialog show it: its typical time and red count over its newest runs, before
 * any run the benchmark's time, a benchmark the limit stopped, or no runs yet. In setup, where the draft's gates carry no statistics, the
 * benchmark is read from the profile runs by the gate's name.
 */
import type { BoardGateProfileRunDocument }                               from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardGateDefinitionDocument, BoardGatesStatisticsDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardProfileRunState }                                      from '../../../../@types/board/BoardVocabulary.ts';
import { MILLISECONDS_PER_SECOND }                                        from '../../../../shared/constants/TimeUnits.ts';

export type GateFigure =
  | { readonly kind: 'runs'; readonly milliseconds: number; readonly redCount: number }
  | { readonly kind: 'benchmark'; readonly milliseconds: number }
  | { readonly kind: 'stopped'; readonly milliseconds: number }
  | { readonly kind: 'no-runs' };

/** What a gate's figure is read from: the board's statistics, the profile runs, and whether the panel stands in setup. */
export interface GateFigureSources {
  readonly statistics:  BoardGatesStatisticsDocument;
  readonly profileRuns: readonly BoardGateProfileRunDocument[];
  readonly inSetup:     boolean;
}

const SECONDS_PER_MINUTE = 60;

const ENDED_BY_ITSELF: readonly BoardProfileRunState[] = ['passed', 'red'];

const STOPPED_BY_THE_LIMIT: readonly BoardProfileRunState[] = ['stopped', 'timed-out'];

/** "9 s" under a minute, "1m 02s" from a minute on. */
function timeTextOf(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.round(milliseconds / MILLISECONDS_PER_SECOND));
  if (totalSeconds < SECONDS_PER_MINUTE) return `${String(totalSeconds)} s`;
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${String(minutes)}m ${String(seconds).padStart(2, '0')}s`;
}

/** A stopped benchmark is told in whole seconds, as its limit is: "120 s". */
function secondsTextOf(milliseconds: number): string {
  return `${String(Math.round(milliseconds / MILLISECONDS_PER_SECOND))} s`;
}

/** The figure of a benchmark's profile runs: one that ended by itself, else one the limit stopped, else none. */
function profileFigureOf(runs: readonly BoardGateProfileRunDocument[]): GateFigure {
  for (const run of runs) {
    if (ENDED_BY_ITSELF.includes(run.state) && run.elapsedMilliseconds !== null) return { kind: 'benchmark', milliseconds: run.elapsedMilliseconds };
  }
  const stopped = runs.find((run) => STOPPED_BY_THE_LIMIT.includes(run.state));
  return stopped === undefined ? { kind: 'no-runs' } : { kind: 'stopped', milliseconds: stopped.elapsedMilliseconds ?? 0 };
}

function figureOf(gate: BoardGateDefinitionDocument, sources: GateFigureSources): GateFigure {
  if (sources.inSetup) return profileFigureOf(sources.profileRuns.filter((run) => run.gateName === gate.name));
  const entry = sources.statistics.gates.find((candidate) => candidate.gateId === gate.gateId);
  if (entry?.source === 'runs' && entry.typicalMilliseconds !== null) return { kind: 'runs', milliseconds: entry.typicalMilliseconds, redCount: entry.redCount };
  if (entry?.source === 'benchmark' && entry.typicalMilliseconds !== null) return { kind: 'benchmark', milliseconds: entry.typicalMilliseconds };
  // A benchmark the limit stopped is no benchmark in the statistics; the panel still says so from the profile run.
  const stopped = profileFigureOf(sources.profileRuns.filter((run) => run.gateId === gate.gateId && STOPPED_BY_THE_LIMIT.includes(run.state)));
  return stopped.kind === 'stopped' ? stopped : { kind: 'no-runs' };
}

/** The figure's time, or nothing where it has none. */
function figureTimeTextOf(figure: GateFigure): string | null {
  if (figure.kind === 'no-runs') return null;
  return figure.kind === 'stopped' ? secondsTextOf(figure.milliseconds) : timeTextOf(figure.milliseconds);
}

/** The word beside the time: "6 red", "benchmark", "Stopped", or "no runs". */
function figureNoteOf(figure: GateFigure): string {
  switch (figure.kind) {
    case 'runs':
      return `${String(figure.redCount)} red`;
    case 'benchmark':
      return 'benchmark';
    case 'stopped':
      return 'Stopped';
    case 'no-runs':
      return 'no runs';
  }
}

/** Whether any gate has a figure of its own runs, so the panel's head reads "Last 30 runs" and not "No runs yet". */
function anyGateHasRuns(statistics: BoardGatesStatisticsDocument, inSetup: boolean): boolean {
  return !inSetup && statistics.gates.some((entry) => entry.source === 'runs');
}

export const GateFiguresModel = Object.freeze({
  anyGateHasRuns,
  figureNoteOf,
  figureOf,
  figureTimeTextOf,
  secondsTextOf,
  timeTextOf,
});
