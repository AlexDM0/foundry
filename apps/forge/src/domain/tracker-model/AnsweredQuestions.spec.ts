/**
 * A ticket's answered questions from the log: each question of an answered agent question lands on every ticket its opening named, oldest
 * answer first; a withdrawn decision, one still open and forge's own decisions answer nothing; the asking job's kind is read from its launch
 * in the log where the opening named the job, so it outlives the job, and for an older opening that named none only while the job is on the
 * board.
 */
import { describe, expect, test } from 'bun:test';

import type { LogRecord }              from './@types/LogRecord.ts';
import { answeredQuestionsByTicketOf } from './AnsweredQuestions.ts';

const OPENED_AT = '2026-11-19T10:00:00+01:00';
const ANSWERED_AT = '2026-11-19T10:05:00+01:00';
const LATER_AT = '2026-11-19T11:00:00+01:00';

const LOG: readonly LogRecord[] = [
  {
    kind: 'decision-opened', decisionId: 'E3', fields: { kind: 'agent-question', ticketIds: ['001', '002'] }, at: OPENED_AT
  },
  {
    kind: 'decision-opened', decisionId: 'E4', fields: { kind: 'agent-question', ticketIds: ['001'] }, at: OPENED_AT
  },
  {
    kind: 'decision-opened', decisionId: 'E5', fields: { kind: 'agent-question', ticketIds: ['001'] }, at: OPENED_AT
  },
  {
    kind: 'incident-opened', incidentId: 'I2', fields: { kind: 'system-question', ticketIds: ['002'] }, at: OPENED_AT
  },
  {
    kind: 'decision-opened', decisionId: 'E6', fields: { kind: 'waiver', ticketIds: ['003'] }, at: OPENED_AT
  },
  {
    kind:       'decision-answered',
    decisionId: 'E3',
    fields:     { answer: { 'Which example store?': 'Example Storefront', 'Which currency?': 'EUR' }, requestId: 'request-7' },
    at:         ANSWERED_AT,
  },
  {
    kind: 'decision-withdrawn', decisionId: 'E4', fields: { reason: 'The example job ended.' }, at: ANSWERED_AT
  },
  {
    kind: 'incident-answered', incidentId: 'I2', fields: { answer: { 'Retry the example upload?': 'Yes' } }, at: LATER_AT
  },
  {
    kind: 'decision-answered', decisionId: 'E6', fields: { answer: { 'Waive A2?': 'Yes' } }, at: LATER_AT
  },
];

describe('answeredQuestionsByTicketOf', () => {
  const answered = answeredQuestionsByTicketOf(LOG, [{ kind: 'build', answeredRequestIds: ['request-7'] }]);

  test('puts each question of an answered decision on every ticket it named, with the kind of the job on the board that asked it', () => {
    expect(answered.get('001')).toEqual([
      {
        askedIn: 'E3', question: 'Which example store?', answer: 'Example Storefront', askedByJobKind: 'build', answeredAt: ANSWERED_AT
      },
      {
        askedIn: 'E3', question: 'Which currency?', answer: 'EUR', askedByJobKind: 'build', answeredAt: ANSWERED_AT
      },
    ]);
  });

  test('adds an answered incident\'s question after the older answers, with no job kind where none asked', () => {
    expect(answered.get('002')?.map((question) => [question.askedIn, question.askedByJobKind])).toEqual([['E3', 'build'], ['E3', 'build'], ['I2', null]]);
  });

  test('names no job kind once the asking job left the board', () => {
    expect(answeredQuestionsByTicketOf(LOG, []).get('001')?.map((question) => question.askedByJobKind)).toEqual([null, null]);
  });

  test('a ticket whose questions were withdrawn or are still open, or only forge itself asked, has none answered', () => {
    expect(answered.get('003')).toBeUndefined();
    expect([...answered.keys()].sort()).toEqual(['001', '002']);
  });
});

describe('an opening that names its asking job', () => {
  const NAMING_LOG: readonly LogRecord[] = [
    {
      kind:   'job-launched',
      jobId:  'J4',
      fields: {
        kind: 'document-agent', role: 'spec-agent', ticketIds: ['007'], attempt: 1, target: null, parentJobId: null
      },
      at: OPENED_AT,
    },
    {
      kind: 'decision-opened', decisionId: 'E8', fields: { kind: 'agent-question', ticketIds: ['007'], jobId: 'J4' }, at: OPENED_AT
    },
    {
      kind: 'incident-opened', incidentId: 'I9', fields: { kind: 'malformed-ticket', ticketIds: ['007'], jobId: 'J5' }, at: OPENED_AT
    },
    {
      kind: 'decision-answered', decisionId: 'E8', fields: { answer: { 'Which example field?': 'Title' }, requestId: 'request-8' }, at: ANSWERED_AT
    },
    {
      kind: 'incident-answered', incidentId: 'I9', fields: { answer: { 'Fix the example front matter?': 'Yes' } }, at: LATER_AT
    },
  ];

  test('names the asking job\'s kind after the job left the board, and none for a job the log never launched', () => {
    const answered = answeredQuestionsByTicketOf(NAMING_LOG, []).get('007');

    expect(answered?.map((question) => [question.askedIn, question.askedByJobKind])).toEqual([['E8', 'document-agent'], ['I9', null]]);
  });
});
