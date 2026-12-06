/**
 * The Artifacts panel's groups: the files forge keeps, then every step and hook that delivers in run order. Each step's Context and each
 * hook's Context or Reads says who uses a file, so a file no later list names is used by nobody. "Signed off at" and "Also available at"
 * are read from the lists of each approval and hook done by User, never from where they stand.
 */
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
      ['With the ticket', [
        ['meta.json', 'Kept by forge', 'Used by nobody yet'],
        ['code-approval-notes-*.md', 'Kept by forge', 'Also available at Approve the code'],
      ]],
      ['Delivered by Spec', [[
        'spec.md',
        'Exactly one',
        'Used by Plan, Test criteria, Builder, Reviewer, Re-review, Changelog note · signed off at Approve the spec · also available at Approve the code',
      ]]],
      ['Delivered by Plan', [
        ['plan.md', 'Exactly one', 'Used by Test criteria, Builder, Architecture check, Reviewer, Re-review · signed off at Approve the plan and test criteria'],
        ['illustration-*.html', 'Any number', 'Signed off at Approve the plan and test criteria'],
        ['notes-*.md', 'At least one, at most 5', 'Also available at Approve the plan and test criteria'],
      ]],
      ['Delivered by Test criteria', [['test-criteria.md', 'Exactly one', 'Signed off at Approve the plan and test criteria']]],
      ['Delivered by Architecture check', [['architecture-report.md', 'Exactly one', 'Used by nobody yet']]],
      ['Delivered by Changelog note', [['changelog-note.md', 'Exactly one', 'Used by nobody yet']]],
    ]);
  });

  test('names each step by its key and each hook by its id, so a name can show that row', () => {
    const [, spec] = ArtifactsPanelModel.groupsOf(DEFINITION);
    const row = spec?.rows[0];
    expect([row?.usedBy.map((name) => name.rowKey), row?.signedOffAt.map((name) => name.rowKey), row?.alsoAvailableAt.map((name) => name.rowKey)]).toEqual([
      ['plan', 'hook-1', 'builder', 'reviewer', 're-review', 'hook-4'],
      ['approve-the-spec'],
      ['approve-the-code'],
    ]);
  });

  test('with Review off and the Airlock alone approving, no reviewer uses a file and nothing is available at Approve the code', () => {
    const lines = linesOf(REVIEW_OFF_DRAFT_DEFINITION);
    expect(lines[0]).toEqual(['With the ticket', [['meta.json', 'Kept by forge', 'Used by nobody yet']]]);
    expect(lines[1]).toEqual(['Delivered by Spec', [['spec.md', 'Exactly one', 'Used by Plan, Test criteria, Builder, Changelog note · signed off at Approve the spec']]]);
    expect(lines.at(-1)).toEqual(['Delivered by Changelog note', [['changelog-note.md', 'Exactly one', 'Used by nobody yet']]]);
  });

  test('an approval that is off signs nothing off', () => {
    const definition = exampleRecordDefinition({ ticketPhase: { ...DEFINITION.ticketPhase, specApproval: { ...DEFINITION.ticketPhase.specApproval, enabled: false } } });
    expect(ArtifactsPanelModel.groupsOf(definition)[1]?.rows[0]?.signedOffAt).toEqual([]);
  });
});

describe('a hook in the Artifacts panel', () => {
  test('a file a hook reads names that hook, and a hook at a dormant hook point delivers and reads nothing', () => {
    const singleTicket = exampleRecordDefinition({ ticketPhase: { ...DEFINITION.ticketPhase, route: 'single-ticket' } });
    const headings = ArtifactsPanelModel.groupsOf(singleTicket).map((group) => group.heading);
    expect(headings).not.toContain('Delivered by Test criteria');
    expect(headings).toContain('Delivered by Changelog note');
  });

  test('meta.json names the hooks whose Reads hold it as a file the forge keeps', () => {
    const [stagingSmoke] = DEFINITION.hookPoints['after-approve-the-code'];
    if (stagingSmoke?.workDoneBy !== 'script') throw new Error('Staging smoke is a script hook.');
    const readingMeta = { ...stagingSmoke, reads: [{ kind: 'kept-by-forge', file: 'meta.json' }] } as const;
    const reading = exampleRecordDefinition({ hookPoints: { ...DEFINITION.hookPoints, 'after-approve-the-code': [readingMeta] } });
    expect(ArtifactsPanelModel.groupsOf(reading)[0]?.rows[0]?.line).toBe('Used by Staging smoke');
  });
});

describe('sign-offs in the Artifacts panel', () => {
  test('a file is signed off where an approval\'s "You must sign off" names it, wherever that approval stands', () => {
    const { planApproval, specApproval } = DEFINITION.ticketPhase;
    const moved = exampleRecordDefinition({
      ticketPhase: {
        ...DEFINITION.ticketPhase,
        specApproval: { ...specApproval, mustSignOff: [{ kind: 'delivered-file', fileName: 'spec.md' }], alsoSee: [] },
        planApproval: { ...planApproval, mustSignOff: [...planApproval.mustSignOff, { kind: 'delivered-file', fileName: 'spec.md' }] },
      },
    });
    expect(ArtifactsPanelModel.groupsOf(moved)[1]?.rows[0]?.signedOffAt.map((name) => name.rowKey)).toEqual(['approve-the-spec', 'approve-the-plan-and-test-criteria']);
  });

  test('a hook done by User signs off what its list names, under its hook\'s id', () => {
    const signOffHook = {
      hookId:      'hook-9',
      name:        'Look at the report',
      workDoneBy:  'you',
      mustSignOff: [{ kind: 'delivered-file', fileName: 'architecture-report.md' }],
      alsoSee:     [],
      showMe:      'the-whole-artifact',
    } as const;
    const withHook = exampleRecordDefinition({ hookPoints: { ...DEFINITION.hookPoints, 'after-the-review': [signOffHook] } });
    const report = ArtifactsPanelModel.groupsOf(withHook).find((group) => group.heading === 'Delivered by Architecture check')?.rows[0];
    expect([report?.line, report?.signedOffAt.map((name) => name.rowKey)]).toEqual(['Signed off at Look at the report', ['hook-9']]);
  });

  test('a step uses only what its own Context names, and a file its Context drops is used by nobody', () => {
    const definition = exampleRecordDefinition();
    const builderWithoutThePlan = { ...definition.buildPhase, builder: { ...definition.buildPhase.builder, context: [{ kind: 'constitution' as const }] }, };
    const plan = ArtifactsPanelModel.groupsOf({ ...definition, buildPhase: builderWithoutThePlan })
      .flatMap((group) => group.rows).find((row) => row.fileName === 'plan.md');
    expect(plan?.usedBy.map((name) => name.name)).not.toContain('Builder');
    expect(plan?.usedBy.map((name) => name.name)).toContain('Reviewer');
  });
});
