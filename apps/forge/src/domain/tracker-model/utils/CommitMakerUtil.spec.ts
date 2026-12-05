/**
 * Who made each commit of a change, from the record's starts and ends. What matters: every commit of a run between its start and its end is
 * its own, a bring-up's merge commit is the bring-up's, a person's commits in an open review are the person's, a review signed off ends at
 * its sign-off, a run whose end the record lacks takes no later run's commits, and a commit no run covers is named by none.
 */
import { describe, expect, test } from 'bun:test';

import type { CommitMaker, TicketRecordEntry } from '../@types/TicketRecord.ts';
import { CommitMakerUtil }                     from './CommitMakerUtil.ts';

const AT = '2026-12-05T10:00:00+01:00';
const FORK_POINT = '0'.repeat(40);
const commitOf = (digit: string): string => digit.repeat(40);

const BUILDER: CommitMaker = {
  kind: 'step', rowId: 'builder', runIdentity: 'J1/1', round: 1, jobId: 'J1'
};
const BRING_UP: CommitMaker = {
  kind: 'bring-up', rowId: 'approve-the-code', runIdentity: 'J3/1', round: 1, jobId: 'J3'
};
const PERSON_AT_REVIEW_ONE: CommitMaker = {
  kind: 'person', rowId: 'approve-the-code', review: 1, userId: 'USER'
};

function recorded(moment: 'start' | 'end', madeBy: CommitMaker, commit: string | null): TicketRecordEntry {
  return {
    entry: 'commit-recorded', moment, madeBy, commit, returnedBy: null, at: AT
  };
}

describe('who made each commit of a change', () => {
  test('gives a run every commit after its start up to its end, a bring-up its merge commit, and an open review the person\'s commits', () => {
    const commits = ['1', '2', '3', '4', '5'].map(commitOf);
    const entries: TicketRecordEntry[] = [
      recorded('start', BUILDER, FORK_POINT),
      recorded('end', BUILDER, commitOf('2')),
      recorded('start', BRING_UP, commitOf('2')),
      recorded('end', BRING_UP, commitOf('3')),
      recorded('start', PERSON_AT_REVIEW_ONE, commitOf('3')),
    ];
    const makers = CommitMakerUtil.makersOf(commits, FORK_POINT, entries);
    expect(commits.map((commit) => makers.get(commit) ?? null)).toEqual([BUILDER, BUILDER, BRING_UP, PERSON_AT_REVIEW_ONE, PERSON_AT_REVIEW_ONE]);
  });

  test('ends a person\'s review at its sign-off of the code, and names no maker for a commit after it that no run covers', () => {
    const commits = ['1', '2', '3'].map(commitOf);
    const entries: TicketRecordEntry[] = [
      recorded('start', PERSON_AT_REVIEW_ONE, FORK_POINT),
      {
        entry: 'sign-off', subject: { kind: 'code' }, version: commitOf('2'), userId: 'USER', approvalRowId: 'approve-the-code', at: AT
      },
    ];
    const makers = CommitMakerUtil.makersOf(commits, FORK_POINT, entries);
    expect(commits.map((commit) => makers.get(commit) ?? null)).toEqual([PERSON_AT_REVIEW_ONE, PERSON_AT_REVIEW_ONE, null]);
  });

  test('gives a run whose end the record lacks only its own commits, never those of the person\'s review started after it', () => {
    const commits = ['1', '2', '3'].map(commitOf);
    const entries: TicketRecordEntry[] = [
      recorded('start', BRING_UP, FORK_POINT),
      recorded('start', PERSON_AT_REVIEW_ONE, commitOf('1')),
    ];
    const makers = CommitMakerUtil.makersOf(commits, FORK_POINT, entries);
    expect(commits.map((commit) => makers.get(commit) ?? null)).toEqual([BRING_UP, PERSON_AT_REVIEW_ONE, PERSON_AT_REVIEW_ONE]);
  });

  test('pairs each end with its own run\'s start, so a later round of the same run gets only its own commits', () => {
    const secondRound: CommitMaker = { ...BUILDER, round: 2 };
    const commits = ['1', '2'].map(commitOf);
    const entries: TicketRecordEntry[] = [
      recorded('start', BUILDER, FORK_POINT),
      recorded('end', BUILDER, commitOf('1')),
      recorded('start', secondRound, commitOf('1')),
      recorded('end', secondRound, commitOf('2')),
    ];
    const makers = CommitMakerUtil.makersOf(commits, FORK_POINT, entries);
    expect(commits.map((commit) => makers.get(commit) ?? null)).toEqual([BUILDER, secondRound]);
  });
});

describe('one run\'s start and end', () => {
  test('share the row, the run identity and the round, or for a person the approval and the review', () => {
    expect(CommitMakerUtil.isSameRun(BUILDER, { ...BUILDER })).toBe(true);
    expect(CommitMakerUtil.isSameRun(BUILDER, { ...BUILDER, round: 2 })).toBe(false);
    expect(CommitMakerUtil.isSameRun(PERSON_AT_REVIEW_ONE, { ...PERSON_AT_REVIEW_ONE, review: 2 })).toBe(false);
    expect(CommitMakerUtil.isSameRun(BUILDER, PERSON_AT_REVIEW_ONE)).toBe(false);
  });
});
