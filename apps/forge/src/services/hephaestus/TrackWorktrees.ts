/**
 * A track's own worktree, `<worktrees>/track-<key>/` on `track-<key>`: made with the branch from the main line's tip when the track has
 * no branch yet, touched afterwards only by landings, and removed with its branch once the track's Merge to main landed.
 */
import { join } from 'node:path';

import type { GitRunFailure, WorktreeRemovalProblem } from '../../lib/git/@types/GitProblem.ts';
import { GitProcess }                                 from '../../lib/git/GitProcess.ts';
import { GitWorktrees }                               from '../../lib/git/GitWorktrees.ts';
import type { TrackWorktreeProblem }                  from '../../shared/@types/TrackWorktreeProblem.ts';

export type TrackWorktreeVerdict = { verdict: 'ready'; path: string } | { verdict: 'git-failed'; problem: TrackWorktreeProblem };

/** `made` names the main line's commit the new branch starts at; `present` is a branch that was there already. */
export type TrackBranchVerdict =
  | { verdict: 'made'; commit: string }
  | { verdict: 'present' }
  | { verdict: 'main-line-unresolved' }
  | { verdict: 'git-failed'; problem: TrackWorktreeProblem };

function trackWorktreeOf(worktreesRoot: string, trackBranch: string): string {
  return join(worktreesRoot, trackBranch);
}

function branchExists(repositoryRoot: string, branch: string): boolean {
  return GitProcess.resolvedCommitOf(repositoryRoot, `refs/heads/${branch}`) !== null;
}

/**
 * Read from git, never from the folder name: on a case-insensitive file system `track-Example` and `track-example` are one folder, which must
 * not answer ready for the other track.
 */
function checkoutIsOnBranch(path: string, branch: string): boolean {
  const run = GitProcess.run(path, ['symbolic-ref', '--quiet', 'HEAD'], 'hooks-off', undefined, GitWorktrees.ceilingOf(path));
  return GitProcess.succeeded(run) && run.standardOutput.trim() === `refs/heads/${branch}`;
}

/** A checkout of the repository on the track's branch is used as it stands; a leftover folder that git does not read as one is never reused. */
function addWorktree(repositoryRoot: string, path: string, worktreeArguments: readonly string[], expectedBranch: string): TrackWorktreeVerdict {
  const state = GitWorktrees.worktreeStateOf(repositoryRoot, path);
  if (state === 'checkout' && !checkoutIsOnBranch(path, expectedBranch)) {
    return { verdict: 'git-failed', problem: { code: 'checkout-of-another-branch', path, expectedBranch } };
  }
  if (state === 'checkout') return { verdict: 'ready', path };
  if (state === 'leftover') return { verdict: 'git-failed', problem: { code: 'leftover-not-a-checkout', path } };
  const gitArguments = ['worktree', 'add', '--quiet', ...worktreeArguments];
  const run          = GitProcess.run(repositoryRoot, gitArguments);
  return GitProcess.succeeded(run) ? { verdict: 'ready', path } : { verdict: 'git-failed', problem: GitProcess.failureOf(run, gitArguments) };
}

/** The branch is made from the main line's tip only when it does not exist yet; an existing one is checked out as it stands. */
function prepareTrackWorktree(repositoryRoot: string, worktreesRoot: string, trackBranch: string, mainLine: string): TrackWorktreeVerdict {
  const path = trackWorktreeOf(worktreesRoot, trackBranch);
  return addWorktree(repositoryRoot, path, branchExists(repositoryRoot, trackBranch) ? [path, trackBranch] : ['-b', trackBranch, path, mainLine], trackBranch);
}

/** Made with its worktree at the main line's resolved tip, so the commit it starts at is the one named; an existing branch is left as it is. */
function makeTrackBranch(repositoryRoot: string, worktreesRoot: string, trackBranch: string, mainLine: string): TrackBranchVerdict {
  if (branchExists(repositoryRoot, trackBranch)) return { verdict: 'present' };
  const mainTip = GitProcess.resolvedCommitOf(repositoryRoot, `refs/heads/${mainLine}`);
  if (mainTip === null) return { verdict: 'main-line-unresolved' };
  const path     = trackWorktreeOf(worktreesRoot, trackBranch);
  const prepared = addWorktree(repositoryRoot, path, ['-b', trackBranch, path, mainTip], trackBranch);
  return prepared.verdict === 'ready' ? { verdict: 'made', commit: mainTip } : prepared;
}

/** Whether what a declined track-merged cleanup was to remove is still there: the track's worktree, a leftover included, or its branch. */
function cleanupIsStillDeclined(repositoryRoot: string, worktreesRoot: string, trackBranch: string): boolean {
  return GitWorktrees.worktreeStateOf(repositoryRoot, trackWorktreeOf(worktreesRoot, trackBranch)) !== 'absent' || branchExists(repositoryRoot, trackBranch);
}

/** Never forced: a worktree git declines to remove stays, and the problem is handed back. */
function removeWorktree(repositoryRoot: string, path: string): WorktreeRemovalProblem | null {
  const removal = GitWorktrees.removeWithRetry({ repositoryDirectory: repositoryRoot, worktreePath: path, force: 'never-force' });
  return removal.verdict === 'removed' ? null : removal.problem;
}

/** After the Merge to main: the track worktree removed, then its branch deleted with `branch -d`, which refuses an unmerged one. */
function removeTrack(repositoryRoot: string, worktreesRoot: string, trackBranch: string): WorktreeRemovalProblem | GitRunFailure | null {
  const worktreeFailure = removeWorktree(repositoryRoot, trackWorktreeOf(worktreesRoot, trackBranch));
  if (worktreeFailure !== null) return worktreeFailure;
  const gitArguments = ['branch', '-d', trackBranch];
  const run          = GitProcess.run(repositoryRoot, gitArguments);
  return GitProcess.succeeded(run) ? null : GitProcess.failureOf(run, gitArguments);
}

export const TrackWorktrees = Object.freeze({
  cleanupIsStillDeclined,
  makeTrackBranch,
  prepareTrackWorktree,
  removeTrack,
  removeWorktree,
  trackWorktreeOf,
});
