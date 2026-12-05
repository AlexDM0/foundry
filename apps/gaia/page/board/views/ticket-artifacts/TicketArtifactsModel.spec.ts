/**
 * A ticket's artifacts as its page shows them. What matters: the files by phase in the pipeline's order, each with its standing and its
 * deliverer, a hook's among them; names from the pipeline the ticket runs on, so a hook a later version dropped keeps its name; the head's step
 * and phase at each place of the flow; and the alerts of a damaged file, a held ticket and a hook that could not run.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardTicketArtifactDocument } from '../../../@types/board/TicketArtifactsDocuments.ts';
import { BoardRouter }                      from '../../../shared/BoardRouter.ts';
import { hookWaitArtifacts }                from '../../testing/HookWaitFixture.ts';
import { EXAMPLE_BOARD_LIMITS }             from '../../testing/PageLimitsFixture.ts';
import { PIPELINE_FIXTURE_NOW }             from '../../testing/PipelineFixture.ts';
import {
  ARTIFACTS_TICKET_ID,
  exampleArtifactVersion,
  META_DAMAGED_REASON,
  SECURITY_SCAN_HOOK,
  STORAGE_UNREACHABLE_REASON,
  ticketArtifactsOf
} from '../../testing/TicketArtifactsFixture.ts';
import { exampleTicketPipelineAt }                     from '../../testing/TicketPipelineFixture.ts';
import { TimeUtil }                                    from '../../utils/TimeUtil.ts';
import { TicketArtifactsModel, type ArtifactRowModel } from './TicketArtifactsModel.ts';

const SURROUNDINGS = { now: PIPELINE_FIXTURE_NOW, slices: TimeUtil.timestampSlicesOf({ limits: EXAMPLE_BOARD_LIMITS }) };

const DAMAGED_FILE_BODY = [
  'Its content was changed outside forge after version 7d02.',
  'Forge will not use the file and does not take the change as an edit.',
  'Undo the change in the ticket\'s folder and forge uses it again.',
].join(' ');

function rowsOf(name: Parameters<typeof ticketArtifactsOf>[0]): readonly ArtifactRowModel[] {
  return TicketArtifactsModel.listModelOf(ticketArtifactsOf(name), SURROUNDINGS).groups.flatMap((group) => group.rows);
}

function rowOf(name: Parameters<typeof ticketArtifactsOf>[0], fileName: string): ArtifactRowModel {
  const row = rowsOf(name).find((candidate) => candidate.fileName === fileName);
  if (row === undefined) throw new Error(`no row ${fileName}`);
  return row;
}

function deliveredTextOf(row: ArtifactRowModel): string {
  return row.delivered.kind === 'words' ? row.delivered.text : `${row.delivered.lead}${row.delivered.versionDigits}${row.delivered.trail}`;
}

describe('a ticket\'s artifacts in its build', () => {
  test('groups the files by phase in the pipeline\'s order, the ticket\'s own document and meta.json first, a phase with none left out', () => {
    const { groups } = TicketArtifactsModel.listModelOf(ticketArtifactsOf('building'), SURROUNDINGS);
    expect(groups.map((group) => [group.title, group.rows.map((row) => row.fileName)])).toEqual([
      ['Ticket', ['spec.md', 'meta.json', 'plan.md', 'illustration-retry-flow.html', 'notes-risks.md', 'test-criteria.md']],
      ['Build', ['architecture-report.md']],
      ['After the merge', ['changelog-note.md']],
    ]);
  });

  test('a delivered file names its version, who delivered it and when, its earlier versions, and the action that opens it', () => {
    const spec = rowOf('building', 'spec.md');
    expect([deliveredTextOf(spec), spec.earlierVersionsText, spec.earlierVersions.map((version) => version.versionDigits)]).toEqual([
      'Version 2b7e · Spec, yesterday 15:40',
      '2 earlier versions',
      ['8e44', '1a90'],
    ]);
    expect(spec.open).toEqual({ label: 'Open', accessibleName: 'Open spec.md', route: BoardRouter.artifactEditorRouteOf(ARTIFACTS_TICKET_ID, 'spec.md') });
    expect(rowOf('building', 'illustration-retry-flow.html').open?.label).toBe('Preview');
  });

  test('the sign-off column: signed off at a version, also available, or nothing for a file at its step', () => {
    expect(rowOf('building', 'spec.md').signOff).toEqual({ kind: 'signed-off', versionDigits: '2b7e', trail: ' · yesterday 16:10' });
    expect(rowOf('building', 'notes-risks.md').signOff).toEqual({ kind: 'also-available' });
    expect(rowOf('building', 'architecture-report.md').signOff).toEqual({ kind: 'none' });
  });

  test('the notes of a review stand right after meta.json, kept by forge, and open in the editor', () => {
    const building = ticketArtifactsOf('building');
    if (building.listing.verdict !== 'listed') throw new Error('the list is held');
    const meta = building.listing.artifacts.find((artifact) => artifact.fileName === 'meta.json');
    if (meta === undefined) throw new Error('no meta.json');
    const notesVersion = exampleArtifactVersion('8c3d', '2026-11-12T08:50:00+00:00', 'approve-the-code');
    const notes: BoardTicketArtifactDocument = {
      ...meta, fileName: 'code-approval-notes-1.md', lastWrittenAt: null, currentVersion: notesVersion,
    };
    const artifacts = [...building.listing.artifacts.slice(0, 2), notes, ...building.listing.artifacts.slice(2)];
    const rows = TicketArtifactsModel.listModelOf({ ...building, listing: { verdict: 'listed', artifacts } }, SURROUNDINGS).groups[0]?.rows ?? [];
    const notesRow = rows[2];
    expect(rows.slice(0, 3).map((row) => row.fileName)).toEqual(['spec.md', 'meta.json', 'code-approval-notes-1.md']);
    expect([notesRow === undefined ? null : deliveredTextOf(notesRow), notesRow?.open?.route]).toEqual([
      'Kept by forge, today 08:50', BoardRouter.artifactEditorRouteOf(ARTIFACTS_TICKET_ID, 'code-approval-notes-1.md'),
    ]);
  });

  test('meta.json is kept by forge, with the time of its last entry and nothing to sign off', () => {
    const meta = rowOf('building', 'meta.json');
    expect([deliveredTextOf(meta), meta.signOff.kind, meta.isMuted]).toEqual(['Kept by forge, today 08:41', 'none', false]);
  });

  test('a file not delivered yet is muted, names who delivers it and what a pattern expects, and offers nothing to open', () => {
    expect(rowsOf('nothing-delivered').filter((row) => row.isMuted).map(deliveredTextOf)).toEqual([
      'Not delivered yet · Spec',
      'Not delivered yet · Plan',
      'Not delivered yet · Plan, any number',
      'Not delivered yet · Plan, at least one, at most 5',
      'Not delivered yet · Test criteria',
      'Not delivered yet · Builder',
      'Not delivered yet · Changelog note',
    ]);
    expect(rowsOf('nothing-delivered').filter((row) => row.isMuted).every((row) => row.open === null)).toBe(true);
  });
});

describe('a file changed outside forge', () => {
  test('stands over the list as an alert naming the file and its version, with the ticket\'s folder; its row says Damaged and opens nothing', () => {
    const { alerts } = TicketArtifactsModel.listModelOf(ticketArtifactsOf('file-damaged'), SURROUNDINGS);
    expect(alerts).toEqual([{
      fileName:     'test-criteria.md',
      title:        'no longer matches its record',
      body:         DAMAGED_FILE_BODY,
      offersFolder: true,
    }]);
    const row = rowOf('file-damaged', 'test-criteria.md');
    expect([deliveredTextOf(row), row.signOff, row.open]).toEqual(['Version 7d02 · Test criteria, today 08:27', { kind: 'damaged' }, null]);
  });
});

describe('a withdrawn file', () => {
  test('keeps its row with its last version, opens that version by its hash, and has nothing to sign off', () => {
    const row = rowOf('file-withdrawn', 'notes-risks.md');
    const lastVersion = '91bd'.padEnd(64, '0');
    expect([deliveredTextOf(row), row.signOff, row.isMuted]).toEqual(['Withdrawn · version 91bd · Plan, today 08:05', { kind: 'none' }, false]);
    expect(row.open?.route).toEqual(BoardRouter.artifactsRouteOf(ARTIFACTS_TICKET_ID, { fileName: 'notes-risks.md', version: lastVersion }));
  });

  test('opened, its last version says it was withdrawn, not that it is an earlier one', () => {
    const opened = TicketArtifactsModel.openedArtifactOf(ticketArtifactsOf('file-withdrawn'), 'notes-risks.md', '91bd'.padEnd(64, '0'), SURROUNDINGS);
    expect(opened?.line).toBe('Withdrawn · the last version · Plan, today 08:05');
  });
});

describe('the group after the merge', () => {
  test('lists last, after every phase, what is delivered after the merge', () => {
    const building = ticketArtifactsOf('building');
    if (building.listing.verdict !== 'listed') throw new Error('the building fixture is listed');
    const [spec] = building.listing.artifacts;
    if (spec === undefined) throw new Error('the building fixture has no files');
    const afterTheMerge = {
      ...spec,
      fileName:        'changelog-note.md',
      group:           'after-the-merge' as const,
      deliveringRowId: 'done-on-main' as const,
      standing:        'not-delivered-yet' as const,
      currentVersion:  null,
      earlierVersions: [],
      signOffs:        [],
      stepStanding:    'before-its-step' as const,
      deliversEntry:   null,
    };
    const withoutTheNote = building.listing.artifacts.filter((file) => file.group !== 'after-the-merge');
    const document = { ...building, listing: { verdict: 'listed' as const, artifacts: [afterTheMerge, ...withoutTheNote] } };
    const { groups } = TicketArtifactsModel.listModelOf(document, SURROUNDINGS);
    expect(groups.map((group) => group.title)).toEqual(['Ticket', 'Build', 'After the merge']);
    expect(groups.at(-1)?.rows.map((row) => [row.fileName, deliveredTextOf(row)])).toEqual([['changelog-note.md', 'Not delivered yet · Done on main']]);
  });

  test('a hook\'s file not delivered yet stands under the hook that delivers it, named by the ticket\'s own pipeline', () => {
    expect(deliveredTextOf(rowOf('building', 'changelog-note.md'))).toBe('Not delivered yet · Changelog note');
    const building = ticketArtifactsOf('building');
    const withoutItsHook = { ...building, pipeline: { ...building.pipeline, hookPoints: building.pipeline.hookPoints.filter((list) => list.hookPoint !== 'after-the-merge') } };
    const rows = TicketArtifactsModel.listModelOf(withoutItsHook, SURROUNDINGS).groups.flatMap((group) => group.rows);
    expect(rows.find((row) => row.fileName === 'changelog-note.md')?.delivered).toEqual({ kind: 'words', text: 'Not delivered yet · hook-4' });
  });
});

describe('a hook that could not run', () => {
  test('its file reads not delivered, muted, and a version a hook delivered names the hook', () => {
    const document = { ...hookWaitArtifacts(), currentStep: 'after-the-plan' as const, pipeline: exampleTicketPipelineAt('after-the-plan') };
    const rows = TicketArtifactsModel.listModelOf(document, SURROUNDINGS, 'hook-1').groups.flatMap((group) => group.rows);
    const testCriteria = rows.find((row) => row.fileName === 'test-criteria.md');
    expect([testCriteria?.isMuted, testCriteria === undefined ? null : deliveredTextOf(testCriteria)]).toEqual([true, 'Not delivered']);
    expect(rows.find((row) => row.fileName === 'changelog-note.md')?.delivered).toEqual({ kind: 'words', text: 'Not delivered yet · Changelog note' });
    expect(TicketArtifactsModel.rowNameIn('hook-1', document.pipeline)).toBe('Test criteria');
  });
});

describe('a ticket filed under an earlier version of its pipeline', () => {
  test('a file a hook delivered at a passed hook point names that hook from the ticket\'s own list, though the applied version dropped it', () => {
    const document = ticketArtifactsOf('filed-under-an-earlier-version');
    const passed = document.pipeline.hookPoints.find((list) => list.hookPoint === 'after-the-build');
    expect([passed?.standing, passed?.pipelineVersion, passed?.hooks.map((hook) => hook.name)]).toEqual(['passed', 2, [SECURITY_SCAN_HOOK.name]]);
    expect(deliveredTextOf(rowOf('filed-under-an-earlier-version', 'security-report.md'))).toBe('Version 5e6f · Security scan, today 08:58');
  });
});

describe('where the ticket stands', () => {
  test('names its step over its phase, a hook point by its hooks, and the main line with no phase', () => {
    const building = ticketArtifactsOf('building');
    const placeAt = (currentStep: typeof building.currentStep) => TicketArtifactsModel.placeOf({ ...building, currentStep, pipeline: exampleTicketPipelineAt(currentStep) });
    expect([
      placeAt('spec'),
      placeAt('approve-the-plan-and-test-criteria'),
      placeAt('builder'),
      placeAt('after-the-build'),
      placeAt('re-review'),
      placeAt('airlock-merge'),
      placeAt('after-the-merge'),
      placeAt('done-on-main'),
    ]).toEqual([
      { stepName: 'Spec', phaseName: 'Ticket phase' },
      { stepName: 'Approve the plan and test criteria', phaseName: 'Ticket phase' },
      { stepName: 'Builder', phaseName: 'Build phase' },
      { stepName: 'Architecture check, Post to #storefront', phaseName: 'Build phase' },
      { stepName: 'Re-review', phaseName: 'Review phase' },
      { stepName: 'Airlock merge', phaseName: 'Merge phase' },
      { stepName: 'Changelog note', phaseName: 'After the merge' },
      { stepName: 'Done on main', phaseName: null },
    ]);
  });

  test('reads a step\'s name from the ticket\'s own pipeline, not the one forge proposes', () => {
    const building = ticketArtifactsOf('building');
    const renamed = { ...building.pipeline, buildPhase: { ...building.pipeline.buildPhase, builder: { ...building.pipeline.buildPhase.builder, name: 'Implementer' } } };
    expect(TicketArtifactsModel.placeOf({ ...building, pipeline: renamed })).toEqual({ stepName: 'Implementer', phaseName: 'Build phase' });
  });
});

describe('a held ticket', () => {
  test('a damaged meta.json holds the list: the alert alone, with the forge\'s reason and the folder', () => {
    const model = TicketArtifactsModel.listModelOf(ticketArtifactsOf('meta-damaged'), SURROUNDINGS);
    expect(model.groups).toEqual([]);
    expect(model.alerts.map((alert) => [alert.fileName, alert.title, alert.body.startsWith(META_DAMAGED_REASON), alert.offersFolder])).toEqual([
      ['meta.json', 'no longer matches its record', true, true],
    ]);
  });

  test('a storage that cannot be reached holds the list with the forge\'s reason and no folder', () => {
    const model = TicketArtifactsModel.listModelOf(ticketArtifactsOf('storage-unreachable'), SURROUNDINGS);
    expect(model.alerts).toEqual([{
      fileName:     null,
      title:        'The ticket\'s storage cannot be reached',
      body:         `${STORAGE_UNREACHABLE_REASON} No run of this ticket starts until the storage can be reached again.`,
      offersFolder: false,
    }]);
  });
});

describe('an opened file', () => {
  test('shows the current version by default and an earlier one the route names, by its name\'s kind', () => {
    const document = ticketArtifactsOf('building');
    const current = TicketArtifactsModel.openedArtifactOf(document, 'spec.md', null, SURROUNDINGS);
    expect(current).toEqual({
      fileName: 'spec.md', showing: 'markdown', version: null, versionDigits: '2b7e', line: 'The current version · Spec, yesterday 15:40',
    });
    const earlierVersion = '1a90'.padEnd(64, '0');
    expect(TicketArtifactsModel.openedArtifactOf(document, 'spec.md', earlierVersion, SURROUNDINGS)?.line).toBe('An earlier version · Spec, yesterday 14:02');
    expect(TicketArtifactsModel.openedArtifactOf(document, 'spec.md', 'ffff', SURROUNDINGS)).toBeNull();
    expect(TicketArtifactsModel.openedArtifactOf(document, 'absent.md', null, SURROUNDINGS)).toBeNull();
  });

  test('reads a name\'s kind: markdown, HTML, or any other file as text', () => {
    expect(['plan.md', 'flow.HTML', 'page.htm', 'meta.json'].map(TicketArtifactsModel.showingOf)).toEqual(['markdown', 'html', 'html', 'text']);
  });
});

describe('the artifacts route', () => {
  test('names the ticket, a file and a version, and reads back what it names', () => {
    const routes = [
      BoardRouter.artifactsRouteOf('142'),
      BoardRouter.artifactsRouteOf('142', { fileName: 'spec.md', version: null }),
      BoardRouter.artifactsRouteOf('142', { fileName: 'spec.md', version: 'abcd' }),
    ];
    expect(routes.map((route) => route.item)).toEqual(['ticket/142', 'ticket/142/file/spec.md', 'ticket/142/file/spec.md/version/abcd']);
    expect(routes.map(BoardRouter.artifactsOfRoute)).toEqual([
      { ticketId: '142', file: null },
      { ticketId: '142', file: { fileName: 'spec.md', version: null } },
      { ticketId: '142', file: { fileName: 'spec.md', version: 'abcd' } },
    ]);
    expect(BoardRouter.artifactsOfRoute({ tab: 'artifacts', item: 'ticket/142/file' })).toBeNull();
    expect(BoardRouter.menuEntryOf('artifacts')).toBe('tickets');
  });
});
