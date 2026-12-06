/**
 * The repository root a directory belongs to, the checkout it lies in and a linked worktree's own git folder, found from the `.git` entries
 * on disk alone, so `GitProcess` can ask it before any git is resolved and a folder's place in its checkout costs no git call. A worktree's
 * `.git` file leads to its git folder, and through it to the main checkout, by its `gitdir` line.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, resolve }       from 'node:path';

import { GIT_ENTRY_NAME } from './constants/GitConventions.ts';

const WORKTREE_GIT_DIRECTORY_SEGMENT = '/.git/worktrees/';
const GIT_DIRECTORY_POINTER_PREFIX = 'gitdir:';

/** A `.git` file pointing at `/abs/.git/worktrees/<name>` names `/abs`; anything else, a submodule, means the containing directory. */
function repositoryRootFromGitFile(gitFilePath: string, containingDirectory: string): string {
  const pointer = readFileSync(gitFilePath, 'utf8').trim();
  const gitDirectory = pointer.startsWith(GIT_DIRECTORY_POINTER_PREFIX) ? pointer.slice(GIT_DIRECTORY_POINTER_PREFIX.length).trim() : '';
  const worktreeSegmentIndex = gitDirectory.indexOf(WORKTREE_GIT_DIRECTORY_SEGMENT);
  if (worktreeSegmentIndex > 0) {
    const mainCheckout = gitDirectory.slice(0, worktreeSegmentIndex);
    if (isAbsolute(mainCheckout)) return mainCheckout;
    return resolve(containingDirectory, mainCheckout);
  }
  return containingDirectory;
}

export function repositoryRootWithoutGit(directory: string): string | null {
  let candidate = resolve(directory);
  for (;;) {
    const gitEntryPath = resolve(candidate, GIT_ENTRY_NAME);
    if (existsSync(gitEntryPath)) {
      try {
        if (statSync(gitEntryPath).isDirectory()) return candidate;
        return repositoryRootFromGitFile(gitEntryPath, candidate);
      } catch {
        // An unreadable `.git` tells us nothing to act on; keep walking rather than claim this directory.
      }
    }
    const parentDirectory = dirname(candidate);
    if (parentDirectory === candidate) return null;
    candidate = parentDirectory;
  }
}

/** The nearest directory holding a `.git` entry: the toplevel of the checkout, main or linked, that `directory` lies in. */
export function checkoutRootWithoutGit(directory: string): string | null {
  let candidate = resolve(directory);
  for (;;) {
    if (existsSync(resolve(candidate, GIT_ENTRY_NAME))) return candidate;
    const parentDirectory = dirname(candidate);
    if (parentDirectory === candidate) return null;
    candidate = parentDirectory;
  }
}

/** A linked worktree's own git folder, which its `.git` file points at; `null` for a folder that is no linked worktree or cannot be read. */
export function worktreeGitFolderWithoutGit(worktree: string): string | null {
  const gitEntryPath = resolve(worktree, GIT_ENTRY_NAME);
  try {
    if (!statSync(gitEntryPath).isFile()) return null;
    const pointer = readFileSync(gitEntryPath, 'utf8').trim();
    if (!pointer.startsWith(GIT_DIRECTORY_POINTER_PREFIX)) return null;
    const gitFolder = pointer.slice(GIT_DIRECTORY_POINTER_PREFIX.length).trim();
    return isAbsolute(gitFolder) ? gitFolder : resolve(worktree, gitFolder);
  } catch {
    return null;
  }
}
