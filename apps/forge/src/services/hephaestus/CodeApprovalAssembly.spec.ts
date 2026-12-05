/**
 * The facts of a ticket at Approve the code gathered from a planted Board, its log and planted git. What matters: a record of an earlier
 * review never stands for the open one, the notes of every approval are numbered in order, git is asked only when given, and the move by
 * hand is offered where the Board takes it and never at the approval of a spec or a plan.
 */
import { describe, expect, test } from 'bun:test';

import type { BringUpGateFacts, CodeApprovalGitReads }  from '../../adapters/@types/CodeApprovalParts.ts';
import type { CodeApprovalStanding }                    from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { LogRecord }                               from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Task }                                    from '../../domain/tracker-model/@types/Task.ts';
import { CodeApprovalAssembly, type CodeApprovalBoard } from './CodeApprovalAssembly.ts';

const TICKET_ID = '001';
const FIRST_COMMIT = '1'.repeat(40);
const SECOND_COMMIT = '2'.repeat(40);
const MERGE_COMMIT = '3'.repeat(40);
const AT = '2026-11-19T10:00:00+01:00';
const LATER = '2026-11-19T11:00:00+01:00';

function boardAt(standing: CodeApprovalStanding): CodeApprovalBoard {
  return {
    ticketIsAtApproveTheCode: (ticketId) => ticketId === TICKET_ID,
    codeApprovalStandingOf:   () => standing,
    codeApprovalOffersOf:     () => (standing.stage === 'in-review' ? ['code-approve'] : []),
  };
}

const RECORDS: readonly LogRecord[] = [
  {
    kind: 'code-review-started', ticketId: TICKET_ID, fields: { review: 1, commit: FIRST_COMMIT, how: 'up-to-date' }, at: AT
  },
  {
    kind: 'sign-off', ticketId: TICKET_ID, fields: { approval: 'approve-the-code', file: null, version: FIRST_COMMIT }, at: AT
  },
  {
    kind: 'sign-off', ticketId: TICKET_ID, fields: { approval: 'hook-4', file: null, version: FIRST_COMMIT }, at: AT
  },
  {
    kind:     'code-asked-again',
    ticketId: TICKET_ID,
    fields:   {
      review:         2,
      because:        'agent-change-at-the-merge',
      signedCommit:   FIRST_COMMIT,
      putBeforeUser:  SECOND_COMMIT,
      mergeCommit:    MERGE_COMMIT,
      changedLines:   80,
      thresholdLines: 50,
      jobId:          'J6',
    },
    at: LATER,
  },
  {
    kind: 'code-review-started', ticketId: TICKET_ID, fields: { review: 2, commit: SECOND_COMMIT, how: 'up-to-date' }, at: LATER
  },
];

const IN_SECOND_REVIEW: CodeApprovalStanding = {
  stage:      'in-review',
  review:     2,
  startedAt:  LATER,
  startedHow: 'up-to-date',
  askedAgain: { because: 'agent-change-at-the-merge', signedCommit: FIRST_COMMIT, putBeforeUser: SECOND_COMMIT },
};

function plantedGitReads(asked: string[]): CodeApprovalGitReads {
  return {
    branchReadingOf: (ticketId) => {
      asked.push(`branch ${ticketId}`);
      return { branchCommit: SECOND_COMMIT, commitsBehind: 0 };
    },
    summaryOf: (ticketId, branchReading, reviewStartCommit) => {
      asked.push(`summary of ${ticketId} from ${reviewStartCommit ?? 'no review'}`);
      return {
        branch: 'ticket-001', target: 'main', branchReading, branchTree: null, change: null, uncommittedPaths: [], descendsFromReviewStart: 'descends'
      };
    },
    resolutionOf: (signedCommit, mergeCommit, putBeforeUser) => {
      asked.push(`resolution ${[signedCommit, mergeCommit, putBeforeUser].map((commit) => commit.slice(0, 1)).join(' ')}`);
      return null;
    },
  };
}

const NO_READS = { gitReads: null, bringUpGatesOf: null } as const;

const BRING_UP_GATES: BringUpGateFacts = { phase: 'review', gates: [{ name: 'Example tests', standing: 'running' }] };

describe('the facts of a ticket at Approve the code', () => {
  test('read the open review\'s own start and ask again, number the notes of each approval of the code, and ask git for the branch first', () => {
    const asked: string[] = [];
    const facts = CodeApprovalAssembly.codeApprovalFactsOf(boardAt(IN_SECOND_REVIEW), RECORDS, TICKET_ID, undefined, { gitReads: plantedGitReads(asked), bringUpGatesOf: null });
    expect([facts?.reviewStart, facts?.askedAgain?.mergeCommit, facts?.askedAgain?.changedLines, facts?.earlierNotes]).toEqual([
      { how: 'up-to-date', commit: SECOND_COMMIT, startedAt: LATER },
      MERGE_COMMIT,
      80,
      [{
        review: 1, fileName: 'code-approval-notes-1.md', signedCommit: FIRST_COMMIT, signedAt: AT
      }],
    ]);
    expect(asked).toEqual(['branch 001', 'resolution 1 3 2', `summary of 001 from ${SECOND_COMMIT}`]);
    expect(facts?.offers).toEqual(['code-approve', 'ticket-approval-move-past']);
  });

  test('read no record of an earlier review for a review it did not start, and ask no git where none is given', () => {
    const choosing: CodeApprovalStanding = {
      stage: 'choosing', review: 3, commitsBehind: null, branchCommit: null
    };
    const ownRow = { ...rowOfTheTicket(), greenPhase: 'review', greenTree: 'a'.repeat(40) } as const;
    const facts = CodeApprovalAssembly.codeApprovalFactsOf(boardAt(choosing), RECORDS, TICKET_ID, ownRow, NO_READS);
    expect([facts?.reviewStart, facts?.askedAgain, facts?.abandonedBringUp, facts?.summary, facts?.greenPhase]).toEqual([null, null, null, null, 'review']);
  });

  test('read a running bring-up\'s gates from its job, and none in a stage with no bring-up', () => {
    const askedJobs: string[] = [];
    const bringUpGatesOf = (jobId: string): BringUpGateFacts => {
      askedJobs.push(jobId);
      return BRING_UP_GATES;
    };
    const bringingUp: CodeApprovalStanding = { stage: 'bringing-up', review: 1, jobId: 'J7' };
    expect(CodeApprovalAssembly.codeApprovalFactsOf(boardAt(bringingUp), RECORDS, TICKET_ID, undefined, { gitReads: null, bringUpGatesOf })?.bringUpGates)
      .toEqual(BRING_UP_GATES);
    expect(CodeApprovalAssembly.codeApprovalFactsOf(boardAt(IN_SECOND_REVIEW), RECORDS, TICKET_ID, undefined, { gitReads: null, bringUpGatesOf })?.bringUpGates)
      .toBeNull();
    expect(askedJobs).toEqual(['J7']);
  });

  test('are none for a ticket not at Approve the code', () => {
    expect(CodeApprovalAssembly.codeApprovalFactsOf(boardAt(IN_SECOND_REVIEW), RECORDS, '002', undefined, NO_READS)).toBeNull();
  });
});

function rowOfTheTicket(): Task {
  return {
    id: 1, name: 'Example ticket', status: 'in-review', start: AT, end: null, owner: 'builder', note: '', ticket: TICKET_ID, tokens: null
  };
}

describe('the move by hand past the approval a ticket waits at', () => {
  test('is offered at a hook done by User and at ticket review, and never at the approval of a spec or a plan', () => {
    expect([
      CodeApprovalAssembly.movePastIsOffered('hook-3', null),
      CodeApprovalAssembly.movePastIsOffered('approve-the-ticket', null),
      CodeApprovalAssembly.movePastIsOffered('approve-the-spec', null),
      CodeApprovalAssembly.movePastIsOffered('approve-the-plan-and-test-criteria', null),
    ]).toEqual([true, true, false, false]);
  });

  test('is offered at Approve the code while User chooses, reviews or faces a stall, and not during a bring-up or once passed', () => {
    const stages = ['choosing', 'in-review', 'bring-up-stalled', 'bringing-up', 'signed-off', 'moved-by-hand'] as const;
    expect(stages.map((stage) => CodeApprovalAssembly.movePastIsOffered('approve-the-code', stage))).toEqual([true, true, true, false, false, false]);
  });
});
