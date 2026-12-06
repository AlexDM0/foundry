/**
 * An approval dialog's model: its menus offer what is delivered before the approval and never a file the forge keeps, a dormant hook
 * point's kept hooks offer nothing, and Save sends the approval whole with its switch only where it changed.
 */
import { describe, expect, test } from 'bun:test';

import { ARCHITECTURE_CHECK_HOOK } from '../../../testing/ExampleHooksFixture.ts';
import { exampleRecordDefinition } from '../../../testing/PipelineFixture.ts';
import { ApprovalDialogModel }     from './ApprovalDialogModel.ts';

const DEFINITION = exampleRecordDefinition();

const REVIEW_HOOK = { ...ARCHITECTURE_CHECK_HOOK, hookId: 'hook-9', delivers: [{ fileName: 'review-summary.md', expects: { kind: 'exactly-one' } }] } as const;

describe('an approval\'s menus', () => {
  test('offer no file the forge keeps, at any approval', () => {
    for (const stepKey of ['approve-the-spec', 'approve-the-plan-and-test-criteria', 'approve-the-code'] as const) {
      const offers = ApprovalDialogModel.offersOf(stepKey, DEFINITION);
      const names = [...offers.before, ...offers.after].map((file) => file.fileName);
      expect([stepKey, names.filter((name) => name === 'meta.json' || name.startsWith('code-approval-notes'))]).toEqual([stepKey, []]);
      expect(offers.offersTheCode).toBe(false);
    }
  });

  test('Approve the code offers what a hook after the review delivers while review runs, and nothing of it while review is off', () => {
    const hookPoints = { ...DEFINITION.hookPoints, 'after-the-review': [REVIEW_HOOK] };
    const reviewOn = ApprovalDialogModel.offersOf('approve-the-code', exampleRecordDefinition({ hookPoints }));
    expect(reviewOn.before.map((file) => file.fileName)).toContain('review-summary.md');
    const reviewOff = ApprovalDialogModel.offersOf('approve-the-code', exampleRecordDefinition({ hookPoints, reviewPhase: { ...DEFINITION.reviewPhase, enabled: false }, }));
    expect([...reviewOff.before, ...reviewOff.after].map((file) => file.fileName)).not.toContain('review-summary.md');
    expect(reviewOff.before.map((file) => file.fileName)).toContain('architecture-report.md');
  });
});

describe('an approval\'s Save', () => {
  test('sends the approval whole, and its switch only where it changed', () => {
    const form = ApprovalDialogModel.formOf('approve-the-spec', DEFINITION);
    expect(ApprovalDialogModel.editsOf('approve-the-spec', form, DEFINITION).map((edit) => edit.kind)).toEqual(['save-approval-step']);
    expect(ApprovalDialogModel.editsOf('approve-the-spec', { ...form, isOn: false }, DEFINITION).map((edit) => edit.kind))
      .toEqual(['save-approval-step', 'set-step-switch']);
  });

  test('a refusal of the forge falls at the list it names, and an unknown field at the approval', () => {
    expect(ApprovalDialogModel.fieldRefusalOf('Refused.', 'alsoSee[2]').field).toBe('alsoSee');
    expect(ApprovalDialogModel.fieldRefusalOf('Refused.', 'askedAgainAfterMergeThresholdLines').field).toBe('threshold');
    expect(ApprovalDialogModel.fieldRefusalOf('Refused.', 'constructor').field).toBe('approval');
    expect(ApprovalDialogModel.fieldRefusalOf('Refused.', null).field).toBe('approval');
  });
});
