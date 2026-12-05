/**
 * The setup's frame against fake controls. What matters: the question as title with its "?" and no version tag; the resume line as a status
 * for a step left on an earlier day, with no "Start over"; "Back" absent on Billing, sending `move: 'open'`, disabled while applying;
 * "Draft saved"; Continue disabled with forge's hold in words, else sending `continue`; the panel beside each step but Apply.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardPipelineSetupDocument, BoardSetupRecordDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupStep }                                       from '../../../../@types/board/BoardVocabulary.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION }          from '../../../testing/FakeControls.ts';
import { onBoard }                                                   from '../../../testing/OnBoard.ts';
import { pipelineBoardStateOf, pipelineViewServicesOf }              from '../../../testing/PipelineFixture.ts';
import { TimeUtil }                                                  from '../../../utils/TimeUtil.ts';
import { SetupFrame }                                                from './SetupFrame.tsx';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function setupOf(recordChanges: Partial<BoardSetupRecordDocument> = {}, setupChanges: Partial<BoardPipelineSetupDocument> = {}): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A1').pipeline;
  if (setup === null) throw new Error('The fixture A1 has no setup.');
  return { ...setup, ...setupChanges, record: { ...setup.record, shownStep: 'research', ...recordChanges }, };
}

function renderFrame(setup: BoardPipelineSetupDocument, step: BoardSetupStep, panel: string | null = 'The agent panel', primary?: string) {
  const controls = fakeControls();
  controls.render(onBoard(
    <SetupFrame
      setup={setup}
      step={step}
      agentDisplayName="Example Agent"
      clock={pipelineViewServicesOf().clock}
      timestampSlices={TimeUtil.timestampSlicesOf(pipelineBoardStateOf('A1'))}
      panel={panel === null ? null : <aside aria-label={panel} />}
      {...(primary === undefined ? {} : { primary: <button type="button">{primary}</button> })}
    >
      <p>The answer area</p>
    </SetupFrame>,
  ));
  return controls;
}

function footer(): HTMLElement {
  return screen.getByRole('region', { name: 'Setup actions' });
}

describe('the title', () => {
  test('is the step\'s question with its "?" and no version tag', () => {
    renderFrame(setupOf(), 'research');
    expect(screen.getByRole('heading', { level: 2, name: 'Did the agent read your repository right?' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'About the research' })).toBeDefined();
    expect(screen.queryByText(/Version \d|Draft · from version/u)).toBeNull();
    expect(screen.getByText('The answer area')).toBeDefined();
  });
});

describe('coming back', () => {
  test('a step left on an earlier day says so under the title, as a status, with no Start over', () => {
    renderFrame(setupOf({ leftAt: '2026-11-10T16:05:00' }), 'research');
    expect(screen.getAllByRole('status').map((status) => status.textContent)).toContain('You left off here on 10 November.');
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull();
  });

  test('a step opened today says nothing', () => {
    renderFrame(setupOf(), 'research');
    expect(screen.queryByText(/You left off here/u)).toBeNull();
  });
});

describe('the footer', () => {
  test('Billing has no Back, and every step says the draft is saved', () => {
    renderFrame(setupOf({ shownStep: 'billing' }), 'billing');
    expect(within(footer()).queryByRole('button', { name: 'Back' })).toBeNull();
    expect(within(footer()).getByText('Draft saved')).toBeDefined();
  });

  test('Back sends the move that opens the step before and shows it', async () => {
    const controls = renderFrame(setupOf(), 'research');
    await clickSettled(within(footer()).getByRole('button', { name: 'Back' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'billing', move: 'open'
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/billing');
  });

  test('Back is disabled while an Apply is under way', () => {
    const applyState = {
      draftRevision: 7, resumesBoard: true, reason: null, blockingFiles: [], ticketIdHoldingMain: null, state: 'committing'
    } as const;
    renderFrame(setupOf({ shownStep: 'apply', currentStep: 'apply' }, { applyState }), 'apply', null, 'Apply pipeline');
    expect((within(footer()).getByRole('button', { name: 'Back' }) as HTMLButtonElement).disabled).toBe(true);
  });

  test('Continue is disabled with forge\'s hold in words', () => {
    renderFrame(setupOf({}, { continueHold: { kind: 'questions-open', count: 2 } }), 'research');
    expect((within(footer()).getByRole('button', { name: 'Continue to constitution' }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(footer()).getByText('Answer 2 questions to continue')).toBeDefined();
  });

  test('Continue with no hold finishes the step and shows the next', async () => {
    const controls = renderFrame(setupOf(), 'research');
    await clickSettled(within(footer()).getByRole('button', { name: 'Continue to constitution' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'research', move: 'continue'
    }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/setup/constitution');
  });
});

describe('the panel', () => {
  test('stands beside the step, and Apply has none and its own primary', () => {
    renderFrame(setupOf(), 'research');
    expect(screen.getByRole('complementary', { name: 'The agent panel' })).toBeDefined();
    cleanup();
    renderFrame(setupOf({ shownStep: 'apply', currentStep: 'apply' }), 'apply', null, 'Apply pipeline');
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(within(footer()).getByRole('button', { name: 'Apply pipeline' })).toBeDefined();
    expect(within(footer()).queryByRole('button', { name: /Continue/u })).toBeNull();
  });
});
