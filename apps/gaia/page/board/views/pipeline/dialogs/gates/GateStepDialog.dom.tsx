/**
 * A gate step's dialog in a happy-dom document: each control of "Edit step" does what the specification's table says. The gates move by
 * the keyboard, one is added from "Add a gate" and one removed from this step only; "Define a new gate" and a gate's pencil hand over to
 * the gate's dialog; Airlock merge's re-review is disabled with its reason while Review is off; a refusal of the forge stands at its part.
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

import type {
  BoardGatesStatisticsDocument,
  BoardGateStepKeyDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { clickSettled }                                         from '../../../../testing/FakeControls.ts';
import { NO_GATE_STATISTICS }                                   from '../../../../testing/GateStatisticsFixture.ts';
import { REVIEW_OFF_DRAFT_DEFINITION, exampleRecordDefinition } from '../../../../testing/PipelineFixture.ts';
import { GateStepDialog, type GateStepEditAnswer }              from './GateStepDialog.tsx';

afterEach(cleanup);

interface Rendered {
  readonly sent:   (readonly BoardPipelineDraftEditDocument[])[];
  readonly opened: string[];
}

function renderGateStepDialog(
  stepKey: BoardGateStepKeyDocument,
  definition: BoardPipelineRecordDefinitionDocument = exampleRecordDefinition(),
  answer: GateStepEditAnswer = { verdict: 'applied' },
  statistics: BoardGatesStatisticsDocument = NO_GATE_STATISTICS,
): Rendered {
  const sent: (readonly BoardPipelineDraftEditDocument[])[] = [];
  const opened: string[] = [];
  render(
    <GateStepDialog
      stepKey={stepKey}
      definition={definition}
      figureSources={{ statistics, profileRuns: [], inSetup: false }}
      onSend={(edits) => {
        sent.push(edits);
        return Promise.resolve(answer);
      }}
      onClose={() => opened.push('closed')}
      onEditGate={(gateId) => opened.push(`edit ${gateId}`)}
      onDefineGate={(placeIn) => opened.push(`define in ${placeIn}`)}
    />,
  );
  return { sent, opened };
}

function dialog(): HTMLElement {
  return screen.getByRole('dialog', { name: 'Edit step' });
}

function save(): HTMLButtonElement {
  return within(dialog()).getByRole('button', { name: 'Save' }) as HTMLButtonElement;
}

function placedNames(): string[] {
  return within(within(dialog()).getByRole('list', { name: 'Gates' })).getAllByText(/^(lint|typecheck|test|e2e)$/u).map((element) => element.textContent ?? '');
}

describe('a gate step\'s dialog', () => {
  test('opens on its switch, its name, Hephaestus, its gates in order with their time here, and what a red does', () => {
    renderGateStepDialog('build-gates');
    expect(within(dialog()).getByText('Build phase, after the merge is fixed')).toBeDefined();
    expect(within(dialog()).getByRole('switch', { name: 'Run build gates' }).getAttribute('aria-checked')).toBe('true');
    expect(within(dialog()).getByText('Hephaestus')).toBeDefined();
    expect(placedNames()).toEqual(['lint', 'typecheck', 'test']);
    expect(within(dialog()).getAllByText('Typical time here: No runs yet')).toHaveLength(3);
    expect(within(dialog()).getByText('Typical time, last 30 runs')).toBeDefined();
    expect(within(dialog()).getByRole('radio', { name: 'Returns the work' })).toHaveProperty('checked', true);
    expect(within(dialog()).queryByText('Re-review after a conflict')).toBeNull();
  });

  test('names the count of runs the forge reads its typical times over', () => {
    renderGateStepDialog('build-gates', exampleRecordDefinition(), { verdict: 'applied' }, { ...NO_GATE_STATISTICS, runsCountedAtMost: 20 });
    expect(within(dialog()).getByText('Typical time, last 20 runs')).toBeDefined();
  });

  test('moves a gate by the keyboard, adds one from "Add a gate", removes one from this step, and Save sends the step whole', async () => {
    const { sent, opened } = renderGateStepDialog('build-gates');
    const grip = within(dialog()).getByRole('button', { name: 'Move test' });
    fireEvent.keyDown(grip, { key: ' ' });
    fireEvent.keyDown(within(dialog()).getByRole('button', { name: 'Move test' }), { key: 'ArrowUp' });
    fireEvent.keyDown(within(dialog()).getByRole('button', { name: 'Move test' }), { key: ' ' });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Remove lint from this step' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add a gate' }));
    const notHere = within(dialog()).getByRole('group', { name: 'Not in this step' });
    fireEvent.click(within(notHere).getByRole('button', { name: /^e2e/u }));
    fireEvent.click(within(dialog()).getByRole('radio', { name: 'Halts for you' }));
    await clickSettled(save());
    expect(sent).toEqual([[{
      kind:                                'save-gate-step',
      stepKey:                             'build-gates',
      name:                                'Build gates',
      placedGateIds:                       ['gate-3', 'gate-2', 'gate-4'],
      reReviewAfterConflictThresholdLines: null,
      whenAGateFails:                      { kind: 'halts-for-you' },
    }]]);
    expect(opened).toEqual(['closed']);
  });

  test('a gate\'s pencil and "Define a new gate" hand over to the gate\'s dialog', () => {
    const { opened } = renderGateStepDialog('review-gates');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Edit gate typecheck' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add a gate' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Define a new gate' }));
    expect(opened).toEqual(['edit gate-2', 'define in review-gates']);
  });

  test('switched off, Save sends the switch beside the step', async () => {
    const { sent } = renderGateStepDialog('review-gates');
    fireEvent.click(within(dialog()).getByRole('switch', { name: 'Run review gates' }));
    await clickSettled(save());
    expect(sent[0]?.[1]).toEqual({ kind: 'set-step-switch', stepKey: 'review-gates', enabled: false });
  });

  test('an empty name holds Save with its reason and marks the field with its message', () => {
    renderGateStepDialog('build-gates');
    const nameField = within(dialog()).getByRole('textbox', { name: 'Name' });
    fireEvent.change(nameField, { target: { value: '' } });
    expect(save().disabled).toBe(true);
    expect(within(dialog()).getByText('Give it a name')).toBeDefined();
    expect(nameField.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(nameField.getAttribute('aria-describedby') ?? '')?.textContent).toBe('A name is needed.');
  });

  test('a refusal of the forge stands under the gates and holds Save until they change', async () => {
    renderGateStepDialog('build-gates', exampleRecordDefinition(), { verdict: 'refused', refusal: 'Build gates places lint twice.', field: 'placedGateIds[1]' });
    await clickSettled(save());
    expect(within(dialog()).getByRole('alert').textContent).toBe('Build gates places lint twice.');
    expect(save().disabled).toBe(true);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Remove lint from this step' }));
    expect(save().disabled).toBe(false);
  });
});

describe('Airlock merge\'s dialog', () => {
  test('runs its merge gates on the merged tree and sets the re-review after a conflict', async () => {
    const { sent } = renderGateStepDialog('airlock-merge');
    expect(within(dialog()).getByRole('switch', { name: 'Run merge gates' })).toBeDefined();
    expect(within(dialog()).getByText('They run on the merged tree')).toBeDefined();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Raise the threshold' }));
    await clickSettled(save());
    expect(sent[0]?.[0]).toMatchObject({ kind: 'save-gate-step', stepKey: 'airlock-merge', reReviewAfterConflictThresholdLines: 751 });
  });

  test('with Review off holds the re-review disabled, with the reason under it', () => {
    renderGateStepDialog('airlock-merge', REVIEW_OFF_DRAFT_DEFINITION);
    expect(within(dialog()).getByText('Review is off for this board')).toBeDefined();
    expect((within(dialog()).getByRole('button', { name: 'Raise the threshold' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
