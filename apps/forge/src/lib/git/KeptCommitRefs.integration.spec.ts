/**
 * Kept refs on real git in scratch repositories: a kept commit resolves after its branch is deleted and `git gc --prune=now`, no push of
 * every branch sends it, a drop removes exactly the refs under its prefix, and a commit git does not hold fails the keep whole. The call
 * shapes the default specs replay are recorded here too: `bun run record src/lib/git/GitProcess.ts`.
 */
import { afterAll, expect, test } from 'bun:test';

import { recordAnswer }                                              from '../../testing/RecordedAnswers.ts';
import { GIT_CALL_SHAPES, type GitCallShape, RECORDED_PLACEHOLDERS } from '../../testing/RecordedGit.ts';
import {
  commitFile,
  createScratchDirectory,
  createScratchGitRepository,
  gitOutputIn,
  removeScratchDirectory
} from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsPresent } from '../../testing/ToolGuard.ts';
import { GitProcess, type GitRun }  from './GitProcess.ts';
import { KeptCommitRefs }           from './KeptCommitRefs.ts';

const KEPT_PREFIX = 'refs/example-program/kept/example-tracker/003/';
const NEIGHBOUR_PREFIX = 'refs/example-program/kept/example-tracker/0030/';
const MISSING_COMMIT = 'c'.repeat(40);

const scratchDirectories: string[] = [];

afterAll(() => {
  for (const directory of scratchDirectories) removeScratchDirectory(directory);
});

function scratchRepository(prefix: string): string {
  const repositoryDirectory = createScratchGitRepository(prefix);
  scratchDirectories.push(repositoryDirectory, `${repositoryDirectory}-worktrees`);
  return repositoryDirectory;
}

interface TwoCommits {
  repositoryDirectory: string;
  firstCommit:         string;
  secondCommit:        string;
}

/** Two commits on a branch of their own, which the main line does not hold. */
function repositoryWithABranchOfTwoCommits(prefix: string): TwoCommits {
  const repositoryDirectory = scratchRepository(prefix);
  const mainLine = gitOutputIn(repositoryDirectory, ['symbolic-ref', '--short', 'HEAD']);
  gitOutputIn(repositoryDirectory, ['checkout', '-q', '-b', 'example-ticket']);
  const firstCommit = commitFile(repositoryDirectory, 'basket.ts', 'export const total = 1;\n');
  const secondCommit = commitFile(repositoryDirectory, 'basket.ts', 'export const total = 2;\n');
  gitOutputIn(repositoryDirectory, ['checkout', '-q', mainLine]);
  return { repositoryDirectory, firstCommit, secondCommit };
}

/** In git's listing order, by name. */
function keptRefsOf(commits: TwoCommits, prefix = KEPT_PREFIX): { refName: string; commit: string }[] {
  return [commits.firstCommit, commits.secondCommit].toSorted().map((commit) => ({ refName: `${prefix}${commit}`, commit }));
}

/** The run's answer with the prefix and the commits as placeholders, so a default spec fills in its own. */
function recordAsShape(callShape: GitCallShape, answer: GitRun | null, commits: Partial<TwoCommits> = {}): void {
  if (answer === null) throw new Error('git did not start');
  const replacements: [string, string][] = [
    [KEPT_PREFIX.slice(0, -1), RECORDED_PLACEHOLDERS.REF_PREFIX],
    ...(commits.firstCommit === undefined ? [] : [[commits.firstCommit, RECORDED_PLACEHOLDERS.FIRST_TIP] as [string, string]]),
    ...(commits.secondCommit === undefined ? [] : [[commits.secondCommit, RECORDED_PLACEHOLDERS.SECOND_TIP] as [string, string]]),
    [MISSING_COMMIT, RECORDED_PLACEHOLDERS.COMMIT],
  ];
  const placeholdered = (text: string): string => replacements.reduce((output, [value, placeholder]) => output.replaceAll(value, placeholder), text);
  recordAnswer(callShape, { ...answer, standardOutput: placeholdered(answer.standardOutput), standardError: placeholdered(answer.standardError) });
}

function commitResolves(repositoryDirectory: string, commit: string): boolean {
  return GitProcess.resolvedCommitOf(repositoryDirectory, commit) === commit;
}

describeWhenGitIsPresent('kept commits', () => {
  test('a kept commit resolves after its branch is deleted and git pruned every unreachable object', () => {
    const commits = repositoryWithABranchOfTwoCommits('kept-refs-survive');
    expect(KeptCommitRefs.keepCommits(commits.repositoryDirectory, keptRefsOf(commits))).toEqual({ verdict: 'kept' });
    gitOutputIn(commits.repositoryDirectory, ['branch', '-D', 'example-ticket']);
    gitOutputIn(commits.repositoryDirectory, ['reflog', 'expire', '--expire=now', '--all']);
    gitOutputIn(commits.repositoryDirectory, ['gc', '--quiet', '--prune=now']);
    expect(commitResolves(commits.repositoryDirectory, commits.firstCommit)).toBe(true);
    expect(commitResolves(commits.repositoryDirectory, commits.secondCommit)).toBe(true);
    expect(KeptCommitRefs.keptRefsUnder(commits.repositoryDirectory, KEPT_PREFIX)).toEqual({ verdict: 'read', keptRefs: keptRefsOf(commits) });
  });

  test('keeping a commit twice leaves one ref, at the commit its name names', () => {
    const commits = repositoryWithABranchOfTwoCommits('kept-refs-twice');
    const [firstKeptRef] = keptRefsOf(commits);
    if (firstKeptRef === undefined) throw new Error('no kept ref');
    expect(KeptCommitRefs.keepCommits(commits.repositoryDirectory, [firstKeptRef, firstKeptRef])).toEqual({ verdict: 'kept' });
    expect(KeptCommitRefs.keepCommits(commits.repositoryDirectory, [firstKeptRef])).toEqual({ verdict: 'kept' });
    expect(KeptCommitRefs.keptRefsUnder(commits.repositoryDirectory, KEPT_PREFIX)).toEqual({ verdict: 'read', keptRefs: [firstKeptRef] });
  });

  test('no push of every branch, nor of the tags, sends a kept ref', () => {
    const commits = repositoryWithABranchOfTwoCommits('kept-refs-unpushed');
    const remoteDirectory = createScratchDirectory('kept-refs-remote');
    scratchDirectories.push(remoteDirectory);
    gitOutputIn(remoteDirectory, ['init', '--quiet', '--bare']);
    gitOutputIn(commits.repositoryDirectory, ['tag', 'example-release', commits.firstCommit]);
    KeptCommitRefs.keepCommits(commits.repositoryDirectory, keptRefsOf(commits));
    const pushed = Bun.spawnSync(['git', 'push', '--dry-run', '--porcelain', '--all', remoteDirectory], { cwd: commits.repositoryDirectory, stdout: 'pipe', stderr: 'pipe' });
    const pushedTags = Bun.spawnSync(['git', 'push', '--dry-run', '--porcelain', '--tags', remoteDirectory], { cwd: commits.repositoryDirectory, stdout: 'pipe', stderr: 'pipe' });
    expect(pushed.exitCode).toBe(0);
    expect(pushed.stdout.toString()).toContain('refs/heads/example-ticket');
    expect(pushed.stdout.toString()).not.toContain('refs/example-program/');
    expect(pushedTags.exitCode).toBe(0);
    expect(pushedTags.stdout.toString()).toContain('refs/tags/example-release');
    expect(pushedTags.stdout.toString()).not.toContain('refs/example-program/');
  });

  test('a drop removes every ref under its prefix and none under a neighbour whose number starts the same', () => {
    const commits = repositoryWithABranchOfTwoCommits('kept-refs-dropped');
    KeptCommitRefs.keepCommits(commits.repositoryDirectory, [...keptRefsOf(commits), ...keptRefsOf(commits, NEIGHBOUR_PREFIX)]);
    expect(KeptCommitRefs.dropKeptRefs(commits.repositoryDirectory, KEPT_PREFIX)).toEqual({ verdict: 'dropped', droppedRefs: keptRefsOf(commits) });
    expect(KeptCommitRefs.keptRefsUnder(commits.repositoryDirectory, KEPT_PREFIX)).toEqual({ verdict: 'read', keptRefs: [] });
    expect(KeptCommitRefs.keptRefsUnder(commits.repositoryDirectory, NEIGHBOUR_PREFIX)).toEqual({ verdict: 'read', keptRefs: keptRefsOf(commits, NEIGHBOUR_PREFIX) });
    expect(KeptCommitRefs.dropKeptRefs(commits.repositoryDirectory, KEPT_PREFIX)).toEqual({ verdict: 'dropped', droppedRefs: [] });
  });

  test('a commit the repository does not hold fails the keep, and no ref of the same keep is made', () => {
    const commits = repositoryWithABranchOfTwoCommits('kept-refs-missing');
    const [firstKeptRef] = keptRefsOf(commits);
    if (firstKeptRef === undefined) throw new Error('no kept ref');
    const outcome = KeptCommitRefs.keepCommits(commits.repositoryDirectory, [firstKeptRef, { refName: `${KEPT_PREFIX}${MISSING_COMMIT}`, commit: MISSING_COMMIT }]);
    expect(outcome.verdict).toBe('git-failed');
    expect(KeptCommitRefs.keptRefsUnder(commits.repositoryDirectory, KEPT_PREFIX)).toEqual({ verdict: 'read', keptRefs: [] });
  });

  test('outside any repository each call fails as git exited', () => {
    const plainDirectory = createScratchDirectory('kept-refs-outside');
    scratchDirectories.push(plainDirectory);
    expect(KeptCommitRefs.keepCommits(plainDirectory, [{ refName: `${KEPT_PREFIX}${MISSING_COMMIT}`, commit: MISSING_COMMIT }]).verdict).toBe('git-failed');
    expect(KeptCommitRefs.keptRefsUnder(plainDirectory, KEPT_PREFIX).verdict).toBe('git-failed');
  });
});

describeWhenGitIsPresent('the answers the default specs replay', () => {
  test('records the keep, the listings and the drop, held and missing commits and a folder of no repository', () => {
    const commits = repositoryWithABranchOfTwoCommits('kept-refs-answers');
    const updateArguments = ['update-ref', '--stdin'];
    const listArguments = ['for-each-ref', '--format=%(refname)%00%(objectname)', KEPT_PREFIX.slice(0, -1)];
    const updates = keptRefsOf(commits).map((keptRef) => `update ${keptRef.refName} ${keptRef.commit}\n`).join('');

    recordAsShape(GIT_CALL_SHAPES.KEPT_REFS_LISTED_NONE, GitProcess.run(commits.repositoryDirectory, listArguments));
    const made = GitProcess.run(commits.repositoryDirectory, updateArguments, 'hooks-off', updates);
    expect(made?.exitCode).toBe(0);
    recordAsShape(GIT_CALL_SHAPES.KEPT_REFS_MADE, made, commits);
    const listed = GitProcess.run(commits.repositoryDirectory, listArguments);
    expect(listed?.standardOutput.split('\n').filter((line) => line !== '')).toHaveLength(2);
    recordAsShape(GIT_CALL_SHAPES.KEPT_REFS_LISTED, listed, commits);
    const missing = GitProcess.run(commits.repositoryDirectory, updateArguments, 'hooks-off', `update ${KEPT_PREFIX}${MISSING_COMMIT} ${MISSING_COMMIT}\n`);
    expect(missing?.exitCode).not.toBe(0);
    recordAsShape(GIT_CALL_SHAPES.KEPT_REF_OF_A_MISSING_COMMIT, missing);
    const deletes = keptRefsOf(commits).map((keptRef) => `delete ${keptRef.refName} ${keptRef.commit}\n`).join('');
    const dropped = GitProcess.run(commits.repositoryDirectory, updateArguments, 'hooks-off', deletes);
    expect(dropped?.exitCode).toBe(0);
    recordAsShape(GIT_CALL_SHAPES.KEPT_REFS_DROPPED, dropped, commits);

    const plainDirectory = createScratchDirectory('kept-refs-answers-outside');
    scratchDirectories.push(plainDirectory);
    const ceiling = plainDirectory;
    const madeOutside = GitProcess.run(plainDirectory, updateArguments, 'hooks-off', `update ${KEPT_PREFIX}${MISSING_COMMIT} ${MISSING_COMMIT}\n`, ceiling);
    expect(madeOutside?.exitCode).not.toBe(0);
    recordAsShape(GIT_CALL_SHAPES.KEPT_REFS_MADE_OUTSIDE, madeOutside);
    const listedOutside = GitProcess.run(plainDirectory, listArguments, 'hooks-off', undefined, ceiling);
    expect(listedOutside?.exitCode).not.toBe(0);
    recordAsShape(GIT_CALL_SHAPES.KEPT_REFS_LISTED_OUTSIDE, listedOutside);
  });
});
