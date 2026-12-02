/** The branch of a tracker in a project folder stays in the project's folder and its `reach`. */
import type { CustomsSubject, ProjectScope }      from './@types/CustomsSubject.ts';
import type { CheckVerdict }                      from './@types/CustomsVerdict.ts';
import { CustomsReadings, GIT_SEPARATOR, PASSED } from './CustomsReadings.ts';

function reachEntryOf(reachPath: string): string {
  return reachPath.replace(/^\/+/, '').replace(/\/+$/, '');
}

/** The git paths among `gitPaths` outside the project's folder and every reach entry, a file or a folder; none for a tracker at the root. */
function pathsOutsideHomeAndReachOf(gitPaths: readonly string[], projectScope: ProjectScope): string[] {
  const { projectPrefix, reach } = projectScope;
  if (projectPrefix === '') return [];
  const allowedPaths = [projectPrefix, ...reach.map(reachEntryOf)];
  return gitPaths.filter((gitPath) => !allowedPaths.some((allowed) => gitPath === allowed || gitPath.startsWith(`${allowed}${GIT_SEPARATOR}`)));
}

/** Judged on what the branch changed itself past its target, so a merge of the main line bringing a sibling's landing in never counts. */
function changesStayInHomeAndReach(subject: CustomsSubject): CheckVerdict {
  const { projectScope } = subject;
  if (projectScope === undefined || projectScope.projectPrefix === '') return PASSED;
  const paths = subject.target === undefined
    ? CustomsReadings.pathsChangedInRange(subject)
    : CustomsReadings.pathsTheBranchChangedPast(subject, subject.target);
  if (paths === null) return CustomsReadings.refused('git-failed', [subject.target ?? CustomsReadings.rangeOf(subject)]);
  const outside = pathsOutsideHomeAndReachOf(paths, projectScope);
  return outside.length === 0 ? PASSED : CustomsReadings.refused('changed-outside-home-and-reach', outside);
}

export const CustomsScopeCheck = Object.freeze({
  pathsOutsideHomeAndReachOf,
  changesStayInHomeAndReach,
});
