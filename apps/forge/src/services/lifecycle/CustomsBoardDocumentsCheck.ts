/** The branch changed no board document: forge alone writes the board's folder, through its own commit, so such a branch never lands. */
import { BOARD_DOCUMENTS_FOLDER } from '../../shared/constants/BoardDocuments.ts';
import { ProjectPathsUtil }       from '../../shared/utils/ProjectPathsUtil.ts';

import type { CustomsSubject }                    from './@types/CustomsSubject.ts';
import type { CheckVerdict }                      from './@types/CustomsVerdict.ts';
import { CustomsReadings, GIT_SEPARATOR, PASSED } from './CustomsReadings.ts';

/** The git paths among `gitPaths` in the tracker's own board folder, in any case, as a branch merged on Linux may be checked out where case folds. */
function boardDocumentPathsAmong(gitPaths: readonly string[], projectPrefix: string): string[] {
  const boardFolder = `${CustomsReadings.protectedFormOf(BOARD_DOCUMENTS_FOLDER)}${GIT_SEPARATOR}`;
  return gitPaths.filter((gitPath) => CustomsReadings.protectedFormOf(ProjectPathsUtil.toProjectPath(projectPrefix, gitPath)).startsWith(boardFolder));
}

/**
 * Read from the paths every check of the column reads, so a branch that leaves the folder alone asks git nothing more. A board document the
 * branch holds only through a merge of its target, such as a constitution commit, is the main line's and not the worker's.
 */
function boardDocumentsUntouched(subject: CustomsSubject): CheckVerdict {
  const paths = CustomsReadings.pathsChangedInRange(subject);
  if (paths === null) return CustomsReadings.refused('git-failed', [CustomsReadings.rangeOf(subject)]);
  const projectPrefix = CustomsReadings.projectPrefixOf(subject);
  const touched = boardDocumentPathsAmong(paths, projectPrefix);
  if (touched.length === 0) return PASSED;
  if (subject.target === undefined) return CustomsReadings.refused('board-document-changed', touched);
  const ownPaths = CustomsReadings.pathsTheBranchChangedPast(subject, subject.target);
  if (ownPaths === null) return CustomsReadings.refused('git-failed', [subject.target]);
  const changedByTheBranch = boardDocumentPathsAmong(ownPaths, projectPrefix);
  return changedByTheBranch.length === 0 ? PASSED : CustomsReadings.refused('board-document-changed', changedByTheBranch);
}

export const CustomsBoardDocumentsCheck = Object.freeze({
  boardDocumentPathsAmong,
  boardDocumentsUntouched,
});
