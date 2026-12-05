/**
 * The gates' statistics the Gates panel shows: for each gate of the pipeline, its typical time and how often it was red over its last runs,
 * or before any run the time of its benchmark, the newest profile run of it that ended by itself; and each prepare step's typical time.
 */
import type { GateProfileRun }                                  from '../../domain/tracker-model/@types/GateProfile.ts';
import type { LogRecord }                                       from '../../domain/tracker-model/@types/LogRecord.ts';
import type { GateId, PipelineDefinition, PrepareStepId }       from '../../domain/tracker-model/@types/Pipeline.ts';
import type { GateStatisticsFacts, PrepareStepStatisticsFacts } from '../../domain/tracker-model/@types/PipelineFacts.ts';
import { GATE_PROFILE_RUN_ID_PREFIX }                           from '../../domain/tracker-model/constants/GateProfileVocabulary.ts';
import { PipelineFromDefinitionUtil }                           from '../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';

/** How many of a step's newest judged runs its typical time and its red or failed count are read from. */
export const GATE_STATISTICS_RUNS_COUNTED = 30;

export interface GateStatisticsInput {
  /** The applied pipeline's definition, whose steps are listed in its order; `null` with none applied, which lists none. */
  definition:  Readonly<PipelineDefinition> | null;
  /** The log in its order; its `pipeline-step-ran` records name each step as the run executed it, and a gate by its id where it was known. */
  logRecords:  readonly LogRecord[];
  profileRuns: readonly Readonly<GateProfileRun>[];
}

type StepRanRecord = Extract<LogRecord, { kind: 'pipeline-step-ran' }>;

interface JudgedStepRun {
  milliseconds: number;
  notPassed:    boolean;
}

/** The profile states a benchmark's time is read from: a run that ended by itself on a verdict. */
const BENCHMARK_STATES: ReadonlySet<GateProfileRun['state']> = new Set(['passed', 'red']);

function medianOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 1 ? upper : Math.round(((sorted[middle - 1] ?? upper) + upper) / 2);
}

/** A run stopped at the run's own stop, or one that could not run, is no verdict: it counts for nothing. */
function judgedRunOf(record: StepRanRecord): JudgedStepRun | null {
  if (record.fields.ending === 'time-bound' || record.fields.ending === 'cannot-run') return null;
  return { milliseconds: record.fields.runMilliseconds, notPassed: record.fields.ending === 'failed' };
}

function keepRun<Key>(runsByKey: Map<Key, JudgedStepRun[]>, key: Key | undefined, run: JudgedStepRun | null): void {
  if (key === undefined || run === null) return;
  runsByKey.set(key, [...(runsByKey.get(key) ?? []), run]);
}

/** A profile run's end, whose step run, when its line ran, is the next gate step run the same hold logs: a benchmark, never a run of the pipeline. */
interface ProfiledInTheHold {
  gateName: string;
  phase:    string;
  at:       string;
}

function stepRunOfTheProfile(record: StepRanRecord, profiled: ProfiledInTheHold | null): boolean {
  return profiled !== null && record.at === profiled.at && record.fields.stepName === profiled.gateName && record.fields.phase === profiled.phase;
}

/** The gate a run names: by the id the log kept, so a renamed gate keeps its runs, else by the name the run executed it under. */
function gateIdOfRun(record: StepRanRecord, gateIdOfRunName: ReadonlyMap<string, GateId>, gateIdOfStoredId: ReadonlyMap<string, GateId>): GateId | undefined {
  const { gateId } = record.fields;
  return gateId === undefined ? gateIdOfRunName.get(record.fields.stepName) : gateIdOfStoredId.get(gateId);
}

/** Each gate's judged runs in log order; a profile run's step run is its benchmark. */
function judgedRunsByGateOf(definition: Readonly<PipelineDefinition>, logRecords: readonly LogRecord[]): Map<GateId, JudgedStepRun[]> {
  const { gateNameOfId } = PipelineFromDefinitionUtil.runNamesOf(definition);
  const gateIdOfRunName = new Map([...gateNameOfId].map(([gateId, runName]) => [runName, gateId] as const));
  const gateIdOfStoredId = new Map<string, GateId>(definition.gates.map(({ gateId }) => [gateId, gateId]));
  const runsByGate = new Map<GateId, JudgedStepRun[]>();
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
    keepRun(runsByGate, gateIdOfRun(record, gateIdOfRunName, gateIdOfStoredId), judgedRunOf(record));
  }
  return runsByGate;
}

/** Each prepare step's judged runs in log order, a job's install included, found by the name the run executed it under. */
function judgedRunsByPrepareStepOf(definition: Readonly<PipelineDefinition>, logRecords: readonly LogRecord[]): Map<PrepareStepId, JudgedStepRun[]> {
  const { prepareStepNames } = PipelineFromDefinitionUtil.runNamesOf(definition);
  const prepareStepIdOfRunName = new Map(definition.prepareSteps.map(({ prepareStepId, name }, index) => [prepareStepNames[index] ?? name, prepareStepId] as const));
  const runsByPrepareStep = new Map<PrepareStepId, JudgedStepRun[]>();
  for (const record of logRecords) {
    if (record.kind !== 'pipeline-step-ran' || record.fields.stepKind !== 'prepare') continue;
    keepRun(runsByPrepareStep, prepareStepIdOfRunName.get(record.fields.stepName), judgedRunOf(record));
  }
  return runsByPrepareStep;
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

function statisticsOf({ definition, logRecords, profileRuns }: GateStatisticsInput): GateStatisticsFacts[] {
  if (definition === null) return [];
  const runsByGate = judgedRunsByGateOf(definition, logRecords);
  return definition.gates.map(({ gateId }): GateStatisticsFacts => {
    const counted = (runsByGate.get(gateId) ?? []).slice(-GATE_STATISTICS_RUNS_COUNTED);
    if (counted.length > 0) {
      return {
        gateId,
        source:              'runs',
        typicalMilliseconds: medianOf(counted.map((run) => run.milliseconds)),
        redCount:            counted.filter((run) => run.notPassed).length,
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

/** Each prepare step of the definition in its order over its newest judged runs; none with no definition. */
function prepareStepStatisticsOf({ definition, logRecords }: Omit<GateStatisticsInput, 'profileRuns'>): PrepareStepStatisticsFacts[] {
  if (definition === null) return [];
  const runsByPrepareStep = judgedRunsByPrepareStepOf(definition, logRecords);
  return definition.prepareSteps.map(({ prepareStepId }): PrepareStepStatisticsFacts => {
    const counted = (runsByPrepareStep.get(prepareStepId) ?? []).slice(-GATE_STATISTICS_RUNS_COUNTED);
    return {
      prepareStepId,
      source:              counted.length === 0 ? 'none' : 'runs',
      typicalMilliseconds: counted.length === 0 ? null : medianOf(counted.map((run) => run.milliseconds)),
      failedCount:         counted.filter((run) => run.notPassed).length,
      runsCounted:         counted.length,
    };
  });
}

export const GateStatistics = Object.freeze({ statisticsOf, prepareStepStatisticsOf });
