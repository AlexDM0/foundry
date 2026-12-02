import type { PipelineProblem }       from '../../domain/tracker-model/@types/PipelineProblem.ts';
import { PRODUCT_NAMES }              from '../../shared/constants/ProductNames.ts';
import { StoredRecordProblemWording } from './StoredRecordProblemWording.ts';

const TOP_LEVEL_GATES = 'gates';

/** A delivering row by its step's name; forge's own files, which no step delivers, as the screens name them. */
function rowNameOf(rowName: string | null): string {
  return rowName ?? `Kept by ${PRODUCT_NAMES.PROGRAM}`;
}

function sentenceOf(problem: PipelineProblem): string {
  switch (problem.code) {
    case 'unknown-pipeline-key':
      return `${problem.field === undefined ? '' : `${problem.field}.`}${JSON.stringify(problem.key)} is not a pipeline key; the keys are ${problem.knownKeys.join(', ')}`;
    case 'unknown-board-settings-key':
      return `${JSON.stringify(problem.key)} is not a board settings key; the keys are ${problem.knownKeys.join(', ')}`;
    case 'not-a-list-of-non-blank-texts':      return `${problem.field} is not a list of non-blank texts`;
    case 'present-and-not-a-non-blank-text':   return `${problem.field} is present and is not a non-blank text`;
    case 'has-no-name':                        return `${problem.field} has no name`;
    case 'not-a-non-blank-text':               return `${problem.field} is not a non-blank text`;
    case 'not-a-path-inside-the-repository':   return `${problem.field} is not a path inside the repository`;
    case 'not-a-folder-inside-the-repository': return `${problem.field} is not a folder inside the repository`;
    case 'has-no-run-line':                    return `${problem.field} has no run line`;
    case 'present-and-not-true':               return `${problem.field} is present and is not true`;
    case 'holds-a-relative-folder':            return `${problem.field} holds a folder that is not absolute or ~/`;
    case 'not-a-list-of-gate-names':           return `${problem.field} is not a list of gate names`;
    case 'not-a-known-model':                  return `${problem.field} is not a known model`;
    case 'not-a-known-effort':                 return `${problem.field} is not a known effort`;
    case 'budget-with-subscription':           return `${problem.field} is present with mode subscription`;
    case 'not-a-billing-mode':                 return `${problem.field} is neither subscription nor api`;
    case 'not-a-positive-number':              return `${problem.field} is not a positive number`;
    case 'not-an-absolute-path':               return `${problem.field} is not an absolute path`;
    case 'not-a-name':                         return `${problem.field} is not a name`;
    case 'not-machine':                        return `${problem.field} is not machine`;
    case 'neither-follows-nor-pinned':         return `${problem.field} names neither follows nor pinned alone`;
    case 'not-a-whole-number':                 return `${problem.field} is not a whole number`;
    case 'not-a-repository-path':
      return `${problem.field} names ${JSON.stringify(problem.path)}, which is not a repository path leading with /`;
    case 'names-no-gate':                      return `${problem.field} names ${JSON.stringify(problem.name)}, which is not a gate`;
    case 'gate-runs-in-no-phase':
      return `the gate ${JSON.stringify(problem.gateName)}${problem.field === TOP_LEVEL_GATES ? '' : ` of ${problem.field}`} runs in no phase`;
    case 'not-one-of':                         return `${problem.field} is not one of ${problem.choices.join(', ')}`;
    case 'always-read-document':
      return `${problem.field} is ${problem.rule}; the ${problem.role} always reads the ${problem.document}`;
    case 'lists-twice':                        return `${problem.field} lists ${JSON.stringify(problem.entry)} twice`;
    case 'step-and-gate-share-a-name':         return `${JSON.stringify(problem.name)} names both a prepare step and a gate`;
    case 'newer-format':
      return `${problem.field} is ${problem.storedVersion}, a newer format than version ${problem.readVersion}, which this build reads (newer-format)`;
    case 'has-no-command':                     return `${problem.field} has no command`;
    case 'under-one':                          return `${problem.field} is under one`;
    case 'reaches-no-domain':                  return `${problem.field} reaches the network and names no domain`;
    case 'not-an-identifier':                  return `${problem.field} is not an identifier of the form ${problem.form}`;
    case 'holds-an-identifier-twice':          return `${problem.field} holds the identifier ${JSON.stringify(problem.identifier)} twice`;
    case 'identifier-not-issued':
      return `${problem.field} is ${JSON.stringify(problem.identifier)}, a number not issued yet; the counter is at ${problem.issuedNumber}`;
    case 'not-a-file-name':                    return `${problem.field} is not a file name of letters, digits, ., -, _ and *`;
    case 'own-document-not-exactly-one':
      return `${problem.field} is not the ticket's own document: the first entry expects exactly one file and holds no *`;
    case 'entry-never-matches':
      return `${problem.field} can never match a file: ${JSON.stringify(problem.coveringFileName)} also matches ${JSON.stringify(problem.fileName)}`;
    case 'delivered-by-another-row':
      return `${problem.field}: ${JSON.stringify(problem.fileName)} is already delivered by ${rowNameOf(problem.deliveringRowName)}`;
    case 'delivered-by-two-rows':
      return `${problem.field}: ${JSON.stringify(problem.fileName)} and ${JSON.stringify(problem.otherFileName)} of ${rowNameOf(problem.otherRowName)} `
        + `could both deliver ${JSON.stringify(problem.exampleFileName)}`;
    case 'storage-not-installed':
      return `${problem.field} names the storage ${JSON.stringify(problem.adapterId)}, which is not installed on this machine; `
        + `installed: ${problem.installedAdapterIds.join(', ')}`;
    default:                                   return StoredRecordProblemWording.sentenceOf(problem);
  }
}

export const PipelineProblemWording = Object.freeze({ sentenceOf });
