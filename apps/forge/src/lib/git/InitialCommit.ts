/**
 * A first, empty commit on a branch that has no commit yet. Made from git's objects alone, never through the index or the working tree, so
 * nothing a person staged or left untracked goes into it; the branch is created only if it still does not exist.
 */
import type { GitRunFailure } from './@types/GitProblem.ts';
import { GitProcess }         from './GitProcess.ts';

export type InitialCommitVerdict = { verdict: 'committed'; commit: string } | { verdict: 'refused'; failure: GitRunFailure };

const NO_TREE_ENTRIES = '';

/** An empty old value: `update-ref` refuses where the branch exists, so a branch that gained a commit meanwhile is never moved. */
const BRANCH_MUST_NOT_EXIST = '';

/** Never passes an override of `commit.gpgsign`: a commit git cannot sign is refused, and nothing is committed unsigned. */
function emptyInitialCommitOn(repositoryRoot: string, branch: string, subject: string): InitialCommitVerdict {
  const treeArguments = ['mktree'];
  const tree = GitProcess.run(repositoryRoot, treeArguments, 'hooks-off', NO_TREE_ENTRIES);
  if (!GitProcess.succeeded(tree)) return { verdict: 'refused', failure: GitProcess.failureOf(tree, treeArguments) };
  const commitArguments = ['commit-tree', tree.standardOutput.trim(), '-m', subject];
  const commit = GitProcess.run(repositoryRoot, commitArguments);
  if (!GitProcess.succeeded(commit)) return { verdict: 'refused', failure: GitProcess.failureOf(commit, commitArguments) };
  const commitId = commit.standardOutput.trim();
  const branchArguments = ['update-ref', `refs/heads/${branch}`, commitId, BRANCH_MUST_NOT_EXIST];
  const created = GitProcess.run(repositoryRoot, branchArguments);
  if (!GitProcess.succeeded(created)) return { verdict: 'refused', failure: GitProcess.failureOf(created, branchArguments) };
  return { verdict: 'committed', commit: commitId };
}

export const InitialCommit = Object.freeze({ emptyInitialCommitOn });
