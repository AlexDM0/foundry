/**
 * The hooks of edit mode in a happy-dom document: each hook point named and offering "Add a hook", a hook's pencil and "Remove hook" each
 * one edit of the draft, a move by keyboard with its status line and by pointer with its drop lines, a refused move drawn where the hook
 * was dropped until the next action or "Dismiss", and a refused "Update pipeline" drawn at the hook's row in the forge's words.
 */
import {
  cleanup,
  fireEvent,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardCommandDocument }                                                                   from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                                                                          from '../../../../@types/board/BoardDocument.ts';
import type { BoardHookIdDocument, BoardHookPointNameDocument, BoardPipelineRecordDefinitionDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { BoardDocumentRoute }                                                                          from '../../../shared/routing/BoardDocumentRoute.ts';
import { ARCHITECTURE_CHECK_HOOK, TEST_CRITERIA_HOOK }                                                 from '../../../testing/ExampleHooksFixture.ts';
import { clickSettled, SENT_COMMAND_VERSION }                                                          from '../../../testing/FakeControls.ts';
import {
  exampleRecordDefinition,
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineDraftReadingOf,
  recordReadsSettled,
  type RenderedViewMode,
  renderViewMode
} from '../../../testing/PipelineFixture.ts';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function renderEditMode(board: BoardDocument = pipelineBoardStateOf('view-mode')): Promise<RenderedViewMode> {
  return renderViewMode(board, 'edit', fakePipelineRecordClient());
}

/** The view-mode board with its applied version holding this definition. */
function boardApplying(definition: BoardPipelineRecordDefinitionDocument): BoardDocument {
  const board = pipelineBoardStateOf('view-mode');
  const applied = board.pipeline.record.appliedVersion;
  if (applied.readingVerdict !== 'readable') throw new Error('The fixture applies a version.');
  return {
    ...board,
    pipeline: { ...board.pipeline, record: { ...board.pipeline.record, appliedVersion: { ...applied, version: { ...applied.version, definition } } } },
  };
}

function moveEdit(hookId: BoardHookIdDocument, toHookPoint: BoardHookPointNameDocument): BoardCommandDocument {
  return {
    ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'move-hook', hookId, toHookPoint }]
  };
}

function hookPoint(name: string): HTMLElement {
  return screen.getByRole('group', { name: `Hooks ${name}` });
}

function rowOf(hookId: string): HTMLElement | null {
  return document.querySelector(`[data-row-key="${hookId}"] .board-pipeline-row`);
}

async function pressKey(element: HTMLElement, key: string): Promise<void> {
  fireEvent.keyDown(element, { key });
  await recordReadsSettled();
}

const MOVE_REFUSAL = 'The pipeline\'s draft would not be a pipeline the board can run: definition.hookPoints.after-the-ticket[0]: Test criteria can\'t go after '
  + 'Approve the plan and test criteria, which signs off "test-criteria.md". Nothing was written.';

describe('the hook points of edit mode', () => {
  test('every live hook point offers "Add a hook", named for it', async () => {
    await renderEditMode();
    expect(screen.getAllByRole('button', { name: /^Add a hook / }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Add a hook after the spec',
      'Add a hook after the plan',
      'Add a hook after the ticket',
      'Add a hook after the build',
      'Add a hook after the review',
      'Add a hook after Approve the code',
      'Add a hook after the merge',
    ]);
  });

  test('on Single ticket the first is after the ticket step, and the hook point after the plan is dormant and keeps its hook', async () => {
    const singleTicket = exampleRecordDefinition({ ticketPhase: { ...exampleRecordDefinition().ticketPhase, route: 'single-ticket' } });
    const board = pipelineBoardStateOf('view-mode');
    const applied = board.pipeline.record.appliedVersion;
    if (applied.readingVerdict !== 'readable') throw new Error('The fixture applies a version.');
    const singleTicketBoard: BoardDocument = {
      ...board,
      pipeline: { ...board.pipeline, record: { ...board.pipeline.record, appliedVersion: { ...applied, version: { ...applied.version, definition: singleTicket } } } },
    };
    await renderEditMode(singleTicketBoard);
    expect(screen.getByRole('button', { name: 'Add a hook after the ticket step' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Add a hook after the plan' })).toBeNull();
    const dormant = hookPoint('after the plan');
    expect(within(dormant).getByText('Dormant · after the plan · 1 hook kept')).toBeDefined();
    expect(within(dormant).queryByRole('button', { name: 'Edit Test criteria' })).toBeNull();
    await clickSettled(within(dormant).getByRole('button', { name: 'Show the kept hook' }));
    expect(within(dormant).getByRole('button', { name: 'Edit Test criteria' })).toBeDefined();
    expect(within(dormant).getByRole('button', { name: 'Move Test criteria' })).toBeDefined();
  });
});

describe('a hook\'s dialog from edit mode', () => {
  test('"Add a hook" opens the dialog for its hook point, and "Add hook" sends one add-hook edit', async () => {
    const { controls } = await renderEditMode();
    await clickSettled(screen.getByRole('button', { name: 'Add a hook after the build' }));
    const dialog = screen.getByRole('dialog', { name: 'Add a hook' });
    expect(within(dialog).getByText('Runs after the build, before review')).toBeDefined();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'Security scan' } });
    await clickSettled(within(dialog).getByRole('button', { name: 'Add hook' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION,
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind:      'add-hook',
        hookPoint: 'after-the-build',
        hook:      {
          name:         'Security scan',
          workDoneBy:   'agent',
          model:        'sonnet',
          effort:       'medium',
          context:      [],
          codeAccess:   'none',
          delivers:     [],
          network:      { kind: 'does-not-reach' },
          boundTurns:   20,
          whenItSaysNo: { kind: 'never-blocks' },
        },
      }],
    }]);
    expect(screen.queryByRole('dialog', { name: 'Add a hook' })).toBeNull();
  });

  test('a hook\'s pencil opens "Edit hook" with its row ringed, and "Remove hook" sends one remove-hook edit and asks nothing', async () => {
    const { controls } = await renderEditMode();
    await clickSettled(screen.getByRole('button', { name: 'Edit Architecture check' }));
    expect(screen.getByRole('dialog', { name: 'Edit hook' })).toBeDefined();
    expect(rowOf('hook-2')?.getAttribute('data-ring')).toBe('editing');
    expect(screen.getByRole('button', { name: 'Update pipeline' }).hasAttribute('disabled')).toBe(true);
    await clickSettled(screen.getByRole('button', { name: 'Remove hook' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'remove-hook', hookId: 'hook-2' }]
    }]);
    expect(screen.queryByRole('dialog', { name: 'Edit hook' })).toBeNull();
  });

  test('a save the forge refuses at a field stays open with the forge\'s sentence there, and the footer says nothing', async () => {
    const { controls } = await renderEditMode();
    await clickSettled(screen.getByRole('button', { name: 'Edit Post to #storefront' }));
    const refusal = 'The pipeline\'s draft would not be a pipeline the board can run: secrets: a hook that gets the code gets no secret. Nothing was written.';
    controls.answerNextWith({ verdict: 'refused', refusal, draftRefusalPlace: { row: { kind: 'hook', hookId: 'hook-5' }, field: 'secrets' } });
    await clickSettled(screen.getByRole('button', { name: 'Save' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit hook' });
    expect(within(dialog).getByRole('alert').textContent).toBe(refusal);
    expect(within(dialog).getByText('Change the refused secrets to save')).toBeDefined();
    expect(within(screen.getByRole('region', { name: 'The draft' })).queryByRole('status')).toBeNull();
  });
  test('a save the forge refuses at another row stands at the hook as a whole, not under a field of this one', async () => {
    const { controls } = await renderEditMode();
    await clickSettled(screen.getByRole('button', { name: 'Edit Architecture check' }));
    const refusal = 'The pipeline\'s draft would not be a pipeline the board can run: Changelog note reads a file nothing earlier delivers. Nothing was written.';
    controls.answerNextWith({ verdict: 'refused', refusal, draftRefusalPlace: { row: { kind: 'hook', hookId: 'hook-4' }, field: 'context[0]' } });
    await clickSettled(screen.getByRole('button', { name: 'Save' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit hook' });
    expect(within(dialog).getByRole('alert').classList.contains('board-pipeline-failure-box')).toBe(true);
    expect(within(dialog).getByText('Change the hook to save')).toBeDefined();
  });
});

describe('moving a hook', () => {
  test('by keyboard: Space lifts it, Down moves between the hook points it may land at, the status line says where, Enter places it', async () => {
    const { controls } = await renderEditMode();
    const handle = screen.getByRole('button', { name: 'Move Architecture check' });
    await pressKey(handle, ' ');
    expect(handle.getAttribute('aria-pressed')).toBe('true');
    const status = screen.getByText(/^Moving Architecture check\./);
    expect(status.textContent).toBe('Moving Architecture check. Up and Down to move, Enter to place, Escape to cancel. Architecture check: after the build, 1 of 3');
    await pressKey(handle, 'ArrowDown');
    expect(status.textContent).toContain('Architecture check: after the review, 2 of 3');
    expect(document.querySelector('[data-drop-hook-point="after-the-review"]')?.textContent).toBe('Move here');
    await pressKey(handle, 'Enter');
    expect(controls.sent).toEqual([moveEdit('hook-2', 'after-the-review')]);
    expect(screen.queryByText(/^Moving Architecture check\./)).toBeNull();
  });

  test('by keyboard: once the draft shows a placed hook, its own handle takes the focus back, though another hook has its name', async () => {
    const { hookPoints } = exampleRecordDefinition();
    const namesake = { ...TEST_CRITERIA_HOOK, name: ARCHITECTURE_CHECK_HOOK.name };
    const before = exampleRecordDefinition({ hookPoints: { ...hookPoints, 'after-the-spec-or-ticket-step': [namesake] } });
    const atTheReview = [...hookPoints['after-the-review'], ARCHITECTURE_CHECK_HOOK];
    const after = exampleRecordDefinition({ hookPoints: { ...before.hookPoints, 'after-the-build': [], 'after-the-review': atTheReview } });
    const draftReading = pipelineDraftReadingOf(pipelineBoardStateOf('view-mode-with-draft'), after);
    if (draftReading.readingVerdict !== 'readable') throw new Error('The fixture holds a draft.');
    const { controls } = await renderEditMode(boardApplying(before));
    const pipelineRecordResult = { kind: 'pipeline-edit', draft: draftReading.draft } as const;
    controls.answerNextWith({ verdict: 'applied', outcome: 'done', result: { startedJobId: null, writtenVersionNumber: null, pipelineRecordResult } });
    const handle = document.querySelector('[data-row-key="hook-2"] button[aria-roledescription="drag handle"]');
    if (!(handle instanceof HTMLElement)) throw new Error('Architecture check has a handle.');
    await pressKey(handle, ' ');
    await pressKey(handle, 'ArrowDown');
    await pressKey(handle, 'Enter');
    expect(controls.sent).toEqual([moveEdit('hook-2', 'after-the-review')]);
    expect(document.activeElement?.closest('[data-row-key]')?.getAttribute('data-row-key')).toBe('hook-2');
  });

  test('by keyboard: Escape puts it back and sends nothing', async () => {
    const { controls } = await renderEditMode();
    const handle = screen.getByRole('button', { name: 'Move Architecture check' });
    await pressKey(handle, 'Enter');
    await pressKey(handle, 'ArrowDown');
    await pressKey(handle, 'Escape');
    expect([controls.sent, handle.getAttribute('aria-pressed')]).toEqual([[], null]);
  });

  test('by pointer: every hook point it may land at shows a drop line, and a release on one places it there', async () => {
    const { controls } = await renderEditMode();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Move Architecture check' }), { clientX: 10, clientY: 10 });
    await recordReadsSettled();
    expect([...document.querySelectorAll('[data-drop-hook-point]')].map((drop) => drop.getAttribute('data-drop-hook-point'))).toEqual([
      'after-the-build', 'after-the-review', 'after-approve-the-code',
    ]);
    expect(rowOf('hook-2')?.hasAttribute('data-lifted')).toBe(true);
    const drop = document.querySelector('[data-drop-hook-point="after-approve-the-code"]');
    if (!(drop instanceof HTMLElement)) throw new Error('The drop line after Approve the code is drawn.');
    fireEvent.pointerOver(drop);
    await recordReadsSettled();
    fireEvent.pointerUp(window);
    await recordReadsSettled();
    expect(controls.sent).toEqual([moveEdit('hook-2', 'after-approve-the-code')]);
  });

  test('by pointer: Escape puts it back and sends nothing', async () => {
    const { controls } = await renderEditMode();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Move Architecture check' }), { clientX: 10, clientY: 10 });
    await recordReadsSettled();
    fireEvent.keyDown(window, { key: 'Escape' });
    await recordReadsSettled();
    expect([controls.sent, document.querySelectorAll('[data-drop-hook-point]').length, rowOf('hook-2')?.hasAttribute('data-lifted')]).toEqual([[], 0, false]);
  });

  test('a refused move draws the forge\'s sentence where the hook was dropped and rings the hook it returned to, until Dismiss', async () => {
    const { controls } = await renderEditMode();
    controls.answerNextWith({ verdict: 'refused', refusal: MOVE_REFUSAL, draftRefusalPlace: { row: { kind: 'hook', hookId: 'hook-1' }, field: null } });
    const handle = screen.getByRole('button', { name: 'Move Test criteria' });
    await pressKey(handle, ' ');
    await pressKey(handle, 'ArrowDown');
    await pressKey(handle, 'Enter');
    expect(controls.sent).toEqual([moveEdit('hook-1', 'after-the-ticket')]);
    const box = within(hookPoint('after the ticket')).getByRole('status');
    expect(box.textContent?.startsWith(`Test criteria can't go after the ticket${MOVE_REFUSAL}`)).toBe(true);
    expect(rowOf('hook-1')?.getAttribute('data-ring')).toBe('returned');
    expect(within(screen.getByRole('region', { name: 'The draft' })).queryByRole('status')).toBeNull();
    await clickSettled(within(box).getByRole('button', { name: 'Dismiss' }));
    expect(within(hookPoint('after the ticket')).queryByRole('status')).toBeNull();
    expect(rowOf('hook-1')?.hasAttribute('data-ring')).toBe(false);
  });

  test('a refused move leaves at the next action on the page, such as a dialog opened', async () => {
    const { controls } = await renderEditMode();
    controls.answerNextWith({ verdict: 'refused', refusal: MOVE_REFUSAL, draftRefusalPlace: { row: { kind: 'hook', hookId: 'hook-1' }, field: null } });
    const handle = screen.getByRole('button', { name: 'Move Test criteria' });
    await pressKey(handle, ' ');
    await pressKey(handle, 'ArrowDown');
    await pressKey(handle, 'Enter');
    await clickSettled(screen.getByRole('button', { name: 'Add a hook after the merge' }));
    expect(within(hookPoint('after the ticket')).queryByRole('status')).toBeNull();
  });

  test('a refused move leaves as an approval\'s dialog opens', async () => {
    const { controls } = await renderEditMode();
    controls.answerNextWith({ verdict: 'refused', refusal: MOVE_REFUSAL, draftRefusalPlace: { row: { kind: 'hook', hookId: 'hook-1' }, field: null } });
    const handle = screen.getByRole('button', { name: 'Move Test criteria' });
    await pressKey(handle, ' ');
    await pressKey(handle, 'ArrowDown');
    await pressKey(handle, 'Enter');
    await clickSettled(screen.getByRole('button', { name: 'Edit Approve the spec' }));
    expect(within(hookPoint('after the ticket')).queryByRole('status')).toBeNull();
  });
});

describe('"Update pipeline" refused at a hook', () => {
  test('an agent hook with no instructions shows the forge\'s sentence at its row, outlined, with "Write", and the footer names the row', async () => {
    const board = pipelineBoardStateOf('view-mode-with-draft');
    const { controls } = await renderViewMode(board, 'edit', fakePipelineRecordClient(undefined, pipelineDraftReadingOf(board)));
    const refusal = 'The pipeline cannot be updated: definition.hookPoints.after-the-merge[0]: Changelog note has no instructions yet; write '
      + 'forge/agents/hook-4.md on the main line. Nothing was written.';
    controls.answerNextWith({ verdict: 'refused', refusal, draftRefusalPlace: { row: { kind: 'hook', hookId: 'hook-4' }, field: null } });
    await clickSettled(screen.getByRole('button', { name: 'Update pipeline' }));
    const item = document.querySelector('[data-row-key="hook-4"]');
    if (!(item instanceof HTMLElement)) throw new Error('Changelog note is drawn.');
    expect(within(item).getByRole('status').textContent).toContain(refusal);
    expect(rowOf('hook-4')?.getAttribute('data-ring')).toBe('refused');
    expect(within(item).queryByRole('button', { name: 'Edit hook' })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'The draft' })).getByRole('status').textContent).toBe('Not updated: 1 problem, at Changelog note');
    await clickSettled(within(item).getByRole('button', { name: 'Write changelog note instructions' }));
    const route = BoardDocumentRoute.editorRouteOf({
      document: { kind: 'hook-instructions', hookId: 'hook-4' }, mode: 'edit', origin: { kind: 'hook', hookId: 'hook-4' }, comparesTheDefaults: false, earlierCommit: null,
    });
    expect(window.location.hash).toBe(`#forge/example-tracker/${route.tab}/${route.item ?? ''}`);
  });

  test('a hook whose instructions exist offers "Edit hook" in the box of a refused update', async () => {
    const board = pipelineBoardStateOf('view-mode-with-draft');
    const { controls } = await renderViewMode(board, 'edit', fakePipelineRecordClient(undefined, pipelineDraftReadingOf(board)));
    const atArchitectureCheck = { row: { kind: 'hook', hookId: 'hook-2' }, field: null } as const;
    controls.answerNextWith({ verdict: 'refused', refusal: 'Architecture check reads a file nothing delivers.', draftRefusalPlace: atArchitectureCheck });
    await clickSettled(screen.getByRole('button', { name: 'Update pipeline' }));
    const item = document.querySelector('[data-row-key="hook-2"]');
    if (!(item instanceof HTMLElement)) throw new Error('Architecture check is drawn.');
    await clickSettled(within(item).getByRole('button', { name: 'Edit hook' }));
    expect(screen.getByRole('dialog', { name: 'Edit hook' })).toBeDefined();
  });
  test('an edit applied after the refusal takes the box and the ring away from the row, as the footer\'s line goes', async () => {
    const board = pipelineBoardStateOf('view-mode-with-draft');
    const { controls } = await renderViewMode(board, 'edit', fakePipelineRecordClient(undefined, pipelineDraftReadingOf(board)));
    const atChangelogNote = { row: { kind: 'hook', hookId: 'hook-4' }, field: null } as const;
    controls.answerNextWith({ verdict: 'refused', refusal: 'Changelog note has no instructions yet.', draftRefusalPlace: atChangelogNote });
    await clickSettled(screen.getByRole('button', { name: 'Update pipeline' }));
    expect(rowOf('hook-4')?.getAttribute('data-ring')).toBe('refused');
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    expect(rowOf('hook-4')?.hasAttribute('data-ring')).toBe(false);
    expect(document.querySelector('[data-row-key="hook-4"] [role="status"]')).toBeNull();
  });

  test('a refusal at a hook kept at a dormant hook point folds that hook point open, so the box under its row shows', async () => {
    const singleTicket = exampleRecordDefinition({ ticketPhase: { ...exampleRecordDefinition().ticketPhase, route: 'single-ticket' } });
    const board = pipelineBoardStateOf('view-mode-with-draft');
    const { controls } = await renderViewMode(board, 'edit', fakePipelineRecordClient(undefined, pipelineDraftReadingOf(board, singleTicket)));
    const dormant = hookPoint('after the plan');
    expect(rowOf(TEST_CRITERIA_HOOK.hookId)).toBeNull();
    const atTestCriteria = { row: { kind: 'hook', hookId: TEST_CRITERIA_HOOK.hookId }, field: null } as const;
    controls.answerNextWith({ verdict: 'refused', refusal: 'Test criteria has no instructions yet.', draftRefusalPlace: atTestCriteria });
    await clickSettled(screen.getByRole('button', { name: 'Update pipeline' }));
    expect(rowOf(TEST_CRITERIA_HOOK.hookId)?.getAttribute('data-ring')).toBe('refused');
    expect(within(dormant).getByRole('status').textContent).toContain('Test criteria has no instructions yet.');
    expect(within(dormant).getByRole('button', { name: 'Show the kept hook' }).getAttribute('aria-expanded')).toBe('true');
  });
});

describe('the Artifacts panel in edit mode', () => {
  test('a hook\'s name in an open row opens that hook\'s dialog', async () => {
    await renderEditMode();
    await clickSettled(screen.getByRole('button', { name: 'Artifacts' }));
    const panel = screen.getByRole('complementary', { name: 'Artifacts' });
    await clickSettled(within(panel).getByRole('button', { name: 'plan.md' }));
    await clickSettled(within(within(panel).getByRole('region', { name: 'plan.md' })).getByRole('button', { name: ARCHITECTURE_CHECK_HOOK.name }));
    expect(screen.getByRole('dialog', { name: 'Edit hook' })).toBeDefined();
  });
});
