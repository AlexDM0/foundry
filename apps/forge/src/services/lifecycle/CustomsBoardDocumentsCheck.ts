/** The branch changed no board document: forge alone writes the board's folder, through its own commit. A root tracker's Airlock work skips this check. */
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

/** A track-merge ticket's board document that HEAD holds as the main tip it merged has it is main's work, not the branch's. */
function changedPastTheMergedMainTip(subject: CustomsSubject, touched: readonly string[]): readonly string[] | null {
  if (subject.mergedLineTip === undefined) return touched;
  const pathsAgainstTheMainTip = CustomsReadings.gitFields(subject.worktreePath, ['diff', '--name-only', '--no-renames', '-z', subject.mergedLineTip, 'HEAD', '--']);
  return pathsAgainstTheMainTip === null ? null : touched.filter((path) => pathsAgainstTheMainTip.includes(path));
}

/**
 * The branch as a whole against the line it lands on, whichever attempt committed what, so an undone change passes; one that came through a
 * merge of that line is the main line's. With no such line, as for an Airlock resolution, the job's range is judged, each commit included.
 */
function boardDocumentsUntouched(subject: CustomsSubject): CheckVerdict {
  const projectPrefix = CustomsReadings.projectPrefixOf(subject);
  if (subject.target === undefined) {
    const paths = CustomsReadings.pathsChangedInRange(subject);
    if (paths === null) return CustomsReadings.refused('git-failed', [CustomsReadings.rangeOf(subject)]);
    const touched = boardDocumentPathsAmong(paths, projectPrefix);
    return touched.length === 0 ? PASSED : CustomsReadings.refused('board-document-changed', touched);
  }
  const branchPaths = CustomsReadings.netPathsOfTheBranch(subject.worktreePath, subject.target);
  if (branchPaths === null) return CustomsReadings.refused('git-failed', [subject.target]);
  const touched = boardDocumentPathsAmong(branchPaths, projectPrefix);
  if (touched.length === 0) return PASSED;
  const changedByTheBranch = changedPastTheMergedMainTip(subject, touched);
  if (changedByTheBranch === null) return CustomsReadings.refused('git-failed', [subject.mergedLineTip ?? subject.target]);
  return changedByTheBranch.length === 0 ? PASSED : CustomsReadings.refused('board-document-changed', changedByTheBranch);
}

export const CustomsBoardDocumentsCheck = Object.freeze({
  boardDocumentPathsAmong,
  boardDocumentsUntouched,
});
