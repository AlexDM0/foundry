import type { BaseStoredFileProblem, StoredFileProblem } from '../../../shared/@types/StoredFileProblem.ts';

type FieldProblem<Code extends string> = StoredFileProblem<Code> & { readonly field: string };

/** Why a ticket's session record could not be read; `field` is the stored path, such as `files["spec.md"].proposals[1].state`. */
export type ArtifactSessionProblem =
  | BaseStoredFileProblem
  | StoredFileProblem<'record-file-missing'>
  | StoredFileProblem<'record-not-an-object'>
  | StoredFileProblem<'record-version-differs'> & { readonly field: 'formatVersion'; readonly expectedVersion: number }
  | FieldProblem<'field-not-an-object'>
  | FieldProblem<'field-not-text'>
  | FieldProblem<'field-not-a-whole-number'>
  | FieldProblem<'field-not-a-list'>
  | FieldProblem<'field-not-one-of'> & { readonly allowedValues: readonly string[] }
  | FieldProblem<'field-not-true'>
  | FieldProblem<'field-not-false'>
  | StoredFileProblem<'file-name-names-another-ticket'> & { readonly field: 'ticketNumber'; readonly numberInFileName: string; readonly storedNumber: string }
  | StoredFileProblem<'file-name-not-a-ticket-number'> & { readonly fileName: string };
