/**
 * A ticket at Approve the code and the moves made by hand, mapped into the board document. What matters: each stage's facts appear only in
 * their stage, a green run is current only where the branch's tree is the one it judged, and each move by hand keeps what it names.
 */
import { describe, expect, test } from 'bun:test';

import type { CodeApprovalFacts }  from '../../@types/CodeApprovalParts.ts';
import { CodeApprovalMappingUtil } from './CodeApprovalMappingUtil.ts';

const AT = '2026-11-19T10:00:00+01:00';
const SIGNED_COMMIT = '1'.repeat(40);
const MERGE_COMMIT = '2'.repeat(40);
const PUT_BEFORE_USER = '3'.repeat(40);
const GREEN_TREE = 'a'.repeat(40);

const RESOLUTION = {
  fromCommit: SIGNED_COMMIT,
  toCommit:   PUT_BEFORE_USER,
  commits:    [{ commit: MERGE_COMMIT, subject: 'Merge main into ticket-001', authorName: 'Reviewer' }],
  files:      [{ path: 'src/worker.ts', linesAdded: 612, linesRemoved: 188 }],
};

const ASKED_AGAIN = {
  because:        'agent-change-at-the-merge',
  signedCommit:   SIGNED_COMMIT,
  putBeforeUser:  PUT_BEFORE_USER,
  mergeCommit:    MERGE_COMMIT,
  changedLines:   800,
  thresholdLines: 50,
  resolution:     RESOLUTION,
} as const;

const IN_REVIEW_ASKED_AGAIN: CodeApprovalFacts = {
  standing: {
    stage:      'in-review',
    review:     2,
    startedAt:  AT,
    startedHow: 'up-to-date',
    askedAgain: { because: 'agent-change-at-the-merge', signedCommit: SIGNED_COMMIT, putBeforeUser: PUT_BEFORE_USER },
  },
  reviewStart:      { how: 'up-to-date', commit: PUT_BEFORE_USER, startedAt: AT },
  askedAgain:       ASKED_AGAIN,
  abandonedBringUp: null,
  bringUpGates:     null,
  greenPhase:       'merge',
  greenTree:        GREEN_TREE,
  summary:          {
    branch:                  'ticket-001',
    target:                  'main',
    branchReading:           { branchCommit: PUT_BEFORE_USER, commitsBehind: 0 },
    branchTree:              GREEN_TREE,
    change:                  null,
    uncommittedPaths:        ['notes.txt'],
    descendsFromReviewStart: 'descends',
  },
  earlierNotes: [{
    review: 1, fileName: 'code-approval-notes-1.md', signedCommit: SIGNED_COMMIT, signedAt: AT
  }],
  offers: ['code-approve', 'ticket-approval-move-past'],
};

describe('a ticket at Approve the code', () => {
  test('in a review asked again carries the review, its start, the agent\'s change and the summary, and no fact of another stage', () => {
    expect(CodeApprovalMappingUtil.codeApprovalOf(IN_REVIEW_ASKED_AGAIN)).toEqual({
      stage:            'in-review',
      review:           2,
      bringUpJobId:     null,
      stall:            null,
      bringUpGates:     null,
      reviewStart:      { how: 'up-to-date', commit: PUT_BEFORE_USER, startedAt: AT },
      askedAgain:       ASKED_AGAIN,
      abandonedBringUp: null,
      signedCommit:     null,
      movedByHandAt:    null,
      gates:            { greenPhase: 'merge', greenIsCurrent: true },
      summary:          {
        branch: 'ticket-001', target: 'main', branchCommit: PUT_BEFORE_USER, commitsBehind: 0, change: null, uncommittedPaths: ['notes.txt'], descendsFromReviewStart: 'descends',
      },
      earlierNotes: [{
        review: 1, fileName: 'code-approval-notes-1.md', signedCommit: SIGNED_COMMIT, signedAt: AT
      }],
      offers: ['code-approve', 'ticket-approval-move-past'],
    });
  });

  test('at a stalled bring-up names its job, how it ended and its gates; with no git read, its green is not known to be current', () => {
    const stalled = CodeApprovalMappingUtil.codeApprovalOf({
      ...IN_REVIEW_ASKED_AGAIN,
      standing: {
        stage: 'bring-up-stalled', review: 1, jobId: 'J4', ending: { outcome: 'failed', cause: 'the agent ended with no report' }
      },
      reviewStart:  null,
      askedAgain:   null,
      summary:      null,
      bringUpGates: { phase: 'review', gates: [{ name: 'Example lint', standing: 'passed' }, { name: 'Example tests', standing: 'failed' }] },
    });
    expect([stalled.bringUpJobId, stalled.stall, stalled.gates, stalled.summary, stalled.bringUpGates]).toEqual([
      'J4',
      { jobId: 'J4', outcome: 'failed', cause: 'the agent ended with no report' },
      { greenPhase: 'merge', greenIsCurrent: null },
      null,
      { phase: 'review', gates: [{ name: 'Example lint', standing: 'passed' }, { name: 'Example tests', standing: 'failed' }] },
    ]);
  });

  test('with a branch whose tree is not the green one, after an abandoned bring-up, reads the green as stale and names what was taken off', () => {
    const facts: CodeApprovalFacts = {
      ...IN_REVIEW_ASKED_AGAIN,
      askedAgain:       null,
      abandonedBringUp: {
        because: 'cannot-resolve', resetTo: SIGNED_COMMIT, leftAt: MERGE_COMMIT, commitsTakenOff: 2, droppedPaths: []
      },
      summary: IN_REVIEW_ASKED_AGAIN.summary === null ? null : { ...IN_REVIEW_ASKED_AGAIN.summary, branchTree: 'b'.repeat(40) },
    };
    const mapped = CodeApprovalMappingUtil.codeApprovalOf(facts);
    expect([mapped.gates.greenIsCurrent, mapped.abandonedBringUp]).toEqual([false, {
      because: 'cannot-resolve', resetTo: SIGNED_COMMIT, leftAt: MERGE_COMMIT, commitsTakenOff: 2, droppedPaths: []
    }]);
  });

  test('signed off or moved by hand names its commit or its moment, and before any green run no gate phase', () => {
    const signed = CodeApprovalMappingUtil.codeApprovalOf({
      ...IN_REVIEW_ASKED_AGAIN, standing: { stage: 'signed-off', review: 2, signedCommit: PUT_BEFORE_USER }, greenPhase: 'review', greenTree: null
    });
    const moved = CodeApprovalMappingUtil.codeApprovalOf({ ...IN_REVIEW_ASKED_AGAIN, standing: { stage: 'moved-by-hand', review: 1, movedAt: AT } });
    expect([signed.signedCommit, signed.gates, moved.movedByHandAt, moved.signedCommit]).toEqual([PUT_BEFORE_USER, { greenPhase: null, greenIsCurrent: null }, AT, null]);
  });
});

describe('a move by hand', () => {
  test('keeps what each kind names: the hook, the run whose red was accepted, the approval and its commit', () => {
    const moves = [
      CodeApprovalMappingUtil.moveByHandOf({
        move: 'move-past-hook', hookId: 'hook-2', by: 'USER', reason: 'Not needed here.', at: AT
      }),
      CodeApprovalMappingUtil.moveByHandOf({
        move: 'accept-red', hookId: 'hook-3', jobId: 'J7', by: 'USER', reason: 'Fails on an unrelated file.', at: AT
      }),
      CodeApprovalMappingUtil.moveByHandOf({
        move: 'move-past-approval', approval: 'approve-the-code', commit: SIGNED_COMMIT, by: 'USER', reason: 'Reviewed outside forge.', at: AT
      }),
    ];
    expect(moves).toEqual([
      {
        move: 'move-past-hook', hookId: 'hook-2', by: 'USER', reason: 'Not needed here.', at: AT
      },
      {
        move: 'accept-red', hookId: 'hook-3', jobId: 'J7', by: 'USER', reason: 'Fails on an unrelated file.', at: AT
      },
      {
        move: 'move-past-approval', approval: 'approve-the-code', commit: SIGNED_COMMIT, by: 'USER', reason: 'Reviewed outside forge.', at: AT
      },
    ]);
  });
});
