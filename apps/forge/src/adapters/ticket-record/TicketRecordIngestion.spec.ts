/**
 * The record reads back as written for every entry kind, a write of what was read is byte identical, a change of whitespace keeps it sound,
 * and any other change made by hand, an entry kind or key this build does not know, or another ticket's record reads as damaged.
 */
import { describe, expect, test } from 'bun:test';

import type { TicketRecordEntry }     from '../../domain/tracker-model/@types/TicketRecord.ts';
import { ArtifactVersionUtil }        from '../../shared/utils/ArtifactVersionUtil.ts';
import { TicketRecordIngestion }      from './TicketRecordIngestion.ts';
import { TicketRecordProblemWording } from './TicketRecordProblemWording.ts';
import { TicketRecordWriter }         from './TicketRecordWriter.ts';

const TICKET = '003';
const AT = '2026-12-02T09:00:00+01:00';
const PLAN_VERSION = ArtifactVersionUtil.versionOfText('plan');

const EVERY_KIND_OF_ENTRY: readonly TicketRecordEntry[] = [
  {
    entry:       'artifact-version',
    fileName:    'plan.md',
    version:     PLAN_VERSION,
    byteCount:   4,
    at:          AT,
    deliveredBy: {
      kind: 'agent', rowId: 'plan', runIdentity: 'run-1', jobId: 'job-1'
    },
  },
  {
    entry: 'artifact-version', fileName: 'report.html', version: PLAN_VERSION, byteCount: 4, at: AT, deliveredBy: { kind: 'script', rowId: 'report', runIdentity: 'run-2' },
  },
  {
    entry: 'artifact-version', fileName: 'plan.md', version: PLAN_VERSION, byteCount: 4, at: AT, deliveredBy: { kind: 'person', rowId: 'plan', userId: 'USER' },
  },
  {
    entry: 'artifact-version', fileName: 'plan.md', version: PLAN_VERSION, byteCount: 4, at: AT, deliveredBy: { kind: 'edit-session', rowId: 'plan', jobId: 'job-2' },
  },
  {
    entry: 'artifact-version', fileName: 'code-approval-notes-1.md', version: PLAN_VERSION, byteCount: 0, at: AT, deliveredBy: { kind: 'kept-by-forge', rowId: 'approve-code' },
  },
  {
    entry: 'artifact-withdrawn', fileName: 'report.html', rowId: 'report', runIdentity: 'run-3', at: AT
  },
  {
    entry: 'sign-off', subject: { kind: 'artifact', fileName: 'plan.md' }, version: PLAN_VERSION, userId: 'USER', approvalRowId: 'approve-plan', at: AT,
  },
  {
    entry: 'sign-off', subject: { kind: 'code' }, version: 'a1b2c3d', userId: 'USER', approvalRowId: 'approve-code', at: AT
  },
  {
    entry: 'waiver-granted', acceptanceItem: 2, reason: 'Covered by the gate.', userId: 'USER', reviewRound: 1, at: AT
  },
];

const textOf = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

function readingOf(text: string, expectedTicketNumber = TICKET): ReturnType<TicketRecordIngestion['read']> {
  return new TicketRecordIngestion(bytesOf(text), expectedTicketNumber).read();
}

function sentenceOf(text: string): string | null {
  const reading = readingOf(text);
  return reading.verdict === 'damaged' ? TicketRecordProblemWording.sentenceOf(reading.problem) : null;
}

const STORED_TEXT = textOf(TicketRecordWriter.contentsOf(TICKET, EVERY_KIND_OF_ENTRY));

describe('a sound record', () => {
  test('reads back every kind of entry as written, in order', () => {
    expect(readingOf(STORED_TEXT)).toEqual({ verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET, entries: [...EVERY_KIND_OF_ENTRY] } });
  });

  test('is written back byte for byte, whatever order the entries\' keys came in', () => {
    const reading = readingOf(STORED_TEXT);
    if (reading.verdict !== 'read') throw new Error('the record did not read');
    const reordered = reading.record.entries.map((entry) => Object.fromEntries(Object.entries(entry).reverse()) as unknown as TicketRecordEntry);
    expect(textOf(TicketRecordWriter.contentsOf(TICKET, reordered))).toBe(STORED_TEXT);
  });

  test('stays sound after a change of whitespace or of the order of its keys', () => {
    expect(readingOf(JSON.stringify(JSON.parse(STORED_TEXT))).verdict).toBe('read');
    const document = JSON.parse(STORED_TEXT) as Record<string, unknown>;
    expect(readingOf(JSON.stringify(Object.fromEntries(Object.entries(document).reverse()))).verdict).toBe('read');
  });

  test('with no entry is sound too', () => {
    expect(readingOf(textOf(TicketRecordWriter.contentsOf(TICKET, [])))).toEqual({ verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET, entries: [] } });
  });
});

describe('a damaged record', () => {
  test('a value changed by hand differs from the seal', () => {
    expect(readingOf(STORED_TEXT.replace('Covered by the gate.', 'Covered by hand.'))).toEqual({ verdict: 'damaged', problem: { code: 'seal-differs' } });
  });

  test('an entry removed by hand differs from the seal', () => {
    const document = JSON.parse(STORED_TEXT) as { entries: unknown[] };
    expect(sentenceOf(JSON.stringify({ ...document, entries: document.entries.slice(1) }))).toBe('its seal does not match what it holds, so it was changed by hand');
  });

  test('another ticket\'s record is named as such', () => {
    expect(readingOf(STORED_TEXT, '004')).toEqual({ verdict: 'damaged', problem: { code: 'names-another-ticket', storedTicketNumber: TICKET } });
  });

  test('an entry kind and a key this build does not know are refused', () => {
    expect(sentenceOf(STORED_TEXT.replace('"waiver-granted"', '"commit-recorded"'))).toBe(
      'entries[8].entry is "commit-recorded", which is not one of artifact-version, artifact-withdrawn, sign-off, waiver-granted',
    );
    expect(sentenceOf(STORED_TEXT.replace('"reason":', '"extra": 1, "reason":'))).toBe(
      'entries[8].extra is not a key of entries[8]; the keys are entry, acceptanceItem, reason, userId, reviewRound, at',
    );
  });

  test('a format before the first is older, and one after it is not read', () => {
    expect(readingOf(STORED_TEXT.replace('"formatVersion": 1', '"formatVersion": 0'))).toEqual({ verdict: 'older-format', formatVersion: 0 });
    expect(sentenceOf(STORED_TEXT.replace('"formatVersion": 1', '"formatVersion": 2'))).toBe('formatVersion is 2, and this build reads 1');
  });
});
