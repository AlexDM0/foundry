/**
 * A gate's figure: its runs before its benchmark, a benchmark the limit stopped told from the profile run, and in setup the benchmark read
 * by the gate's name; the times read "9 s" under a minute and "1m 02s" from one on.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardGateProfileRunDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardGateDefinitionDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  NO_GATE_STATISTICS,
  gateStatisticsBeforeAnyRunOf,
  gateStatisticsOfABenchmarkOf,
  gateStatisticsOfThirtyRunsOf
} from '../../../testing/GateStatisticsFixture.ts';
import { exampleRecordDefinition } from '../../../testing/PipelineFixture.ts';
import { GateFiguresModel }        from './GateFiguresModel.ts';

const DEFINITION = exampleRecordDefinition();

const LINT = DEFINITION.gates[0] as BoardGateDefinitionDocument;

function profileRun(changes: Partial<BoardGateProfileRunDocument>): BoardGateProfileRunDocument {
  return {
    profileRunId: 'P1', gateId: LINT.gateId, gateName: LINT.name, phase: 'build', state: 'passed', elapsedMilliseconds: 9_000, cacheReport: null, ...changes,
  };
}

describe('a gate\'s time', () => {
  test('reads seconds under a minute and minutes with two-digit seconds from one on', () => {
    expect(GateFiguresModel.timeTextOf(9_200)).toBe('9 s');
    expect(GateFiguresModel.timeTextOf(62_000)).toBe('1m 02s');
    expect(GateFiguresModel.timeTextOf(220_000)).toBe('3m 40s');
    expect(GateFiguresModel.secondsTextOf(120_000)).toBe('120 s');
  });
});

describe('a gate\'s figure', () => {
  const sources = { profileRuns: [], inSetup: false } as const;

  test('is its typical time and red count over its runs', () => {
    const statistics = gateStatisticsOfThirtyRunsOf(DEFINITION, [{ milliseconds: 9_000, redCount: 6 }]);
    const figure = GateFiguresModel.figureOf(LINT, { ...sources, statistics });
    expect(figure).toEqual({ kind: 'runs', milliseconds: 9_000, redCount: 6 });
    expect(GateFiguresModel.figureNoteOf(figure)).toBe('6 red');
    expect(GateFiguresModel.anyGateHasRuns(statistics, false)).toBe(true);
  });

  test('is the benchmark\'s time before any run, with "benchmark" in place of a red count', () => {
    const statistics = gateStatisticsOfABenchmarkOf(DEFINITION, [12_000]);
    const figure = GateFiguresModel.figureOf(LINT, { ...sources, statistics });
    expect(figure).toEqual({ kind: 'benchmark', milliseconds: 12_000 });
    expect(GateFiguresModel.figureNoteOf(figure)).toBe('benchmark');
    expect(GateFiguresModel.anyGateHasRuns(statistics, false)).toBe(false);
  });

  test('is "Stopped" where the limit stopped the benchmark, and no runs where nothing ran', () => {
    const statistics = gateStatisticsBeforeAnyRunOf(DEFINITION);
    const stopped = GateFiguresModel.figureOf(LINT, { statistics, profileRuns: [profileRun({ state: 'stopped', elapsedMilliseconds: 120_000 })], inSetup: false });
    expect(stopped).toEqual({ kind: 'stopped', milliseconds: 120_000 });
    expect([GateFiguresModel.figureTimeTextOf(stopped), GateFiguresModel.figureNoteOf(stopped)]).toEqual(['120 s', 'Stopped']);
    expect(GateFiguresModel.figureOf(LINT, { ...sources, statistics })).toEqual({ kind: 'no-runs' });
    expect(GateFiguresModel.figureOf(LINT, { ...sources, statistics: NO_GATE_STATISTICS })).toEqual({ kind: 'no-runs' });
  });

  test('in setup is read from the profile runs by the gate\'s name, a run that ended by itself before one the limit stopped', () => {
    const profileRuns = [profileRun({ gateId: 'gate-9', state: 'timed-out', elapsedMilliseconds: 120_000 }), profileRun({
      gateId: 'gate-9', phase: 'merge', state: 'red', elapsedMilliseconds: 7_000
    })];
    expect(GateFiguresModel.figureOf(LINT, { statistics: NO_GATE_STATISTICS, profileRuns, inSetup: true })).toEqual({ kind: 'benchmark', milliseconds: 7_000 });
    expect(GateFiguresModel.figureOf(LINT, { statistics: NO_GATE_STATISTICS, profileRuns: [profileRun({ gateName: 'other' })], inSetup: true })).toEqual({ kind: 'no-runs' });
  });
});
