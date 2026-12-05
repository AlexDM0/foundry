/**
 * A linked worktree's own git folder is read from its `.git` file alone: an absolute and a relative `gitdir` line each name it, and a main
 * checkout's `.git` folder, a file with no `gitdir` line and a folder with no `.git` entry name none. No git runs.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { worktreeGitFolderWithoutGit }                    from './RepositoryRootWithoutGit.ts';

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

function worktreeWithGitEntry(gitEntryText: string | null): string {
  const scratch = createScratchDirectory('worktree-git-folder');
  scratchFolders.push(scratch);
  const worktree = join(scratch, 'example-worktree');
  mkdirSync(worktree, { recursive: true });
  if (gitEntryText !== null) writeFileSync(join(worktree, '.git'), gitEntryText);
  return worktree;
}

describe('a linked worktree\'s own git folder', () => {
  test('is the absolute folder its gitdir line names', () => {
    const worktree = worktreeWithGitEntry('gitdir: /example/repository/.git/worktrees/ticket-001\n');

    expect(worktreeGitFolderWithoutGit(worktree)).toBe('/example/repository/.git/worktrees/ticket-001');
  });

  test('is a relative gitdir line read from the worktree', () => {
    const worktree = worktreeWithGitEntry('gitdir: ../repository/.git/worktrees/ticket-001\n');

    expect(worktreeGitFolderWithoutGit(worktree)).toBe(join(worktree, '..', 'repository', '.git', 'worktrees', 'ticket-001'));
  });

  test('is none for a main checkout, whose .git entry is a folder', () => {
    const worktree = worktreeWithGitEntry(null);
    mkdirSync(join(worktree, '.git'));

    expect(worktreeGitFolderWithoutGit(worktree)).toBeNull();
  });

  test('is none for a .git file with no gitdir line, and for a folder with no .git entry', () => {
    expect(worktreeGitFolderWithoutGit(worktreeWithGitEntry('example text\n'))).toBeNull();
    expect(worktreeGitFolderWithoutGit(worktreeWithGitEntry(null))).toBeNull();
  });
});
