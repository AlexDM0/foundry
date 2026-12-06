import type { TicketRecordProblem }   from '../../domain/tracker-model/@types/TicketRecord.ts';
import { StoredRecordProblemWording } from '../pipeline/StoredRecordProblemWording.ts';
import { RECORD_ITSELF }              from './TicketRecordIngestion.ts';

/** Why a ticket's record cannot be used, as the reason a caller that names the file only prefixes. */
function sentenceOf(problem: TicketRecordProblem): string {
  if (problem.code === 'not-a-key-of' && problem.field === RECORD_ITSELF) {
    return `${problem.key} is not a key of the record; the keys are ${problem.knownKeys.join(', ')}`;
  }
  switch (problem.code) {
    case 'not-a-version':        return `${problem.field} is not 64 lower-case hexadecimal digits`;
    case 'not-a-commit':         return `${problem.field} is not the full name of a commit, 40 or 64 lower-case hexadecimal digits`;
    case 'seal-differs':         return 'its seal does not match what it holds, so it was changed by hand';
    case 'names-another-ticket': return `it is the record of ticket #${problem.storedTicketNumber}`;
    default:                     return StoredRecordProblemWording.sentenceOf(problem);
  }
}

export const TicketRecordProblemWording = Object.freeze({ sentenceOf });
