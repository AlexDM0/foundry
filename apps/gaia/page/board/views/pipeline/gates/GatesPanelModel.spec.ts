/**
 * The Gates panel's matrix: a gate defined once shows the same figure in each column of a gate step that places it and the lone "–" where
 * none does; before any run the head reads "No runs yet" and a gate with no time makes its column's total "at least"; prepare steps keep
 * their run order with their typical time, and say when their newest run could not run.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardStepRunTimeDocument }           from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardPrepareStepStatisticsDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  EXAMPLE_PREPARE_STEPS_RUN,
  gateStatisticsBeforeAnyRunOf,
  gateStatisticsOfABenchmarkOf,
  gateStatisticsOfThirtyRunsOf
} from '../../../testing/GateStatisticsFixture.ts';
import { exampleRecordDefinition }                 from '../../../testing/PipelineFixture.ts';
import { GatesPanelModel, type GatesPanelSources } from './GatesPanelModel.ts';

const DEFINITION = exampleRecordDefinition();

const THIRTY_RUNS = gateStatisticsOfThirtyRunsOf(DEFINITION, [
  { milliseconds: 9_000, redCount: 6 },
  { milliseconds: 41_000, redCount: 0 },
  { milliseconds: 62_000, redCount: 2 },
  { milliseconds: 220_000, redCount: 1 },
]);

function sourcesOf(changes: Partial<GatesPanelSources> = {}): GatesPanelSources {
  return {
    definition:            DEFINITION,
    statistics:            THIRTY_RUNS,
    prepareStepsRun:       EXAMPLE_PREPARE_STEPS_RUN,
    prepareStepStatistics: [],
    profileRuns:           [],
    stepRunTimes:          [],
    inSetup:               false,
    ...changes,
  };
}

describe('the Gates panel after 30 runs', () => {
  const view = GatesPanelModel.viewOf(sourcesOf());

  test('heads its figures "Last 30 runs" and shows a gate\'s figure in each column it runs in', () => {
    expect(view.runsLine).toBe('Last 30 runs');
    const typecheck = view.gateRows.find((row) => row.name === 'typecheck');
    expect(typecheck?.cells.map((cell) => cell.accessibleText)).toEqual(['Build: 41 s, 0 red', 'Review: 41 s, 0 red', 'Merge: 41 s, 0 red']);
    const lint = view.gateRows.find((row) => row.name === 'lint');
    expect(lint?.cells.map((cell) => (cell.isPlaced ? cell.timeText : cell.accessibleText))).toEqual(['9 s', 'Does not run in Review', 'Does not run in Merge']);
  });

  test('adds up each column', () => {
    expect(view.totals.map((total) => total.text)).toEqual(['1m 52s', '1m 43s', '5m 23s']);
  });

  test('opens a gate on its command, fix command, folder and network', () => {
    const e2e = view.gateRows.find((row) => row.name === 'e2e');
    expect(e2e?.lineParts).toEqual(['network']);
    expect(e2e?.facts.map((fact) => [fact.label, fact.text, fact.chips ?? []])).toEqual([
      ['Command', 'playwright test', []],
      ['Fix command', 'No fix command', []],
      ['Folder', 'The project\'s folder', []],
      ['Network', 'Reaches the network', ['staging.example.com']],
    ]);
  });
});

describe('the Gates panel before any run', () => {
  test('reads "No runs yet", and a gate with no benchmark makes its columns "at least"', () => {
    const statistics = { ...gateStatisticsOfABenchmarkOf(DEFINITION, [9_000, 41_000, 62_000]) };
    const view = GatesPanelModel.viewOf(sourcesOf({ statistics }));
    expect(view.runsLine).toBe('No runs yet');
    const e2e = view.gateRows.find((row) => row.name === 'e2e');
    expect(e2e?.noRunsYet).toBe(true);
    expect(e2e?.cells[2]).toMatchObject({
      isPlaced: true, timeText: '–', noteText: 'no runs', accessibleText: 'Runs in Merge; no runs yet'
    });
    expect(view.gateRows[0]?.cells[0]?.accessibleText).toBe('Build, benchmark: 9 s');
    expect(view.totals.map((total) => total.text)).toEqual(['1m 52s', '1m 43s', 'at least 1m 43s']);
  });

  test('with no figure at all leaves every total a dash', () => {
    const view = GatesPanelModel.viewOf(sourcesOf({ statistics: gateStatisticsBeforeAnyRunOf(DEFINITION) }));
    expect(view.totals.map((total) => total.text)).toEqual(['–', '–', '–']);
  });

  test('in setup names a benchmark the limit stopped, which the pipeline agent asks about', () => {
    const profileRuns = [{
      profileRunId: 'P1', gateId: 'gate-4', gateName: 'e2e', phase: 'merge', state: 'timed-out', elapsedMilliseconds: 120_000, cacheReport: null,
    } as const];
    const view = GatesPanelModel.viewOf(sourcesOf({ statistics: gateStatisticsBeforeAnyRunOf(DEFINITION), profileRuns, inSetup: true }));
    const e2e = view.gateRows.find((row) => row.name === 'e2e');
    expect(e2e?.stoppedBenchmark).toBe('Stopped at 120 s, the benchmark\'s limit. The pipeline agent asks about it:');
    expect(e2e?.cells[2]).toMatchObject({ timeText: '120 s', noteText: 'Stopped' });
  });
});

describe('the Gates panel\'s prepare steps', () => {
  test('stand in run order with their typical time over their newest runs, under the line of when they run', () => {
    const prepareSteps = [
      ...DEFINITION.prepareSteps,
      {
        prepareStepId: 'prepare-2', name: 'codegen', folder: 'apps/web', command: 'bun run codegen', network: { kind: 'reaches', domains: ['registry.npmjs.org'] }
      },
    ] as const;
    const prepareStepStatistics: BoardPrepareStepStatisticsDocument[] = [
      {
        prepareStepId: 'prepare-1', source: 'runs', typicalMilliseconds: 12_000, failedCount: 1, runsCounted: 6,
      },
      {
        prepareStepId: 'prepare-2', source: 'none', typicalMilliseconds: null, failedCount: 0, runsCounted: 0,
      },
    ];
    const view = GatesPanelModel.viewOf(sourcesOf({ definition: exampleRecordDefinition({ prepareSteps }), prepareStepStatistics }));
    expect(view.prepareLine).toBe('Run once per worktree and again after each merge of main, before the build gates, in this order');
    expect(view.prepareRows.map((row) => [row.name, row.typicalTimeText, row.reachesNetwork])).toEqual([['install', '12 s', false], ['codegen', null, true]]);
    expect(view.prepareRows[1]?.facts[1]).toEqual({ label: 'Folder', text: 'apps/web', isMono: true });
  });

  test('a step whose newest run could not run says so, and one whose newest run failed or passed does not', () => {
    const runOf = (stepName: string, ending: BoardStepRunTimeDocument['ending']): BoardStepRunTimeDocument => ({
      stepKind: 'prepare', stepName, phase: null, runMilliseconds: 0, ending, at: '2026-11-12T09:00:00Z',
    });
    const couldNotRunOf = (stepRunTimes: BoardStepRunTimeDocument[]): boolean[] => (
      GatesPanelModel.viewOf(sourcesOf({ stepRunTimes })).prepareRows.map((row) => row.couldNotRunLast)
    );
    expect([couldNotRunOf([runOf('install', 'cannot-run')]), couldNotRunOf([runOf('install', 'failed')]), couldNotRunOf([])]).toEqual([[true], [false], [false]]);
  });
});
