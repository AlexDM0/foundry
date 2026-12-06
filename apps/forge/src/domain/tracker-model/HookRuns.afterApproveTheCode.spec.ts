/**
 * The hooks after Approve the code: each approval enters them, a hook runs again only where what it reads changed, and work a hook returns
 * leaves the merge queue with its approval, so the ticket is no candidate until its code is approved again in a new pass.
 */
import { describe, expect, test } from 'bun:test';

import { approveTheCodeOf }                   from '../../testing/CodeApprovalQueue.ts';
import { queueOnCurrentGreen }                from '../../testing/GreenQueue.ts';
import type { PlaybookStep }                  from './@types/PlaybookStep.ts';
import type { BranchCommitOf, MergeTargetOf } from './AirlockClaims.ts';
import {
  agentHookOf,
  HANDED_OVER_COMMIT,
  HOOK_RUN_AT,
  hookRunWorldOf,
  LATER_COMMIT,
  scriptHookOf,
  versionWithHooks,
  type HookRunWorld
} from './testing/HookRunWorld.ts';

const AT = HOOK_RUN_AT;

const targetOf: MergeTargetOf = () => 'main';

function stepKindsOf(steps: readonly PlaybookStep[]): string[] {
  return steps.map((step) => step.kind);
}

function launchedHookIdsOf(world: HookRunWorld): (string | undefined)[] {
  return world.jobs().map((job) => job.hookId);
}

/** Ticket `001` approved at `commit` under Approve the code, review on; after it one hook reads the code and one returns the work. */
function approvedWorld(commit: string): HookRunWorld {
  const hooks = [scriptHookOf('hook-1', { codeAccess: 'snapshot' }), agentHookOf('hook-2', { whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 } })];
  const world = hookRunWorldOf({
    version: versionWithHooks({ 'after-approve-the-code': hooks }, true),
    ticket:  { status: 'in-review', branch: 'forge/001' },
  });
  queueOnCurrentGreen(world.board, '001', 'main', AT);
  approveTheCodeOf(world.board, '001', AT, commit);
  return world;
}

/** The code-reading hook passes, the other returns the work: the ticket leaves the queue, and is queued and approved again at `commit`. */
function returnedAndApprovedAgain(commit: string): HookRunWorld {
  const world = approvedWorld(HANDED_OVER_COMMIT);
  world.follow();
  world.endRun({ outcome: 'said-yes' });
  world.follow();
  world.endRun({ outcome: 'said-no', findings: ['The example release note is missing'] });
  expect(stepKindsOf(world.follow())).toEqual(['return-hook-work']);
  queueOnCurrentGreen(world.board, '001', 'main', AT);
  approveTheCodeOf(world.board, '001', AT, commit);
  return world;
}

describe('the hooks after Approve the code', () => {
  test('a hook that reads the code runs again at a new commit approved', () => {
    const world = returnedAndApprovedAgain(LATER_COMMIT);
    world.follow();
    expect(launchedHookIdsOf(world)).toEqual(['hook-1']);
  });

  test('a hook that reads the code is not run again where the commit approved is the one it passed on', () => {
    const world = returnedAndApprovedAgain(HANDED_OVER_COMMIT);
    world.follow();
    expect(launchedHookIdsOf(world)).toEqual(['hook-2']);
  });

  test('a ticket whose work a hook returned is no candidate until its code is approved again, in the order of that approval', () => {
    const world = approvedWorld(HANDED_OVER_COMMIT);
    const branchCommitOf: BranchCommitOf = () => HANDED_OVER_COMMIT;
    world.follow();
    world.endRun({ outcome: 'said-yes' });
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example release note is missing'] });
    world.follow();
    expect(world.board.mergeCandidatesOf('main', targetOf, () => null, branchCommitOf)).toEqual([]);
    queueOnCurrentGreen(world.board, '001', 'main', AT);
    expect(world.board.mergeCandidatesOf('main', targetOf, () => null, branchCommitOf)).toEqual([]);
    approveTheCodeOf(world.board, '001', AT, HANDED_OVER_COMMIT);
    world.follow();
    world.endRun({ outcome: 'said-yes' });
    world.follow();
    expect(world.board.mergeCandidatesOf('main', targetOf, () => null, branchCommitOf).map((candidate) => candidate.ticketId)).toEqual(['001']);
  });
});
