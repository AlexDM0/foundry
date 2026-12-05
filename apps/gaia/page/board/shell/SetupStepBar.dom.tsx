/**
 * The setup's step indicator in a mounted board. What matters: it is a `nav` named "Setting up the pipeline" of the five step names with no
 * numbers; the step the record shows is `aria-current="step"`; a finished step carries its check with "Done:" for assistive technology; a
 * reached step but the one shown links to its route and its press sends `move: 'open'`; a later step and every step while an Apply is under
 * way are plain text.
 */
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'bun:test';

import type { BoardDocument }                               from '../../@types/board/BoardDocument.ts';
import { boardHrefOf, boardRouteSurroundings }              from '../testing/BoardRouteSurroundings.tsx';
import { FIXTURE_NOW }                                      from '../testing/BoardStateFixture.ts';
import { clickSettled, fakeControls, SENT_COMMAND_VERSION } from '../testing/FakeControls.ts';
import { pipelineBoardStateOf }                             from '../testing/PipelineFixture.ts';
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

test('while an Apply is under way every step is plain text', () => {
  const { indicator } = renderedIndicator(pipelineBoardStateOf('A0b-apply-pending'));
  expect(within(indicator).queryAllByRole('link')).toEqual([]);
});

test('before a record opens Billing is current and nothing links', () => {
  const { indicator } = renderedIndicator(pipelineBoardStateOf('A0'));
  expect(stepItemsOf(indicator).map((item) => item.getAttribute('aria-current'))).toEqual(['step', null, null, null, null]);
  expect(within(indicator).queryAllByRole('link')).toEqual([]);
});
