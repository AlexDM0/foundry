/**
 * Every git reading of the approval of the code and the bring-up, each `null` or `unknown` where git cannot tell. Git runs at a toplevel
 * only: the repository root for a branch's ref, forge's worktree of the ticket for its state; never in a tracker's folder.
 */
import type { CodeBranchReading }    from '../../domain/tracker-model/@types/CodeApproval.ts';
import { readCommitsDiff }           from '../../lib/git/BranchDiffs.ts';
import { GitProcess }                from '../../lib/git/GitProcess.ts';
import { GitWorktrees }              from '../../lib/git/GitWorktrees.ts';
import { NOT_AN_ANCESTOR_EXIT_CODE } from '../../lib/git/constants/GitConventions.ts';
import { MergeRun }                  from './MergeRun.ts';

export type DescentVerdict = 'descends' | 'does-not-descend' | 'unknown';

/** A porcelain v1 entry: two status letters, a space, then the path. */
const STATUS_PATH_COLUMN = 3;

/** A rename or copy entry is followed by the path it came from. */
const STATUS_LETTERS_NAMING_AN_ORIGIN = /^[RC]|^.[RC]/;

const DIFF_FILE_HEADER = /^(?:\+\+\+|---) /;
const CHANGED_LINE     = /^[+-]/;

function countOf(output: string): number | null {
  const count = Number(output.trim());
  return output.trim() !== '' && Number.isInteger(count) && count >= 0 ? count : null;
}

/** The commit `refs/heads/<branch>` names in forge's repository, never a worktree's HEAD. */
function branchCommitOf(repositoryRoot: string, branch: string): string | null {
  return GitProcess.resolvedCommitOf(repositoryRoot, `refs/heads/${branch}`);
}

/** The commits of `tip` that `base` lacks. */
function commitsBetweenOf(directory: string, base: string, tip: string): number | null {
  const run = GitProcess.run(directory, ['rev-list', '--count', `${base}..${tip}`]);
  return GitProcess.succeeded(run) ? countOf(run.standardOutput) : null;
}

/**
 * The commits an abandoned bring-up takes off the ticket's branch: those of `leftAt` that neither `resetTo` nor the target's branch holds, so
 * a merge of the main line counts as its one merge commit and never the main line's own commits.
 */
function commitsTakenOffOf(worktree: string, resetTo: string, leftAt: string, target: string): number | null {
  const run = GitProcess.run(worktree, ['rev-list', '--count', `${resetTo}..${leftAt}`, `^refs/heads/${target}`]);
  return GitProcess.succeeded(run) ? countOf(run.standardOutput) : null;
}

/** The branch's commit and the commits of the main line it lacks, read in the repository root. */
function branchReadingOf(repositoryRoot: string, branch: string, mainLine: string): CodeBranchReading {
  const branchCommit = branchCommitOf(repositoryRoot, branch);
  return { branchCommit, commitsBehind: branchCommit === null ? null : commitsBetweenOf(repositoryRoot, branchCommit, `refs/heads/${mainLine}`) };
}

/** The paths of a `status --porcelain=v1 -z` output, each once, in its order; a rename names both its sides. */
function uncommittedPathsOfStatus(output: string): string[] {
  const fields = output.split('\0');
  const paths: string[] = [];
  for (let i = 0; i < fields.length; i += 1) {
    const entry = fields[i] ?? '';
    if (entry.length <= STATUS_PATH_COLUMN) continue;
    paths.push(entry.slice(STATUS_PATH_COLUMN));
    if (STATUS_LETTERS_NAMING_AN_ORIGIN.test(entry)) {
      i += 1;
      paths.push(fields[i] ?? '');
    }
  }
  return [...new Set(paths.filter((path) => path !== ''))];
}

/** What the worktree holds that is not committed, untracked files that are not ignored included. */
function uncommittedPathsOf(worktree: string): string[] | null {
  const run = GitProcess.run(worktree, ['status', '--porcelain=v1', '-z', '--untracked-files=all'], 'hooks-off', undefined, GitWorktrees.ceilingOf(worktree));
  return GitProcess.succeeded(run) ? uncommittedPathsOfStatus(run.standardOutput) : null;
}

/** Whether `descendant` holds `ancestor` in its history; a commit descends from itself. */
function descentOf(directory: string, ancestor: string, descendant: string): DescentVerdict {
  const run = GitProcess.run(directory, ['merge-base', '--is-ancestor', ancestor, descendant]);
  if (GitProcess.succeeded(run)) return 'descends';
  return run?.exitCode === NOT_AN_ANCESTOR_EXIT_CODE ? 'does-not-descend' : 'unknown';
}

/** The changed lines of every commit after `mergeCommit` up to the worktree's HEAD; `null` when git cannot read them as plain commits. */
function linesAfterTheMergeOf(worktree: string, mergeCommit: string): number | null {
  const reading = readCommitsDiff(worktree, mergeCommit);
  if (reading.verdict !== 'read') return null;
  return reading.diffText.split('\n').filter((line) => CHANGED_LINE.test(line) && !DIFF_FILE_HEADER.test(line)).length;
}

/**
 * The agents' change at the merge: the merge commit's resolution against git's automatic merge of its parents, plus every commit after it
 * up to the worktree's HEAD; `null`, which asks again, when git cannot measure either part.
 */
function agentChangeAtTheMergeOf(worktree: string, mergeCommit: string): number | null {
  const resolutionLines = MergeRun.resolutionLinesOf(worktree, mergeCommit);
  if (resolutionLines === null) return null;
  const linesAfter = linesAfterTheMergeOf(worktree, mergeCommit);
  return linesAfter === null ? null : resolutionLines + linesAfter;
}

/** The first merge commit the slot made on the branch: in `branchTip..HEAD`, not on the target's tip it merged; `null` for none. */
function mergeCommitOfTheSlotOf(worktree: string, branchTip: string, targetTip: string): string | null {
  const run = GitProcess.run(worktree, ['rev-list', '--merges', '--reverse', `${branchTip}..HEAD`, `^${targetTip}`], 'hooks-off', undefined, GitWorktrees.ceilingOf(worktree));
  if (!GitProcess.succeeded(run)) return null;
  return run.standardOutput.split('\n').map((line) => line.trim()).find((line) => line !== '') ?? null;
}

/**
 * The agents' change in a slot: measured from its merge commit where the slot made one, else every commit after the branch's tip; `null`
 * lines, which asks again, when git cannot measure it.
 */
function agentChangeInTheSlotOf(worktree: string, branchTip: string, targetTip: string): { mergeCommit: string | null; changedLines: number | null } {
  const mergeCommit = mergeCommitOfTheSlotOf(worktree, branchTip, targetTip);
  return { mergeCommit, changedLines: mergeCommit === null ? linesAfterTheMergeOf(worktree, branchTip) : agentChangeAtTheMergeOf(worktree, mergeCommit) };
}

export const CodeApprovalReadings = Object.freeze({
  branchCommitOf,
  commitsTakenOffOf,
  branchReadingOf,
  uncommittedPathsOfStatus,
  uncommittedPathsOf,
  descentOf,
  agentChangeAtTheMergeOf,
  agentChangeInTheSlotOf,
});
