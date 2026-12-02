/** The words of why a ticket's stored state cannot be read, for the line that reports it. */
import type { UnreadableTicketProblem } from '../../shared/@types/UnreadableTicketProblem.ts';
import { OLDER_FORMAT_ADVICE }          from '../constants/OlderFormatAdvice.ts';
import { StoredRecordProblemWording }   from '../pipeline/StoredRecordProblemWording.ts';

function sentenceOf(problem: UnreadableTicketProblem): string {
  switch (problem.code) {
    case 'names-another-ticket':
      return `the file is named for #${problem.numberInFileName} but its \`${problem.field}\` is ${problem.storedTicketNumber}`;
    case 'older-format':
      return `\`${problem.field}\` is ${problem.storedVersion}, an older format of a ticket's state; ${OLDER_FORMAT_ADVICE}`;
    default:
      return StoredRecordProblemWording.sentenceOf(problem);
  }
}

export const TicketStateProblemWording = Object.freeze({ sentenceOf });
