/**
 * The git repository that holds a folder, read from the `.git` entries on disk as forge reads it: the nearest folder at or above it with a
 * `.git` folder or file. Forge needs one for every board, and a folder inside a larger repository, such as a home folder kept in git, is
 * tracked as a folder of that repository.
 */
import { realpathSync, statSync } from 'node:fs';
import { dirname, join }          from 'node:path';

const GIT_ENTRY_NAME = '.git';

function realPathOf(path: string): string | null {
  try {
    return realpathSync(path);
  } catch {
    return null;
  }
}

/** Whether the path is a folder on this machine; a path that is gone or is a file is none. */
function folderExists(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

/** The repository root at or above `folder`, looking no higher than `ceilingFolder` when one is given; `null` when no repository holds it. */
function repositoryRootOf(folder: string, ceilingFolder: string | null = null): string | null {
  let candidate = realPathOf(folder);
  while (candidate !== null) {
    if (statSync(join(candidate, GIT_ENTRY_NAME), { throwIfNoEntry: false }) !== undefined) return candidate;
    if (candidate === ceilingFolder) return null;
    const parent = dirname(candidate);
    candidate = parent === candidate ? null : parent;
  }
  return null;
}

export const RepositoryFolder = Object.freeze({ folderExists, repositoryRootOf });
