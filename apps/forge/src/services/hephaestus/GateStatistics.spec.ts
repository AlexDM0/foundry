/**
 * The gates' statistics: with no run and no benchmark a gate has none, before any run its benchmark's time stands, and once it ran its
 * typical time and red count are read from its last 30 judged runs, a run that could not run counting for nothing. A renamed gate is found
 * by the id its runs were logged with, an older run without one by its run name, and two gates of one name are kept apart. A prepare step's
 * typical time and failures are read from its runs, a job's install included, as a gate's are.
 */
import { describe, expect, test } from 'bun:test';

import type { GateProfileRun }                          from '../../domain/tracker-model/@types/GateProfile.ts';
import type { PipelineStepEnding }                      from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                               from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Pipeline, PipelineDefinition }            from '../../domain/tracker-model/@types/Pipeline.ts';
import { appliedPipelineOf }                            from '../../testing/PipelineRecordsOfPipeline.ts';
import { GATE_STATISTICS_RUNS_COUNTED, GateStatistics } from './GateStatistics.ts';

const AT = '2026-12-05T10:00:00+01:00';

const PIPELINE: Pipeline = {
  version: 5,
  prepare: [],
  gates:   [{ name: 'tests', run: 'bun test' }, { name: 'lint', run: 'bun run lint' }],
  phases:  { build: ['tests', 'lint'], review: ['tests'], merge: ['tests'] },
};

const DEFINITION: PipelineDefinition = appliedPipelineOf(PIPELINE).definition;

function gateRan(stepName: string, runMilliseconds: number, ending: PipelineStepEnding = 'passed'): LogRecord {
  return {
    kind:   'pipeline-step-ran',
    at:     AT,
    fields: {
      stepKind: 'gate', stepName, phase: 'build', runMilliseconds, ending
    }
  };
}

function gateRanWithItsId(stepName: string, gateId: string, runMilliseconds: number): LogRecord {
  return {
    kind:   'pipeline-step-ran',
    at:     AT,
    fields: {
      stepKind: 'gate', stepName, gateId, phase: 'build', runMilliseconds, ending: 'passed'
    }
  };
}

function prepareStepRan(stepName: string, runMilliseconds: number, ending: PipelineStepEnding = 'passed'): LogRecord {
  return {
    kind:   'pipeline-step-ran',
    at:     AT,
    fields: {
      stepKind: 'prepare', stepName, runMilliseconds, ending
    }
  };
}

function profileRun(profileRunId: string, gateId: GateProfileRun['gateId'], state: GateProfileRun['state'], elapsedMilliseconds: number | null): GateProfileRun {
  return {
    profileRunId,
    gateId,
    fromDraft:     false,
    phase:         'build',
    gate:          { name: 'tests', run: 'bun test' },
    gateHash:      'example-gate-hash',
    prepare:       [],
    state,
    stopRequested: false,
    elapsedMilliseconds,
  };
}

function statisticsOfTests(logRecords: readonly LogRecord[], profileRuns: readonly GateProfileRun[] = []): unknown {
  return GateStatistics.statisticsOf({ definition: DEFINITION, logRecords, profileRuns }).find((statistics) => statistics.gateId === 'gate-1');
}

describe('before any run', () => {
  test('a gate with no benchmark has no statistics, and no applied pipeline lists no gate', () => {
    expect(statisticsOfTests([])).toEqual({
      gateId: 'gate-1', source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0
    });
    expect(GateStatistics.statisticsOf({ definition: null, logRecords: [], profileRuns: [] })).toEqual([]);
  });

  test('the newest benchmark that ended on a verdict gives the typical time, in any phase', () => {
    const profileRuns = [profileRun('P1', 'gate-1', 'passed', 4000), profileRun('P3', 'gate-1', 'red', 6000), profileRun('P4', 'gate-1', 'stopped', null)];

    expect(statisticsOfTests([], profileRuns)).toEqual({
      gateId: 'gate-1', source: 'benchmark', typicalMilliseconds: 6000, redCount: 0, runsCounted: 0
    });
  });

  test('a benchmark that could not run gives no time', () => {
    expect(statisticsOfTests([], [profileRun('P1', 'gate-1', 'cannot-run', 0)])).toMatchObject({ source: 'none' });
  });
});

describe('after runs', () => {
  test('fewer than 30 give the median time and the red count of them all, the benchmark set aside', () => {
    const runs = [gateRan('tests', 1000), gateRan('tests', 3000, 'failed'), gateRan('tests', 2000), gateRan('tests', 9000)];

    expect(statisticsOfTests(runs, [profileRun('P1', 'gate-1', 'passed', 100)])).toEqual({
      gateId: 'gate-1', source: 'runs', typicalMilliseconds: 2500, redCount: 1, runsCounted: 4
    });
  });

  test('more than 30 count only the last 30', () => {
    const earlyRed = Array.from({ length: 5 }, () => gateRan('tests', 50_000, 'failed'));
    const lastRuns = Array.from({ length: GATE_STATISTICS_RUNS_COUNTED }, (_unused, i) => gateRan('tests', 1000 + i, i < 2 ? 'failed' : 'passed'));

    expect(statisticsOfTests([...earlyRed, ...lastRuns])).toEqual({
      gateId: 'gate-1', source: 'runs', typicalMilliseconds: 1015, redCount: 2, runsCounted: GATE_STATISTICS_RUNS_COUNTED
    });
  });

  test('a run stopped at the run\'s own stop counts as no run and no red', () => {
    expect(statisticsOfTests([gateRan('tests', 3_600_000, 'time-bound'), gateRan('tests', 2000)])).toMatchObject({ redCount: 0, runsCounted: 1 });
  });

  test('a run that could not run counts as no run and no red', () => {
    expect(statisticsOfTests([gateRan('tests', 5, 'cannot-run'), gateRan('tests', 2000)])).toMatchObject({ typicalMilliseconds: 2000, redCount: 0, runsCounted: 1 });
  });

  test('each gate reads only its own runs, and a prepare step\'s run is no gate\'s', () => {
    const prepareRan: LogRecord = {
      kind:   'pipeline-step-ran',
      at:     AT,
      fields: {
        stepKind: 'prepare', stepName: 'tests', runMilliseconds: 9999, ending: 'failed'
      }
    };
    const statistics = GateStatistics.statisticsOf({ definition: DEFINITION, logRecords: [gateRan('lint', 700), prepareRan], profileRuns: [] });

    expect(statistics.map((gate) => [gate.gateId, gate.source, gate.typicalMilliseconds])).toEqual([['gate-1', 'none', null], ['gate-2', 'runs', 700]]);
  });
});

describe('a profile run', () => {
  test('logs a step run that is its benchmark, never a run of the pipeline', () => {
    const profiled: LogRecord = {
      kind:         'gate-profiled',
      at:           AT,
      profileRunId: 'P1',
      fields:       {
        gateName: 'tests', phase: 'build', state: 'passed', elapsedMilliseconds: 4000
      }
    };

    expect(statisticsOfTests([profiled, gateRan('tests', 4000)], [profileRun('P1', 'gate-1', 'passed', 4000)])).toEqual({
      gateId: 'gate-1', source: 'benchmark', typicalMilliseconds: 4000, redCount: 0, runsCounted: 0
    });
    const laterRun = { ...gateRan('tests', 2000), at: '2026-12-05T10:05:00+01:00' };
    expect(statisticsOfTests([profiled, gateRan('tests', 4000), laterRun])).toMatchObject({ source: 'runs', typicalMilliseconds: 2000, runsCounted: 1 });
  });

  test('that ran no line takes no later run of its gate, even one logged in the same second', () => {
    const couldNotRun: LogRecord = {
      kind:         'gate-profiled',
      at:           AT,
      profileRunId: 'P1',
      fields:       {
        gateName: 'tests', phase: 'build', state: 'cannot-run', elapsedMilliseconds: 0
      }
    };

    expect(statisticsOfTests([couldNotRun, gateRan('lint', 1000), gateRan('tests', 2000)])).toMatchObject({ source: 'runs', typicalMilliseconds: 2000, runsCounted: 1 });
  });
});

describe('a gate\'s id', () => {
  test('finds the benchmark of a renamed gate', () => {
    const renamed: PipelineDefinition = { ...DEFINITION, gates: DEFINITION.gates.map((gate) => (gate.gateId === 'gate-1' ? { ...gate, name: 'unit-tests' } : gate)) };

    const statistics = GateStatistics.statisticsOf({ definition: renamed, logRecords: [gateRan('unit-tests', 1200)], profileRuns: [] });

    expect(statistics[0]).toMatchObject({ gateId: 'gate-1', source: 'runs', typicalMilliseconds: 1200 });
  });

  test('counts the runs a gate was logged with by its id under its earlier name, beside an older run found by its name', () => {
    const renamed: PipelineDefinition = { ...DEFINITION, gates: DEFINITION.gates.map((gate) => (gate.gateId === 'gate-1' ? { ...gate, name: 'unit-tests' } : gate)) };
    const logRecords = [
      gateRanWithItsId('tests', 'gate-1', 1000), gateRanWithItsId('tests', 'gate-1', 3000), gateRan('unit-tests', 2000), gateRanWithItsId('lint', 'gate-9', 50),
    ];

    const statistics = GateStatistics.statisticsOf({ definition: renamed, logRecords, profileRuns: [] });

    expect(statistics.map((gate) => [gate.gateId, gate.typicalMilliseconds, gate.runsCounted])).toEqual([['gate-1', 2000, 3], ['gate-2', null, 0]]);
  });

  test('keeps two gates of one name apart by the names the run executes them under', () => {
    const twoNamedAlike: PipelineDefinition = { ...DEFINITION, gates: DEFINITION.gates.map((gate) => ({ ...gate, name: 'tests' })) };

    const statistics = GateStatistics.statisticsOf({ definition: twoNamedAlike, logRecords: [gateRan('tests', 100), gateRan('tests (gate-2)', 900)], profileRuns: [] });

    expect(statistics.map((gate) => gate.typicalMilliseconds)).toEqual([100, 900]);
  });
});

describe('a prepare step', () => {
  const PREPARE_STEPS = [{ name: 'install', run: 'bun install' }, { name: 'codegen', run: 'bun run codegen' }];
  const WITH_PREPARE_STEPS: PipelineDefinition = appliedPipelineOf({ ...PIPELINE, prepare: PREPARE_STEPS }).definition;

  test('has no statistics before a run, and none with no applied pipeline', () => {
    expect(GateStatistics.prepareStepStatisticsOf({ definition: WITH_PREPARE_STEPS, logRecords: [] }).map((step) => step.source)).toEqual(['none', 'none']);
    expect(GateStatistics.prepareStepStatisticsOf({ definition: null, logRecords: [] })).toEqual([]);
  });

  test('reads its typical time and its failures from its own runs, a job\'s install included, a gate of its name and a run that could not run counting for nothing', () => {
    const installRuns = [prepareStepRan('install', 1000), prepareStepRan('install', 5000, 'failed'), prepareStepRan('install', 3000), prepareStepRan('install', 9, 'cannot-run')];
    const logRecords = [...installRuns, prepareStepRan('install', 3_600_000, 'time-bound'), gateRan('install', 70_000)];

    expect(GateStatistics.prepareStepStatisticsOf({ definition: WITH_PREPARE_STEPS, logRecords })).toEqual([
      {
        prepareStepId: 'prepare-1', source: 'runs', typicalMilliseconds: 3000, failedCount: 1, runsCounted: 3
      },
      {
        prepareStepId: 'prepare-2', source: 'none', typicalMilliseconds: null, failedCount: 0, runsCounted: 0
      },
    ]);
  });

  test('counts only its last 30 runs', () => {
    const logRecords = [prepareStepRan('codegen', 90_000, 'failed'), ...Array.from({ length: GATE_STATISTICS_RUNS_COUNTED }, () => prepareStepRan('codegen', 400))];

    const [, codegen] = GateStatistics.prepareStepStatisticsOf({ definition: WITH_PREPARE_STEPS, logRecords });

    expect(codegen).toMatchObject({ typicalMilliseconds: 400, failedCount: 0, runsCounted: GATE_STATISTICS_RUNS_COUNTED });
  });
});
