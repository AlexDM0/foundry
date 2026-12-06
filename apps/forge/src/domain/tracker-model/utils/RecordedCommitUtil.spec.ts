/**
 * The commits a record names: what matters is that a commit entry's commit and a sign-off of the code count, a null end, a file's sign-off
 * and a version that is no commit do not, and that a commit named twice, as an end and the next start, is one commit.
 */
import { expect, test } from 'bun:test';

import type { TicketRecordEntry } from '../@types/TicketRecord.ts';
import { RecordedCommitUtil }     from './RecordedCommitUtil.ts';

const AT = '2026-12-05T10:00:00.000Z';
const FIRST_COMMIT = 'a'.repeat(40);
const SECOND_COMMIT = 'b'.repeat(64);

function builderEntry(moment: 'start' | 'end', commit: string | null): TicketRecordEntry {
  return {
    entry:  'commit-recorded',
    moment,
    madeBy: {
      kind: 'step', rowId: 'builder', runIdentity: 'run-1', round: 1, jobId: 'J1'
    },
    commit,
    returnedBy: null,
    at:         AT,
  };
}

test('a full commit name is 40 or 64 lower-case hexadecimal digits, and nothing else', () => {
  expect(RecordedCommitUtil.commitNameIsFull(FIRST_COMMIT)).toBe(true);
  expect(RecordedCommitUtil.commitNameIsFull(SECOND_COMMIT)).toBe(true);
  expect(RecordedCommitUtil.commitNameIsFull('')).toBe(false);
  expect(RecordedCommitUtil.commitNameIsFull('A'.repeat(40))).toBe(false);
  expect(RecordedCommitUtil.commitNameIsFull('a'.repeat(41))).toBe(false);
  expect(RecordedCommitUtil.commitNameIsFull(null)).toBe(false);
});

test('a record names each commit of its commit entries and each sign-off of the code once, and no file\'s version', () => {
  const entries: TicketRecordEntry[] = [
    builderEntry('start', FIRST_COMMIT),
    builderEntry('end', null),
    builderEntry('end', FIRST_COMMIT),
    {
      entry: 'sign-off', subject: { kind: 'artifact', fileName: 'plan.md' }, version: 'c'.repeat(64), userId: 'USER', approvalRowId: 'approve-the-plan', at: AT
    },
    {
      entry: 'sign-off', subject: { kind: 'code' }, version: SECOND_COMMIT, userId: 'USER', approvalRowId: 'approve-the-code', at: AT
    },
    {
      entry: 'sign-off', subject: { kind: 'code' }, version: 'not-a-commit', userId: 'USER', approvalRowId: 'approve-the-code', at: AT
    },
  ];
  expect(RecordedCommitUtil.commitsNamedBy(entries)).toEqual([FIRST_COMMIT, SECOND_COMMIT]);
});
