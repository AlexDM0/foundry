/**
 * A ticket's recorded commits against the contract: every maker kind keeps its run, round and job, a person's run names its approval, a move
 * by hand its move, a start names what returned the work, the record's other entries are left out, and a record that cannot be used has none.
 */
import { describe, expect, test } from 'bun:test';

import type {
  CommitMaker,
  CommitRecordedEntry,
  TicketRecord,
  TicketRecordEntry
} from '../../../domain/tracker-model/@types/TicketRecord.ts';
import { TicketRecordedCommitMappingUtil } from './TicketRecordedCommitMappingUtil.ts';

const AT = '2026-12-05T10:00:00.000Z';
const COMMIT = 'a'.repeat(40);

function recordOf(entries: TicketRecordEntry[]): TicketRecord {
  return { formatVersion: 2, ticketNumber: '003', entries };
}

function startBy(madeBy: CommitMaker): TicketRecordEntry {
  return {
    entry: 'commit-recorded', moment: 'start', madeBy, commit: COMMIT, returnedBy: null, at: AT
  };
}

describe('TicketRecordedCommitMappingUtil.recordedCommitsOf', () => {
  test('maps each maker kind with its round and job, a person\'s approval and review, and a move by hand', () => {
    const makers: CommitMaker[] = [
      {
        kind: 'step', rowId: 'reviewer', runIdentity: 'run-1', round: 2, jobId: 'J1'
      },
      {
        kind: 'hook', rowId: 'hook-3', runIdentity: 'run-2', round: 1, jobId: 'J2'
      },
      {
        kind: 'bring-up', rowId: 'approve-the-code', runIdentity: 'run-3', round: 1, jobId: 'J3'
      },
      {
        kind: 'airlock', rowId: 'airlock-merge', part: 'landing', runIdentity: 'run-4', round: 1, jobId: 'J4'
      },
      {
        kind: 'person', rowId: 'approve-the-code', review: 1, userId: 'USER'
      },
      { kind: 'by-hand', move: 'abandoned', userId: 'USER' },
    ];
    expect(TicketRecordedCommitMappingUtil.recordedCommitsOf(recordOf(makers.map(startBy))).map((recorded) => recorded.madeBy)).toEqual([
      {
        kind: 'step', step: 'reviewer', round: 2, jobId: 'J1'
      },
      {
        kind: 'hook', hookId: 'hook-3', round: 1, jobId: 'J2'
      },
      { kind: 'bring-up', round: 1, jobId: 'J3' },
      {
        kind: 'airlock', part: 'landing', round: 1, jobId: 'J4'
      },
      {
        kind: 'person', approval: 'approve-the-code', review: 1, userId: 'USER'
      },
      { kind: 'by-hand', move: 'abandoned', userId: 'USER' },
    ]);
  });

  test('keeps the moment, the commit, what returned the work and the time, and leaves out every other entry of the record', () => {
    const returned: TicketRecordEntry = {
      entry:  'commit-recorded',
      moment: 'start',
      madeBy: {
        kind: 'step', rowId: 'builder', runIdentity: 'run-1', round: 2, jobId: 'J5'
      },
      commit:     COMMIT,
      returnedBy: { kind: 'row', rowId: 'reviewer' },
      at:         AT,
    };
    const ended: TicketRecordEntry = {
      entry: 'commit-recorded', moment: 'end', madeBy: { kind: 'by-hand', move: 'delivered-by-hand', userId: 'USER' }, commit: null, returnedBy: null, at: AT
    };
    const waiver: TicketRecordEntry = {
      entry: 'waiver-granted', acceptanceItem: 1, reason: 'Example reason', userId: 'USER', reviewRound: 1, at: AT
    };
    const fromCustoms: TicketRecordEntry = { ...returned, returnedBy: { kind: 'customs' } };
    const commits = TicketRecordedCommitMappingUtil.recordedCommitsOf(recordOf([returned, waiver, ended, fromCustoms]));
    expect(commits.map(({
      moment, commit, returnedBy, at
    }) => ({
      moment, commit, returnedBy, at
    }))).toEqual([
      {
        moment: 'start', commit: COMMIT, returnedBy: { kind: 'row', rowId: 'reviewer' }, at: AT
      },
      {
        moment: 'end', commit: null, returnedBy: null, at: AT
      },
      {
        moment: 'start', commit: COMMIT, returnedBy: { kind: 'customs' }, at: AT
      },
    ]);
  });

  test('serves none for a record that cannot be used', () => {
    expect(TicketRecordedCommitMappingUtil.recordedCommitsOf(null)).toEqual([]);
  });
});

describe('TicketRecordedCommitMappingUtil.recordedCommitOf', () => {
  test('maps one entry with its commit, its maker and its time, and no entry kind', () => {
    const entry: CommitRecordedEntry = {
      entry: 'commit-recorded', moment: 'end', madeBy: { kind: 'by-hand', move: 'abandoned', userId: 'USER' }, commit: COMMIT, returnedBy: null, at: AT
    };
    expect(TicketRecordedCommitMappingUtil.recordedCommitOf(entry)).toEqual({
      moment: 'end', madeBy: { kind: 'by-hand', move: 'abandoned', userId: 'USER' }, commit: COMMIT, returnedBy: null, at: AT
    });
  });
});
