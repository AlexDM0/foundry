/**
 * An agent step's dialog in a happy-dom document: each step draws the fields its table gives it, "Add context" offers files delivered
 * before the step and nothing else, a bound over 200 turns warns and still saves, a file another row delivers is refused in place, and a
 * refusal of the forge stands under the field it names.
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

import type { BoardAgentStepKeyDocument, BoardPipelineDraftEditDocument } from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { clickSettled }                                                   from '../../../../testing/FakeControls.ts';
import { exampleRecordDefinition, PIPELINE_CHOICES_FIXTURE }              from '../../../../testing/PipelineFixture.ts';
import { StepDialog, type StepEditAnswer }                                from './StepDialog.tsx';

afterEach(cleanup);

function renderStepDialog(stepKey: BoardAgentStepKeyDocument, answer: StepEditAnswer = { verdict: 'applied' }) {
  const sent: BoardPipelineDraftEditDocument[] = [];
  let closings = 0;
  render(
    <StepDialog
      stepKey={stepKey}
      definition={exampleRecordDefinition()}
      choices={PIPELINE_CHOICES_FIXTURE}
      onSend={(edit) => {
        sent.push(edit);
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
  return screen.getByRole('dialog', { name: 'Edit step' });
}

function save(): HTMLButtonElement {
  return within(dialog()).getByRole('button', { name: 'Save' }) as HTMLButtonElement;
}

function context(): HTMLElement {
  return within(dialog()).getByRole('group', { name: 'Context' });
}

function raiseTheBound(times: number): void {
  for (let i = 0; i < times; i += 1) fireEvent.click(within(dialog()).getByRole('button', { name: 'More turns' }));
}

describe('an agent step\'s dialog', () => {
  test('Plan opens on its name, the agent, how the plan is made, its Context, Delivers and bound, with no snapshot of the code', () => {
    renderStepDialog('plan');
    expect(within(dialog()).getByText('Ticket phase, on the Spec, then plan route')).toBeDefined();
    expect((within(dialog()).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Plan');
    expect(within(dialog()).getByText('Agent')).toBeDefined();
    const ways = within(dialog()).getByRole('radiogroup', { name: 'How the plan is made' });
    expect(within(ways).getByRole('radio', { name: 'In a conversation with you' })).toHaveProperty('checked', true);
    expect(within(context()).getByText('spec.md')).toBeDefined();
    expect(within(context()).getByText('Added by default')).toBeDefined();
    expect(within(dialog()).queryByRole('checkbox', { name: 'A snapshot of the code' })).toBeNull();
    expect(within(dialog()).getByRole('button', { name: 'About the bound' })).toBeDefined();
    expect(save().disabled).toBe(false);
  });

  test('Plan sends the plan\'s way and the model chosen, with its bound until the first delivery', async () => {
    const { sent } = renderStepDialog('plan');
    fireEvent.click(within(dialog()).getByRole('radio', { name: 'The planner works alone' }));
    fireEvent.change(within(dialog()).getByRole('combobox', { name: 'Model' }), { target: { value: 'sonnet' } });
    await clickSettled(save());
    expect(sent).toEqual([expect.objectContaining({
      stepKey: 'plan', howThePlanIsMade: 'the-planner-works-alone', model: 'sonnet', turnsUntilFirstDelivery: 75, boundTurns: null,
    })]);
  });

  test('Spec and Ticket have no "How it is made"; the Ticket step shows its model and effort and offers no choice of them', () => {
    renderStepDialog('spec');
    expect(within(dialog()).queryByRole('radiogroup', { name: /How the/ })).toBeNull();
    cleanup();
    renderStepDialog('ticket');
    expect(within(dialog()).queryByRole('radiogroup', { name: /How the/ })).toBeNull();
    expect(within(dialog()).getByText('Opus · high')).toBeDefined();
    expect(within(dialog()).queryByRole('combobox', { name: 'Model' })).toBeNull();
  });

  test('Reviewer offers "A snapshot of the code", Re-review also its threshold, and Save sends both', async () => {
    const { sent, closings } = renderStepDialog('re-review');
    const snapshot = within(dialog()).getByRole('checkbox', { name: 'A snapshot of the code' });
    expect(snapshot).toHaveProperty('checked', true);
    fireEvent.click(snapshot);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Raise the threshold' }));
    await clickSettled(save());
    expect(sent).toEqual([expect.objectContaining({
      kind: 'save-agent-step', stepKey: 're-review', readsTheCode: false, thresholdLines: 751, boundTurns: 75, turnsUntilFirstDelivery: null,
    })]);
    expect(closings()).toBe(1);
  });

  test('"Add context" offers files delivered before the step, marks those added, and holds back those delivered after it', async () => {
    const { sent } = renderStepDialog('builder');
    fireEvent.click(within(context()).getByRole('button', { name: 'Add context' }));
    const earlier = within(context()).getByRole('group', { name: 'Delivered before this step' });
    expect(within(earlier).getByRole('button', { name: /plan\.md/ }).textContent).toContain('Added');
    expect(within(context()).getByRole('group', { name: 'Delivered after this step' }).textContent).toContain('architecture-report.md');
    expect(within(earlier).queryByRole('button', { name: /meta\.json/ })).toBeNull();
    fireEvent.click(within(earlier).getByRole('button', { name: /test-criteria\.md/ }));
    await clickSettled(save());
    expect(sent[0]).toMatchObject({ context: [...exampleRecordDefinition().buildPhase.builder.context, { kind: 'delivered-file', fileName: 'test-criteria.md' }] });
  });

  test('at 201 turns the quiet warning shows under the bound, and the step still saves', async () => {
    const { sent } = renderStepDialog('builder');
    raiseTheBound(50);
    expect(within(dialog()).queryByText(/Over 200 turns/)).toBeNull();
    raiseTheBound(1);
    expect(within(dialog()).getByText('Over 200 turns the context may be full, and every turn spends many tokens.')).toBeDefined();
    await clickSettled(save());
    expect(sent[0]).toMatchObject({ boundTurns: 201 });
  });

  test('a file name another step delivers is refused under its row, with the reason before Cancel', async () => {
    const { sent } = renderStepDialog('plan');
    fireEvent.change(within(dialog()).getAllByRole('textbox', { name: 'File name' })[0] as HTMLElement, { target: { value: 'spec.md' } });
    expect(within(dialog()).getByText('spec.md is already delivered by Spec.')).toBeDefined();
    expect(within(dialog()).getByText('Change the refused file name to save')).toBeDefined();
    await clickSettled(save());
    expect(sent).toEqual([]);
  });

  test('a refusal of the forge stands under the field it names and holds the primary until that field changes', async () => {
    renderStepDialog('builder', { verdict: 'refused', refusal: 'Builder reads "notes-*.md", which nothing delivers.', field: 'context[2]' });
    await clickSettled(save());
    expect(within(dialog()).getByRole('alert').textContent).toBe('Builder reads "notes-*.md", which nothing delivers.');
    expect(within(dialog()).getByText('Change the refused context to save')).toBeDefined();
    fireEvent.click(within(context()).getByRole('button', { name: 'Remove plan.md' }));
    expect(save().disabled).toBe(false);
  });

  test('a refusal of the forge at the name outlines the name field and is read with it', async () => {
    renderStepDialog('builder', { verdict: 'refused', refusal: 'A name is needed.', field: 'name' });
    await clickSettled(save());
    const nameField = within(dialog()).getByRole('textbox', { name: 'Name' });
    expect(nameField.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(nameField.getAttribute('aria-describedby') ?? '')?.textContent).toBe('A name is needed.');
  });
});
