import { StoredFileProblemWording }    from '../StoredFileProblemWording.ts';
import type { ArtifactSessionProblem } from './@types/ArtifactSessionProblem.ts';

function sentenceOf(problem: ArtifactSessionProblem): string {
  switch (problem.code) {
    case 'record-file-missing':            return 'the file is missing';
    case 'record-not-an-object':           return 'the record is not an object';
    case 'record-version-differs':         return `${problem.field} is not ${problem.expectedVersion}`;
    case 'field-not-an-object':            return `${problem.field} is not an object`;
    case 'field-not-text':                 return `${problem.field} is not text`;
    case 'field-not-a-whole-number':       return `${problem.field} is not a whole number`;
    case 'field-not-a-list':               return `${problem.field} is not a list`;
    case 'field-not-one-of':               return `${problem.field} is not one of ${problem.allowedValues.join(', ')}`;
    case 'field-not-true':                 return `${problem.field} is not true`;
    case 'field-not-false':                return `${problem.field} is not false`;
    case 'file-name-names-another-ticket': return `the file name says ${problem.numberInFileName} but its \`${problem.field}\` is ${problem.storedNumber}`;
    case 'file-name-not-a-ticket-number':  return `the file name ${problem.fileName} is not a ticket number`;
    default:                               return StoredFileProblemWording.sentenceOf(problem);
  }
}

export const ArtifactSessionProblemWording = Object.freeze({ sentenceOf });
