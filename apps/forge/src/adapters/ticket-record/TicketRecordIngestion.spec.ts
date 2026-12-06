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
const START_COMMIT = 'a'.repeat(40);
const END_COMMIT = 'b'.repeat(64);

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
  {
    entry:  'commit-recorded',
    moment: 'start',
    madeBy: {
      kind: 'step', rowId: 'builder', runIdentity: 'run-4', round: 2, jobId: 'job-4'
    },
    commit:     START_COMMIT,
    returnedBy: { kind: 'row', rowId: 'build-gates' },
    at:         AT,
  },
  {
    entry:  'commit-recorded',
    moment: 'end',
    madeBy: {
      kind: 'hook', rowId: 'after-build/format', runIdentity: 'run-5', round: 1, jobId: 'job-5'
    },
    commit:     null,
    returnedBy: null,
    at:         AT,
  },
  {
    entry:  'commit-recorded',
    moment: 'start',
    madeBy: {
      kind: 'bring-up', rowId: 'approve-the-code', runIdentity: 'run-6', round: 1, jobId: 'job-6'
    },
    commit:     END_COMMIT,
    returnedBy: { kind: 'customs' },
    at:         AT,
  },
  {
    entry:  'commit-recorded',
    moment: 'end',
    madeBy: {
      kind: 'airlock', rowId: 'airlock-merge', part: 'landing', runIdentity: 'run-7', round: 1, jobId: 'job-7'
    },
    commit:     END_COMMIT,
    returnedBy: null,
    at:         AT,
  },
  {
    entry:  'commit-recorded',
    moment: 'start',
    madeBy: {
      kind: 'person', rowId: 'approve-the-code', review: 1, userId: 'USER'
    },
    commit:     START_COMMIT,
    returnedBy: null,
    at:         AT,
  },
  {
    entry:  'commit-recorded',
    moment: 'start',
    madeBy: {
      kind: 'person', rowId: 'after-review/approve', review: null, userId: 'USER'
    },
    commit:     START_COMMIT,
    returnedBy: null,
    at:         AT,
  },
  {
    entry: 'commit-recorded', moment: 'end', madeBy: { kind: 'by-hand', move: 'abandoned', userId: 'USER' }, commit: END_COMMIT, returnedBy: null, at: AT,
  },
  {
    entry: 'approval-moved-past', approvalRowId: 'approve-plan', fileName: 'plan.md', version: PLAN_VERSION, reason: 'Read in the meeting.', userId: 'USER', at: AT,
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
    expect(readingOf(STORED_TEXT)).toEqual({ verdict: 'read', record: { formatVersion: 2, ticketNumber: TICKET, entries: [...EVERY_KIND_OF_ENTRY] } });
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
    expect(readingOf(textOf(TicketRecordWriter.contentsOf(TICKET, [])))).toEqual({ verdict: 'read', record: { formatVersion: 2, ticketNumber: TICKET, entries: [] } });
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
    expect(sentenceOf(STORED_TEXT.replace('"waiver-granted"', '"note-added"'))).toBe(
      'entries[8].entry is "note-added", which is not one of artifact-version, artifact-withdrawn, sign-off, waiver-granted, commit-recorded, approval-moved-past',
    );
    expect(sentenceOf(STORED_TEXT.replace('"reason":', '"extra": 1, "reason":'))).toBe(
      'entries[8].extra is not a key of entries[8]; the keys are entry, acceptanceItem, reason, userId, reviewRound, at',
    );
  });

  test('a commit that is not a full object name, and a start made by hand, are refused', () => {
    expect(sentenceOf(STORED_TEXT.replace(`"commit": "${START_COMMIT}"`, '"commit": "a1b2c3d"'))).toBe(
      'entries[9].commit is not the full name of a commit, 40 or 64 lower-case hexadecimal digits',
    );
    const byHandMoment = (moment: string): string => `"moment": "${moment}",\n      "madeBy": {\n        "kind": "by-hand"`;
    expect(sentenceOf(STORED_TEXT.replace(byHandMoment('end'), byHandMoment('start')))).toBe(
      'entries[15].moment is "start", which is not one of end',
    );
  });

  test('a format before this one is older, and one after it is not read', () => {
    expect(readingOf(STORED_TEXT.replace('"formatVersion": 2', '"formatVersion": 1'))).toEqual({ verdict: 'older-format', formatVersion: 1 });
    expect(sentenceOf(STORED_TEXT.replace('"formatVersion": 2', '"formatVersion": 3'))).toBe('formatVersion is 3, and this build reads 2');
  });
});
