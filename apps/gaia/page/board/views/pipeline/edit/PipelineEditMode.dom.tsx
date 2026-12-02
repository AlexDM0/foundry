/**
 * Edit mode in a happy-dom document: it opens on a copy of the applied version until the first change opens the draft, each phase
 * setting and approval switch sends one edit and shows the row as the forge left it, the draft is read back from the store, and the
 * footer's "Discard changes" and "Update pipeline" act only while the draft differs, as the specification says.
 */
import { cleanup, screen, within } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardDocument }                                                     from '../../../../@types/board/BoardDocument.ts';
import type { BoardPipelineDraftDocument, BoardPipelineRecordDefinitionDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { clickSettled, SENT_COMMAND_VERSION }                                     from '../../../testing/FakeControls.ts';
import {
  exampleRecordDefinition,
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineDraftReadingOf,
  type RenderedViewMode,
  renderViewMode,
  REVIEW_OFF_DRAFT_DEFINITION,
  withPipelineFacts
} from '../../../testing/PipelineFixture.ts';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function footer(): HTMLElement {
  return screen.getByRole('region', { name: 'The draft' });
}

function footerButton(name: string): HTMLButtonElement {
  return within(footer()).getByRole('button', { name }) as HTMLButtonElement;
}

/** Edit mode of `board`, its draft read from the store as `draftDefinition` holds it. */
function renderEditMode(board: BoardDocument, draftDefinition: BoardPipelineRecordDefinitionDocument = exampleRecordDefinition()): Promise<RenderedViewMode> {
  return renderViewMode(board, 'edit', fakePipelineRecordClient(undefined, pipelineDraftReadingOf(board, draftDefinition)));
}

/** The draft the forge leaves after one change: `definition`, from version 3, at revision 1. */
function draftAfterOneChange(definition: BoardPipelineRecordDefinitionDocument): BoardPipelineDraftDocument {
  return {
    purpose:           'edit',
    baseVersionNumber: 3,
    revision:          1,
    changeCount:       1,
    differs:           true,
    definition,
    changes:           [{
      changeNumber: 1, by: 'user', through: 'api', editKinds: ['set-step-switch'], rows: [], at: '2026-11-12T09:31:00+00:00',
    }],
  };
}

describe('edit mode', () => {
  test('it opens on a copy of the applied version, reads no draft, and says nothing changed yet', async () => {
    const { client } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    expect(screen.getByRole('region', { name: 'Editing the pipeline' }).getAttribute('data-screen')).toBe('edit');
    expect(screen.getByRole('heading', { level: 2, name: 'Your pipeline' })).toBeDefined();
    expect(screen.getByText('Draft · from version 3')).toBeDefined();
    expect(within(footer()).getByText('Nothing changed yet')).toBeDefined();
    expect([footerButton('Discard changes').disabled, footerButton('Update pipeline').disabled]).toEqual([true, true]);
    expect(within(footer()).getByRole('button', { name: 'More for this pipeline' })).toBeDefined();
    expect(client.draftReadCount()).toBe(0);
  });

  test('Ticket and Merge carry segmented controls, Review its switch, and Build none', async () => {
    await renderEditMode(pipelineBoardStateOf('view-mode'));
    const ticketRoute = within(screen.getByRole('region', { name: 'Ticket' })).getByRole('group', { name: 'How a ticket starts' });
    expect(within(ticketRoute).getByRole('button', { name: 'Spec, then plan' }).getAttribute('aria-pressed')).toBe('true');
    const merge = within(screen.getByRole('region', { name: 'Merge' })).getByRole('group', { name: 'Who approves the merge' });
    expect(within(merge).getByRole('button', { name: 'You approve the code' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('switch', { name: 'Run the review phase' }).getAttribute('aria-checked')).toBe('true');
    expect(within(screen.getByRole('region', { name: 'Build' })).queryAllByRole('switch')).toEqual([]);
  });

  test('only the approvals that can be switched off have a switch; no row offers a pencil, a drag handle or a hook', async () => {
    await renderEditMode(pipelineBoardStateOf('view-mode'));
    expect(screen.getAllByRole('switch').map((element) => element.getAttribute('aria-label'))).toEqual([
      'Ask for approval of the spec', 'Ask for approval of the plan and test criteria', 'Run the review phase',
    ]);
    expect(screen.queryByRole('button', { name: /^(Edit|Move|Add a hook)/ })).toBeNull();
  });

  test('an approval\'s switch sends one edit at revision 0, and the row shows Off once the forge left the draft so', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    const base = exampleRecordDefinition();
    const specApprovalOff = exampleRecordDefinition({ ticketPhase: { ...base.ticketPhase, specApproval: { name: 'Approve the spec', enabled: false } } });
    controls.answerNextWith({
      verdict: 'applied',
      outcome: 'done',
      result:  { startedJobId: null, writtenVersionNumber: null, pipelineRecordResult: { kind: 'pipeline-edit', draft: draftAfterOneChange(specApprovalOff) } },
    });
    await clickSettled(screen.getByRole('switch', { name: 'Ask for approval of the spec' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: 0, edits: [{ kind: 'set-step-switch', stepKey: 'approve-the-spec', enabled: false }],
    }]);
    expect(screen.getByRole('switch', { name: 'Ask for approval of the spec' }).getAttribute('aria-checked')).toBe('false');
    const ticket = screen.getByRole('region', { name: 'Ticket' });
    expect(within(ticket).getAllByRole('listitem')[1]?.textContent).toBe('Run by UserApprove the specOff');
    expect(screen.queryByRole('button', { name: 'Details of Approve the spec' })).toBeNull();
    expect([footerButton('Discard changes').disabled, footerButton('Update pipeline').disabled]).toEqual([false, false]);
    expect(within(footer()).queryByText('Nothing changed yet')).toBeNull();
  });

  test('the next change names the revision the last one left', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    controls.answerNextWith({
      verdict: 'applied',
      outcome: 'done',
      result:  { startedJobId: null, writtenVersionNumber: null, pipelineRecordResult: { kind: 'pipeline-edit', draft: draftAfterOneChange(exampleRecordDefinition()) } },
    });
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    expect(controls.sent.map((command) => ('revision' in command ? command.revision : null))).toEqual([0, 1]);
  });

  test('each phase setting sends its one edit, and choosing the setting in place sends nothing', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    await clickSettled(screen.getByRole('button', { name: 'Spec, then plan' }));
    await clickSettled(screen.getByRole('button', { name: 'Single ticket' }));
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    await clickSettled(screen.getByRole('button', { name: 'Airlock only' }));
    expect(controls.sent.map((command) => ('edits' in command ? command.edits : null))).toEqual([
      [{ kind: 'set-ticket-route', route: 'single-ticket' }],
      [{ kind: 'set-review-phase', enabled: false }],
      [{ kind: 'set-code-approver', codeApprover: 'airlock-only' }],
    ]);
  });

  test('a draft with changes is read back from the store, as after a reload, and shows them', async () => {
    const { client } = await renderEditMode(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION);
    expect(client.draftReadCount()).toBe(1);
    const review = screen.getByRole('region', { name: 'Review' });
    expect(review.textContent).toBe('ReviewOff');
    expect(within(review).getByRole('switch', { name: 'Run the review phase' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('button', { name: 'Airlock only' }).getAttribute('aria-pressed')).toBe('true');
    const merge = screen.getByRole('region', { name: 'Merge' });
    expect(within(merge).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Run by HephaestusAirlock mergeDetails', 'Done on main']);
    expect([footerButton('Discard changes').disabled, footerButton('Update pipeline').disabled]).toEqual([false, false]);
  });

  test('a new board\'s version 1 opens as a draft from version 1, on one ticket and the Airlock alone', async () => {
    await renderEditMode(pipelineBoardStateOf('edit-mode-new-board'));
    expect(screen.getByText('Draft · from version 1')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Single ticket' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('switch').map((element) => element.getAttribute('aria-label'))).toEqual(['Ask for approval of the ticket', 'Run the review phase']);
  });
});

describe('the footer', () => {
  test('Discard changes asks in place how many changes go, and Keep editing restores the footer', async () => {
    await renderEditMode(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION);
    await clickSettled(footerButton('Discard changes'));
    const question = within(footer()).getByRole('alertdialog', { name: 'Discard 3 changes?' });
    expect(document.activeElement).toBe(within(question).getByRole('button', { name: 'Keep editing' }));
    expect(within(footer()).queryByRole('button', { name: 'Update pipeline' })).toBeNull();
    await clickSettled(within(question).getByRole('button', { name: 'Keep editing' }));
    expect(within(footer()).queryByRole('alertdialog')).toBeNull();
    expect(footerButton('Update pipeline').disabled).toBe(false);
  });

  test('Discard drops the whole draft and returns to view mode', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION);
    await clickSettled(footerButton('Discard changes'));
    await clickSettled(within(footer()).getByRole('button', { name: 'Discard' }));
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-discard' }]);
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline');
  });

  test('Update pipeline applies the draft and returns to view mode, disabled while the update is on its way', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION);
    controls.holdCommands();
    await clickSettled(footerButton('Update pipeline'));
    expect(footerButton('Update pipeline').disabled).toBe(true);
    expect(controls.sent).toEqual([{ ...SENT_COMMAND_VERSION, kind: 'pipeline-update' }]);
    await controls.releaseCommands();
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline');
  });

  test('a refused update says so before the footer\'s buttons, in the forge\'s words, and nothing leaves edit mode', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION);
    const refusal = 'The draft was made from pipeline version 2, but version 3 is applied now. Nothing was written.';
    controls.answerNextWith({ verdict: 'refused', refusal });
    await clickSettled(footerButton('Update pipeline'));
    expect(within(footer()).getByRole('status').textContent).toBe(`Not updated: ${refusal}`);
    expect(window.location.hash).not.toBe('#forge/example-tracker/pipeline');
    expect(footerButton('Update pipeline').disabled).toBe(false);
  });

  test('a refused change says so in the forge\'s words, and the row keeps its state', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    controls.answerNextWith({ verdict: 'refused', refusal: 'The pipeline\'s draft was changed since it was read. Nothing was written.' });
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    expect(within(footer()).getByRole('status').textContent).toBe('Not changed: The pipeline\'s draft was changed since it was read. Nothing was written.');
    expect(screen.getByRole('switch', { name: 'Run the review phase' }).getAttribute('aria-checked')).toBe('true');
  });

  test('More for this pipeline opens an earlier version from edit mode, and the draft stays', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION);
    await clickSettled(footerButton('More for this pipeline'));
    await clickSettled(screen.getByRole('button', { name: /^Version 2/ }));
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/version/2');
    expect(controls.sent).toEqual([]);
  });

  test('a stored draft that cannot be read says why, offers no setting, and can only be discarded whole', async () => {
    const board = pipelineBoardStateOf('view-mode');
    const malformedDraft = { readingVerdict: 'malformed', reason: 'pipeline-draft.json: revision is missing' } as const;
    const unreadable = withPipelineFacts(board, { record: { ...board.pipeline.record, draft: malformedDraft } });
    await renderEditMode(unreadable);
    expect(screen.getByText('The draft cannot be read: pipeline-draft.json: revision is missing. Discard it to change the pipeline again.')).toBeDefined();
    expect(screen.queryAllByRole('switch')).toEqual([]);
    expect([footerButton('Discard changes').disabled, footerButton('Update pipeline').disabled]).toEqual([false, true]);
    await clickSettled(footerButton('Discard changes'));
    expect(within(footer()).getByRole('alertdialog', { name: 'Discard the draft?' })).toBeDefined();
  });
});
