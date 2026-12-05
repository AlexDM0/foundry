/**
 * The Board artifacts panel in a happy-dom document: it opens beside the pipeline in the one column of the side panels, closing the panel
 * that was open; it lists the constitution and the instructions of each agent in use with their source; an open row shows who uses the
 * document, where it is stored and its version; "Open" leads to the editor, read only from view mode; a name opens its dialog in edit mode.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { BoardDocumentRoute, type BoardDocumentRouteTarget } from '../../../../shared/routing/BoardDocumentRoute.ts';
import { clickSettled }                                      from '../../../../testing/FakeControls.ts';
import {
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineDraftReadingOf,
  recordReadsSettled,
  renderViewMode
} from '../../../../testing/PipelineFixture.ts';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const BOARD = pipelineBoardStateOf('view-mode-with-draft');

function panel(): HTMLElement {
  return screen.getByRole('complementary', { name: 'Board artifacts' });
}

async function openPanel(): Promise<void> {
  await clickSettled(screen.getByRole('button', { name: 'Board artifacts' }));
  await recordReadsSettled();
}

function editorHashOf(changes: Partial<BoardDocumentRouteTarget>): string {
  const route = BoardDocumentRoute.editorRouteOf({
    document: { kind: 'constitution' }, mode: 'view', origin: { kind: 'board-artifacts' }, comparesTheDefaults: false, earlierCommit: null, ...changes,
  });
  return `#forge/example-tracker/${route.tab}/${route.item ?? ''}`;
}

function renderEditMode(item = 'edit') {
  return renderViewMode(BOARD, item, fakePipelineRecordClient(undefined, pipelineDraftReadingOf(BOARD)));
}

describe('the Board artifacts panel in view mode', () => {
  test('lists the constitution and the instructions of each agent in use, each with its source', async () => {
    await renderViewMode(BOARD);
    await openPanel();
    expect(within(panel()).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Constitution', 'Instructions']);
    expect(within(panel()).getAllByRole('button', { expanded: false }).map((row) => row.textContent)).toEqual([
      'constitution.md', 'Spec', 'Plan', 'Test criteria', 'Builder', 'Architecture check', 'Reviewer', 'Re-review', 'Changelog note',
    ]);
    expect(within(panel()).getAllByText('Your copy')).toHaveLength(2);
    expect(within(panel()).getAllByText('This board\'s')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Board artifacts' }).getAttribute('aria-pressed')).toBe('true');
  });

  test('an open row shows who uses it, where it is stored, its version and who applied it, and "Open" opens it read only', async () => {
    await renderViewMode(BOARD);
    await openPanel();
    await clickSettled(within(panel()).getByRole('button', { name: 'constitution.md' }));
    const details = within(panel()).getByRole('region', { name: 'constitution.md' });
    expect(within(details).getAllByRole('button').map((button) => button.textContent)).toContain('Builder');
    expect(within(details).getByText('forge/constitution.md')).toBeDefined();
    expect(within(details).getByText('9b3e')).toBeDefined();
    expect(within(details).getByText(/applied by you with version 3/u)).toBeDefined();
    await clickSettled(within(details).getByRole('button', { name: 'Open constitution.md' }));
    expect(window.location.hash).toBe(editorHashOf({}));
  });

  test('a name in an open row folds that step\'s Details open in the pipeline', async () => {
    await renderViewMode(BOARD);
    await openPanel();
    await clickSettled(within(panel()).getByRole('button', { name: 'constitution.md' }));
    const details = within(panel()).getByRole('region', { name: 'constitution.md' });
    expect(screen.queryByRole('region', { name: 'Details of Builder' })).toBeNull();
    await clickSettled(within(details).getByRole('button', { name: 'Builder' }));
    expect(screen.getByRole('region', { name: 'Details of Builder' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Details of Builder' }).getAttribute('aria-expanded')).toBe('true');
  });

  test('forge\'s default opens read only, and a hook with no instructions yet offers nothing to open', async () => {
    await renderViewMode(BOARD);
    await openPanel();
    await clickSettled(within(panel()).getByRole('button', { name: 'Open the instructions of Plan' }));
    expect(window.location.hash).toBe(editorHashOf({ document: { kind: 'forge-default', agentStep: 'plan' } }));
    expect(within(panel()).queryByRole('button', { name: /instructions of Changelog note$/u })).toBeNull();
  });

  test('one panel at a time: opening the Gates panel closes the Board artifacts panel', async () => {
    await renderViewMode(BOARD);
    await openPanel();
    await clickSettled(screen.getByRole('button', { name: 'Gates' }));
    expect(screen.getByRole('button', { name: 'Board artifacts' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('button', { name: 'Gates' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('complementary', { name: 'Board artifacts' })).toBeNull();
  });

  test('an earlier version opened at once lists the main line\'s documents, as no earlier version keeps its own', async () => {
    await renderViewMode(BOARD, 'version/2');
    await openPanel();
    expect(within(panel()).getByRole('button', { name: 'constitution.md' })).toBeDefined();
    expect(within(panel()).queryByText('Reading the board artifacts…')).toBeNull();
  });

  test('the route back from the editor opens view mode with the panel open', async () => {
    await renderViewMode(BOARD, 'board-artifacts');
    expect(panel()).toBeDefined();
  });
});

describe('the Board artifacts panel in edit mode', () => {
  test('"Open" on a copy opens it in the editor of the draft, and "Write" a hook\'s instructions that do not exist yet', async () => {
    await renderEditMode();
    await openPanel();
    await clickSettled(within(panel()).getByRole('button', { name: 'Open the instructions of Builder' }));
    expect(window.location.hash).toBe(editorHashOf({ document: { kind: 'instructions-copy', agentStep: 'builder' }, mode: 'edit' }));
    await clickSettled(within(panel()).getByRole('button', { name: 'Write the instructions of Changelog note' }));
    expect(window.location.hash).toBe(editorHashOf({ document: { kind: 'hook-instructions', hookId: 'hook-4' }, mode: 'edit' }));
  });

  test('a name in an open row opens that step\'s dialog', async () => {
    await renderEditMode();
    await openPanel();
    await clickSettled(within(panel()).getByRole('button', { name: 'constitution.md' }));
    await clickSettled(within(within(panel()).getByRole('region', { name: 'constitution.md' })).getByRole('button', { name: 'Builder' }));
    expect(screen.getByRole('dialog', { name: 'Edit step' })).toBeDefined();
  });

  test('the route back from the editor opens edit mode with the panel open', async () => {
    await renderEditMode('edit/board-artifacts');
    expect(screen.getByRole('region', { name: 'Editing the pipeline' }).getAttribute('data-screen')).toBe('edit');
    expect(panel()).toBeDefined();
  });
});
