/**
 * `InitialCommit.emptyInitialCommitOn` against real git: on a branch with no commit it makes one empty commit, leaving what a person staged
 * or left untracked where it was; on a branch that holds a commit it refuses and moves nothing.
 */
import { writeFileSync } from 'node:fs';
import { join }          from 'node:path';

import { afterEach, expect, test } from 'bun:test';

import {
  commitFile,
  createScratchDirectory,
  gitOutputIn,
  removeScratchDirectory
} from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsPresent } from '../../testing/ToolGuard.ts';
import { InitialCommit }            from './InitialCommit.ts';

const BRANCH = 'example-main';
const SUBJECT = 'Start the example';

const scratchDirectories: string[] = [];

afterEach(() => {
  for (const directory of scratchDirectories.splice(0)) removeScratchDirectory(directory);
});

/** A repository with no commit yet, its identity set and signing off whatever the machine's own configuration says. */
function repositoryWithNoCommit(): string {
  const repositoryDirectory = createScratchDirectory('initial-commit');
  scratchDirectories.push(repositoryDirectory);
  gitOutputIn(repositoryDirectory, ['init', '-q', '-b', BRANCH]);
  gitOutputIn(repositoryDirectory, ['config', 'user.name', 'Alex Example']);
  gitOutputIn(repositoryDirectory, ['config', 'user.email', 'alex.example@example.com']);
  gitOutputIn(repositoryDirectory, ['config', 'commit.gpgsign', 'false']);
  return repositoryDirectory;
}

describeWhenGitIsPresent('InitialCommit', () => {
  test('a branch with no commit gets one empty commit, and what was staged or untracked stays as it was', () => {
    const repositoryDirectory = repositoryWithNoCommit();
    writeFileSync(join(repositoryDirectory, 'staged.txt'), 'Example Agency\n');
    writeFileSync(join(repositoryDirectory, 'untracked.txt'), 'Example Agency\n');
    gitOutputIn(repositoryDirectory, ['add', 'staged.txt']);

    const made = InitialCommit.emptyInitialCommitOn(repositoryDirectory, BRANCH, SUBJECT);

    if (made.verdict !== 'committed') throw new Error(`the first commit was refused: ${JSON.stringify(made.failure)}`);
    expect(gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD'])).toBe(made.commit);
    expect(gitOutputIn(repositoryDirectory, ['ls-tree', '-r', '--name-only', made.commit])).toBe('');
    expect(gitOutputIn(repositoryDirectory, ['log', '-1', '--format=%s%n%P', made.commit])).toBe(SUBJECT);
    expect(gitOutputIn(repositoryDirectory, ['status', '--porcelain'])).toBe('A  staged.txt\n?? untracked.txt');
  });

  test('a branch that holds a commit is refused and left at its commit', () => {
    const repositoryDirectory = repositoryWithNoCommit();
    const existing = commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n').trim();

    const made = InitialCommit.emptyInitialCommitOn(repositoryDirectory, BRANCH, SUBJECT);

    expect(made).toMatchObject({ verdict: 'refused', failure: { code: 'git-exited', gitArguments: ['update-ref', `refs/heads/${BRANCH}`, expect.any(String), ''] } });
    expect(gitOutputIn(repositoryDirectory, ['rev-parse', BRANCH])).toBe(existing);
  });
});
