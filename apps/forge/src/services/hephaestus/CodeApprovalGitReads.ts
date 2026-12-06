/**
 * The git a board read asks of a ticket at Approve the code, at the repository root for a branch and in forge's worktree of the ticket for
 * its uncommitted paths; never in a tracker's folder. Every reading git cannot make is `null`, so the board is served all the same. Also the
 * change of a ticket's branch with its diff, read when a client asks for it.
 */
import { existsSync } from 'node:fs';

import type {
  CodeApprovalGitReads,
  CodeChange,
  CodeChangeWithDiffReading,
  TicketCodeChangeGitReads
} from '../../adapters/@types/CodeApprovalParts.ts';
import type { CodeBranchReading }                   from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { TicketLine }                          from '../../domain/tracker-model/@types/Track.ts';
import { readCommitsDiff, readMergeResolutionDiff } from '../../lib/git/BranchDiffs.ts';
import { GitProcess }                               from '../../lib/git/GitProcess.ts';
import type { BranchNames }                         from '../../shared/BranchNames.ts';
import { WorktreesFolder }                          from '../../shared/WorktreesFolder.ts';
import { CodeApprovalReadings }                     from '../lifecycle/CodeApprovalReadings.ts';
import { mergeTargetRuleOf }                        from '../lifecycle/MergeTargets.ts';
import { CodeChangeOutputUtil }                     from './utils/CodeChangeOutputUtil.ts';

/** Where the git of a board read runs and how a ticket's branch and target are named. */
export interface CodeApprovalGitSubject {
  repositoryRoot: string;
  mainLine:       string;
  branchNames:    BranchNames;
  ticketLineOf:   (ticketId: string) => Readonly<TicketLine>;
}

const LOG_FORMAT = '--format=%H%x00%an%x00%s';

function commitsBetweenOf(repositoryRoot: string, range: string, firstParentOnly: boolean): CodeChange['commits'] | null {
  const run = GitProcess.run(repositoryRoot, [
    'log', '-z', '--reverse', '--no-show-signature', ...(firstParentOnly ? ['--first-parent'] : []), LOG_FORMAT, '--end-of-options', range, '--',
  ]);
  return GitProcess.succeeded(run) ? CodeChangeOutputUtil.commitsOfLog(run.standardOutput) : null;
}

/** The files the branch's commit changes since it left the target: git's `<target>...<commit>`. */
function filesSinceTheTargetOf(repositoryRoot: string, target: string, commit: string): CodeChange['files'] | null {
  const run = GitProcess.run(repositoryRoot, [
    'diff', '--numstat', '-z', '--no-renames', '--no-ext-diff', '--no-textconv', '--end-of-options', `refs/heads/${target}...${commit}`, '--',
  ]);
  return GitProcess.succeeded(run) ? CodeChangeOutputUtil.fileChangesOfNumstat(run.standardOutput) : null;
}

/** Git's text diff of the same range and with the same options as the files' counts, so the diff shows exactly the files listed. */
function diffSinceTheTargetOf(repositoryRoot: string, target: string, commit: string): string | null {
  const run = GitProcess.run(repositoryRoot, [
    'diff', '--no-color', '--no-renames', '--no-ext-diff', '--no-textconv', '--end-of-options', `refs/heads/${target}...${commit}`, '--',
  ]);
  return GitProcess.succeeded(run) ? run.standardOutput : null;
}

function treeOfCommit(repositoryRoot: string, commit: string): string | null {
  const run = GitProcess.run(repositoryRoot, ['rev-parse', '--verify', '--quiet', `${commit}^{tree}`]);
  return GitProcess.succeeded(run) ? run.standardOutput.trim() : null;
}

/** The commit the branch left the target at, which a three-dot diff compares from. */
function forkPointOf(repositoryRoot: string, target: string, commit: string): string | null {
  const run = GitProcess.run(repositoryRoot, ['merge-base', '--end-of-options', `refs/heads/${target}`, commit]);
  return GitProcess.succeeded(run) ? run.standardOutput.trim() : null;
}

function changeSinceTheTargetOf(repositoryRoot: string, target: string, commit: string): CodeChange | null {
  const forkPoint = forkPointOf(repositoryRoot, target, commit);
  if (forkPoint === null) return null;
  const commits = commitsBetweenOf(repositoryRoot, `refs/heads/${target}..${commit}`, false);
  const files = filesSinceTheTargetOf(repositoryRoot, target, commit);
  return commits === null || files === null ? null : {
    fromCommit: forkPoint, toCommit: commit, commits, files
  };
}

/** The merge's own resolution counted against git's automatic merge of its parents, then every commit after it up to `putBeforeUser`. */
function resolutionOf(repositoryRoot: string, signedCommit: string, mergeCommit: string, putBeforeUser: string): CodeChange | null {
  const resolution = readMergeResolutionDiff(repositoryRoot, mergeCommit);
  const after = readCommitsDiff(repositoryRoot, mergeCommit, putBeforeUser);
  const commits = commitsBetweenOf(repositoryRoot, `${signedCommit}..${putBeforeUser}`, true);
  if (resolution.verdict !== 'read' || after.verdict !== 'read' || commits === null) return null;
  return {
    fromCommit: signedCommit,
    toCommit:   putBeforeUser,
    commits,
    files:      CodeChangeOutputUtil.fileChangesSummed(CodeChangeOutputUtil.fileChangesOfPatch(resolution.diffText), CodeChangeOutputUtil.fileChangesOfPatch(after.diffText)),
  };
}

function changeWithDiffOf(repositoryRoot: string, branch: string, target: string): CodeChangeWithDiffReading {
  const branchCommit = GitProcess.resolvedCommitOf(repositoryRoot, `refs/heads/${branch}`);
  if (branchCommit === null) return { verdict: 'no-branch' };
  const change = changeSinceTheTargetOf(repositoryRoot, target, branchCommit);
  const diffText = change === null ? null : diffSinceTheTargetOf(repositoryRoot, target, branchCommit);
  return change === null || diffText === null ? { verdict: 'unreadable' } : { verdict: 'read', change, diffText };
}

export function ticketCodeChangeGitReadsOf(subject: CodeApprovalGitSubject): TicketCodeChangeGitReads {
  const { repositoryRoot, branchNames } = subject;
  const targetOf = (ticketId: string): string => mergeTargetRuleOf(subject.mainLine, branchNames.trackBranchPrefix)(subject.ticketLineOf(ticketId));
  return {
    branchOf:         (ticketId) => branchNames.ticketBranchOf(ticketId),
    targetOf,
    changeWithDiffOf: (ticketId) => changeWithDiffOf(repositoryRoot, branchNames.ticketBranchOf(ticketId), targetOf(ticketId)),
  };
}

export function codeApprovalGitReadsOf(subject: CodeApprovalGitSubject): CodeApprovalGitReads {
  const { repositoryRoot, branchNames } = subject;
  const targetOf = (ticketId: string): string => mergeTargetRuleOf(subject.mainLine, branchNames.trackBranchPrefix)(subject.ticketLineOf(ticketId));
  return {
    branchReadingOf: (ticketId) => CodeApprovalReadings.branchReadingOf(repositoryRoot, branchNames.ticketBranchOf(ticketId), targetOf(ticketId)),
    summaryOf:       (ticketId: string, branchReading: CodeBranchReading, reviewStartCommit: string | null) => {
      const { branchCommit } = branchReading;
      const target = targetOf(ticketId);
      const worktree = WorktreesFolder.ticketWorktreeOf(repositoryRoot, ticketId);
      return {
        branch:                  branchNames.ticketBranchOf(ticketId),
        target,
        branchReading,
        branchTree:              branchCommit === null ? null : treeOfCommit(repositoryRoot, branchCommit),
        change:                  branchCommit === null ? null : changeSinceTheTargetOf(repositoryRoot, target, branchCommit),
        uncommittedPaths:        existsSync(worktree) ? CodeApprovalReadings.uncommittedPathsOf(worktree) : null,
        descendsFromReviewStart: reviewStartCommit === null ? null
          : branchCommit === null ? 'unknown' : CodeApprovalReadings.descentOf(repositoryRoot, reviewStartCommit, branchCommit),
      };
    },
    resolutionOf: (signedCommit, mergeCommit, putBeforeUser) => resolutionOf(repositoryRoot, signedCommit, mergeCommit, putBeforeUser),
  };
}
