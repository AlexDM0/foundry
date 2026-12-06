/**
 * The Artifacts panel and the storage dialog in a happy-dom document: "Artifacts" opens the panel beside the pipeline in view and edit
 * mode; a name in an open row folds that step's Details open; the foot says where files are stored, and in edit mode "Change" opens the
 * dialog, which asks once on a board that has tickets and saves at once on one without, each as one edit of the draft.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardDocument }                 from '../../../../@types/board/BoardDocument.ts';
import { clickSettled, SENT_COMMAND_VERSION } from '../../../testing/FakeControls.ts';
import {
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineDraftReadingOf,
  recordReadsSettled,
  renderViewMode
} from '../../../testing/PipelineFixture.ts';
import { withArtifactsTicket } from '../../../testing/TicketArtifactsFixture.ts';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function panel(): HTMLElement {
  return screen.getByRole('complementary', { name: 'Artifacts' });
}

async function openPanel(): Promise<void> {
  await clickSettled(screen.getByRole('button', { name: 'Artifacts' }));
  await recordReadsSettled();
}

function boardWithoutTickets(): BoardDocument {
  const board = pipelineBoardStateOf('view-mode-with-draft');
  return { ...board, page: { ...board.page, tickets: [] } };
}

async function renderEditMode(board: BoardDocument) {
  return renderViewMode(board, 'edit', fakePipelineRecordClient(undefined, pipelineDraftReadingOf(board)));
}

describe('the Artifacts panel in view mode', () => {
  test('opens from the head, lists who delivers each file with the files forge keeps first, and says where they are stored', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode-with-draft'));
    expect(screen.queryByRole('complementary', { name: 'Artifacts' })).toBeNull();
    await openPanel();
    expect(within(panel()).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'With the ticket',
      'Delivered by Spec',
      'Delivered by Plan',
      'Delivered by Test criteria',
      'Delivered by Architecture check',
      'Delivered by Changelog note',
    ]);
    expect(within(panel()).getByText('Stored in: Files')).toBeDefined();
    expect(within(panel()).queryByRole('button', { name: 'Change' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Artifacts' }).getAttribute('aria-pressed')).toBe('true');
  });

  test('a name in an open row folds that step\'s Details open in the pipeline', async () => {
    await renderViewMode(pipelineBoardStateOf('view-mode-with-draft'));
    await openPanel();
    await clickSettled(within(panel()).getByRole('button', { name: 'spec.md' }));
    const details = within(panel()).getByRole('region', { name: 'spec.md' });
    expect(screen.queryByRole('region', { name: 'Details of Builder' })).toBeNull();
    await clickSettled(within(details).getByRole('button', { name: 'Builder' }));
    expect(screen.getByRole('region', { name: 'Details of Builder' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Details of Builder' }).getAttribute('aria-expanded')).toBe('true');
  });
});

describe('the storage dialog from edit mode', () => {
  test('on a board that has tickets, picking another storage asks once, and Store sends one edit of the draft', async () => {
    const { controls } = await renderEditMode(withArtifactsTicket(pipelineBoardStateOf('view-mode-with-draft')));
    await openPanel();
    await clickSettled(within(panel()).getByRole('button', { name: 'Change' }));
    await recordReadsSettled();
    const dialog = screen.getByRole('dialog', { name: 'Where tickets\' artifacts are stored' });
    expect(within(dialog).getByText('In use')).toBeDefined();
    expect((within(dialog).getByRole('radio', { name: 'Archive store' }) as HTMLInputElement).disabled).toBe(true);
    expect((within(dialog).getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    await clickSettled(within(dialog).getByRole('radio', { name: 'Team database' }));
    const question = within(dialog).getByRole('group', { name: 'Confirm the change of storage' });
    expect(question.textContent).toContain('Store new tickets\' artifacts in Team database?');
    await clickSettled(within(question).getByRole('button', { name: 'Keep Files' }));
    expect(within(dialog).queryByRole('group', { name: 'Confirm the change of storage' })).toBeNull();
    await clickSettled(within(dialog).getByRole('radio', { name: 'Team database' }));
    await clickSettled(within(dialog).getByRole('button', { name: 'Store in Team database' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: 4, edits: [{ kind: 'set-ticket-artifact-storage', adapterId: 'team-database' }],
    }]);
    expect(screen.queryByRole('dialog', { name: 'Where tickets\' artifacts are stored' })).toBeNull();
  });

  test('on a board without tickets, Save puts the picked storage in the draft at once', async () => {
    const { controls } = await renderEditMode(boardWithoutTickets());
    await openPanel();
    await clickSettled(within(panel()).getByRole('button', { name: 'Change' }));
    await recordReadsSettled();
    const dialog = screen.getByRole('dialog', { name: 'Where tickets\' artifacts are stored' });
    await clickSettled(within(dialog).getByRole('radio', { name: 'Team database' }));
    expect(within(dialog).queryByRole('group', { name: 'Confirm the change of storage' })).toBeNull();
    await clickSettled(within(dialog).getByRole('button', { name: 'Save' }));
    expect(controls.sent.map((command) => ('edits' in command ? command.edits : null))).toEqual([[{ kind: 'set-ticket-artifact-storage', adapterId: 'team-database' }]]);
  });
});
