import type { StoredFileProblem }      from '../../shared/@types/StoredFileProblem.ts';
import type { ArtifactSessionProblem } from '../artifact-sessions/@types/ArtifactSessionProblem.ts';
import type { DraftFileProblem }       from '../drafts/@types/DraftFileProblem.ts';
import type { EpicFileProblem }        from '../epics/@types/EpicFileProblem.ts';

/** A stored item is its file name: one whose `field` names another key is unreadable, since which of the two it is cannot be judged. */
export type FileNameNamesAnotherKeyProblem =
  StoredFileProblem<'file-name-names-another-key'> & { readonly field: string; readonly keyInFileName: string; readonly storedKey: string };

/** Why the store lists an epic as unreadable. */
export type UnreadableEpicProblem = EpicFileProblem | FileNameNamesAnotherKeyProblem;

/** Why the store lists a draft as unreadable. */
export type UnreadableDraftProblem = DraftFileProblem | FileNameNamesAnotherKeyProblem;

/** Why the store lists a ticket's session record as unreadable. */
export type UnreadableArtifactSessionProblem = ArtifactSessionProblem;
