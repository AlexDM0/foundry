/**
 * Merge approval on: nothing lands whose code User did not approve; an approved ticket runs the same merge train, its approval and queue mark
 * kept through a conflict or a red merged tree, in the order User approved; a ticket held by its record, also since the sweep listed it, is
 * not asked again until its release. A landing nobody approved is an unrecorded call.
 */
import { existsSync } from 'node:fs';
import { join }       from 'node:path';

import {
  afterEach,
  expect,
  spyOn,
  test
} from 'bun:test';
import { approveTheCodeOf } from '../../testing/CodeApprovalQueue.ts';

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
import { AirlockAnswerSets, MOVED_AIRLOCK_IDS }             from './testing/AirlockAnswerSets.ts';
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
const { MOVED_BRANCH_TIP } = MOVED_AIRLOCK_IDS;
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

/**
 * Under Approve the code no green is read: the sweep first asks whether the branch still holds the commit User approved, and a candidate's
 * branch must still be at it.
 */
const APPROVED_QUEUE_READ: RecordedGitStage = [BRANCH_TIP_READ, BRANCH_TIP_READ];

/** Code User approved lands only the tree the slot's gates judged, so its landing reads the head's tree first. */
function landingOnMain(queueRead: RecordedGitStage, candidacyRead: RecordedGitStep, approved = false): RecordedGitStage {
  const mergedIn = mergeInAlreadyHeld(MAIN_TIP);
  return [
    ...queueRead,
    ...predictionInto('main', MAIN_TIP, mergePredicted('main', BRANCH, BRANCH_TREE), candidacyRead),
    ...(approved ? [...mergedIn.slice(0, -1), treeRead('HEAD', BRANCH_TREE), ...mergedIn.slice(-1)] : mergedIn),
    ...fastForwardLanding('main', MAIN_TIP, BRANCH_TIP, CHECKOUT_FILE),
  ];
}

testWhenGitIsRecorded('a reviewed ticket whose code User did not approve waits at Approve the code and never takes the main line\'s slot; once approved it lands', async () => {
  harness = plantedHarness([{ id: '001' }]);
  await sweepOn(harness, []);
  expect(mergesStarted(harness)).toBe(0);
  expect(harness.board.ticketsAtApproveTheCodeOf('main', () => 'main', harness.branchTreeOf, () => BRANCH_TIP).map((waiting) => waiting.ticketId)).toEqual(['001']);

  approveTheCodeOf(harness.board, '001', HARNESS_AT, BRANCH_TIP);
  await sweepOn(harness, landingOnMain(APPROVED_QUEUE_READ, BRANCH_TIP_READ, true));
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
  test('whose merge-in conflicts goes to its last worker in the Airlock, its approval kept, and a resolution git cannot measure asks the code again', async () => {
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

    recordedGit.answerFrom([...AirlockAnswerSets.resolvedAndMerged(), revisionMissing(RECORDED_AIRLOCK_IDS.MERGED_TIP)]);
    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: ['shared.txt'], notes: '', reportKind: null
    });
    await harness.slots.sweep();
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('in-review');
    expect(harness.board.logRecordsSoFar().filter((record) => record.kind === 'code-asked-again').map((record) => record.fields))
      .toEqual([expect.objectContaining({
        review: 2, because: 'agent-change-at-the-merge', signedCommit: BRANCH_TIP, mergeCommit: RECORDED_AIRLOCK_IDS.MERGED_TIP
      })]);
    expect(harness.board.ticketIsMergeQueued('001')).toBe(true);
    expect(harness.mergeJob()).toBeUndefined();
  });

  test('moved by hand past Approve the code, whose merge-in conflicts and an agent resolves, lands with nothing asked again', async () => {
    harness = plantedHarness([{ id: '001' }]);
    reviewedByItsReviewer(harness);
    harness.board.startCodeReview('001', 'up-to-date', { branchCommit: BRANCH_TIP, commitsBehind: 0 }, HARNESS_AT);
    harness.board.moveTicketPastApproval('001', 'Read with the example team', { commit: BRANCH_TIP, tree: null, target: 'main' }, () => [], HARNESS_AT);
    recordedGit.answerFrom(AirlockAnswerSets.conflictingMergeIn('001'));
    await harness.slots.sweep();
    expect(harness.mergeJob()?.airlock?.phase).toBe('resolving');

    recordedGit.answerFrom(AirlockAnswerSets.resolvedAndMerged());
    finishMergeAgent(harness, {
      outcome: 'resolved', resolvedFiles: ['shared.txt'], notes: '', reportKind: null
    });
    await harness.slots.sweep();
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('delivered');
    expect(harness.board.logRecordsSoFar().filter((record) => record.kind === 'code-asked-again')).toEqual([]);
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

testWhenGitIsRecorded('an approved ticket whose branch moved after the sign-off is asked again, its place kept, and no slot is taken', async () => {
  harness = plantedHarness([{ id: '001' }]);
  approveTheCodeOf(harness.board, '001', HARNESS_AT, BRANCH_TIP);
  recordedGit.answerFrom([commitResolved(`refs/heads/${BRANCH}`, MOVED_BRANCH_TIP), BRANCH_TREE_READ]);
  await harness.slots.sweep();
  expect(mergesStarted(harness)).toBe(0);
  expect(harness.board.logRecordsSoFar().filter((record) => record.kind === 'code-asked-again').map((record) => record.fields)).toEqual([
    expect.objectContaining({
      review: 2, because: 'changed-after-the-sign-off', signedCommit: BRANCH_TIP, putBeforeUser: MOVED_BRANCH_TIP
    }),
  ]);
  expect(harness.board.ticketIsMergeQueued('001')).toBe(true);
});

testWhenGitIsRecorded('an approved ticket held by its record is not asked again while held, and is asked again after its release, its place kept', async () => {
  harness = plantedHarness([{ id: '001' }]);
  approveTheCodeOf(harness.board, '001', HARNESS_AT, BRANCH_TIP);
  const askedAgain = (current: AirlocksHarness): unknown[] => current.board.logRecordsSoFar().filter((record) => record.kind === 'code-asked-again');
  recordedGit.answerFrom([commitResolved(`refs/heads/${BRANCH}`, MOVED_BRANCH_TIP), BRANCH_TREE_READ]);
  const recordHold = spyOn(harness.board, 'ticketIdsWithAnUnusableRecord').mockReturnValue(['001']);
  await harness.slots.sweep();
  expect(askedAgain(harness)).toEqual([]);

  recordHold.mockRestore();
  await harness.slots.sweep();
  expect(askedAgain(harness)).toHaveLength(1);
  expect(mergesStarted(harness)).toBe(0);
  expect(harness.board.ticketIsMergeQueued('001')).toBe(true);
});

testWhenGitIsRecorded('an approved ticket whose record is held after the sweep listed it is not asked again', async () => {
  harness = plantedHarness([{ id: '001' }]);
  const current = harness;
  approveTheCodeOf(current.board, '001', HARNESS_AT, BRANCH_TIP);
  recordedGit.answerFrom([commitResolved(`refs/heads/${BRANCH}`, MOVED_BRANCH_TIP), BRANCH_TREE_READ]);
  let sweepListedTheTicket = false;
  spyOn(current.board, 'ticketIdsWithAnUnusableRecord').mockImplementation(() => (sweepListedTheTicket ? ['001'] : []));
  const approvalsOfThisPass = current.board.codeApprovalsOfThisPassOf.bind(current.board);
  spyOn(current.board, 'codeApprovalsOfThisPassOf').mockImplementation((ticketId) => {
    sweepListedTheTicket = true;
    return approvalsOfThisPass(ticketId);
  });
  await current.slots.sweep();
  expect(current.board.logRecordsSoFar().filter((record) => record.kind === 'code-asked-again')).toEqual([]);
});
