/**
 * Every reason a ticket's record reads as damaged is frozen: a row's stored text reads as its sentence, whatever moves the wording. The table
 * was written with the format; to take it again, read each row's text through the ingestion and copy the sentences it gives.
 */
import { expect, test } from 'bun:test';

import FROZEN_TICKET_RECORD_PROBLEMS  from './FrozenTicketRecordProblems.json';
import { TicketRecordIngestion }      from './TicketRecordIngestion.ts';
import { TicketRecordProblemWording } from './TicketRecordProblemWording.ts';

const NOT_UTF8_BYTES = Uint8Array.of(0x7b, 0xe9, 0x7d, 0x0a);

/** The rows whose `stored` is `null`, since no stored text builds them. */
const UNSTORABLE_CASE_BYTES: Readonly<Record<string, Uint8Array>> = { 'the bytes are not UTF-8 text (built in the spec)': NOT_UTF8_BYTES, };

/** The parser's own message for a text that is no JSON, since it is the runtime's words, not the record's. */
function parserErrorOf(stored: string | null): string {
  try {
    JSON.parse(stored ?? '');
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : '';
  }
}

test.each(FROZEN_TICKET_RECORD_PROBLEMS)('$case', (frozenProblem) => {
  const storedBytes = frozenProblem.stored === null ? UNSTORABLE_CASE_BYTES[frozenProblem.case] : new TextEncoder().encode(frozenProblem.stored);
  expect(storedBytes).toBeDefined();

  const reading = new TicketRecordIngestion(storedBytes ?? new Uint8Array(), '003').read();
  expect(reading.verdict).toBe('damaged');
  expect(reading.verdict === 'damaged' ? TicketRecordProblemWording.sentenceOf(reading.problem) : null)
    .toBe(frozenProblem.sentence.replace('{parserError}', parserErrorOf(frozenProblem.stored)));
});
