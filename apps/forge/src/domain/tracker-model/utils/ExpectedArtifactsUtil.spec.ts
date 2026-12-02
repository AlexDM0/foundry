/** A run's shortfall at its end: an entry short of the row's current files, or a matching file too large; the role's row. */
import { describe, expect, test } from 'bun:test';

import type { JobRole }                         from '../@types/Job.ts';
import type { DeliversEntry }                   from '../@types/Pipeline.ts';
import type { TicketRecord, TicketRecordEntry } from '../@types/TicketRecord.ts';
import { ExpectedArtifactsUtil }                from './ExpectedArtifactsUtil.ts';

const AT = '2026-12-02T10:00:00.000Z';

const DELIVERS: readonly DeliversEntry[] = [
  { fileName: 'summary.md', expects: { kind: 'exactly-one' } },
  { fileName: 'risks.md', expects: { kind: 'exactly-one' } },
  { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } },
];

function versionOf(fileName: string, rowId: string): TicketRecordEntry {
  return {
    entry:       'artifact-version',
    fileName,
    version:     'a'.repeat(64),
    byteCount:   5,
    at:          AT,
    deliveredBy: {
      kind: 'agent', rowId, runIdentity: 'J1/1', jobId: 'J1'
    },
  };
}

function recordOf(entries: TicketRecordEntry[]): TicketRecord {
  return { formatVersion: 1, ticketNumber: '001', entries };
}

describe('the shortfall at a run\'s end', () => {
  test('is none once each expected entry holds a current file of the row', () => {
    const shortfall = ExpectedArtifactsUtil.shortfallAtRunEndOf(DELIVERS, recordOf([versionOf('summary.md', 'builder'), versionOf('risks.md', 'builder')]), 'builder', []);
    expect(ExpectedArtifactsUtil.shortfallIsNone(shortfall)).toBe(true);
  });

  test('names an entry short of its file, a withdrawn file counting as none and another row\'s file not counting', () => {
    const entries: TicketRecordEntry[] = [
      versionOf('summary.md', 'builder'),
      {
        entry: 'artifact-withdrawn', fileName: 'summary.md', rowId: 'builder', runIdentity: 'J1/1', at: AT
      },
      versionOf('risks.md', 'reviewer'),
    ];
    expect(ExpectedArtifactsUtil.shortfallAtRunEndOf(DELIVERS, recordOf(entries), 'builder', [])).toEqual({ missing: ['summary.md', 'risks.md'], tooLarge: [] });
  });

  test('names a too large file that matches an entry, and none that matches nothing', () => {
    expect(ExpectedArtifactsUtil.shortfallAtRunEndOf(DELIVERS, null, 'builder', ['notes-a.md', 'film.mov']).tooLarge).toEqual(['notes-a.md']);
  });

  test('an empty Delivers expects nothing, as forge\'s default builder', () => {
    expect(ExpectedArtifactsUtil.shortfallIsNone(ExpectedArtifactsUtil.shortfallAtRunEndOf([], null, 'builder', []))).toBe(true);
  });
});

test('the row of each role that hands over, and none for any other', () => {
  const roles: readonly (JobRole | null)[] = ['builder', 'reviewer', 're-reviewer', 'conflict-re-reviewer', 'assistant', null];
  expect(roles.map((role) => ExpectedArtifactsUtil.deliveringRowOfRole(role)))
    .toEqual(['builder', 'reviewer', 're-review', null, null, null]);
});
