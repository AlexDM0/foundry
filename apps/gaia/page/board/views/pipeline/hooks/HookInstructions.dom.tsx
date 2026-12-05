/**
 * A placed agent hook's own instructions in its dialog, in edit mode: "Open" or "Write" leaves the dialog with its unsaved values and
 * opens them in the editor; the dialog opens again as it was left and is dropped once closed; Delivers says what the instructions name.
 */
import {
  act,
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

import type { BoardPipelineDraftReadingDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { BoardDocumentRoute }                     from '../../../shared/routing/BoardDocumentRoute.ts';
import { ARCHITECTURE_CHECK_HOOK }                from '../../../testing/ExampleHooksFixture.ts';
import { clickSettled, SENT_COMMAND_VERSION }     from '../../../testing/FakeControls.ts';
import {
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineDraftReadingOf,
  recordReadsSettled,
  renderViewMode
} from '../../../testing/PipelineFixture.ts';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const BOARD = pipelineBoardStateOf('view-mode-with-draft');

const DRAFT = pipelineDraftReadingOf(BOARD);

const ARCHITECTURE_CHECK_ORIGIN = { kind: 'row', row: { kind: 'hook', hookId: 'hook-2' } } as const;

function renderEditMode(item = 'edit', draft: BoardPipelineDraftReadingDocument = DRAFT) {
  return renderViewMode(BOARD, item, fakePipelineRecordClient(undefined, draft));
}

async function openHook(name: string): Promise<HTMLElement> {
  await clickSettled(screen.getByRole('button', { name: `Edit ${name}` }));
  await recordReadsSettled();
  return screen.getByRole('dialog', { name: 'Edit hook' });
}

describe('a placed agent hook\'s instructions', () => {
  test('"Open" leaves the dialog with the Save it would send and opens the hook\'s own instructions in the editor', async () => {
    const { controls } = await renderEditMode();
    const dialog = await openHook('Architecture check');
    expect(within(dialog).getByText('forge/agents/hook-2.md')).toBeDefined();
    await clickSettled(within(dialog).getByRole('button', { name: 'Open architecture check instructions' }));
    await recordReadsSettled();
    const [left] = controls.sent;
    expect(left).toMatchObject({
      ...SENT_COMMAND_VERSION, kind: 'pipeline-dialog-leave', dialog: ARCHITECTURE_CHECK_ORIGIN, unsavedEdit: { kind: 'save-hook', hookId: 'hook-2' }
    });
    const route = BoardDocumentRoute.editorRouteOf({
      document: { kind: 'hook-instructions', hookId: 'hook-2' }, mode: 'edit', origin: { kind: 'hook', hookId: 'hook-2' }, comparesTheDefaults: false, earlierCommit: null,
    });
    expect(window.location.hash).toBe(`#forge/example-tracker/${route.tab}/${route.item ?? ''}`);
  });

  test('a hook with no instructions yet offers "Write"', async () => {
    await renderEditMode();
    const dialog = await openHook('Changelog note');
    expect(within(dialog).getByText('No instructions yet')).toBeDefined();
    expect(within(dialog).getByRole('button', { name: 'Write changelog note instructions' })).toBeDefined();
  });

  test('Delivers says which listed file the instructions do not name', async () => {
    await renderEditMode();
    const dialog = await openHook('Architecture check');
    expect(within(dialog).queryByText(/The instructions do not name/u)).toBeNull();
    await act(async () => {
      fireEvent.change(within(dialog).getAllByRole('textbox', { name: 'File name' })[0] as HTMLInputElement, { target: { value: 'risks.md' } });
      await Promise.resolve();
    });
    expect(within(dialog).getByText(/The instructions do not name/u).textContent).toContain('risks.md');
    expect(within(dialog).getByText(/The instructions also name/u).textContent).toContain('architecture-report.md');
  });

  test('the route back opens the dialog as it was left, and closing it drops it from the draft', async () => {
    const { hookId: _hookId, ...fields } = ARCHITECTURE_CHECK_HOOK;
    const unsavedEdit = { kind: 'save-hook', hookId: 'hook-2', hook: { ...fields, name: 'Architecture check, as left' } };
    const leftDraft: BoardPipelineDraftReadingDocument = DRAFT.readingVerdict === 'readable'
      ? { ...DRAFT, draft: { ...DRAFT.draft, leftDialogs: [{ dialog: ARCHITECTURE_CHECK_ORIGIN, unsavedEdit }] } }
      : DRAFT;
    const { controls } = await renderEditMode('edit/hook/hook-2', leftDraft);
    const dialog = screen.getByRole('dialog', { name: 'Edit hook' });
    expect((within(dialog).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Architecture check, as left');
    await clickSettled(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-dialog-drop', dialog: ARCHITECTURE_CHECK_ORIGIN }]);
  });
});
