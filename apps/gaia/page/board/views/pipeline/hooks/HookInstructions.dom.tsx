/**
 * A placed agent hook's own instructions in its dialog, in edit mode: "Open" or "Write" leaves the dialog with its unsaved values and
 * opens them in the editor; the dialog opens again as it was left and is dropped once closed; Delivers says what the instructions name.
 * "Write" from an unsaved "Add a hook" leaves it under the id the forge reserves; the way back, or "Add a hook" pressed there again, opens it
 * as it was left.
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

import type { BoardPipelineDraftDocument, BoardPipelineDraftReadingDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { BoardDocumentRoute }                                                 from '../../../shared/routing/BoardDocumentRoute.ts';
import { ARCHITECTURE_CHECK_HOOK }                                            from '../../../testing/ExampleHooksFixture.ts';
import { clickSettled, SENT_COMMAND_VERSION }                                 from '../../../testing/FakeControls.ts';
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

describe('"Write" from an unsaved "Add a hook"', () => {
  const ADD_A_HOOK_ORIGIN = { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-9' } as const;

  function draftWithTheLeftAddAHook(unsavedEdit: Readonly<Record<string, unknown>>): BoardPipelineDraftDocument | null {
    return DRAFT.readingVerdict === 'readable' ? { ...DRAFT.draft, leftDialogs: [{ dialog: ADD_A_HOOK_ORIGIN, unsavedEdit }] } : null;
  }

  test('leaves the dialog with the hook it would add and opens the instructions under the id the forge reserved', async () => {
    const { controls } = await renderEditMode();
    await clickSettled(screen.getByRole('button', { name: 'Add a hook after the build' }));
    const dialog = screen.getByRole('dialog', { name: 'Add a hook' });
    await act(async () => {
      fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'Security check' } });
      await Promise.resolve();
    });
    expect(within(dialog).getByText('No instructions yet')).toBeDefined();
    const leftDraft = draftWithTheLeftAddAHook({ kind: 'add-hook', hookPoint: 'after-the-build' });
    if (leftDraft !== null) {
      const pipelineRecordResult = { kind: 'pipeline-dialog-leave', draft: leftDraft } as const;
      controls.answerNextWith({ verdict: 'applied', outcome: 'done', result: { startedJobId: null, writtenVersionNumber: null, pipelineRecordResult } });
    }
    await clickSettled(within(dialog).getByRole('button', { name: 'Write security check instructions' }));
    await recordReadsSettled();
    expect(controls.sent[0]).toMatchObject({
      ...SENT_COMMAND_VERSION,
      kind:        'pipeline-dialog-leave',
      dialog:      { kind: 'add-a-hook', hookPoint: 'after-the-build', reservedHookId: null },
      unsavedEdit: { kind: 'add-hook', hookPoint: 'after-the-build', hook: { name: 'Security check', workDoneBy: 'agent' } },
    });
    const route = BoardDocumentRoute.editorRouteOf({
      document: { kind: 'hook-instructions', hookId: 'hook-9' }, mode: 'edit', origin: { kind: 'hook', hookId: 'hook-9' }, comparesTheDefaults: false, earlierCommit: null,
    });
    expect(window.location.hash).toBe(`#forge/example-tracker/${route.tab}/${route.item ?? ''}`);
  });

  test('the route back opens "Add a hook" at its hook point as it was left, and its primary adds the hook under the reserved id', async () => {
    const { hookId: _hookId, ...fields } = ARCHITECTURE_CHECK_HOOK;
    const leftDraft = draftWithTheLeftAddAHook({ kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...fields, name: 'Security check', delivers: [] } });
    const { controls } = await renderEditMode('edit/hook/hook-9', leftDraft === null ? DRAFT : { readingVerdict: 'readable', draft: leftDraft });
    const dialog = screen.getByRole('dialog', { name: 'Add a hook' });
    expect((within(dialog).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Security check');
    expect(within(dialog).getByText('forge/agents/hook-9.md')).toBeDefined();
    await clickSettled(within(dialog).getByRole('button', { name: 'Add hook' }));
    expect(controls.sent[0]).toMatchObject({
      ...SENT_COMMAND_VERSION,
      kind:  'pipeline-edit',
      edits: [{
        kind: 'add-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-9', hook: { name: 'Security check' }
      }],
    });
  });

  test('"Add a hook" opened again at the hook point where one was left is that one, and adds the hook under its reserved id', async () => {
    const { hookId: _hookId, ...fields } = ARCHITECTURE_CHECK_HOOK;
    const leftDraft = draftWithTheLeftAddAHook({ kind: 'add-hook', hookPoint: 'after-the-build', hook: { ...fields, name: 'Security check', delivers: [] } });
    const { controls } = await renderEditMode('edit', leftDraft === null ? DRAFT : { readingVerdict: 'readable', draft: leftDraft });
    await clickSettled(screen.getByRole('button', { name: 'Add a hook after the build' }));
    const dialog = screen.getByRole('dialog', { name: 'Add a hook' });
    expect((within(dialog).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Security check');
    expect(within(dialog).getByText('forge/agents/hook-9.md')).toBeDefined();
    await clickSettled(within(dialog).getByRole('button', { name: 'Add hook' }));
    expect(controls.sent[0]).toMatchObject({ kind: 'pipeline-edit', edits: [{ kind: 'add-hook', hookPoint: 'after-the-build', reservedHookId: 'hook-9' }] });
  });

  test('closing "Add a hook" that was left drops it from the draft', async () => {
    const { hookId: _hookId, ...fields } = ARCHITECTURE_CHECK_HOOK;
    const leftDraft = draftWithTheLeftAddAHook({ kind: 'add-hook', hookPoint: 'after-the-build', hook: fields });
    const { controls } = await renderEditMode('edit/hook/hook-9', leftDraft === null ? DRAFT : { readingVerdict: 'readable', draft: leftDraft });
    await clickSettled(within(screen.getByRole('dialog', { name: 'Add a hook' })).getByRole('button', { name: 'Cancel' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-dialog-drop', dialog: ADD_A_HOOK_ORIGIN }]);
  });
});
