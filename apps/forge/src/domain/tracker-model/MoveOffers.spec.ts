/**
 * Where User's move by hand past the approval a ticket waits at is offered: at a hook done by User, ticket review and the approval of a spec
 * or a plan always; at Approve the code only while User chooses, reviews or faces a stalled bring-up, never while a bring-up runs or once
 * the approval is passed.
 */
import { describe, expect, test } from 'bun:test';

import type { CodeApprovalStage }    from './@types/CodeApproval.ts';
import { approvalMovePastIsOffered } from './MoveOffers.ts';

describe('approvalMovePastIsOffered', () => {
  test('offers the move at a hook done by User, ticket review and the approval of a spec or a plan', () => {
    expect(['hook-3', 'approve-the-ticket', 'approve-the-spec', 'approve-the-plan-and-test-criteria'].map((approval) => approvalMovePastIsOffered(approval, null)))
      .toEqual([true, true, true, true]);
  });

  test('offers it at Approve the code while User chooses, reviews or faces a stall, and not during a bring-up or once passed', () => {
    const stages: readonly CodeApprovalStage[] = ['choosing', 'in-review', 'bring-up-stalled', 'bringing-up', 'signed-off', 'moved-by-hand'];
    expect(stages.map((stage) => approvalMovePastIsOffered('approve-the-code', stage))).toEqual([true, true, true, false, false, false]);
  });

  test('does not offer it at Approve the code whose stage is unknown', () => {
    expect(approvalMovePastIsOffered('approve-the-code', null)).toBe(false);
  });
});
