/**
 * "Edit step"'s row "Instructions" in edit mode: the source of each step's instructions, "Copy and change" and "Back to forge's default"
 * as edits of the draft, "Open" leaving the dialog with its unsaved values, the dialog opened again as it was left and dropped once
 * closed, and the names the instructions do or do not name beside Delivers.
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

import type { BoardPipelineDraftReadingDocument }       from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { BoardDocumentRoute, type BoardDocumentTarget } from '../../../../shared/routing/BoardDocumentRoute.ts';
import { clickSettled, SENT_COMMAND_VERSION }           from '../../../../testing/FakeControls.ts';
import {
  exampleRecordDefinition,
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineDraftReadingOf,
  recordReadsSettled,
  renderViewMode
} from '../../../../testing/PipelineFixture.ts';
import { StepDialogModel } from './StepDialogModel.ts';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const BOARD = pipelineBoardStateOf('view-mode-with-draft');

const DRAFT = pipelineDraftReadingOf(BOARD);

const REVISION = DRAFT.readingVerdict === 'readable' ? DRAFT.draft.revision : 0;

function renderEditMode(item = 'edit', draft: BoardPipelineDraftReadingDocument = DRAFT) {
  return renderViewMode(BOARD, item, fakePipelineRecordClient(undefined, draft));
}

async function openStep(name: string): Promise<HTMLElement> {
  await clickSettled(screen.getByRole('button', { name: `Edit ${name}` }));
  await recordReadsSettled();
  return screen.getByRole('dialog', { name: 'Edit step' });
}

function editorHashOf(document: BoardDocumentTarget, stepKey: 'plan' | 'builder'): string {
  const route = BoardDocumentRoute.editorRouteOf({
    document, mode: 'edit', origin: { kind: 'step', stepKey }, comparesTheDefaults: false, earlierCommit: null,
  });
  return `#forge/example-tracker/${route.tab}/${route.item ?? ''}`;
}

describe('the row "Instructions" of an agent step', () => {
  test('a step on forge\'s default offers "Copy and change", which copies it in the draft, leaves the dialog and opens the copy', async () => {
    const { controls } = await renderEditMode();
    const dialog = await openStep('Plan');
    expect(within(dialog).getByText('Plan instructions')).toBeDefined();
    expect(within(dialog).getByText('Forge\'s default')).toBeDefined();
    await clickSettled(within(dialog).getByRole('button', { name: 'Copy and change the plan instructions' }));
    await recordReadsSettled();
    expect(controls.sent).toEqual([
      {
        ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: REVISION, edits: [{ kind: 'copy-instructions', agentStep: 'plan' }]
      },
      {
        ...SENT_COMMAND_VERSION,
        kind:        'pipeline-dialog-leave',
        dialog:      { kind: 'row', row: { kind: 'step', stepKey: 'plan' } },
        unsavedEdit: StepDialogModel.editOf('plan', StepDialogModel.formOf('plan', exampleRecordDefinition())),
      },
    ]);
    expect(window.location.hash).toBe(editorHashOf({ kind: 'instructions-copy', agentStep: 'plan' }, 'plan'));
  });

  test('"Open" leaves the dialog with its unsaved values and opens forge\'s default read only', async () => {
    const { controls } = await renderEditMode();
    const dialog = await openStep('Plan');
    await clickSettled(within(dialog).getByRole('button', { name: 'Open plan instructions' }));
    await recordReadsSettled();
    expect(controls.sent.map((command) => command.kind)).toEqual(['pipeline-dialog-leave']);
    expect(window.location.hash).toBe(editorHashOf({ kind: 'forge-default', agentStep: 'plan' }, 'plan'));
  });

  test('a step with the board\'s copy reads "Your copy" and "Back to forge\'s default" takes the copy out of the draft', async () => {
    const { controls } = await renderEditMode();
    const dialog = await openStep('Builder');
    expect(within(dialog).getByText('Your copy')).toBeDefined();
    await clickSettled(within(dialog).getByRole('button', { name: 'Back to forge\'s default builder instructions' }));
    expect(controls.sent).toEqual([
      {
        ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: REVISION, edits: [{ kind: 'return-instructions-to-default', agentStep: 'builder' }]
      },
    ]);
    expect(screen.getByRole('dialog', { name: 'Edit step' })).toBeDefined();
  });

  test('Delivers names the files the instructions name and it lacks, and "Add it" adds the row', async () => {
    await renderEditMode();
    const dialog = await openStep('Plan');
    expect(within(dialog).getByText(/The instructions also name/u).textContent).toContain('risks.md');
    await clickSettled(within(dialog).getByRole('button', { name: /Add it/u }));
    expect(within(dialog).queryByText(/The instructions also name/u)).toBeNull();
    expect(within(dialog).getAllByRole('textbox', { name: 'File name' }).map((field) => (field as HTMLInputElement).value)).toContain('risks.md');
  });

  test('Delivers says which listed file the instructions do not name', async () => {
    await renderEditMode();
    const dialog = await openStep('Plan');
    expect(within(dialog).queryByText(/The instructions do not name/u)).toBeNull();
    const fileName = within(dialog).getAllByRole('textbox', { name: 'File name' })[0] as HTMLInputElement;
    await act(async () => {
      fireEvent.change(fileName, { target: { value: 'summary.md' } });
      await Promise.resolve();
    });
    expect(within(dialog).getByText(/The instructions do not name/u).textContent).toContain('summary.md');
  });
});

describe('a dialog left for the editor', () => {
  test('the route back opens the dialog as it was left, and closing it drops it from the draft', async () => {
    const left = { ...StepDialogModel.editOf('plan', StepDialogModel.formOf('plan', exampleRecordDefinition())), name: 'Plan, as left' };
    const leftDraft: BoardPipelineDraftReadingDocument = DRAFT.readingVerdict === 'readable'
      ? { ...DRAFT, draft: { ...DRAFT.draft, leftDialogs: [{ dialog: { kind: 'row', row: { kind: 'step', stepKey: 'plan' } }, unsavedEdit: left }] } }
      : DRAFT;
    const { controls } = await renderEditMode('edit/step/plan', leftDraft);
    const dialog = screen.getByRole('dialog', { name: 'Edit step' });
    expect((within(dialog).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Plan, as left');
    await clickSettled(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-dialog-drop', dialog: { kind: 'row', row: { kind: 'step', stepKey: 'plan' } } }]);
  });
});
