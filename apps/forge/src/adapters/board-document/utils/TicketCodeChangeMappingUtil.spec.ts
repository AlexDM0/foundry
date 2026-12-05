/** Who made a commit, mapped into the contract for each kind of run: a step, a hook, a bring-up, the Airlock and a person at a review. */
import { describe, expect, test } from 'bun:test';

import { TicketCodeChangeMappingUtil } from './TicketCodeChangeMappingUtil.ts';

describe('who made a commit', () => {
  test('names a run by its job and the row, hook or part it ran, and a person by the review', () => {
    expect([
      TicketCodeChangeMappingUtil.commitMakerOf({
        kind: 'step', rowId: 'reviewer', runIdentity: 'J2/1', round: 1, jobId: 'J2'
      }),
      TicketCodeChangeMappingUtil.commitMakerOf({
        kind: 'hook', rowId: 'hook-3', runIdentity: 'J5/1', round: 2, jobId: 'J5'
      }),
      TicketCodeChangeMappingUtil.commitMakerOf({
        kind: 'bring-up', rowId: 'approve-the-code', runIdentity: 'J6/1', round: 1, jobId: 'J6'
      }),
      TicketCodeChangeMappingUtil.commitMakerOf({
        kind: 'airlock', rowId: 'airlock-merge', part: 'agent-change', runIdentity: 'J7/1', round: 1, jobId: 'J7'
      }),
      TicketCodeChangeMappingUtil.commitMakerOf({
        kind: 'person', rowId: 'approve-the-code', review: 2, userId: 'USER'
      }),
    ]).toEqual([
      { kind: 'step', step: 'reviewer', jobId: 'J2' },
      { kind: 'hook', hookId: 'hook-3', jobId: 'J5' },
      { kind: 'bring-up', jobId: 'J6' },
      { kind: 'airlock', part: 'agent-change', jobId: 'J7' },
      { kind: 'person', review: 2, userId: 'USER' },
    ]);
  });
});
