/** What User reads does not change: each reason a stored `ticket-states/<number>.json` gives stays the sentence its frozen table holds. */
import { expect, test } from 'bun:test';

import frozenProblems                from './FrozenTicketStateProblems.json' with { type: 'json' };
import { TicketStateFile }           from './TicketStateFile.ts';
import { TicketStateProblemWording } from './TicketStateProblemWording.ts';

test.each(frozenProblems)('$case', ({ stored, sentence }) => {
  const reading = TicketStateFile.readingOfBytes(new TextEncoder().encode(stored), '007');

  if (reading.verdict !== 'unreadable') throw new Error(`expected an unreadable state, read ${reading.verdict}`);
  expect(TicketStateProblemWording.sentenceOf(reading.problem)).toBe(sentence);
});
