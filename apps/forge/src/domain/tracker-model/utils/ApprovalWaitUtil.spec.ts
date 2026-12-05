/**
 * What an approval asks for, as a pure reading: each file of its list the record holds, matched by pattern, and the code where it is handed
 * over; a file's standing against its newest sign-off of this pass. What matters: a file nothing delivered asks for nothing [174], a file
 * changed after its sign-off is asked again [24], and the approval passes only with every file signed off at its current version.
 */
import { describe, expect, test } from 'bun:test';

import type { TicketRecord } from '../@types/TicketRecord.ts';
import { ApprovalWaitUtil }  from './ApprovalWaitUtil.ts';

const AT = '2026-12-05T10:00:00+01:00';

function recordHolding(...files: [string, string][]): TicketRecord {
  return {
    formatVersion: 1,
    ticketNumber:  '001',
    entries:       files.map(([fileName, version]) => ({
      entry: 'artifact-version', fileName, version, byteCount: 1, at: AT, deliveredBy: { kind: 'person', rowId: 'spec', userId: 'USER' }
    })),
  };
}

describe('the files an approval asks for', () => {
  test('are the record\'s files each entry matches, once each, in the list\'s order; an entry nothing delivered asks for nothing', () => {
    const files = ApprovalWaitUtil.filesOf({
      mustSignOff: [{ kind: 'delivered-file', fileName: 'notes-*.md' }, { kind: 'delivered-file', fileName: 'spec.md' }, { kind: 'delivered-file', fileName: 'risks.md' }],
      record:      recordHolding(['spec.md', '1'], ['notes-a.md', '2'], ['notes-b.md', '3'], ['spec.md', '4']),
      codeVersion: null,
      signOffs:    [],
    });
    expect(files.map((file) => [file.subject.kind === 'artifact' ? file.subject.fileName : 'code', file.currentVersion])).toEqual([
      ['notes-a.md', '2'], ['notes-b.md', '3'], ['spec.md', '4'],
    ]);
  });

  test('hold the code at the commit handed over, and none where no commit was handed over', () => {
    const reading = { mustSignOff: [{ kind: 'the-code' } as const], record: null, signOffs: [], };
    expect(ApprovalWaitUtil.filesOf({ ...reading, codeVersion: 'c0ffee' })).toEqual([{
      subject: { kind: 'code' }, currentVersion: 'c0ffee', signedVersion: null, standing: 'to-sign-off'
    }]);
    expect(ApprovalWaitUtil.filesOf({ ...reading, codeVersion: null })).toEqual([]);
  });
});

describe('an approval passes', () => {
  const reading = {
    mustSignOff: [{ kind: 'delivered-file' as const, fileName: 'spec.md' }, { kind: 'delivered-file' as const, fileName: 'notes.md' }],
    record:      recordHolding(['spec.md', '1'], ['notes.md', '2']),
    codeVersion: null,
  };

  test('only once every file has a sign-off at its current version', () => {
    const oneSigned = ApprovalWaitUtil.filesOf({ ...reading, signOffs: [{ subject: { kind: 'artifact', fileName: 'spec.md' }, version: '1' }] });
    expect(oneSigned.map((file) => file.standing)).toEqual(['signed-off', 'to-sign-off']);
    expect(ApprovalWaitUtil.hasPassed(oneSigned)).toBe(false);
    const bothSigned = ApprovalWaitUtil.filesOf({
      ...reading,
      signOffs: [{ subject: { kind: 'artifact', fileName: 'spec.md' }, version: '1' }, { subject: { kind: 'artifact', fileName: 'NOTES.md' }, version: '2' }],
    });
    expect(ApprovalWaitUtil.hasPassed(bothSigned)).toBe(true);
  });

  test('not while a file signed off at an older version is asked again', () => {
    const files = ApprovalWaitUtil.filesOf({
      ...reading,
      signOffs: [{ subject: { kind: 'artifact', fileName: 'spec.md' }, version: '0' }, { subject: { kind: 'artifact', fileName: 'notes.md' }, version: '2' }],
    });
    expect(files.map((file) => file.standing)).toEqual(['asked-again', 'signed-off']);
    expect(ApprovalWaitUtil.hasPassed(files)).toBe(false);
  });

  test('at once where it asks for nothing', () => {
    expect(ApprovalWaitUtil.hasPassed([])).toBe(true);
  });
});
