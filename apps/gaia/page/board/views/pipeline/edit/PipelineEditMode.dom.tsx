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

import type { BoardDocument }             from '../../../../@types/board/BoardDocument.ts';
import type {
  BoardPipelineDraftDocument,
  BoardPipelineDraftReadingDocument,
  BoardPipelineDraftStandingDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { CommandOutcome }                from '../../../api/BoardCommandClient.ts';
import { clickSettled, SENT_COMMAND_VERSION } from '../../../testing/FakeControls.ts';
import {
  exampleRecordDefinition,
  fakePipelineRecordClient,
  pipelineBoardStateOf,
  pipelineDraftReadingOf,
  recordReadsSettled,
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
    artifactChanges: [],
    leftDialogs:     [],
    updateRequest:   null,
    artifactAgent:   null,
  };
}

/** The forge's answer to an edit that left `draft`. */
function editLeaving(draft: BoardPipelineDraftDocument): CommandOutcome {
  return { verdict: 'applied', outcome: 'done', result: { startedJobId: null, writtenVersionNumber: null, pipelineRecordResult: { kind: 'pipeline-edit', draft } }, };
}

/** `board` with its draft standing as `standing`, as the board's stream hands it after a change elsewhere. */
function withDraftStanding(board: BoardDocument, standing: BoardPipelineDraftStandingDocument): BoardDocument {
  return withPipelineFacts(board, { record: { ...board.pipeline.record, draft: standing } });
}

function standingOf(draft: BoardPipelineDraftDocument): BoardPipelineDraftStandingDocument {
  const { definition, changes, ...summary } = draft;
  return { readingVerdict: 'readable', draft: summary };
}

const REVIEW_OFF = exampleRecordDefinition({ reviewPhase: { ...exampleRecordDefinition().reviewPhase, enabled: false } });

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

  test('Ticket and Merge carry segmented controls, Review its switch, and Build only its gate step\'s', async () => {
    await renderEditMode(pipelineBoardStateOf('view-mode'));
    const ticketRoute = within(screen.getByRole('region', { name: 'Ticket' })).getByRole('group', { name: 'How a ticket starts' });
    expect(within(ticketRoute).getByRole('button', { name: 'Spec, then plan' }).getAttribute('aria-pressed')).toBe('true');
    const merge = within(screen.getByRole('region', { name: 'Merge' })).getByRole('group', { name: 'Who approves the merge' });
    expect(within(merge).getByRole('button', { name: 'You approve the code' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('switch', { name: 'Run the review phase' }).getAttribute('aria-checked')).toBe('true');
    expect(within(screen.getByRole('region', { name: 'Build' })).getAllByRole('switch').map((element) => element.getAttribute('aria-label'))).toEqual(['Run build gates']);
  });

  test('only the approvals and the gate steps that can be switched off have a switch; each row with a setting offers a pencil, only a hook a drag handle', async () => {
    await renderEditMode(pipelineBoardStateOf('view-mode'));
    expect(screen.getAllByRole('switch').map((element) => element.getAttribute('aria-label'))).toEqual([
      'Ask for approval of the spec', 'Ask for approval of the plan and test criteria', 'Run build gates', 'Run the review phase', 'Run review gates', 'Run merge gates',
    ]);
    expect(screen.getAllByRole('button', { name: /^Edit / }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Edit Spec',
      'Edit Approve the spec',
      'Edit Plan',
      'Edit Test criteria',
      'Edit Approve the plan and test criteria',
      'Edit Builder',
      'Edit Build gates',
      'Edit Architecture check',
      'Edit Post to #storefront',
      'Edit Review gates',
      'Edit Reviewer',
      'Edit Re-review',
      'Edit Approve the code',
      'Edit Staging smoke',
      'Edit Airlock merge',
      'Edit Changelog note',
    ]);
    expect(screen.getAllByRole('button', { name: /^Move / }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Move Test criteria', 'Move Architecture check', 'Move Post to #storefront', 'Move Staging smoke', 'Move Changelog note',
    ]);
  });

  test('an approval\'s pencil opens "Edit approval", whose Save sends the approval whole as one command and closes it once applied', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    controls.answerNextWith(editLeaving(draftAfterOneChange(exampleRecordDefinition())));
    await clickSettled(screen.getByRole('button', { name: 'Edit Approve the spec' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit approval' });
    await clickSettled(within(dialog).getByRole('switch', { name: 'Ask for this approval' }));
    await clickSettled(within(dialog).getByRole('button', { name: 'Save' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION,
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [
        {
          kind:                               'save-approval-step',
          stepKey:                            'approve-the-spec',
          name:                               'Approve the spec',
          mustSignOff:                        [{ kind: 'delivered-file', fileName: 'spec.md' }],
          alsoSee:                            [],
          showMe:                             'what-changed-since-signed-off',
          askedAgainAfterMergeThresholdLines: null,
        },
        { kind: 'set-step-switch', stepKey: 'approve-the-spec', enabled: false },
      ],
    }]);
    expect(screen.queryByRole('dialog', { name: 'Edit approval' })).toBeNull();
  });

  test('a step\'s pencil opens "Edit step", whose Save sends the step as one command and closes it once applied', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    controls.answerNextWith(editLeaving(draftAfterOneChange(exampleRecordDefinition())));
    await clickSettled(screen.getByRole('button', { name: 'Edit Builder' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit step' });
    expect(within(dialog).getByText('Build phase')).toBeDefined();
    await clickSettled(within(dialog).getByRole('button', { name: 'Save' }));
    expect(controls.sent).toEqual([{
      ...SENT_COMMAND_VERSION,
      kind:     'pipeline-edit',
      revision: 0,
      edits:    [{
        kind:                    'save-agent-step',
        stepKey:                 'builder',
        name:                    'Builder',
        model:                   'opus',
        effort:                  'high',
        thresholdLines:          null,
        context:                 exampleRecordDefinition().buildPhase.builder.context,
        delivers:                [],
        turnsUntilFirstDelivery: null,
        howThePlanIsMade:        null,
        boundTurns:              150,
        readsTheCode:            null,
      }],
    }]);
    expect(screen.queryByRole('dialog', { name: 'Edit step' })).toBeNull();
  });

  test('a refusal at the step\'s own row stands under its field, and one at another row stands at the step whole', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    await clickSettled(screen.getByRole('button', { name: 'Edit Builder' }));
    const stepDialog = (): HTMLElement => screen.getByRole('dialog', { name: 'Edit step' });
    const boundRefusal = 'Builder\'s bound must be a whole number of turns.';
    controls.answerNextWith({ verdict: 'refused', refusal: boundRefusal, draftRefusalPlace: { row: { kind: 'step', stepKey: 'builder' }, field: 'boundTurns' } });
    await clickSettled(within(stepDialog()).getByRole('button', { name: 'Save' }));
    expect(within(stepDialog()).getByText('Change the refused bound to save')).toBeDefined();
    expect(within(stepDialog()).getByRole('alert').textContent).toBe(boundRefusal);
    await clickSettled(within(stepDialog()).getByRole('button', { name: 'More turns' }));
    const hookRefusal = 'Architecture check\'s Context names "plan.md", which nothing delivers.';
    controls.answerNextWith({ verdict: 'refused', refusal: hookRefusal, draftRefusalPlace: { row: { kind: 'hook', hookId: 'hook-2' }, field: 'context' } });
    await clickSettled(within(stepDialog()).getByRole('button', { name: 'Save' }));
    expect(within(stepDialog()).getByRole('alert').className).toBe('board-pipeline-failure-box');
    expect(within(stepDialog()).getByRole('alert').textContent).toBe(hookRefusal);
    expect(within(stepDialog()).getByText('Change the step to save')).toBeDefined();
  });

  test('a step\'s name in an open row of the Artifacts panel opens "Edit step"', async () => {
    await renderEditMode(pipelineBoardStateOf('view-mode'));
    await clickSettled(screen.getByRole('button', { name: 'Artifacts' }));
    const panel = screen.getByRole('complementary', { name: 'Artifacts' });
    await clickSettled(within(panel).getByRole('button', { name: 'spec.md' }));
    await clickSettled(within(within(panel).getByRole('region', { name: 'spec.md' })).getByRole('button', { name: 'Plan' }));
    expect(within(screen.getByRole('dialog', { name: 'Edit step' })).getByText('Ticket phase, on the Spec, then plan route')).toBeDefined();
  });

  test('an approval\'s name in an open row of the Artifacts panel opens "Edit approval"', async () => {
    await renderEditMode(pipelineBoardStateOf('view-mode'));
    await clickSettled(screen.getByRole('button', { name: 'Artifacts' }));
    const panel = screen.getByRole('complementary', { name: 'Artifacts' });
    await clickSettled(within(panel).getByRole('button', { name: 'spec.md' }));
    await clickSettled(within(within(panel).getByRole('region', { name: 'spec.md' })).getByRole('button', { name: 'Approve the spec' }));
    expect(within(screen.getByRole('dialog', { name: 'Edit approval' })).getByText('Ticket phase, after the spec')).toBeDefined();
  });

  test('"Update pipeline" refused at an approval offers "Edit approval" in the box under its row', async () => {
    const board = pipelineBoardStateOf('view-mode-with-draft');
    const { controls } = await renderEditMode(board);
    const refusal = 'Approve the spec signs off nothing.';
    controls.answerNextWith({ verdict: 'refused', refusal, draftRefusalPlace: { row: { kind: 'step', stepKey: 'approve-the-spec' }, field: 'mustSignOff' } });
    await clickSettled(footerButton('Update pipeline'));
    const item = document.querySelector('[data-row-key="approve-the-spec"]');
    if (!(item instanceof HTMLElement)) throw new Error('Approve the spec is drawn.');
    expect(within(item).getByRole('status').textContent).toContain(refusal);
    await clickSettled(within(item).getByRole('button', { name: 'Edit approval' }));
    expect(screen.getByRole('dialog', { name: 'Edit approval' })).toBeDefined();
  });

  test('"Update pipeline" whose board artifacts wait for the main line keeps edit mode, says so and holds the button', async () => {
    const board = pipelineBoardStateOf('view-mode-with-draft');
    const { controls, showBoard } = await renderEditMode(board);
    window.location.hash = '#forge/example-tracker/pipeline/edit';
    const waitingDraft: BoardPipelineDraftDocument = {
      ...draftAfterOneChange(exampleRecordDefinition()),
      revision:      5,
      changeCount:   4,
      updateRequest: {
        through: 'api', state: 'waiting', reason: null, blockingFiles: [], gitFailure: null,
      },
    };
    const waitingUpdate = { kind: 'pipeline-update', draft: waitingDraft } as const;
    controls.answerNextWith({ verdict: 'applied', outcome: 'done', result: { startedJobId: null, writtenVersionNumber: null, pipelineRecordResult: waitingUpdate } });
    await clickSettled(footerButton('Update pipeline'));
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline/edit');
    expect(within(footer()).getByText('The update is on its way: the main line commits the board artifacts first.')).toBeDefined();
    expect(footerButton('Update pipeline').disabled).toBe(true);
    expect(screen.queryAllByRole('switch')).toEqual([]);
    const { appliedVersion } = board.pipeline.record;
    if (appliedVersion.readingVerdict !== 'readable') throw new Error('The board has an applied version.');
    await showBoard(withPipelineFacts(board, {
      record: {
        ...board.pipeline.record,
        appliedVersion: { readingVerdict: 'readable', version: { ...appliedVersion.version, versionNumber: 4 } },
        draft:          { readingVerdict: 'absent' },
      },
    }));
    expect(window.location.hash).toBe('#forge/example-tracker/pipeline');
  });

  test('an approval\'s switch sends one edit at revision 0, and the row shows Off once the forge left the draft so', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('view-mode'));
    const base = exampleRecordDefinition();
    const specApprovalOff = exampleRecordDefinition({ ticketPhase: { ...base.ticketPhase, specApproval: { ...base.ticketPhase.specApproval, enabled: false } } });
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
    expect(ticket.querySelector('[data-row-key="approve-the-spec"]')?.textContent).toBe('Run by UserApprove the specOff');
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
    expect(within(merge).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Dormant · after Approve the code · 1 hook keptShow the kept hook', 'Run by HephaestusAirlock mergeDetails', 'Done on main',
    ]);
    expect([footerButton('Discard changes').disabled, footerButton('Update pipeline').disabled]).toEqual([false, false]);
  });

  test('a new board\'s version 1 opens as a draft from version 1, on one ticket and the Airlock alone', async () => {
    await renderEditMode(pipelineBoardStateOf('edit-mode-new-board'));
    expect(screen.getByText('Draft · from version 1')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Single ticket' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByRole('switch').map((element) => element.getAttribute('aria-label'))).toEqual([
      'Ask for approval of the ticket', 'Run build gates', 'Run the review phase', 'Run review gates', 'Run merge gates',
    ]);
  });
});

describe('a draft changed elsewhere', () => {
  test('once the board says the draft is gone, edit mode drops the draft an edit left and shows the applied version\'s copy', async () => {
    const board = pipelineBoardStateOf('view-mode');
    const { controls, showBoard } = await renderEditMode(board);
    controls.answerNextWith(editLeaving(draftAfterOneChange(REVIEW_OFF)));
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    await showBoard(withDraftStanding(board, standingOf(draftAfterOneChange(REVIEW_OFF))));
    expect(screen.getByRole('switch', { name: 'Run the review phase' }).getAttribute('aria-checked')).toBe('false');
    await showBoard(withDraftStanding(board, { readingVerdict: 'absent' }));
    expect(screen.getByRole('switch', { name: 'Run the review phase' }).getAttribute('aria-checked')).toBe('true');
    expect(within(footer()).getByText('Nothing changed yet')).toBeDefined();
    expect([footerButton('Discard changes').disabled, footerButton('Update pipeline').disabled]).toEqual([true, true]);
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    expect(controls.sent.map((command) => ('revision' in command ? command.revision : null))).toEqual([0, 0]);
  });

  test('a draft discarded and opened again at a lower revision is read again, and the next edit names its revision', async () => {
    const board = pipelineBoardStateOf('view-mode');
    let storedDraft: BoardPipelineDraftReadingDocument = { readingVerdict: 'absent' };
    const client = { ...fakePipelineRecordClient(), readDraft: () => Promise.resolve({ verdict: 'read', reading: storedDraft } as const) };
    const { controls, showBoard } = await renderViewMode(board, 'edit', client);
    const secondDraft = { ...draftAfterOneChange(REVIEW_OFF), revision: 2, changeCount: 2 };
    controls.answerNextWith(editLeaving(draftAfterOneChange(REVIEW_OFF)));
    controls.answerNextWith(editLeaving(secondDraft));
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    await clickSettled(screen.getByRole('button', { name: 'Airlock only' }));
    await showBoard(withDraftStanding(board, standingOf(secondDraft)));
    const reopened = draftAfterOneChange(exampleRecordDefinition());
    storedDraft = { readingVerdict: 'readable', draft: reopened };
    await showBoard(withDraftStanding(board, standingOf(reopened)));
    await recordReadsSettled();
    expect(screen.getByRole('switch', { name: 'Run the review phase' }).getAttribute('aria-checked')).toBe('true');
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    expect(controls.sent.map((command) => ('revision' in command ? command.revision : null))).toEqual([0, 1, 1]);
  });

  test('a refused edit drops the draft it left, so the board\'s draft is shown again', async () => {
    const board = pipelineBoardStateOf('view-mode');
    const { controls } = await renderEditMode(board);
    controls.answerNextWith(editLeaving(draftAfterOneChange(REVIEW_OFF)));
    controls.answerNextWith({ verdict: 'refused', refusal: 'The pipeline\'s draft was changed since it was read. Nothing was written.' });
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    await clickSettled(screen.getByRole('switch', { name: 'Run the review phase' }));
    expect(screen.getByRole('switch', { name: 'Run the review phase' }).getAttribute('aria-checked')).toBe('true');
    expect(within(footer()).getByRole('status').textContent).toBe('Not changed: The pipeline\'s draft was changed since it was read. Nothing was written.');
  });

  test('a draft that cannot be read says why alone, and says it is reading nothing', async () => {
    const client = { ...fakePipelineRecordClient(), readDraft: () => Promise.resolve({ verdict: 'unreadable' } as const) };
    await renderViewMode(pipelineBoardStateOf('edit-mode-review-off'), 'edit', client);
    expect(screen.getByText('Gaia cannot read the draft. Reload the page to read it again.')).toBeDefined();
    expect(screen.queryByText('Reading the draft…')).toBeNull();
    expect([footerButton('Discard changes').disabled, footerButton('Update pipeline').disabled]).toEqual([true, true]);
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

  test('the footer says the refusal of the last command sent: an applied edit clears an update\'s, and a refused edit replaces it', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION);
    controls.answerNextWith({ verdict: 'refused', refusal: 'The draft was made from pipeline version 2, but version 3 is applied now. Nothing was written.' });
    await clickSettled(footerButton('Update pipeline'));
    await clickSettled(screen.getByRole('button', { name: 'You approve the code' }));
    expect(within(footer()).queryByRole('status')).toBeNull();
    controls.answerNextWith({ verdict: 'refused', refusal: 'The pipeline\'s draft was changed since it was read. Nothing was written.' });
    await clickSettled(screen.getByRole('button', { name: 'You approve the code' }));
    expect(within(footer()).getByRole('status').textContent).toBe('Not changed: The pipeline\'s draft was changed since it was read. Nothing was written.');
  });

  test('Update pipeline waits while an edit is on its way, and no edit is sent while an update is', async () => {
    const { controls } = await renderEditMode(pipelineBoardStateOf('edit-mode-review-off'), REVIEW_OFF_DRAFT_DEFINITION);
    controls.holdCommands();
    await clickSettled(screen.getByRole('button', { name: 'You approve the code' }));
    expect(footerButton('Update pipeline').disabled).toBe(true);
    await controls.releaseCommands();
    expect(footerButton('Update pipeline').disabled).toBe(false);
    controls.holdCommands();
    await clickSettled(footerButton('Update pipeline'));
    await clickSettled(screen.getByRole('button', { name: 'You approve the code' }));
    expect(controls.sent.map((command) => command.kind)).toEqual(['pipeline-edit', 'pipeline-update']);
    await controls.releaseCommands();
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
