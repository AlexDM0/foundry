/**
 * Where a ticket stands at Approve the code, from the values handed in alone. What matters: each stage of the approval is reached from its
 * records, N counts only approvals of the code at Approve the code's row, a bring-up and a move by hand change no N, an approval of this pass
 * outranks every record, and a bring-up whose agent could not run stalls while one that ended either way goes on to its review.
 */
import { describe, expect, test } from 'bun:test';

import type { CodeBranchReading }                        from './@types/CodeApproval.ts';
import type { LogRecord }                                from './@types/LogRecord.ts';
import type { SignOffEntry }                             from './@types/TicketRecord.ts';
import { CodeApprovals, type CodeApprovalStandingInput } from './CodeApprovals.ts';

const AT = '2026-12-05T10:00:00+01:00';
const TICKET_ID = '001';
const BRANCH_COMMIT = 'a1b2c3d';
const BEHIND: CodeBranchReading = { branchCommit: BRANCH_COMMIT, commitsBehind: 3 };

function inputOf(changes: Partial<CodeApprovalStandingInput> = {}): CodeApprovalStandingInput {
  return {
    ticketId:                  TICKET_ID,
    recordsOfThisPass:         [],
    approvalsBeforeThisPass:   0,
    approvedCommitsOfThisPass: [],
    movedByHandAt:             null,
    liveBringUpJobId:          null,
    branchReading:             BEHIND,
    ...changes,
  };
}

const REVIEW_STARTED_AS_IT_IS: LogRecord = {
  at: AT, kind: 'code-review-started', ticketId: TICKET_ID, fields: { review: 1, commit: BRANCH_COMMIT, how: 'as-it-is' }
};

const BRING_UP_ASKED: LogRecord = {
  at:       AT,
  kind:     'code-bring-up-asked',
  ticketId: TICKET_ID,
  fields:   {
    review: 1, branchCommit: BRANCH_COMMIT, commitsBehind: 3, mainLineCommit: 'b2c3d4e'
  },
};

function bringUpLaunched(jobId: string): LogRecord {
  return {
    at:     AT,
    kind:   'job-launched',
    jobId,
    fields: {
      kind: 'bring-up', role: 'reviewer', ticketIds: [TICKET_ID], attempt: 1, target: 'main', parentJobId: null
    },
  };
}

function jobEnded(jobId: string, outcome: Extract<LogRecord, { kind: 'job-ended' }>['fields']['outcome'], cause?: string): LogRecord {
  return {
    at: AT, kind: 'job-ended', jobId, fields: { outcome, deniedPermissions: [], ...(cause === undefined ? {} : { cause }) }
  };
}

function reviewStarted(how: 'up-to-date' | 'brought-up-to-date' | 'bring-up-abandoned', review = 1): LogRecord {
  return {
    at: AT, kind: 'code-review-started', ticketId: TICKET_ID, fields: { review, commit: 'c3d4e5f', how }
  };
}

describe('the standing of a ticket at Approve the code', () => {
  test('with no record of this pass waits in choosing, review 1, how far behind as git read it', () => {
    expect(CodeApprovals.standingOf(inputOf())).toEqual({
      stage: 'choosing', review: 1, commitsBehind: 3, branchCommit: BRANCH_COMMIT
    });
  });

  test('keeps a branch git cannot read in choosing, naming nothing it did not read', () => {
    expect(CodeApprovals.standingOf(inputOf({ branchReading: { branchCommit: null, commitsBehind: null } }))).toEqual({
      stage: 'choosing', review: 1, commitsBehind: null, branchCommit: null
    });
  });

  test('is in review once a review started, with how it started', () => {
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: [REVIEW_STARTED_AS_IT_IS] }))).toEqual({
      stage: 'in-review', review: 1, startedAt: AT, startedHow: 'as-it-is', askedAgain: null
    });
  });

  test('is bringing up once asked, naming no job before one is launched and the job after', () => {
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: [BRING_UP_ASKED] }))).toEqual({ stage: 'bringing-up', review: 1, jobId: null });
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: [BRING_UP_ASKED, bringUpLaunched('J7')] }))).toEqual({ stage: 'bringing-up', review: 1, jobId: 'J7' });
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: [BRING_UP_ASKED], liveBringUpJobId: 'J7' }))).toEqual({ stage: 'bringing-up', review: 1, jobId: 'J7' });
  });

  test('stalls when the bring-up\'s agent could not run, with its ending', () => {
    const records = [BRING_UP_ASKED, bringUpLaunched('J7'), jobEnded('J7', 'failed', 'no-report')];
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: records }))).toEqual({
      stage: 'bring-up-stalled', review: 1, jobId: 'J7', ending: { outcome: 'failed', cause: 'no-report' }
    });
  });

  test('goes on to its review after a bring-up that ended either way, and waits on no one in between', () => {
    for (const [outcome, how] of [['brought-up-to-date', 'brought-up-to-date'], ['bring-up-abandoned', 'bring-up-abandoned']] as const) {
      const ended = [BRING_UP_ASKED, bringUpLaunched('J7'), jobEnded('J7', outcome)];
      expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: ended }))).toEqual({ stage: 'bringing-up', review: 1, jobId: 'J7' });
      expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: [...ended, reviewStarted(how)] }))).toMatchObject({ stage: 'in-review', startedHow: how });
    }
  });

  test('is run again after a stall: the next bring-up job stands for the ticket', () => {
    const records = [BRING_UP_ASKED, bringUpLaunched('J7'), jobEnded('J7', 'failed'), BRING_UP_ASKED, bringUpLaunched('J9')];
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: records }))).toEqual({ stage: 'bringing-up', review: 1, jobId: 'J9' });
  });

  test('is signed off by an approval of this pass at its newest commit, whatever the records say, and counts it in N', () => {
    const signed = inputOf({ recordsOfThisPass: [REVIEW_STARTED_AS_IT_IS], approvedCommitsOfThisPass: ['c3d4e5f', 'd4e5f6a'], approvalsBeforeThisPass: 1 });
    expect(CodeApprovals.standingOf(signed)).toEqual({ stage: 'signed-off', review: 3, signedCommit: 'd4e5f6a' });
  });

  test('stands moved by hand with no approval after the move, which changes no N', () => {
    expect(CodeApprovals.standingOf(inputOf({ movedByHandAt: AT, approvalsBeforeThisPass: 1 }))).toEqual({ stage: 'moved-by-hand', review: 1, movedAt: AT });
  });

  test('after an ask again counts the earlier approvals, waits to choose, and names the ask once the review starts', () => {
    const askedAgain: LogRecord = {
      at:       AT,
      kind:     'code-asked-again',
      ticketId: TICKET_ID,
      fields:   {
        review:         2,
        because:        'agent-change-at-the-merge',
        signedCommit:   'c3d4e5f',
        putBeforeUser:  'd4e5f6a',
        mergeCommit:    'e5f6a7b',
        changedLines:   240,
        thresholdLines: 200,
        jobId:          'J8',
      },
    };
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: [askedAgain], approvalsBeforeThisPass: 1 }))).toMatchObject({ stage: 'choosing', review: 2 });
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: [askedAgain, reviewStarted('up-to-date', 2)], approvalsBeforeThisPass: 1 }))).toEqual({
      stage:      'in-review',
      review:     2,
      startedAt:  AT,
      startedHow: 'up-to-date',
      askedAgain: { because: 'agent-change-at-the-merge', signedCommit: 'c3d4e5f', putBeforeUser: 'd4e5f6a' },
    });
  });

  test('reads only the ticket\'s own records and bring-ups', () => {
    const otherTicket: LogRecord = { ...REVIEW_STARTED_AS_IT_IS, ticketId: '002' } as LogRecord;
    const otherLaunch: LogRecord = {
      at:     AT,
      kind:   'job-launched',
      jobId:  'J4',
      fields: {
        kind: 'bring-up', role: 'builder', ticketIds: ['002'], attempt: 1, target: 'main', parentJobId: null
      },
    };
    expect(CodeApprovals.standingOf(inputOf({ recordsOfThisPass: [otherTicket, otherLaunch, jobEnded('J4', 'failed')] }))).toMatchObject({ stage: 'choosing' });
  });
});

describe('the approvals of the code', () => {
  const signOff = (approvalRowId: string, subject: SignOffEntry['subject']): SignOffEntry => ({
    entry: 'sign-off', subject, version: BRANCH_COMMIT, userId: 'USER', approvalRowId, at: AT
  });

  test('are the code sign-offs at Approve the code\'s row alone: a hook\'s code sign-off and a file\'s sign-off are none', () => {
    const atTheStep = signOff('approve-the-code', { kind: 'code' });
    const signOffs = [signOff('hook-2', { kind: 'code' }), atTheStep, signOff('approve-the-code', { kind: 'artifact', fileName: 'ticket.md' })];
    expect(CodeApprovals.approvalsOfTheCodeOf(signOffs)).toEqual([atTheStep]);
  });
});
