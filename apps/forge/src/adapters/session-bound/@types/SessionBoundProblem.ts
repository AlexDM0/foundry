import type { BaseStoredFileProblem, StoredFileProblem } from '../../../shared/@types/StoredFileProblem.ts';

/** Why `session-bound.json` could not be read. */
export type SessionBoundProblem =
  | BaseStoredFileProblem
  | StoredFileProblem<'not-a-count'> & { readonly field: 'boundTurns' };
