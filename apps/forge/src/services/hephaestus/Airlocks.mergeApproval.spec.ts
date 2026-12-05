/**
 * The Airlocks with merge approval on: nothing lands whose code User did not approve; an approved ticket runs the same merge train as with
 * approval off, its approval and queue mark kept through a conflict or a red merged tree; and the train takes the approved tickets in the
 * order User approved them. A landing nobody approved would be a call the recorded stage lacks.
 */
import { existsSync } from 'node:fs';
import { join }       from 'node:path';

import { afterEach, expect, test } from 'bun:test';
import { approveTheCodeOf }        from '../../testing/CodeApprovalQueue.ts';

import {
  ancestryAsked,
  commitResolved,
  fastForwardLanding,
  mergePredicted,
  revisionMissing,
  treeRead
} from '../../testing/RecordedAirlockGit.ts';
import type { RecordedGitStage, RecordedGitStep }           from '../../testing/RecordedGit.ts';
import { useRecordedGit }                                   from '../../testing/RecordedGit.ts';
import { describeWhenGitIsRecorded, testWhenGitIsRecorded } from '../../testing/ToolGuard.ts';
import { AirlockAnswerSets }                                from './testing/AirlockAnswerSets.ts';
import type { AirlocksHarness, HarnessTicket }              from './testing/AirlocksHarness.ts';
import {
  createRecordedAirlocksHarness,
  finishMergeAgent,
  HARNESS_AT,
  RECORDED_AIRLOCK_IDS
} from './testing/AirlocksHarness.ts';
import { keptRedHandoffOf } from './testing/KeptRedHandoff.ts';

const recordedGit = useRecordedGit();

const BRANCH = 'ticket-001';
const { MAIN_TIP, TICKET_TIP: BRANCH_TIP, TICKET_TREE: BRANCH_TREE } = RECORDED_AIRLOCK_IDS;
const CHECKOUT_FILE = 'checkout.ts';

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

function plantedHarness(tickets: readonly HarnessTicket[], hasReviewPhase = true, mergeApprovalIsOn = true): AirlocksHarness {
  const current = createRecordedAirlocksHarness(tickets, {}, hasReviewPhase);
  current.board.setApproval('merge', mergeApprovalIsOn, HARNESS_AT);
  return current;
}

function sweepOn(current: AirlocksHarness, stage: RecordedGitStage): Promise<unknown> {
  return recordedGit.playStage(stage, () => current.slots.sweep());
}

function mergesStarted(current: AirlocksHarness): number {
  return current.board.logRecordsSoFar().filter((record) => record.kind === 'merge-started').length;
}

const BRANCH_TREE_READ = treeRead(`refs/heads/${BRANCH}`, BRANCH_TREE);
const BRANCH_TIP_READ = commitResolved(`refs/heads/${BRANCH}`, BRANCH_TIP);
const MAIN_TIP_READ = commitResolved('refs/heads/main', MAIN_TIP);

/** Each sweep reads the queued ticket's branch tree first. */
const QUEUE_READ: RecordedGitStage = [BRANCH_TREE_READ, BRANCH_TREE_READ];

/** The merge prediction into `target` and the merge job's tips, after the queue read and before the worktree's merge-in. */
function predictionInto(target: string, targetTip: string, prediction: RecordedGitStep, candidacyRead: RecordedGitStep): RecordedGitStage {
  return [
    BRANCH_TIP_READ,
    prediction,
    commitResolved(`refs/heads/${target}`, targetTip),
    commitResolved(`refs/heads/${target}`, targetTip),
    BRANCH_TIP_READ,
    candidacyRead,
  ];
}

function mergeInStart(targetTip: string, targetTipIsAncestor: boolean): RecordedGitStage {
  return [revisionMissing('MERGE_HEAD'), commitResolved(targetTip, targetTip), commitResolved('HEAD', BRANCH_TIP), ancestryAsked(targetTip, BRANCH_TIP, targetTipIsAncestor)];
}

/** A branch that already holds its target's tip: the merge-in changes no tree. */
function mergeInAlreadyHeld(targetTip: string): RecordedGitStage {
  return [...mergeInStart(targetTip, true), treeRead('HEAD', BRANCH_TREE), treeRead(BRANCH_TIP, BRANCH_TREE), commitResolved('HEAD', BRANCH_TIP)];
}

/** Under Approve the code no green is read: a candidate's branch must still be at the commit User approved. */
const APPROVED_QUEUE_READ: RecordedGitStage = [BRANCH_TIP_READ];

function landingOnMain(queueRead: RecordedGitStage, candidacyRead: RecordedGitStep): RecordedGitStage {
  return [
    ...queueRead,
    ...predictionInto('main', MAIN_TIP, mergePredicted('main', BRANCH, BRANCH_TREE), candidacyRead),
    ...mergeInAlreadyHeld(MAIN_TIP),
    ...fastForwardLanding('main', MAIN_TIP, BRANCH_TIP, CHECKOUT_FILE),
  ];
}

testWhenGitIsRecorded('a reviewed ticket whose code User did not approve waits at Approve the code and never takes the main line\'s slot; once approved it lands', async () => {
  harness = plantedHarness([{ id: '001' }]);
  await sweepOn(harness, []);
  expect(mergesStarted(harness)).toBe(0);
  expect(harness.board.ticketsAtApproveTheCodeOf('main', () => 'main', harness.branchTreeOf, () => BRANCH_TIP).map((waiting) => waiting.ticketId)).toEqual(['001']);

  approveTheCodeOf(harness.board, '001', HARNESS_AT, BRANCH_TIP);
  await sweepOn(harness, landingOnMain(APPROVED_QUEUE_READ, BRANCH_TIP_READ));
  expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
  expect(harness.board.decisions()).toEqual([]);
});

/** The ticket's reviewer ended its review, so the history names it as the last worker. */
function reviewedByItsReviewer(current: AirlocksHarness): string {
  const review = current.board.launchJob({
    kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
  }, HARNESS_AT);
  current.board.endJob(review.job.id, { outcome: 'reviewed' }, HARNESS_AT);
  return review.job.id;
}

describeWhenGitIsRecorded('an approved ticket in the merge train', () => {
  test('whose merge-in conflicts goes to its last worker in the Airlock, its approval kept, and lands once resolved', async () => {
    harness = plantedHarness([{ id: '001' }]);
    reviewedByItsReviewer(harness);
    approveTheCodeOf(harness.board, '001', HARNESS_AT, BRANCH_TIP);
    recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));

    await harness.slots.sweep();

    expect(harness.mergeAgent()).toMatchObject({ kind: 'merge-agent', role: 'reviewer', attempt: 1 });
    expect(harness.mergeJob()?.airlock?.phase).toBe('resolving');
    expect(harness.board.codeApprovalsOfThisPassOf('001').map((approval) => approval.commit)).toEqual([BRANCH_TIP]);
    expect(harness.board.ticketIsMergeQueued('001')).toBe(true);
    expect(harness.board.decisions()).toEqual([]);

    recordedGit.answerFrom(AirlockAnswerSets.resolvedAndMerged());
    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: ['shared.txt'], notes: '', reportKind: null
    });
    await harness.slots.sweep();
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
  });

  test('whose merged tree is red resumes its last worker in the Airlock with the red handoff, its approval and queue mark kept', async () => {
    harness = plantedHarness([{ id: '001' }]);
    const reviewJobId = reviewedByItsReviewer(harness);
    approveTheCodeOf(harness.board, '001', HARNESS_AT, BRANCH_TIP);
    harness.settings.gateOutcome = 'failed';
    recordedGit.answerFrom(AirlockAnswerSets.branchHoldingTheMainLine('001'));

    await harness.slots.sweep();

    expect(harness.mergeAgent()).toMatchObject({ kind: 'merge-agent', role: 'reviewer' });
    expect(harness.mergeJob()?.airlock?.phase).toBe('fixing');
    expect(keptRedHandoffOf(join(harness.repository, '.example-tracker', 'jobs', harness.mergeJob()?.id ?? ''))).toMatchObject({ name: 'tests', resume: 1 });
    expect(existsSync(join(harness.repository, '.example-tracker', 'jobs', reviewJobId, 'stale-green', 'red-handoff.json'))).toBe(false);
    expect(harness.board.codeApprovalsOfThisPassOf('001').map((approval) => approval.commit)).toEqual([BRANCH_TIP]);
    expect(harness.board.ticketIsMergeQueued('001')).toBe(true);
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('in-review');
  });

  test('without a review step, a red merged tree goes to the builder in the Airlock and never back to in-progress', async () => {
    harness = plantedHarness([{ id: '001' }], false);
    const build = harness.board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, HARNESS_AT);
    harness.board.endJob(build.job.id, { outcome: 'built' }, HARNESS_AT);
    approveTheCodeOf(harness.board, '001', HARNESS_AT, BRANCH_TIP);
    harness.settings.gateOutcome = 'failed';
    recordedGit.answerFrom(AirlockAnswerSets.branchHoldingTheMainLine('001'));

    await harness.slots.sweep();

    expect(harness.mergeAgent()).toMatchObject({ kind: 'merge-agent', role: 'builder' });
    expect(harness.mergeJob()?.airlock?.phase).toBe('fixing');
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('in-review');
  });
});

testWhenGitIsRecorded('with merge approval off, a reviewed ticket with no approval of its code lands as before', async () => {
  harness = plantedHarness([{ id: '001' }], true, false);
  await sweepOn(harness, landingOnMain(QUEUE_READ, BRANCH_TREE_READ));
  expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
});

testWhenGitIsRecorded('the train takes the approved tickets in the order User approved them: a high priority approved later waits', async () => {
  harness = plantedHarness([{ id: '001', priority: 'high' }, { id: '002' }]);
  approveTheCodeOf(harness.board, '002', HARNESS_AT, BRANCH_TIP);
  approveTheCodeOf(harness.board, '001', HARNESS_AT, BRANCH_TIP);
  // The merge-in left by a live holder keeps its slot, so the sweep stops once the train took its first ticket.
  harness.settings.childIsLive = true;
  recordedGit.answerFrom([
    ...['001', '002'].flatMap((ticketId) => [
      treeRead(`refs/heads/ticket-${ticketId}`, BRANCH_TREE),
      commitResolved(`refs/heads/ticket-${ticketId}`, BRANCH_TIP),
      mergePredicted('main', `ticket-${ticketId}`, BRANCH_TREE),
    ]),
    MAIN_TIP_READ,
    commitResolved('MERGE_HEAD', MAIN_TIP),
  ]);

  await harness.slots.sweep();

  expect(mergesStarted(harness)).toBe(1);
  expect(harness.mergeJob()?.ticketIds).toEqual(['002']);
});
