/**
 * The git calls of the approval of the code's readings, on real git in scratch repositories, in the forms `CodeApprovalReadings.ts` asks
 * them: the count behind, a rename in the status, the descent both ways, a slot's merge commit with its resolution and a commit after it,
 * and the commits an abandoned bring-up takes off. Run by `bun run record src/lib/git/GitProcess.ts`.
 */
import { writeFileSync } from 'node:fs';
import { join }          from 'node:path';

import { afterAll, expect, test } from 'bun:test';

import {
  commitFile,
  createScratchGitRepository,
  gitOutputIn,
  removeScratchDirectory,
  SCRATCH_COMMIT_IDENTITY_ARGUMENTS
} from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsPresent }                 from '../../testing/ToolGuard.ts';
import { readCommitsDiff, readMergeResolutionDiff } from './BranchDiffs.ts';
import { GitProcess }                               from './GitProcess.ts';
import { NOT_AN_ANCESTOR_EXIT_CODE }                from './constants/GitConventions.ts';

const scratchDirectories: string[] = [];

afterAll(() => {
  for (const directory of scratchDirectories) removeScratchDirectory(directory);
});

function scratchRepository(prefix: string): { repositoryDirectory: string; mainLine: string } {
  const repositoryDirectory = createScratchGitRepository(prefix);
  scratchDirectories.push(repositoryDirectory);
  commitFile(repositoryDirectory, 'basket.ts', 'export const total = 0;\n');
  return { repositoryDirectory, mainLine: gitOutputIn(repositoryDirectory, ['symbolic-ref', '--short', 'HEAD']) };
}

function outputOf(directory: string, gitArguments: readonly string[]): string {
  return GitProcess.run(directory, gitArguments)?.standardOutput ?? '';
}

describeWhenGitIsPresent('the git calls of the readings of the approval of the code', () => {
  test('counts the commits of the main line a branch lacks', () => {
    const { repositoryDirectory, mainLine } = scratchRepository('code-approval-behind');
    gitOutputIn(repositoryDirectory, ['branch', 'example-ticket']);
    commitFile(repositoryDirectory, 'first.ts', 'export const first = 1;\n');
    commitFile(repositoryDirectory, 'second.ts', 'export const second = 2;\n');
    const branchCommit = GitProcess.resolvedCommitOf(repositoryDirectory, 'refs/heads/example-ticket');
    expect(outputOf(repositoryDirectory, ['rev-list', '--count', `${branchCommit}..refs/heads/${mainLine}`]).trim()).toBe('2');
  });

  test('names both sides of a rename in the status', () => {
    const { repositoryDirectory } = scratchRepository('code-approval-rename');
    gitOutputIn(repositoryDirectory, ['mv', 'basket.ts', 'cart.ts']);
    expect(outputOf(repositoryDirectory, ['status', '--porcelain=v1', '-z', '--untracked-files=all'])).toBe('R  cart.ts\0basket.ts\0');
  });

  test('answers the descent both ways', () => {
    const { repositoryDirectory } = scratchRepository('code-approval-descent');
    const older = gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD']);
    const newer = commitFile(repositoryDirectory, 'basket.ts', 'export const total = 1;\n');
    expect(GitProcess.run(repositoryDirectory, ['merge-base', '--is-ancestor', older, newer])?.exitCode).toBe(0);
    expect(GitProcess.run(repositoryDirectory, ['merge-base', '--is-ancestor', newer, older])?.exitCode).toBe(NOT_AN_ANCESTOR_EXIT_CODE);
  });

  test('finds a slot\'s merge commit, reads its resolution against git\'s own merge, and the commit after it', () => {
    const { repositoryDirectory, mainLine } = scratchRepository('code-approval-agent-change');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', '-b', 'example-ticket']);
    const branchTip = commitFile(repositoryDirectory, 'basket.ts', 'export const total = 1;\n');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', mainLine]);
    const targetTip = commitFile(repositoryDirectory, 'basket.ts', 'export const total = 2;\n');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', 'example-ticket']);
    expect(GitProcess.run(repositoryDirectory, ['merge', '--no-ff', '--no-edit', '--quiet', targetTip])?.exitCode).not.toBe(0);
    writeFileSync(join(repositoryDirectory, 'basket.ts'), 'export const total = 3;\n');
    gitOutputIn(repositoryDirectory, ['add', 'basket.ts']);
    gitOutputIn(repositoryDirectory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '--no-edit']);
    const mergeCommit = gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD']);
    commitFile(repositoryDirectory, 'fix.ts', 'export const fixed = true;\n');

    expect(outputOf(repositoryDirectory, ['rev-list', '--merges', '--reverse', `${branchTip}..HEAD`, `^${targetTip}`]).trim()).toBe(mergeCommit);
    expect(readMergeResolutionDiff(repositoryDirectory, mergeCommit).verdict).toBe('read');
    const after = readCommitsDiff(repositoryDirectory, mergeCommit);
    expect(after.verdict).toBe('read');
    expect(after.verdict === 'read' ? after.diffText : '').toContain('+export const fixed = true;');
  });

  test('counts as taken off by a bring-up only its own commits: its merge of several main line commits, and a commit after it', () => {
    const { repositoryDirectory, mainLine } = scratchRepository('code-approval-taken-off');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', '-b', 'example-ticket']);
    const startTip = commitFile(repositoryDirectory, 'roles.ts', 'export const roles = [];\n');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', mainLine]);
    for (const fileName of ['first.ts', 'second.ts', 'third.ts']) commitFile(repositoryDirectory, fileName, 'export const moved = true;\n');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', 'example-ticket']);
    gitOutputIn(repositoryDirectory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'merge', '--no-ff', '--no-edit', '--quiet', mainLine]);
    const mergeCommit = gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD']);
    const takenOffArguments = (leftAt: string): string[] => ['rev-list', '--count', `${startTip}..${leftAt}`, `^refs/heads/${mainLine}`];

    expect(outputOf(repositoryDirectory, ['rev-list', '--count', `${startTip}..${mergeCommit}`]).trim()).toBe('4');
    expect(outputOf(repositoryDirectory, takenOffArguments(mergeCommit)).trim()).toBe('1');
    const fixCommit = commitFile(repositoryDirectory, 'fix.ts', 'export const fixed = true;\n');
    expect(outputOf(repositoryDirectory, takenOffArguments(fixCommit)).trim()).toBe('2');
  });

  test('counts a bring-up\'s merge whose conflict it fixed as its one commit taken off, whatever the main line\'s commits', () => {
    const { repositoryDirectory, mainLine } = scratchRepository('code-approval-taken-off-conflict');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', '-b', 'example-ticket']);
    const startTip = commitFile(repositoryDirectory, 'basket.ts', 'export const total = 1;\n');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', mainLine]);
    commitFile(repositoryDirectory, 'moved.ts', 'export const moved = true;\n');
    commitFile(repositoryDirectory, 'basket.ts', 'export const total = 2;\n');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', 'example-ticket']);
    expect(GitProcess.run(repositoryDirectory, ['merge', '--no-ff', '--no-edit', '--quiet', mainLine])?.exitCode).not.toBe(0);
    writeFileSync(join(repositoryDirectory, 'basket.ts'), 'export const total = 3;\n');
    gitOutputIn(repositoryDirectory, ['add', 'basket.ts']);
    gitOutputIn(repositoryDirectory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '--no-edit']);
    const mergeCommit = gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD']);

    expect(outputOf(repositoryDirectory, ['rev-list', '--count', `${startTip}..${mergeCommit}`, `^refs/heads/${mainLine}`]).trim()).toBe('1');
  });
});
