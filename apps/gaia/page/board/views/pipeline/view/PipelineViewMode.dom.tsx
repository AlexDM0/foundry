/**
 * View mode in a happy-dom document: the applied version read only, its phases with their settings as quiet text and no edit control, each
 * row's Details folding, a step or a phase that is off, the footer's note with and without a draft, and the one plain edit button.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { clickSettled } from '../../../testing/FakeControls.ts';
import {
  boardJustAppliedAt,
  fakePipelineRecordClient,
  movingClockOf,
  pipelineBoardStateOf,
  renderViewMode
} from '../../../testing/PipelineFixture.ts';

const MILLISECONDS_PER_MINUTE = 60_000;

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function footer(): HTMLElement {
  return screen.getByRole('region', { name: 'The applied version' });
}

describe('view mode', () => {
  test('a board with an applied version shows view mode under its title, and nothing of the live flow', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    expect(screen.getByRole('region', { name: 'Pipeline' }).getAttribute('data-screen')).toBe('view');
    expect(screen.getByRole('heading', { level: 2, name: 'Your pipeline' })).toBeDefined();
    expect(screen.queryByRole('group', { name: 'Pipeline phases' })).toBeNull();
    expect(screen.queryByRole('complementary', { name: 'Activity' })).toBeNull();
  });

  test('the four phases stand in order, each setting as quiet text, with no switch, pencil or drag handle', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    const phases = ['Ticket', 'Build', 'Review', 'Merge'].map((name) => screen.getByRole('region', { name }));
    expect(phases.map((phase) => phase.getAttribute('data-phase'))).toEqual(['ticket', 'build', 'review', 'merge']);
    expect(phases.map((phase) => phase.querySelector('.board-pipeline-view-setting')?.textContent ?? null)).toEqual([
      'Spec, then plan', null, 'On', 'You approve the code',
    ]);
    for (const phase of phases) {
      expect(within(phase).queryAllByRole('switch')).toEqual([]);
      expect(within(phase).queryByRole('button', { name: /^(Edit|Move) / })).toBeNull();
    }
  });

  test('each row says who does its work for assistive technology, and Done on main has no control', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    const ticket = screen.getByRole('region', { name: 'Ticket' });
    expect(within(ticket).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Run by AgentSpecDetails',
      'Run by UserApprove the specDetails',
      'Run by AgentPlanDetails',
      'Run by AgentTest criteriaNever blocksDetails',
      'Run by AgentTest criteriaNever blocksDetails',
      'Run by UserApprove the plan and test criteriaDetails',
    ]);
    expect(within(ticket).getByRole('group', { name: 'Hooks after the plan' })).toBeDefined();
    const merge = screen.getByRole('region', { name: 'Merge' });
    const doneOnMain = within(merge).getAllByRole('listitem').at(-1);
    expect(doneOnMain?.textContent).toBe('Done on main');
    expect(doneOnMain === undefined ? [] : within(doneOnMain).queryAllByRole('button')).toEqual([]);
  });

  test('"Details of <name>" folds the row\'s Details open and closed, label over value', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    const fold = screen.getByRole('button', { name: 'Details of Build gates' });
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    await clickSettled(fold);
    const details = screen.getByRole('region', { name: 'Details of Build gates' });
    expect([...details.querySelectorAll('dt')].map((term) => term.textContent)).toEqual(['Work done by', 'Gates, typical time', 'When a gate fails']);
    expect([...details.querySelectorAll('code')].map((chip) => chip.textContent)).toEqual(['lint', 'typecheck', 'test']);
    await clickSettled(fold);
    expect(screen.queryByRole('region', { name: 'Details of Build gates' })).toBeNull();
  });

  test('a name that repeats is told apart by its phase in its Details', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    expect(screen.getByRole('button', { name: 'Details of Merge main into the tree, Build' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Details of Merge main into the tree, Review' })).toBeDefined();
  });

  test('a step that is off stays in its place marked Off with no Details; Review off is one line; Airlock only has no Approve the code', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode-review-off'));
    const ticket = screen.getByRole('region', { name: 'Ticket' });
    expect(within(ticket).getAllByRole('listitem')[1]?.textContent).toBe('Run by UserApprove the specOff');
    expect(screen.queryByRole('button', { name: 'Details of Approve the spec' })).toBeNull();
    const review = screen.getByRole('region', { name: 'Review' });
    expect(review.textContent).toBe('ReviewOff');
    const merge = screen.getByRole('region', { name: 'Merge' });
    expect(within(merge).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Dormant · after Approve the code · 1 hook keptShow the kept hook', 'Run by HephaestusAirlock mergeDetails', 'Done on main',
    ]);
  });

  test('the footer notes the applied version, holds More for this pipeline and Edit pipeline, and no primary button', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode'));
    expect(within(footer()).getByText('Version 3 · applied 08:30 by you')).toBeDefined();
    expect(within(footer()).getByRole('button', { name: 'More for this pipeline' })).toBeDefined();
    expect(within(footer()).getByRole('button', { name: 'Edit pipeline' })).toBeDefined();
    expect(document.querySelector('.design-system-button[data-primary]')).toBeNull();
  });

  test('while a draft has changes the note adds it, and the button reads Continue editing', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode-with-draft'));
    expect(within(footer()).getByText('Version 3 · applied 08:30 by you · a draft with 4 changes')).toBeDefined();
    expect(within(footer()).getByRole('button', { name: 'Continue editing' })).toBeDefined();
    expect(within(footer()).queryByRole('button', { name: 'Edit pipeline' })).toBeNull();
  });

  test('Edit pipeline goes to edit mode\'s route and sends nothing, as the first change opens the draft', async () => {
    const { controls } = await renderViewMode(pipelineBoardStateOf('view-mode'));
    await clickSettled(within(footer()).getByRole('button', { name: 'Edit pipeline' }));
    expect(controls.sent).toEqual([]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/edit');
  });

  test('after setup, view mode shows version 1 applied just now', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode-after-setup'));
    expect(within(footer()).getByText('Version 1 · applied just now')).toBeDefined();
    expect(screen.getByRole('region', { name: 'Ticket' }).querySelector('.board-pipeline-view-setting')?.textContent).toBe('Single ticket');
  });

  test('"just now" ages as the minutes pass, and a newer version applied since reads "just now" again', async () => {
    const moving = movingClockOf();
    const { showBoard } = await renderViewMode(pipelineBoardStateOf('view-mode-after-setup'), null, fakePipelineRecordClient(), moving.clock);
    expect(within(footer()).getByText('Version 1 · applied just now')).toBeDefined();
    await moving.moveBy(2 * MILLISECONDS_PER_MINUTE);
    expect(within(footer()).queryByText('Version 1 · applied just now')).toBeNull();
    expect(within(footer()).getByText(/^Version 1 · applied .+ by you$/)).toBeDefined();
    await showBoard(boardJustAppliedAt(new Date(moving.clock.now().getTime() - 10_000).toISOString().replace('Z', '+00:00')));
    expect(within(footer()).getByText('Version 1 · applied just now')).toBeDefined();
  });

  test('a setup route left behind after the setup was applied goes back to the pipeline', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode-after-setup'), 'setup/apply');
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline');
  });

  test('an applied version that cannot be read lands on the setup with its reason, also under a setup route', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode-unreadable'));
    expect(document.querySelector('[data-screen]')?.getAttribute('data-screen')).toBe('setup-landing');
    expect(screen.getByText('The pipeline cannot be read: versions/3.json: gates[1] has no command. A new setup replaces it when it is applied.')).toBeDefined();
    expect(screen.queryByRole('region', { name: 'Ticket' })).toBeNull();
    cleanup();
    await renderViewMode(pipelineBoardStateOf('view-mode-unreadable'), 'setup/billing');
    expect(document.querySelector('[data-screen]')?.getAttribute('data-screen')).toBe('setup-landing');
    expect(window.location.hash).not.toBe('#forge/example-tracker/pipeline');
  });
});
