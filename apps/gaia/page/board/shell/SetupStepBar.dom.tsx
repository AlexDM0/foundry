/**
 * The setup's step indicator. What matters: a `nav` "Setting up the pipeline" of the five names with no numbers, the step the record shows
 * `aria-current="step"`, a finished step's check read "Done:"; a reached step but the one shown links to its route and sends `move: 'open'`;
 * a later step, and every step while an Apply is under way, is plain text; at each step of the walk.
 */
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'bun:test';

import type { BoardDocument }                               from '../../@types/board/BoardDocument.ts';
import { boardHrefOf, boardRouteSurroundings }              from '../testing/BoardRouteSurroundings.tsx';
import { FIXTURE_NOW }                                      from '../testing/BoardStateFixture.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION } from '../testing/FakeControls.ts';
import { pipelineBoardStateOf }                             from '../testing/PipelineFixture.ts';
import { SETUP_STEP_NAMES }                                 from '../views/pipeline/PipelineViewModel.ts';
import { headerModelOf }                                    from './HeaderModel.ts';
import { SetupStepBar }                                     from './SetupStepBar.tsx';

afterEach(cleanup);

function renderedIndicator(board: BoardDocument) {
  const steps = headerModelOf(board, FIXTURE_NOW, 'live').setupSteps;
  if (steps === null) throw new Error('The board is not in setup.');
  const controls = fakeControls();
  controls.render(boardRouteSurroundings().wrap(<SetupStepBar steps={steps} />));
  return { controls, indicator: screen.getByRole('navigation', { name: 'Setting up the pipeline' }) };
}

function stepItemsOf(indicator: HTMLElement): HTMLElement[] {
  return within(indicator).getAllByRole('listitem');
}

test('names the five steps with no numbers, the step shown current, a finished step done and the reached steps links to their route', () => {
  const { indicator } = renderedIndicator(pipelineBoardStateOf('A0b-recheck'));
  const items = stepItemsOf(indicator);
  expect(items.map((item) => item.textContent)).toEqual(['Done: Billing', 'Research', 'Constitution', 'Pipeline', 'Apply']);
  expect(items.map((item) => item.getAttribute('aria-current'))).toEqual([null, 'step', null, null, null]);
  expect(items.map((item) => item.getAttribute('data-setup-step-reach'))).toEqual(['done', 'reached', 'reached', 'reached', 'later']);
  expect(within(indicator).getByRole('link', { name: 'Done: Billing' }).getAttribute('href')).toBe(boardHrefOf('pipeline/setup/billing'));
  expect(within(indicator).getByRole('link', { name: 'Constitution' }).getAttribute('href')).toBe(boardHrefOf('pipeline/setup/constitution'));
  expect(within(indicator).queryByRole('link', { name: 'Research' })).toBeNull();
  expect(within(indicator).queryByRole('link', { name: 'Apply' })).toBeNull();
});

test('a step\'s link sends the move that records it as the step shown', async () => {
  const { controls, indicator } = renderedIndicator(pipelineBoardStateOf('A0b-recheck'));
  await clickSettled(within(indicator).getByRole('link', { name: 'Done: Billing' }));
  expect(controls.sent).toEqual([{
    ...SENT_COMMAND_VERSION, kind: 'pipeline-setup-step', setupId: 'S1', step: 'billing', move: 'open'
  }]);
});

test('the step the record shows is current, also when the walk stands further on', () => {
  const board = pipelineBoardStateOf('A0b-recheck');
  const { setup } = board.pipeline;
  if (setup === null) throw new Error('The fixture has no setup.');
  const backAtBilling = { ...board, pipeline: { ...board.pipeline, setup: { ...setup, record: { ...setup.record, shownStep: 'billing' as const } } } };
  const { indicator } = renderedIndicator(backAtBilling);
  expect(stepItemsOf(indicator).map((item) => item.getAttribute('aria-current'))).toEqual(['step', null, null, null, null]);
  expect(within(indicator).getByRole('link', { name: 'Research' }).getAttribute('href')).toBe(boardHrefOf('pipeline/setup/research'));
  expect(within(indicator).queryByRole('link', { name: 'Done: Billing' })).toBeNull();
});

test('at each step the walk stands at, that step is current and every step before it a finished link', () => {
  const board = pipelineBoardStateOf('A0b-recheck');
  const { setup } = board.pipeline;
  if (setup === null) throw new Error('The fixture has no setup.');
  const steps = ['billing', 'research', 'constitution', 'pipeline', 'apply'] as const;
  for (const [index, currentStep] of steps.entries()) {
    const stepStates = Object.fromEntries(steps.map((step, stepIndex) => {
      if (stepIndex < index) return [step, 'done'];
      return [step, stepIndex === index ? 'in-progress' : 'not-started'];
    })) as Record<(typeof steps)[number], 'done' | 'in-progress' | 'not-started'>;
    const record = {
      ...setup.record, currentStep, shownStep: currentStep, stepStates
    };
    const { indicator } = renderedIndicator({ ...board, pipeline: { ...board.pipeline, setup: { ...setup, record } } });
    expect(stepItemsOf(indicator).map((item) => item.getAttribute('aria-current'))).toEqual(steps.map((step) => (step === currentStep ? 'step' : null)));
    expect(within(indicator).queryAllByRole('link').map((link) => link.textContent)).toEqual(steps.slice(0, index).map((step) => `Done: ${SETUP_STEP_NAMES[step]}`));
    cleanup();
  }
});

test('while an Apply is under way every step is plain text', () => {
  const { indicator } = renderedIndicator(pipelineBoardStateOf('A0b-apply-pending'));
  expect(within(indicator).queryAllByRole('link')).toEqual([]);
});

test('before a record opens Billing is current and nothing links', () => {
  const { indicator } = renderedIndicator(pipelineBoardStateOf('A0'));
  const items = stepItemsOf(indicator);
  expect(items.map((item) => item.getAttribute('aria-current'))).toEqual(['step', null, null, null, null]);
  expect(items.map((item) => item.getAttribute('data-setup-step-reach'))).toEqual(['reached', 'later', 'later', 'later', 'later']);
  expect(within(indicator).queryAllByRole('link')).toEqual([]);
});
