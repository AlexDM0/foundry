/**
 * View mode's model against its own contract: the rows each phase draws from a definition, in the specification's order and with their
 * Details, a phase that is off as its one line, a repeated name told apart by its phase; the footer's words with and without a draft; the
 * earlier versions newest first; the rollback's question, warning and command; and the routes of an earlier version.
 */
import { describe, expect, test } from 'bun:test';

import {
  exampleRecordDefinition,
  PIPELINE_VERSIONS_FIXTURE,
  pipelineBoardStateOf,
  pipelineVersionReadingOf
} from '../../../testing/PipelineFixture.ts';
import { EXAMPLE_TIMESTAMP_SLICES }              from '../../../testing/TimestampSlicesFixture.ts';
import { ViewModeModel, type StampSurroundings } from './ViewModeModel.ts';

const SURROUNDINGS: StampSurroundings = { now: new Date('2026-11-12T09:30:00Z'), slices: EXAMPLE_TIMESTAMP_SLICES };

function versionOf(versionNumber: number) {
  const reading = pipelineVersionReadingOf(versionNumber);
  if (reading.readingVerdict !== 'readable') throw new Error(`no version ${String(versionNumber)}`);
  return reading.version;
}

describe('the phases a definition draws', () => {
  test('spec, then plan draws every row in the specification\'s order, each phase with its setting as quiet text', () => {
    const phases = ViewModeModel.phasesOf(exampleRecordDefinition());
    expect(phases.map((phase) => [phase.name, phase.setting, phase.rows.map((row) => row.name)])).toEqual([
      ['Ticket', 'Spec, then plan', ['Spec', 'Approve the spec', 'Plan', 'Approve the plan and test criteria']],
      ['Build', null, ['Builder', 'Merge main into the tree', 'Builder fixes the merge', 'Build gates']],
      ['Review', 'On', ['Merge main into the tree', 'Review gates', 'Reviewer', 'Re-review']],
      ['Merge', 'You approve the code', ['Approve the code', 'Airlock merge', 'Done on main']],
    ]);
  });

  test('each row names who does its work, and a gate step its gates in run order as chips', () => {
    const rows = ViewModeModel.phasesOf(exampleRecordDefinition()).flatMap((phase) => phase.rows);
    const rowNamed = (name: string) => rows.find((row) => row.name === name);
    expect(rowNamed('Plan')?.details).toEqual([{ label: 'Work done by', value: { kind: 'text', text: 'Agent · Opus · high' } }]);
    expect(rowNamed('Approve the code')?.details).toEqual([{ label: 'Work done by', value: { kind: 'text', text: 'You' } }]);
    expect(rowNamed('Build gates')?.details).toEqual([
      { label: 'Work done by', value: { kind: 'text', text: 'Hephaestus' } },
      { label: 'Gates', value: { kind: 'chips', chips: ['lint', 'typecheck', 'test'], emptyText: 'None placed' } },
    ]);
    expect(rowNamed('Airlock merge')?.details.at(-1)).toEqual({ label: 'Re-review after a conflict', value: { kind: 'text', text: 'When the conflict fix is over 750 lines' } });
    expect(rowNamed('Re-review')?.tag).toBe('If a fix is over 750 lines');
    expect(rowNamed('Builder fixes the merge')?.details).toEqual([
      { label: 'What it does', value: { kind: 'text', text: 'The builder\'s own session, resumed. Set on Builder.' } },
    ]);
    expect(rowNamed('Done on main')).toMatchObject({ kind: null, details: [] });
  });

  test('a name that repeats takes its phase in its Details name, and a name that does not keeps its own', () => {
    const rows = ViewModeModel.phasesOf(exampleRecordDefinition()).flatMap((phase) => phase.rows);
    expect(rows.filter((row) => row.name === 'Merge main into the tree').map((row) => row.detailName)).toEqual([
      'Merge main into the tree, Build', 'Merge main into the tree, Review',
    ]);
    expect(rows.find((row) => row.name === 'Builder')?.detailName).toBe('Builder');
  });

  test('Single ticket draws Ticket and Approve the ticket; Review off is one line; Airlock only takes Approve the code out', () => {
    const base = exampleRecordDefinition();
    const phases = ViewModeModel.phasesOf(exampleRecordDefinition({
      ticketPhase: { ...base.ticketPhase, route: 'single-ticket' },
      reviewPhase: { ...base.reviewPhase, enabled: false },
      mergePhase:  { ...base.mergePhase, codeApprover: 'airlock-only' },
    }));
    expect(phases.map((phase) => [phase.setting, phase.isOff, phase.rows.map((row) => row.name)])).toEqual([
      ['Single ticket', false, ['Ticket', 'Approve the ticket']],
      [null, false, ['Builder', 'Merge main into the tree', 'Builder fixes the merge', 'Build gates']],
      ['Off', true, []],
      ['Airlock only', false, ['Airlock merge', 'Done on main']],
    ]);
    const airlock = phases[3]?.rows[0];
    expect(airlock?.details.at(-1)).toEqual({ label: 'Re-review after a conflict', value: { kind: 'text', text: 'Review is off for this board' } });
    expect(phases[1]?.rows[1]?.detailName).toBe('Merge main into the tree');
  });

  test('an approval that is off stays in place, muted, marked Off and with no Details', () => {
    const base = exampleRecordDefinition();
    const phases = ViewModeModel.phasesOf(exampleRecordDefinition({ ticketPhase: { ...base.ticketPhase, specApproval: { name: 'Approve the spec', enabled: false } } }));
    expect(phases[0]?.rows[1]).toMatchObject({
      name: 'Approve the spec', isOff: true, tag: 'Off', details: [],
    });
  });

  test('a gate step with no gate placed says so', () => {
    const base = exampleRecordDefinition();
    const phases = ViewModeModel.phasesOf(exampleRecordDefinition({ buildPhase: { ...base.buildPhase, buildGates: { name: 'Build gates', placedGateIds: [] } } }));
    expect(phases[1]?.rows[3]?.details[1]).toEqual({ label: 'Gates', value: { kind: 'chips', chips: [], emptyText: 'None placed' } });
  });
});

describe('the footer and the menu', () => {
  test('the note names the version and when it was applied today, and adds the draft while it has changes', () => {
    expect(ViewModeModel.footerNoteOf(versionOf(3), 0, SURROUNDINGS)).toBe('Version 3 · applied 08:30 by you');
    expect(ViewModeModel.footerNoteOf(versionOf(3), 4, SURROUNDINGS)).toBe('Version 3 · applied 08:30 by you · a draft with 4 changes');
    expect(ViewModeModel.footerNoteOf(versionOf(3), 1, SURROUNDINGS)).toBe('Version 3 · applied 08:30 by you · a draft with 1 change');
    expect(ViewModeModel.footerNoteOf(versionOf(2), 0, SURROUNDINGS)).toBe('Version 2 · applied 10 November, 11:40 by you');
  });

  test('a version applied within the last minute reads "just now"', () => {
    const justApplied = { ...versionOf(1), appliedAt: '2026-11-12T09:29:40+00:00' };
    expect(ViewModeModel.footerNoteOf(justApplied, 0, SURROUNDINGS)).toBe('Version 1 · applied just now by you');
  });

  test('the edit button reads Continue editing while the draft has changes, else Edit pipeline', () => {
    expect([ViewModeModel.editLabelOf(0), ViewModeModel.editLabelOf(4)]).toEqual(['Edit pipeline', 'Continue editing']);
    expect(ViewModeModel.draftChangeCountOf(pipelineBoardStateOf('view-mode-with-draft').pipeline.record.draft)).toBe(4);
    expect(ViewModeModel.draftChangeCountOf(pipelineBoardStateOf('view-mode').pipeline.record.draft)).toBe(0);
  });

  test('the earlier versions are every one but the applied, newest first, the setup\'s and a rollback\'s worded as such', () => {
    expect(ViewModeModel.earlierVersionItemsOf(PIPELINE_VERSIONS_FIXTURE, SURROUNDINGS)).toEqual([
      { versionNumber: 2, label: 'Version 2', description: 'Applied 10 November, 11:40' },
      { versionNumber: 1, label: 'Version 1', description: 'Applied at setup, 3 November' },
    ]);
    const withRollback = {
      readingVerdict:       'readable',
      appliedVersionNumber: 4,
      versions:             [{
        versionNumber: 3, appliedAt: '2025-12-30T10:00:00+00:00', application: 'rollback', appliedThrough: 'api', rolledBackTo: 1,
      }, {
        versionNumber: 4, appliedAt: '2026-11-12T08:30:00+00:00', application: 'update-pipeline', appliedThrough: 'api', rolledBackTo: null,
      }],
    } as const;
    expect(ViewModeModel.earlierVersionItemsOf(withRollback, SURROUNDINGS)).toEqual([
      { versionNumber: 3, label: 'Version 3', description: 'Rolled back to version 1, 30 December 2025, 10:00' },
    ]);
    expect(ViewModeModel.earlierVersionItemsOf({ readingVerdict: 'absent' }, SURROUNDINGS)).toEqual([]);
  });
});

describe('an earlier version and its rollback', () => {
  test('the strip names the version and its day, and the question the version it is applied as', () => {
    expect(ViewModeModel.earlierVersionTextOf(versionOf(2), SURROUNDINGS)).toBe('Version 2, applied 10 November. Read only.');
    expect(ViewModeModel.rollbackQuestionOf(2, 3)).toBe('Roll back to version 2? It is applied as version 4.');
  });

  test('the warning counts the draft\'s changes, and only a draft with changes is discarded by the command', () => {
    expect(ViewModeModel.rollbackConsequenceOf(0)).toBeNull();
    expect(ViewModeModel.rollbackConsequenceOf(4)).toBe('The 4 changes of your draft are discarded.');
    expect(ViewModeModel.rollbackConsequenceOf(1)).toBe('The 1 change of your draft is discarded.');
    expect(ViewModeModel.rollbackCommandOf(2, 4)).toMatchObject({ kind: 'pipeline-rollback', versionNumber: 2, discardsDraft: true });
    expect(ViewModeModel.rollbackCommandOf(2, 0)).toMatchObject({ kind: 'pipeline-rollback', versionNumber: 2, discardsDraft: false });
  });

  test('an earlier version\'s route is pipeline/version/<n>, and no other item names one', () => {
    expect(ViewModeModel.earlierVersionRouteOf(2)).toEqual({ tab: 'pipeline', item: 'version/2' });
    expect(ViewModeModel.earlierVersionNumberOf('version/2')).toBe(2);
    expect(['version/0', 'version/02', 'version/x', 'version/', 'edit', null].map(ViewModeModel.earlierVersionNumberOf)).toEqual([null, null, null, null, null, null]);
  });
});
