/**
 * View mode's model against its own contract: the rows each phase draws from a definition, in the specification's order and with their
 * Details, a phase that is off as its one line, a repeated name told apart by its phase; the footer's words with and without a draft; the
 * earlier versions newest first; the rollback's question, warning and command; and the routes of an earlier version.
 */
import { describe, expect, test } from 'bun:test';

import { gateStatisticsOfThirtyRunsOf } from '../../../testing/GateStatisticsFixture.ts';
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
    expect(rowNamed('Plan')?.details).toEqual([
      { label: 'Work done by', value: { kind: 'text', text: 'Agent · Opus · high' } },
      { label: 'Context', value: { kind: 'chips', chips: ['spec.md', 'constitution.md'], emptyText: 'Nothing' } },
      { label: 'Delivers', value: { kind: 'chips', chips: ['plan.md', 'illustration-*.html', 'notes-*.md'], emptyText: '' } },
      { label: 'Bound', value: { kind: 'text', text: '75 turns until it first delivers' } },
      { label: 'How the plan is made', value: { kind: 'text', text: 'In a conversation with you' } },
    ]);
    expect(rowNamed('Builder')?.details.map((detail) => detail.label)).toEqual(['Work done by', 'Context', 'Bound']);
    expect(rowNamed('Re-review')?.details.slice(1)).toEqual([
      {
        label: 'Context',
        value: {
          kind: 'chips', chips: ['ticket.md', 'spec.md', 'plan.md', 'constitution.md'], emptyText: 'Nothing', afterWords: 'A snapshot of the code'
        }
      },
      { label: 'Bound', value: { kind: 'text', text: '75 turns' } },
      { label: 'Runs when', value: { kind: 'text', text: 'A fix is over 750 lines' } },
    ]);
    expect(rowNamed('Approve the code')?.details).toEqual([
      { label: 'Work done by', value: { kind: 'text', text: 'You' } },
      {
        label: 'You must sign off',
        value: {
          kind: 'chips', chips: [], emptyText: '', lead: 'The code of the ticket'
        }
      },
      {
        label: 'You also see',
        value: {
          kind: 'chips', chips: ['spec.md'], emptyText: '', lead: 'Notes of earlier reviews'
        }
      },
      { label: 'Show me', value: { kind: 'text', text: 'What changed since the version you signed off' } },
      { label: 'Asked again after the merge', value: { kind: 'text', text: 'When an agent\'s change at the merge is over 750 lines' } },
    ]);
    expect(rowNamed('Approve the plan and test criteria')?.details.slice(1, 3)).toEqual([
      { label: 'You must sign off', value: { kind: 'chips', chips: ['plan.md', 'test-criteria.md', 'illustration-*.html'], emptyText: 'Nothing' } },
      { label: 'You also see', value: { kind: 'chips', chips: ['notes-*.md'], emptyText: 'Nothing' } },
    ]);
    expect(rowNamed('Build gates')?.details).toEqual([
      { label: 'Work done by', value: { kind: 'text', text: 'Hephaestus' } },
      { label: 'Gates, typical time', value: { kind: 'chips', chips: ['lint', 'typecheck', 'test'], emptyText: 'No gate placed' } },
      { label: 'When a gate fails', value: { kind: 'text', text: 'Returns the work, at most 2 times' } },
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
    const phases = ViewModeModel.phasesOf(exampleRecordDefinition({ ticketPhase: { ...base.ticketPhase, specApproval: { ...base.ticketPhase.specApproval, enabled: false } } }));
    expect(phases[0]?.rows[1]).toMatchObject({
      name: 'Approve the spec', isOff: true, tag: 'Off', details: [],
    });
  });

  test('a gate step with no gate placed says so', () => {
    const base = exampleRecordDefinition();
    const phases = ViewModeModel.phasesOf(exampleRecordDefinition({ buildPhase: { ...base.buildPhase, buildGates: { ...base.buildPhase.buildGates, placedGateIds: [] } } }));
    expect(phases[1]?.rows[3]?.details[1]).toEqual({ label: 'Gates, typical time', value: { kind: 'chips', chips: [], emptyText: 'No gate placed' } });
  });

  test('a gate step that is off stays in place, muted, marked Off and with no Details; Airlock merge running no gates says so', () => {
    const base = exampleRecordDefinition();
    const phases = ViewModeModel.phasesOf(exampleRecordDefinition({
      buildPhase: { ...base.buildPhase, buildGates: { ...base.buildPhase.buildGates, enabled: false } },
      mergePhase: { ...base.mergePhase, airlockMerge: { ...base.mergePhase.airlockMerge, runMergeGates: false } },
    }));
    expect(phases[1]?.rows[3]).toMatchObject({
      name: 'Build gates', isOff: true, tag: 'Off', details: [],
    });
    const airlock = phases[3]?.rows.find((row) => row.rowKey === 'airlock-merge');
    expect(airlock?.isOff).toBe(false);
    expect(airlock?.details.map((detail) => detail.label)).toEqual(['Work done by', 'Gates, typical time', 'Re-review after a conflict']);
    expect(airlock?.details[1]).toEqual({ label: 'Gates, typical time', value: { kind: 'text', text: 'Runs no merge gates' } });
  });

  test('each placed gate carries its typical time where its figures are read, and a gate step that halts says so', () => {
    const base = exampleRecordDefinition();
    const definition = exampleRecordDefinition({ buildPhase: { ...base.buildPhase, buildGates: { ...base.buildPhase.buildGates, whenAGateFails: { kind: 'halts-for-you' } } }, });
    const figureSources = {
      statistics:  gateStatisticsOfThirtyRunsOf(definition, [{ milliseconds: 9_000, redCount: 6 }, { milliseconds: 41_000, redCount: 0 }]),
      profileRuns: [],
      inSetup:     false,
    };
    const buildGates = ViewModeModel.phasesOf(definition, { figureSources })[1]?.rows[3];
    expect(buildGates?.details.slice(1)).toEqual([
      { label: 'Gates, typical time', value: { kind: 'chips', chips: ['lint · 9 s', 'typecheck · 41 s', 'test'], emptyText: 'No gate placed' } },
      { label: 'When a gate fails', value: { kind: 'text', text: 'Halts for you' } },
    ]);
  });

  test('an agent step names the source of its instructions after who does its work, once it is read', () => {
    const rows = ViewModeModel.phasesOf(exampleRecordDefinition(), { instructionsTextOf: (stepKey) => (stepKey === 'builder' ? 'Your copy' : null) })
      .flatMap((phase) => phase.rows);
    expect(rows.find((row) => row.rowKey === 'builder')?.details.slice(0, 2)).toEqual([
      { label: 'Work done by', value: { kind: 'text', text: 'Agent · Opus · high' } },
      { label: 'Instructions', value: { kind: 'text', text: 'Your copy' } },
    ]);
    expect(rows.find((row) => row.rowKey === 'plan')?.details[1]?.label).toBe('Context');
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
    expect(ViewModeModel.footerNoteOf(justApplied, 0, SURROUNDINGS)).toBe('Version 1 · applied just now');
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
        versionNumber: 3, appliedAt: '2025-12-30T10:00:00+00:00', application: 'rollback', appliedThrough: 'api', rolledBackTo: 1, boardDocumentsCommit: null,
      }, {
        versionNumber: 4, appliedAt: '2026-11-12T08:30:00+00:00', application: 'update-pipeline', appliedThrough: 'api', rolledBackTo: null, boardDocumentsCommit: null,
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

describe('the hook points view mode draws', () => {
  test('each hook sits at its hook point among the rows, and the hook points between the phases follow their phase', () => {
    const phases = ViewModeModel.phasesOf(exampleRecordDefinition());
    const entriesOf = (index: number) => phases[index]?.entries.map((entry) => (entry.kind === 'row' ? entry.row.rowKey : `[${entry.hookPoint.hookPoint}]`));
    expect(entriesOf(0)).toEqual(['spec', '[after-the-spec-or-ticket-step]', 'approve-the-spec', 'plan', '[after-the-plan]', 'approve-the-plan-and-test-criteria']);
    expect(entriesOf(3)).toEqual(['approve-the-code', '[after-approve-the-code]', 'airlock-merge', 'done-on-main']);
    expect(phases.map((phase) => phase.hookPointAfter?.hookPoint ?? null)).toEqual(['after-the-ticket', 'after-the-build', 'after-the-review', 'after-the-merge']);
  });

  test('a hook\'s row carries its tag and every setting of its dialog in its Details', () => {
    const build = ViewModeModel.phasesOf(exampleRecordDefinition())[1];
    const [architectureCheck, postToStorefront] = build?.hookPointAfter?.hooks ?? [];
    expect([architectureCheck?.kind, architectureCheck?.tag]).toEqual(['agent', 'Returns the work']);
    expect(architectureCheck?.details.map((detail) => detail.label)).toEqual(['Work done by', 'Instructions', 'Context', 'Delivers', 'Network', 'Bound', 'When it says no']);
    expect(architectureCheck?.details.at(-1)?.value).toEqual({ kind: 'text', text: 'Returns the work, at most 2 times' });
    expect(postToStorefront?.details.map((detail) => detail.label)).toEqual(['Work done by', 'Command', 'Reads', 'Delivers', 'Network', 'Bound', 'Secrets', 'When it says no']);
  });

  test('a phase that is off counts the hooks kept after it, and a dormant hook point is marked so', () => {
    const base = exampleRecordDefinition();
    const kept = exampleRecordDefinition({
      reviewPhase: { ...base.reviewPhase, enabled: false },
      mergePhase:  { ...base.mergePhase, codeApprover: 'airlock-only' },
      hookPoints:  { ...base.hookPoints, 'after-the-review': base.hookPoints['after-the-build'] },
    });
    const phases = ViewModeModel.phasesOf(kept);
    expect([phases[2]?.keptHookCount, phases[2]?.hookPointAfter]).toEqual([2, null]);
    const dormant = phases[3]?.entries.find((entry) => entry.kind === 'hook-point');
    expect(dormant?.kind === 'hook-point' ? [dormant.hookPoint.name, dormant.hookPoint.isDormant] : null).toEqual(['after Approve the code', true]);
  });
});
