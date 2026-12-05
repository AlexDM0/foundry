/**
 * What a ticket's next agent is told from the log alone, with nothing read from the ticket's body. What matters: a reviewer carrying on its
 * own review that did not hold gets that review's items and findings from its record, as does the first builder resumed after a review by a
 * reviewer without the code, and no later one; the answer to a question whose job ended before it came reaches the next job of the ticket of
 * the asking job's kind, and no later one, while an answer a running job took reaches nobody else.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }                        from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                  from '../../domain/tracker-model/@types/LogRecord.ts';
import { REVIEWED_WITHOUT_THE_CODE_CAUSE } from '../../domain/tracker-model/constants/JobStates.ts';
import { boardFixture, ticketFixture }     from '../../testing/BoardFixtures.ts';
import { LaunchFacts }                     from './LaunchFacts.ts';

const AT = '2026-12-02T10:00:00+01:00';

const QUESTION = 'Which currency does the basket show?';

function launched(jobId: string, kind: 'build' | 'review' | 'document-agent'): LogRecord {
  const role = kind === 'build' ? 'builder' : kind === 'review' ? 'reviewer' : null;
  return {
    at:     AT,
    kind:   'job-launched',
    jobId,
    fields: {
      kind, role, ticketIds: ['001'], attempt: 1, target: 'main', parentJobId: null
    }
  };
}

function ended(jobId: string): LogRecord {
  return {
    at: AT, kind: 'job-ended', jobId, fields: { outcome: 'stopped', deniedPermissions: [] }
  };
}

function asked(decisionId: string): LogRecord {
  return {
    at: AT, kind: 'decision-opened', decisionId, fields: { kind: 'agent-question', ticketIds: ['001'] }
  };
}

function answered(decisionId: string, answer: string): LogRecord {
  return {
    at: AT, kind: 'decision-answered', decisionId, fields: { answer: { [QUESTION]: answer } }
  };
}

function jobOf(id: string, kind: 'build' | 'review'): Readonly<Job> {
  return {
    id,
    kind,
    role:               kind === 'build' ? 'builder' : 'reviewer',
    ticketIds:          ['001'],
    parentJobId:        null,
    attempt:            1,
    target:             'main',
    state:              'launching',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
  };
}

describe('the answers to questions that outlived their job', () => {
  const outlived = [launched('J1', 'build'), asked('E1'), ended('J1'), answered('E1', 'Euro')];

  test('reach the next job of the ticket of the asking job\'s kind, and no job of another kind', () => {
    expect(LaunchFacts.outlivedAnswersOf([...outlived, launched('J2', 'build')], jobOf('J2', 'build'))).toEqual([{ [QUESTION]: 'Euro' }]);
    expect(LaunchFacts.outlivedAnswersOf([...outlived, launched('R1', 'review')], jobOf('R1', 'review'))).toEqual([]);
  });

  test('reach no job after the next one', () => {
    const later = [...outlived, launched('J2', 'build'), ended('J2'), launched('J3', 'build')];
    expect(LaunchFacts.outlivedAnswersOf(later, jobOf('J3', 'build'))).toEqual([]);
  });

  test('leave out an answer a running job of the ticket took itself', () => {
    const takenLive = [launched('J1', 'build'), asked('E1'), answered('E1', 'Euro'), ended('J1'), launched('J2', 'build')];
    expect(LaunchFacts.outlivedAnswersOf(takenLive, jobOf('J2', 'build'))).toEqual([]);
  });

  test('reach only the next job of the step that asked', () => {
    expect(LaunchFacts.outlivedAnswersOf([...outlived, launched('R1', 'review'), ended('R1'), launched('J2', 'build')], jobOf('J2', 'build')))
      .toEqual([{ [QUESTION]: 'Euro' }]);
  });

  test('leave out the answer to another kind of job of the ticket, taken live or not', () => {
    const takenLive = [launched('D1', 'document-agent'), asked('E1'), answered('E1', 'Euro'), ended('D1'), launched('J1', 'build')];
    expect(LaunchFacts.outlivedAnswersOf(takenLive, jobOf('J1', 'build'))).toEqual([]);
    const outlivedItsJob = [launched('D1', 'document-agent'), asked('E1'), ended('D1'), answered('E1', 'Euro'), launched('R1', 'review')];
    expect(LaunchFacts.outlivedAnswersOf(outlivedItsJob, jobOf('R1', 'review'))).toEqual([]);
  });
});

describe('a reviewer carrying on its own review', () => {
  test('is told the items that do not hold and the findings of its newest review record', () => {
    const { board } = boardFixture({ tickets: [ticketFixture({ id: '001', status: 'in-review' })] });
    const first = board.launchJob({
      kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, AT).job;
    board.startReviewBar('001', { round: 1, owner: first.id }, AT);
    const finding = {
      class: 'acceptance-gap', severity: 'acceptance-fails', file: 'src/Basket.ts', summary: 'The total drops a line.', evidence: 'probe', outcome: 'fixed', commit: 'abc1234',
    } as const;
    board.recordReview('001', {
      verdict:                 'does-not-hold',
      reviewStartCommit:       'abc1234',
      fixReworkedCodeLines:    0,
      rebaseReworkedCodeLines: 0,
      totalReworkedCodeLines:  0,
      builderChangedFiles:     1,
      builderInsertions:       1,
      builderDeletions:        0,
      claims:                  [{ item: 'A1', result: 'holds' }, { item: 'A2', result: 'does-not-hold' }],
      findings:                [finding],
    }, AT);
    board.endJob(first.id, { outcome: 'does-not-hold' }, AT);
    const fixing = board.launchJob({
      kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, AT).job;

    expect(LaunchFacts.reviewFindingsOf(board, fixing)).toEqual({
      round: 1, itemsNotHolding: ['A2'], findings: [finding], resume: 1, resumesAllowed: 2,
    });
    expect(LaunchFacts.reviewFindingsOf(board, first)).toBeNull();
  });
});

describe('a builder a reviewer without the code returned the work to', () => {
  const BUILD = {
    kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
  } as const;

  /** The builder built, and a reviewer without the code found A2 does not hold, with the cause given or none. */
  function returnedByAReview(cause: string | null): ReturnType<typeof boardFixture>['board'] {
    const { board } = boardFixture({ tickets: [ticketFixture({ id: '001', status: 'in-progress' })] });
    board.endJob(board.launchJob(BUILD, AT).job.id, { outcome: 'built' }, AT);
    const review = board.launchJob({ ...BUILD, kind: 'review', role: 'reviewer' }, AT).job;
    board.startReviewBar('001', { round: 1, owner: review.id }, AT);
    board.recordReview('001', {
      verdict:                 'does-not-hold',
      reviewStartCommit:       'abc1234',
      fixReworkedCodeLines:    0,
      rebaseReworkedCodeLines: 0,
      totalReworkedCodeLines:  0,
      builderChangedFiles:     1,
      builderInsertions:       1,
      builderDeletions:        0,
      claims:                  [{ item: 'A1', result: 'holds' }, { item: 'A2', result: 'does-not-hold' }],
      findings:                [],
    }, AT);
    board.endJob(review.id, { outcome: 'does-not-hold', ...(cause === null ? {} : { cause }) }, AT);
    return board;
  }

  test('the first builder resumed after it is told the items that do not hold', () => {
    const board = returnedByAReview(REVIEWED_WITHOUT_THE_CODE_CAUSE);
    const fixing = board.launchJob(BUILD, AT).job;

    expect(LaunchFacts.returnedReviewOf(board.logRecordsSoFar(), fixing)).toMatchObject({ round: 1, itemsNotHolding: ['A2'] });
  });

  test('a later builder of the ticket, resumed for another reason before the next review, is told nothing of it', () => {
    const board = returnedByAReview(REVIEWED_WITHOUT_THE_CODE_CAUSE);
    board.endJob(board.launchJob(BUILD, AT).job.id, { outcome: 'built' }, AT);
    const caughtUp = board.launchJob(BUILD, AT).job;

    expect(LaunchFacts.returnedReviewOf(board.logRecordsSoFar(), caughtUp)).toBeNull();
  });

  test('a builder after a review by a reviewer with the code is told nothing of it', () => {
    const board = returnedByAReview(null);
    const next = board.launchJob(BUILD, AT).job;

    expect(LaunchFacts.returnedReviewOf(board.logRecordsSoFar(), next)).toBeNull();
  });
});
