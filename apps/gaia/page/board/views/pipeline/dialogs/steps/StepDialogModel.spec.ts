/**
 * An agent step's dialog model: each step sends exactly the fields it holds and `null` for the rest, the Ticket step keeps its model, the
 * Context offers only files delivered before the step, a file another row delivers is refused in place, and a refusal of the forge falls at
 * the field it names.
 */
import { describe, expect, test } from 'bun:test';

import { exampleRecordDefinition }     from '../../../../testing/PipelineFixture.ts';
import { StepDialogModel, MANY_TURNS } from './StepDialogModel.ts';

const DEFINITION = exampleRecordDefinition();

describe('an agent step\'s form and its edit', () => {
  test('Plan sends its bound until the first delivery and the plan\'s way, and nothing of the reviewers', () => {
    expect(StepDialogModel.editOf('plan', StepDialogModel.formOf('plan', DEFINITION))).toEqual({
      kind:                    'save-agent-step',
      stepKey:                 'plan',
      name:                    'Plan',
      model:                   'opus',
      effort:                  'high',
      thresholdLines:          null,
      context:                 [{ kind: 'delivered-file', fileName: 'spec.md' }, { kind: 'constitution' }],
      delivers:                DEFINITION.ticketPhase.plan.delivers,
      turnsUntilFirstDelivery: 75,
      howThePlanIsMade:        'in-a-conversation-with-you',
      boundTurns:              null,
      readsTheCode:            null,
    });
  });

  test('Re-review sends its bound, the code and its threshold; the Ticket step keeps its stored model and effort', () => {
    const reReview = StepDialogModel.editOf('re-review', { ...StepDialogModel.formOf('re-review', DEFINITION), readsTheCode: false, thresholdLines: 900 });
    expect(reReview).toMatchObject({
      boundTurns: 75, readsTheCode: false, thresholdLines: 900, turnsUntilFirstDelivery: null, howThePlanIsMade: null,
    });
    expect(StepDialogModel.editOf('ticket', StepDialogModel.formOf('ticket', DEFINITION))).toMatchObject({ model: null, effort: null, turnsUntilFirstDelivery: 75 });
  });

  test('a dialog left with its Save opens with that Save\'s fields, and with the step as defined where the kept edit lacks one', () => {
    const form = StepDialogModel.formOf('plan', DEFINITION);
    const leftSave = StepDialogModel.editOf('plan', { ...form, name: 'Plan, as left', boundTurns: 30 });
    expect(StepDialogModel.formOfLeftEdit('plan', DEFINITION, leftSave)).toEqual({ ...form, name: 'Plan, as left', boundTurns: 30 });
    expect(StepDialogModel.formOfLeftEdit('plan', DEFINITION, { kind: 'save-agent-step', stepKey: 'plan', name: 'Plan, as left' }))
      .toEqual({ ...form, name: 'Plan, as left' });
  });

  test('a bound over 200 turns is a warning, never a refusal', () => {
    const form = { ...StepDialogModel.formOf('builder', DEFINITION), boundTurns: MANY_TURNS + 1 };
    const local = StepDialogModel.localRefusalsOf('builder', form, DEFINITION);
    expect(StepDialogModel.primaryReasonOf(form, local, null)).toBeUndefined();
  });
});

describe('what the dialog refuses and where the forge\'s refusal falls', () => {
  test('a file another row delivers is refused under its entry, and the primary says why', () => {
    const form = StepDialogModel.paintedFormOf(StepDialogModel.formOf('plan', DEFINITION), { renamedDelivery: { index: 0, fileName: 'spec.md' } });
    const local = StepDialogModel.localRefusalsOf('plan', form, DEFINITION);
    expect(local.delivers[0]).toBe('spec.md is already delivered by Spec.');
    expect(StepDialogModel.primaryReasonOf(form, local, null)).toBe('Change the refused file name to save');
  });

  test('a step\'s own files are not refused as delivered by itself, and an empty name is', () => {
    const form = { ...StepDialogModel.formOf('plan', DEFINITION), name: ' ' };
    const local = StepDialogModel.localRefusalsOf('plan', form, DEFINITION);
    expect(local.delivers.every((refusal) => refusal === undefined)).toBe(true);
    expect(local.name).toBe('A name is needed.');
  });

  test('the forge\'s fields map to the dialog\'s, an entry keeps its index, and an unknown field falls at the step', () => {
    expect(StepDialogModel.fieldRefusalOf('No.', 'context[1]')).toEqual({ field: 'context', index: 1, text: 'No.' });
    expect(StepDialogModel.fieldRefusalOf('No.', 'turnsUntilFirstDelivery').field).toBe('bound');
    expect(StepDialogModel.fieldRefusalOf('No.', 'thresholdLines').field).toBe('runsWhen');
    expect(StepDialogModel.fieldRefusalOf('No.', null).field).toBe('step');
  });
});

describe('what "Add context" offers', () => {
  test('the Builder is offered the files delivered before it and the constitution; the reviewers\' are after it', () => {
    const { before, after } = StepDialogModel.listedFilesOf('builder', DEFINITION);
    expect(before.map((file) => file.fileName)).toEqual(['constitution.md', 'spec.md', 'plan.md', 'illustration-*.html', 'notes-*.md', 'test-criteria.md']);
    expect(after.map((file) => file.fileName)).not.toContain('plan.md');
    expect(StepDialogModel.contextMayAdd('architecture-report.md', [], before)).toBe(false);
    expect(StepDialogModel.contextMayAdd('notes-*.md', [], before)).toBe(true);
    expect(StepDialogModel.contextMayAdd('plan.md', DEFINITION.buildPhase.builder.context, before)).toBe(false);
  });

  test('Re-review is offered what Reviewer delivers, and Spec only the constitution', () => {
    const reviewerDelivers = { ...DEFINITION.reviewPhase.reviewer, delivers: [{ fileName: 'review.md', expects: { kind: 'exactly-one' as const } }] };
    const definition = { ...DEFINITION, reviewPhase: { ...DEFINITION.reviewPhase, reviewer: reviewerDelivers } };
    expect(StepDialogModel.listedFilesOf('re-review', definition).before.map((file) => file.fileName)).toContain('review.md');
    expect(StepDialogModel.listedFilesOf('spec', DEFINITION).before.map((file) => file.fileName)).toEqual(['constitution.md']);
  });
});
