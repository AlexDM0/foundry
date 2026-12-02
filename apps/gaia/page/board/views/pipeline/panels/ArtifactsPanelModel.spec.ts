import { describe, expect, test } from 'bun:test';

import { exampleRecordDefinition, REVIEW_OFF_DRAFT_DEFINITION } from '../../../testing/PipelineFixture.ts';
import { ArtifactsPanelModel }                                  from './ArtifactsPanelModel.ts';

const DEFINITION = exampleRecordDefinition();

function linesOf(definition = DEFINITION): (readonly [string, readonly (readonly [string, string, string])[]])[] {
  return ArtifactsPanelModel.groupsOf(definition).map((group) => [group.heading, group.rows.map((row) => [row.fileName, row.expectsText, row.line] as const)] as const);
}

describe('the Artifacts panel', () => {
  test('lists the files forge keeps first, then each deliverer in the pipeline\'s order, one row per Delivers entry with who gets it', () => {
    expect(linesOf()).toEqual([
      ['With the ticket', [['meta.json', 'Kept by forge', 'Used by nobody yet'], ['code-approval-notes-*.md', 'Kept by forge', 'Used by nobody yet']]],
      ['Delivered by Spec', [['spec.md', 'Exactly one', 'Used by Plan, Builder, Reviewer, Re-review · signed off at Approve the spec · also available at Approve the code']]],
      ['Delivered by Plan', [
        ['plan.md', 'Exactly one', 'Used by Builder, Reviewer, Re-review · signed off at Approve the plan and test criteria'],
        ['illustration-*.html', 'Any number', 'Used by Builder, Reviewer, Re-review · signed off at Approve the plan and test criteria'],
        ['notes-*.md', 'At least one, at most 5', 'Used by Builder, Reviewer, Re-review · signed off at Approve the plan and test criteria'],
        ['test-criteria.md', 'Exactly one', 'Used by Builder, Reviewer, Re-review · signed off at Approve the plan and test criteria'],
      ]],
      ['Delivered by Builder', [['architecture-report.md', 'Exactly one', 'Used by Reviewer, Re-review']]],
    ]);
  });

  test('names each step by its row, so a name can fold that row open', () => {
    const [, spec] = ArtifactsPanelModel.groupsOf(DEFINITION);
    const row = spec?.rows[0];
    expect([row?.usedBy.map((name) => name.rowKey), row?.signedOffAt.map((name) => name.rowKey), row?.alsoAvailableAt.map((name) => name.rowKey)]).toEqual([
      ['plan', 'builder', 'reviewer', 're-review'],
      ['approve-the-spec'],
      ['approve-the-code'],
    ]);
  });

  test('with Review off and the Airlock alone approving, no reviewer uses a file and nothing is available at Approve the code', () => {
    const lines = linesOf(REVIEW_OFF_DRAFT_DEFINITION);
    expect(lines[0]).toEqual(['With the ticket', [['meta.json', 'Kept by forge', 'Used by nobody yet']]]);
    expect(lines[1]).toEqual(['Delivered by Spec', [['spec.md', 'Exactly one', 'Used by Plan, Builder · signed off at Approve the spec']]]);
    expect(lines.at(-1)).toEqual(['Delivered by Builder', [['architecture-report.md', 'Exactly one', 'Used by nobody yet']]]);
  });

  test('an approval that is off signs nothing off', () => {
    const definition = exampleRecordDefinition({ ticketPhase: { ...DEFINITION.ticketPhase, specApproval: { name: 'Approve the spec', enabled: false } } });
    expect(ArtifactsPanelModel.groupsOf(definition)[1]?.rows[0]?.signedOffAt).toEqual([]);
  });
});
