/**
 * What User said on a ticket. What matters: each answer keeps its question and who asked, oldest first; an item waived by User's grant
 * carries the reason, one the ticket's text marks waived carries none, and an item both mark is shown once, with the reason.
 */
import { describe, expect, test } from 'bun:test';

import { EXAMPLE_DETAIL_FORMAT, exampleDetailTicket, exampleStampAt } from '../../testing/DetailBoardFixture.ts';
import { TicketAnswersModelUtil }                                     from './TicketAnswersModel.ts';

const TICKET = exampleDetailTicket('030', {
  acceptanceItems: [
    { label: 'A1', text: 'Retries five times', waived: true },
    { label: 'A2', text: 'Logs each retry', waived: true },
    { label: 'A3', text: 'Parks the delivery', waived: false },
  ],
  waivers:           [{ acceptanceItem: 1, reason: 'The vendor caps retries at three.' }, { acceptanceItem: 9, reason: 'Dropped from the ticket.' }],
  answeredQuestions: [
    {
      askedIn: 'D4', question: 'Which retry cap?', answer: 'Ten minutes.', askedByJobKind: 'plan', answeredAt: exampleStampAt('11:20'),
    },
    {
      askedIn: 'E2', question: 'Park or drop?', answer: 'Park.', askedByJobKind: null, answeredAt: exampleStampAt('11:40'),
    },
  ],
});

describe('what User said on a ticket', () => {
  test('keeps each answer with its question and who asked, and says nothing of a job forge no longer names', () => {
    const { answeredQuestions } = TicketAnswersModelUtil.answersOf(TICKET, EXAMPLE_DETAIL_FORMAT);
    expect(answeredQuestions.map((answered) => [answered.question, answered.answer, answered.askedLine])).toEqual([
      ['Which retry cap?', 'Ten minutes.', 'Asked in D4 by its plan job'],
      ['Park or drop?', 'Park.', 'Asked in E2'],
    ]);
  });

  test('shows each waived item once, User\'s grant with its reason, and a grant of an item the ticket no longer lists by its label', () => {
    expect(TicketAnswersModelUtil.answersOf(TICKET, EXAMPLE_DETAIL_FORMAT).waivers).toEqual([
      { label: 'A2', itemText: 'Logs each retry', reason: null },
      { label: 'A1', itemText: 'Retries five times', reason: 'The vendor caps retries at three.' },
      { label: 'A9', itemText: null, reason: 'Dropped from the ticket.' },
    ]);
  });
});
