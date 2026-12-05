/**
 * The Gates panel in a happy-dom document: "Gates" opens and closes it; a gate placed in three steps shows its figure in each column and the
 * lone "–" where it does not run; before any run the head reads "No runs yet"; an open row ends with its edit only in edit mode, and in
 * setup the head has no × and leads back to the pipeline agent, each draft gate read from the statistics by its id.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardGatesStatisticsDocument }                                                     from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { EXAMPLE_PREPARE_STEPS_RUN, gateStatisticsBeforeAnyRunOf, gateStatisticsOfThirtyRunsOf } from '../../../testing/GateStatisticsFixture.ts';
import { exampleRecordDefinition }                                                               from '../../../testing/PipelineFixture.ts';
import {
  GatesPanel,
  GatesPanelButton,
  type GatesPanelEditing,
  type GatesPanelSetup,
  useGatesPanel
} from './GatesPanel.tsx';
import type { GatesPanelSources } from './GatesPanelModel.ts';

afterEach(cleanup);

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

interface HarnessProps {
  readonly sources:  GatesPanelSources;
  readonly editing?: GatesPanelEditing;
  readonly setup?:   GatesPanelSetup;
}

function Harness({ sources, editing, setup }: HarnessProps) {
  const panel = useGatesPanel(true);
  return (
    <>
      <GatesPanelButton panel={panel} />
      {panel.state === 'closed'
        ? null
        : <GatesPanel sources={sources} panel={panel} {...(editing === undefined ? {} : { editing })} {...(setup === undefined ? {} : { setup })} />}
    </>
  );
}

function panel(): HTMLElement {
  return screen.getByRole('complementary', { name: 'Gates' });
}

function recordingEditing(): { editing: GatesPanelEditing; calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    editing: {
      onEditGate:        (gateId) => calls.push(`edit ${gateId}`),
      onDefineGate:      () => calls.push('define'),
      onEditPrepareStep: (prepareStepId) => calls.push(`edit ${prepareStepId}`),
      onAddPrepareStep:  () => calls.push('add prepare step'),
    },
  };
}

describe('the Gates panel in view mode', () => {
  test('heads its figures with the last 30 runs and shows a gate placed in three steps in each column', () => {
    render(<Harness sources={sourcesOf()} />);
    expect(within(panel()).getByText('Last 30 runs')).toBeDefined();
    const matrix = within(panel()).getByRole('region', { name: 'Where each gate runs' });
    expect(within(matrix).getByText('Build: 41 s, 0 red')).toBeDefined();
    expect(within(matrix).getByText('Review: 41 s, 0 red')).toBeDefined();
    expect(within(matrix).getByText('Merge: 41 s, 0 red')).toBeDefined();
    expect(within(matrix).getAllByText('Does not run in Review')).toHaveLength(2);
    expect(within(matrix).getByText('All gates, Merge: 5m 23s')).toBeDefined();
  });

  test('opens one row at a time and offers no edit', () => {
    render(<Harness sources={sourcesOf()} />);
    fireEvent.click(within(panel()).getByRole('button', { name: 'e2e' }));
    const e2e = within(panel()).getByRole('region', { name: 'e2e' });
    expect(within(e2e).getByText('No fix command')).toBeDefined();
    expect(within(e2e).getByText('staging.example.com')).toBeDefined();
    expect(within(panel()).queryByRole('button', { name: 'Edit gate' })).toBeNull();
    fireEvent.click(within(panel()).getByRole('button', { name: 'install' }));
    expect(within(panel()).queryByRole('region', { name: 'e2e' })).toBeNull();
    expect(within(panel()).queryByRole('button', { name: 'Edit install' })).toBeNull();
    expect(within(panel()).queryByRole('button', { name: 'Define a new gate' })).toBeNull();
  });

  test('"Close the gates" closes the panel and unpresses "Gates"', () => {
    render(<Harness sources={sourcesOf()} />);
    expect(screen.getByRole('button', { name: 'Gates' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close the gates' }));
    expect(screen.getByRole('button', { name: 'Gates' }).getAttribute('aria-pressed')).toBe('false');
  });
});

describe('the Gates panel in edit mode', () => {
  test('ends an open gate with "Edit gate", a prepare step with its "Edit", and offers both adds', () => {
    const { editing, calls } = recordingEditing();
    render(<Harness sources={sourcesOf()} editing={editing} />);
    fireEvent.click(within(panel()).getByRole('button', { name: 'lint' }));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Edit gate' }));
    fireEvent.click(within(panel()).getByRole('button', { name: 'install' }));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Edit install' }));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Add a prepare step' }));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Define a new gate' }));
    expect(calls).toEqual(['edit gate-1', 'edit prepare-1', 'add prepare step', 'define']);
  });

  test('before any run reads "No runs yet" over each gate and "no runs" where it runs', () => {
    render(<Harness sources={sourcesOf({ statistics: gateStatisticsBeforeAnyRunOf(DEFINITION) })} editing={recordingEditing().editing} />);
    expect(within(panel()).getAllByText('No runs yet')).toHaveLength(1 + DEFINITION.gates.length);
    expect(within(panel()).getAllByText('Runs in Build; no runs yet')).toHaveLength(3);
  });
});

describe('the Gates panel in setup', () => {
  test('has no × and leads back to the pipeline agent and to its question about a stopped benchmark', () => {
    const pressed: string[] = [];
    const setup: GatesPanelSetup = {
      backAction:    { label: 'Pipeline agent', state: '2 questions for you', onPress: () => pressed.push('back') },
      onSeeQuestion: (gateId) => pressed.push(`question ${gateId}`),
    };
    const profileRuns = [{
      profileRunId: 'P1', gateId: 'gate-4', gateName: 'e2e', phase: 'merge', state: 'timed-out', elapsedMilliseconds: 120_000, cacheReport: null,
    } as const];
    render(<Harness sources={sourcesOf({ statistics: gateStatisticsBeforeAnyRunOf(DEFINITION), profileRuns, inSetup: true })} setup={setup} />);
    expect(within(panel()).queryByRole('button', { name: 'Close the gates' })).toBeNull();
    fireEvent.click(within(panel()).getByRole('button', { name: /Pipeline agent/ }));
    fireEvent.click(within(panel()).getByRole('button', { name: 'e2e' }));
    fireEvent.click(within(panel()).getByRole('button', { name: 'see the question' }));
    expect(pressed).toEqual(['back', 'question gate-4']);
  });

  test('reads each gate of the setup\'s draft from the statistics by its id: a benchmark, a benchmark the limit stopped, and none yet', () => {
    const benchmarkOfLint = { gateId: 'gate-1', source: 'benchmark', typicalMilliseconds: 9_000 } as const;
    const statistics: BoardGatesStatisticsDocument = {
      runsCountedAtMost: 30,
      gates:             DEFINITION.gates.map(({ gateId }) => ({
        gateId, source: 'none', typicalMilliseconds: null, redCount: 0, runsCounted: 0, ...(gateId === benchmarkOfLint.gateId ? benchmarkOfLint : {}),
      })),
    };
    const profileRuns = [{
      profileRunId: 'P1', gateId: 'gate-4', gateName: 'a gate of the same name', phase: 'merge', state: 'timed-out', elapsedMilliseconds: 120_000, cacheReport: null,
    } as const];
    const setup: GatesPanelSetup = { backAction: { label: 'Pipeline agent', state: 'Proposal ready', onPress: () => undefined } };
    render(<Harness sources={sourcesOf({ statistics, profileRuns, inSetup: true })} setup={setup} />);
    expect(within(panel()).getByText('No runs yet', { selector: 'p' })).toBeDefined();
    expect(within(panel()).getAllByText('Build, benchmark: 9 s').length).toBeGreaterThan(0);
    expect(within(panel()).getAllByText('Merge: stopped at 120 s').length).toBeGreaterThan(0);
    expect(within(panel()).getAllByText('Runs in Build; no runs yet').length).toBeGreaterThan(0);
  });
});
