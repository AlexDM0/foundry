/** The branch changed nothing in a data folder, at the root or, for a project tracker, at any depth. */
import { PRODUCT_NAMES } from '../../shared/constants/ProductNames.ts';

import type { CustomsSubject }                    from './@types/CustomsSubject.ts';
import type { CheckVerdict }                      from './@types/CustomsVerdict.ts';
import { CustomsReadings, GIT_SEPARATOR, PASSED } from './CustomsReadings.ts';

/**
 * The git paths among `gitPaths` in a data folder: at the root for a tracker at the root, as always; at any depth for a project tracker,
 * whose own data folder and every sibling's lie below the root.
 */
function dataFolderPathsAmong(gitPaths: readonly string[], projectPrefix: string): string[] {
  const dataFolder = CustomsReadings.protectedFormOf(PRODUCT_NAMES.DATA_FOLDER);
  return gitPaths.filter((gitPath) => {
    const segments = CustomsReadings.protectedFormOf(gitPath).split(GIT_SEPARATOR);
    return projectPrefix !== '' ? segments.includes(dataFolder) : segments[0] === dataFolder;
  });
}

function dataFolderUntouched(subject: CustomsSubject): CheckVerdict {
  const paths = CustomsReadings.pathsChangedInRange(subject);
  if (paths === null) return CustomsReadings.refused('git-failed', [CustomsReadings.rangeOf(subject)]);
  const touched = dataFolderPathsAmong(paths, CustomsReadings.projectPrefixOf(subject));
  return touched.length === 0 ? PASSED : CustomsReadings.refused('data-folder-touched', touched);
}

export const CustomsDataFolderCheck = Object.freeze({
  dataFolderPathsAmong,
  dataFolderUntouched,
});
