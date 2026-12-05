/**
 * The gates' statistics the Gates panel shows: for each gate of the pipeline, its typical time and how often it was red over its last runs,
 * or before any run the time of its benchmark, the newest profile run of it that ended by itself.
 */
import type { GateProfileRun }             from '../../domain/tracker-model/@types/GateProfile.ts';
import type { LogRecord }                  from '../../domain/tracker-model/@types/LogRecord.ts';
import type { GateId, PipelineDefinition } from '../../domain/tracker-model/@types/Pipeline.ts';
import { GATE_PROFILE_RUN_ID_PREFIX }      from '../../domain/tracker-model/constants/GateProfileVocabulary.ts';
import { PipelineFromDefinitionUtil }      from '../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';

/** How many of a gate's newest judged runs its typical time and red count are read from. */
export const GATE_STATISTICS_RUNS_COUNTED = 30;

/** `runs`: read from the gate's judged runs; `benchmark`: no run yet, read from its profile; `none`: neither yet. */
export type GateStatisticsSource = 'runs' | 'benchmark' | 'none';

export interface GateStatisticsOfGate {
  gateId:              GateId;
  source:              GateStatisticsSource;
  /** The median run time of the runs counted, or the benchmark's time; `null` with neither. */
  typicalMilliseconds: number | null;
  /** The runs counted that were red; a run that could not run is never counted. */
  redCount:            number;
  runsCounted:         number;
}

export interface GateStatisticsInput {
  /** The applied pipeline's definition, whose gates are listed in its order; `null` with none applied, which lists none. */
  definition:  Readonly<PipelineDefinition> | null;
  /** The log in its order; its `pipeline-step-ran` records of gates name each gate as the run executed it. */
  logRecords:  readonly LogRecord[];
  profileRuns: readonly Readonly<GateProfileRun>[];
}

interface JudgedGateRun {
  milliseconds: number;
  red:          boolean;
}

/** The profile states a benchmark's time is read from: a run that ended by itself on a verdict. */
const BENCHMARK_STATES: ReadonlySet<GateProfileRun['state']> = new Set(['passed', 'red']);

function medianOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 1 ? upper : Math.round(((sorted[middle - 1] ?? upper) + upper) / 2);
}

/** A profile run's end, whose step run, when its line ran, is the next gate step run the same hold logs: a benchmark, never a run of the pipeline. */
interface ProfiledInTheHold {
  gateName: string;
  phase:    string;
  at:       string;
}

function stepRunOfTheProfile(record: Extract<LogRecord, { kind: 'pipeline-step-ran' }>, profiled: ProfiledInTheHold | null): boolean {
  return profiled !== null && record.at === profiled.at && record.fields.stepName === profiled.gateName && record.fields.phase === profiled.phase;
}

/**
 * Each gate's judged runs in log order, the gate found by the name the run executed it under; a stop at the run's own stop is no verdict,
 * and a profile run's step run is its benchmark.
 */
function judgedRunsByGateOf(definition: Readonly<PipelineDefinition>, logRecords: readonly LogRecord[]): Map<GateId, JudgedGateRun[]> {
  const { gateNameOfId } = PipelineFromDefinitionUtil.runNamesOf(definition);
  const gateIdOfRunName = new Map([...gateNameOfId].map(([gateId, runName]) => [runName, gateId] as const));
  const runsByGate = new Map<GateId, JudgedGateRun[]>();
  let profiled: ProfiledInTheHold | null = null;
  for (const record of logRecords) {
    // The hold's time bounds the profile's window, not a fact: a profile that ran no line logs no step run, and the record names no profile.
    if (profiled !== null && record.at !== profiled.at) profiled = null;
    if (record.kind === 'gate-profiled') {
      profiled = { gateName: record.fields.gateName, phase: record.fields.phase, at: record.at };
      continue;
    }
    if (record.kind !== 'pipeline-step-ran' || record.fields.stepKind !== 'gate') continue;
    const isTheProfilesOwn = stepRunOfTheProfile(record, profiled);
    profiled = null;
    if (isTheProfilesOwn) continue;
    if (record.fields.ending === 'time-bound' || record.fields.ending === 'cannot-run') continue;
    const gateId = gateIdOfRunName.get(record.fields.stepName);
    if (gateId === undefined) continue;
    const runs = runsByGate.get(gateId) ?? [];
    runs.push({ milliseconds: record.fields.runMilliseconds, red: record.fields.ending === 'failed' });
    runsByGate.set(gateId, runs);
  }
  return runsByGate;
}

function runNumberOf(profileRunId: string): number {
  return Number(profileRunId.slice(GATE_PROFILE_RUN_ID_PREFIX.length));
}

/** The newest profile run of the gate, in any phase, that ended by itself on a verdict; `null` before one. */
function benchmarkOf(gateId: GateId, profileRuns: readonly Readonly<GateProfileRun>[]): Readonly<GateProfileRun> | null {
  const benchmarks = profileRuns.filter((run) => run.gateId === gateId && BENCHMARK_STATES.has(run.state) && run.elapsedMilliseconds !== null);
  return benchmarks.reduce<Readonly<GateProfileRun> | null>(
    (newest, run) => (newest === null || runNumberOf(run.profileRunId) > runNumberOf(newest.profileRunId) ? run : newest),
    null,
  );
}

function statisticsOf({ definition, logRecords, profileRuns }: GateStatisticsInput): GateStatisticsOfGate[] {
  if (definition === null) return [];
  const runsByGate = judgedRunsByGateOf(definition, logRecords);
  return definition.gates.map(({ gateId }): GateStatisticsOfGate => {
    const counted = (runsByGate.get(gateId) ?? []).slice(-GATE_STATISTICS_RUNS_COUNTED);
    if (counted.length > 0) {
      return {
        gateId,
        source:              'runs',
        typicalMilliseconds: medianOf(counted.map((run) => run.milliseconds)),
        redCount:            counted.filter((run) => run.red).length,
        runsCounted:         counted.length,
      };
    }
    const benchmark = benchmarkOf(gateId, profileRuns);
    return {
      gateId,
      source:              benchmark === null ? 'none' : 'benchmark',
      typicalMilliseconds: benchmark?.elapsedMilliseconds ?? null,
      redCount:            0,
      runsCounted:         0,
    };
  });
}

export const GateStatistics = Object.freeze({ statisticsOf });
