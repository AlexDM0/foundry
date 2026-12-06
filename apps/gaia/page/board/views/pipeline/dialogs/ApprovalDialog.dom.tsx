/**
 * An approval's dialog in a happy-dom document: each control of "Edit approval" does what the specification's table says, a file picked
 * from the other list moves, the last file to sign off cannot go, Approve the code keeps its fixed rows and its threshold, and a refusal of
 * the forge is drawn under the list it names.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardApprovalStepKeyDocument, BoardPipelineDraftEditDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { clickSettled }                                                      from '../../../testing/FakeControls.ts';
import { exampleRecordDefinition }                                           from '../../../testing/PipelineFixture.ts';
import { ApprovalDialog, type ApprovalEditAnswer }                           from './ApprovalDialog.tsx';

afterEach(cleanup);

function renderApprovalDialog(stepKey: BoardApprovalStepKeyDocument, answer: ApprovalEditAnswer = { verdict: 'applied' }) {
  const sent: (readonly BoardPipelineDraftEditDocument[])[] = [];
  let closings = 0;
  render(
    <ApprovalDialog
      stepKey={stepKey}
      definition={exampleRecordDefinition()}
      onSend={(edits) => {
        sent.push(edits);
        return Promise.resolve(answer);
      }}
      onClose={() => {
        closings += 1;
      }}
    />,
  );
  return { sent, closings: () => closings };
}

function dialog(): HTMLElement {
  return screen.getByRole('dialog', { name: 'Edit approval' });
}

function list(name: string): HTMLElement {
  return within(dialog()).getByRole('group', { name });
}

function save(): HTMLButtonElement {
  return within(dialog()).getByRole('button', { name: 'Save' }) as HTMLButtonElement;
}

function openMenuOf(listName: string): HTMLElement {
  fireEvent.click(within(list(listName)).getByRole('button', { name: 'Choose an artifact' }));
  return within(list(listName)).getByRole('group', { name: 'Delivered before this step' });
}

describe('an approval\'s dialog', () => {
  test('opens on the approval\'s switch, name, who does the work, both lists and "Show me"', () => {
    renderApprovalDialog('approve-the-plan-and-test-criteria');
    expect(within(dialog()).getByText('Ticket phase, after the plan')).toBeDefined();
    expect(within(dialog()).getByRole('switch', { name: 'Ask for this approval' }).getAttribute('aria-checked')).toBe('true');
    expect((within(dialog()).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Approve the plan and test criteria');
    expect(within(list('You must sign off')).getByText('Delivered by Plan · any number')).toBeDefined();
    expect(within(list('You also see')).getByText('notes-*.md')).toBeDefined();
    const showMe = within(dialog()).getByRole('radiogroup', { name: 'Show me' });
    expect(within(showMe).getByRole('radio', { name: 'What changed since the version you signed off' })).toHaveProperty('checked', true);
    expect(save().disabled).toBe(false);
  });

  test('picking a file of the other list moves it, and Save sends the approval whole with both lists as they stand', async () => {
    const { sent, closings } = renderApprovalDialog('approve-the-plan-and-test-criteria');
    const earlier = openMenuOf('You must sign off');
    const notes = within(earlier).getByRole('button', { name: 'notes-*.md In You also see' });
    expect(notes.textContent).toContain('Moves it here');
    fireEvent.click(notes);
    expect(within(list('You also see')).queryByText('notes-*.md')).toBeNull();
    await clickSettled(within(dialog()).getByRole('radio', { name: 'The whole artifact' }));
    await clickSettled(save());
    expect(sent).toEqual([[{
      kind:                               'save-approval-step',
      stepKey:                            'approve-the-plan-and-test-criteria',
      name:                               'Approve the plan and test criteria',
      mustSignOff:                        ['plan.md', 'test-criteria.md', 'illustration-*.html', 'notes-*.md'].map((fileName) => ({ kind: 'delivered-file', fileName })),
      alsoSee:                            [],
      showMe:                             'the-whole-artifact',
      askedAgainAfterMergeThresholdLines: null,
    }]]);
    expect(closings()).toBe(1);
  });

  test('the constitution is only ever seen, and a file delivered after the approval is held back', () => {
    renderApprovalDialog('approve-the-spec');
    expect(within(openMenuOf('You must sign off')).queryByRole('button', { name: /constitution\.md/ })).toBeNull();
    expect(within(list('You must sign off')).getByRole('group', { name: 'Delivered after this step' })).toBeDefined();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(within(openMenuOf('You also see')).getByRole('button', { name: /constitution\.md/ })).toBeDefined();
  });

  test('an emptied name holds Save, and the switch turned off is sent with the approval in the same Save', async () => {
    const { sent } = renderApprovalDialog('approve-the-spec');
    const name = within(dialog()).getByRole('textbox', { name: 'Name' });
    fireEvent.change(name, { target: { value: ' ' } });
    expect(save().disabled).toBe(true);
    expect(within(dialog()).getByText('Give it a name')).toBeDefined();
    fireEvent.change(name, { target: { value: 'Read the spec' } });
    await clickSettled(within(dialog()).getByRole('switch', { name: 'Ask for this approval' }));
    await clickSettled(save());
    expect(sent.map((edits) => edits.map((edit) => edit.kind))).toEqual([['save-approval-step', 'set-step-switch']]);
    expect(sent[0]?.[0]).toMatchObject({ name: 'Read the spec' });
    expect(sent[0]?.[1]).toEqual({ kind: 'set-step-switch', stepKey: 'approve-the-spec', enabled: false });
  });

  test('removing the last file to sign off waits with its reason before Cancel', async () => {
    const { sent } = renderApprovalDialog('approve-the-spec');
    fireEvent.click(within(list('You must sign off')).getByRole('button', { name: 'Remove spec.md' }));
    expect(save().disabled).toBe(true);
    expect(within(dialog()).getByText('Choose at least one file to sign off')).toBeDefined();
    await clickSettled(save());
    expect(sent).toEqual([]);
  });

  test('a refusal of the forge stands under the list it names and holds the primary until that list changes', async () => {
    const refusal = 'Approve the plan and test criteria shows "notes-*.md" twice.';
    renderApprovalDialog('approve-the-plan-and-test-criteria', { verdict: 'refused', refusal, field: 'alsoSee[0]' });
    await clickSettled(save());
    expect(within(dialog()).getByRole('alert').textContent).toBe('Approve the plan and test criteria shows "notes-*.md" twice.');
    expect(within(dialog()).getByText('Change the refused file to save')).toBeDefined();
    fireEvent.click(within(list('You also see')).getByRole('button', { name: 'Remove notes-*.md' }));
    expect(save().disabled).toBe(false);
  });
});

describe('Approve the code\'s dialog', () => {
  test('has no switch, keeps its fixed rows without a remove, and may save with no file to sign off', () => {
    renderApprovalDialog('approve-the-code');
    expect(within(dialog()).queryByRole('switch')).toBeNull();
    expect(within(list('You must sign off')).getByText('The code of the ticket')).toBeDefined();
    expect(within(list('You also see')).getByText('Notes of earlier reviews')).toBeDefined();
    expect(within(dialog()).getAllByText('Always')).toHaveLength(2);
    expect(within(dialog()).queryByRole('button', { name: 'Remove The code of the ticket' })).toBeNull();
    expect(within(dialog()).getByText('For the artifacts only')).toBeDefined();
    expect(within(dialog()).queryByText(/A second person reviews/)).toBeNull();
    expect(save().disabled).toBe(false);
  });

  test('sends its threshold for asking again after the merge', async () => {
    const { sent } = renderApprovalDialog('approve-the-code');
    await clickSettled(within(dialog()).getByRole('button', { name: 'Raise the threshold' }));
    await clickSettled(save());
    expect(sent[0]?.[0]).toMatchObject({
      kind: 'save-approval-step', stepKey: 'approve-the-code', mustSignOff: [], askedAgainAfterMergeThresholdLines: 751
    });
    expect(sent[0]).toHaveLength(1);
  });
});
