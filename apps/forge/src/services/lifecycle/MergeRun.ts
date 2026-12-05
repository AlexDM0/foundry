/**
 * The git steps of one merge in its slot worktree, as verdicts: the merge-in against the recorded target tip, the restore an abort or requeue
 * starts from, the soundness and scope checks on a resolution and its size; also the merge of the target before a ticket's review.
 */
import type { SettledTargetMerge } from '../../adapters/merge-settlement/MergeSettlementIngestion.ts';
import type { MergeSides }         from '../../adapters/merge-sides/MergeSidesIngestion.ts';
import type { ReportProblem }      from '../../adapters/reports/@types/ReportProblem.ts';
import type { Airlock }            from '../../domain/tracker-model/@types/Job.ts';
import { readMergeResolutionDiff } from '../../lib/git/BranchDiffs.ts';
import {
  mergeIn,
  resetTo,
  unmergedPathsIn,
  type MergeOutcome,
  type TipRestoreOutcome
} from '../../lib/git/BranchMerge.ts';
import { GitProcess }                                        from '../../lib/git/GitProcess.ts';
import { GitWorktrees }                                      from '../../lib/git/GitWorktrees.ts';
import { NOT_AN_ANCESTOR_EXIT_CODE }                         from '../../lib/git/constants/GitConventions.ts';
import type { AgentNaming, CustomsSubject, ProjectScope }    from './@types/CustomsSubject.ts';
import type { VerificationCheck, VerificationRefusalReason } from './@types/CustomsVerdict.ts';
import { CHECKS_OF_ROLE, CUSTOMS_CHECKS }                    from './Customs.ts';

const DIFF_FILE_HEADER = /^(?:\+\+\+|---) /;
const CHANGED_LINE     = /^[+-]/;

/** A ticket's merge starts from its branch and merges the target in. */
function sidesOf(slot: Readonly<Airlock>): MergeSides {
  return { startTip: slot.branchTip, mergedTip: slot.targetTip };
}

function mergeIsInProgress(worktreePath: string): boolean {
  return GitProcess.resolvedCommitOf(worktreePath, 'MERGE_HEAD', GitWorktrees.ceilingOf(worktreePath)) !== null;
}

function headOf(worktreePath: string): string | null {
  return GitProcess.resolvedCommitOf(worktreePath, 'HEAD', GitWorktrees.ceilingOf(worktreePath));
}

function treeOf(worktreePath: string): string | null {
  const run = GitProcess.run(worktreePath, ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}'], 'hooks-off', undefined, GitWorktrees.ceilingOf(worktreePath));
  return GitProcess.succeeded(run) ? run.standardOutput.trim() : null;
}

/** Against the recorded commit, never the moving name: a branch already descending from it is left as it is. */
function mergeInOnce(worktreePath: string, sides: Readonly<MergeSides>): MergeOutcome {
  return mergeIn(worktreePath, sides.mergedTip);
}

/** Stops a merge in progress, leaving the worktree as it was before the merge started, but for changes made beside it. */
function abortMerge(worktreePath: string): void {
  if (mergeIsInProgress(worktreePath)) GitProcess.run(worktreePath, ['merge', '--abort'], 'hooks-off', undefined, GitWorktrees.ceilingOf(worktreePath));
}

/** An unfinished merge is aborted first, then the worktree is reset to the tip the slot recorded, so the next attempt holds one merge-in. */
function restoreBranchTip(worktreePath: string, branchTip: string): TipRestoreOutcome {
  abortMerge(worktreePath);
  return resetTo(worktreePath, branchTip);
}

/** Whether `commit` is in the history of the worktree's HEAD; `unknown` when git cannot tell. */
function headHoldsCommit(worktreePath: string, commit: string): 'holds' | 'lacks' | 'unknown' {
  const headCommit = headOf(worktreePath);
  if (headCommit === null) return 'unknown';
  const run = GitProcess.run(worktreePath, ['merge-base', '--is-ancestor', commit, headCommit], 'hooks-off', undefined, GitWorktrees.ceilingOf(worktreePath));
  if (GitProcess.succeeded(run)) return 'holds';
  return run?.exitCode === NOT_AN_ANCESTOR_EXIT_CODE ? 'lacks' : 'unknown';
}

/** The merge a process of its own runs in a ticket's worktree before its review: always a merge commit, with every hook off. */
function targetMergeCommandOf(gitProgramPath: string, targetTip: string): string[] {
  return GitProcess.commandOf(gitProgramPath, ['merge', '--no-ff', '--no-edit', '--quiet', targetTip], 'hooks-off');
}

/**
 * Read once the merge's process ended. A conflict is aborted and the worktree reset to the branch tip, so nothing of the merge stays; a
 * HEAD still on the branch tip is left as it is, so a merge git refused to start never resets the worktree.
 */
function settleTargetMerge(worktreePath: string, sides: Readonly<MergeSides>): SettledTargetMerge {
  if (mergeIsInProgress(worktreePath)) {
    const conflictedFiles = unmergedPathsIn(worktreePath) ?? [];
    const restore = restoreBranchTip(worktreePath, sides.startTip);
    if (restore.verdict !== 'restored') return { verdict: 'failed', failure: { code: 'conflicted-merge-not-undone', mergedTip: sides.mergedTip, restoreVerdict: restore.verdict } };
    if (conflictedFiles.length > 0) return { verdict: 'conflicted', conflictedFiles };
    return { verdict: 'failed', failure: { code: 'stopped-without-conflicted-file', mergedTip: sides.mergedTip } };
  }
  const headCommit = headOf(worktreePath);
  if (headCommit !== null && headCommit !== sides.startTip && headHoldsCommit(worktreePath, sides.mergedTip) === 'holds'
    && headHoldsCommit(worktreePath, sides.startTip) === 'holds') return { verdict: 'merged', mergeCommit: headCommit };
  if (headCommit !== sides.startTip) restoreBranchTip(worktreePath, sides.startTip);
  return { verdict: 'failed', failure: { code: 'merge-not-committed', mergedTip: sides.mergedTip, headCommit } };
}

function resolutionSubjectOf(worktreePath: string, sides: Readonly<MergeSides>, conflictedFiles: readonly string[], agentNaming: AgentNaming): CustomsSubject {
  return {
    role:        'airlock-agent',
    worktreePath,
    startCommit: sides.startTip,
    report:      null,
    ticketBody:  '',
    merge:       { branchTip: sides.startTip, targetTip: sides.mergedTip, conflictedFiles },
    agentNaming,
  };
}

/** Nothing left unmerged, the conflicted files clean of whitespace errors, and a merge commit whose parents are the two recorded tips. */
function resolutionIsSound(worktreePath: string, sides: Readonly<MergeSides>, conflictedFiles: readonly string[], agentNaming: AgentNaming): boolean {
  return CUSTOMS_CHECKS.V10(resolutionSubjectOf(worktreePath, sides, conflictedFiles, agentNaming)).verdict === 'passed';
}

/** The Airlock agent's checks a project tracker's resolution adds to soundness; the launch snapshot check is left out, as no Airlock agent has one. */
const RESOLUTION_SCOPE_CHECKS: readonly VerificationCheck[] = ['V5', 'V20', 'V17', 'V13'];

export type ResolutionScopeVerdict = { verdict: 'in-scope' } | { verdict: 'refused'; reason: VerificationRefusalReason; facts: readonly string[] };

/**
 * The scope checks on a resolution of a tracker in a project folder: the data folders, the board's documents, the project's folder and its
 * reach, and the agent configuration, each judged on what the resolution changed against git's automatic merge. A tracker at the root asks
 * git nothing here.
 */
function resolutionScopeVerdictOf(
  worktreePath: string,
  sides: Readonly<MergeSides>,
  conflictedFiles: readonly string[],
  projectScope: Readonly<ProjectScope>,
  agentNaming: AgentNaming
): ResolutionScopeVerdict {
  if (projectScope.projectPrefix === '') return { verdict: 'in-scope' };
  const subject = { ...resolutionSubjectOf(worktreePath, sides, conflictedFiles, agentNaming), projectScope };
  for (const check of CHECKS_OF_ROLE['airlock-agent'].filter((columnCheck) => RESOLUTION_SCOPE_CHECKS.includes(columnCheck))) {
    const verdict = CUSTOMS_CHECKS[check](subject);
    if (verdict.verdict === 'refused') return verdict;
  }
  return { verdict: 'in-scope' };
}

/** A claim the conflict re-reviewer could not make hold: the Airlock cannot ask User for a waiver, so either one refuses the merge. */
const CLAIM_RESULTS_REFUSING_A_RE_REVIEW: readonly unknown[] = ['does-not-hold', 'waiver-proposed'];

export type ReReviewVerdict =
  | { verdict: 'holds' }
  | { verdict: 'customs-refused'; reason: VerificationRefusalReason; facts: readonly string[]; reportProblems?: readonly ReportProblem[] }
  | { verdict: 'claims-refused'; acceptanceItems: readonly string[] };

function claimsOf(report: unknown): readonly Readonly<Record<string, unknown>>[] {
  const claims = typeof report === 'object' && report !== null && Object.hasOwn(report, 'claims') ? (report as { claims: unknown }).claims : null;
  return Array.isArray(claims) ? claims.filter((claim): claim is Record<string, unknown> => typeof claim === 'object' && claim !== null) : [];
}

/**
 * The conflict re-reviewer's report, judged by the reviewer column's checks the Airlock can run: a valid reviewer report naming HEAD
 * and HEAD descending from the resolution it reviewed; then every claim holds after its fixes.
 */
function reReviewVerdictOf(worktreePath: string, resolutionCommit: string, report: unknown, agentNaming: AgentNaming): ReReviewVerdict {
  const subject = {
    role: 'reviewer', worktreePath, startCommit: resolutionCommit, report, ticketBody: '', agentNaming
  } as const;
  for (const check of [CUSTOMS_CHECKS.V1, CUSTOMS_CHECKS.V2]) {
    const verdict = check(subject);
    if (verdict.verdict === 'refused') return { ...verdict, verdict: 'customs-refused' };
  }
  const acceptanceItems = claimsOf(report).filter((claim) => CLAIM_RESULTS_REFUSING_A_RE_REVIEW.includes(claim['result'])).map((claim) => String(claim['item']));
  return acceptanceItems.length === 0 ? { verdict: 'holds' } : { verdict: 'claims-refused', acceptanceItems };
}

/** The lines the merge commit, HEAD unless named, changed against git's automatic merge of its parents; `null` when git cannot tell. */
function resolutionLinesOf(worktreePath: string, mergeCommit = 'HEAD'): number | null {
  const reading = readMergeResolutionDiff(worktreePath, mergeCommit);
  if (reading.verdict !== 'read') return null;
  return reading.diffText.split('\n').filter((line) => CHANGED_LINE.test(line) && !DIFF_FILE_HEADER.test(line)).length;
}

export const MergeRun = Object.freeze({
  abortMerge,
  headHoldsCommit,
  headOf,
  mergeInOnce,
  mergeIsInProgress,
  reReviewVerdictOf,
  resolutionIsSound,
  resolutionLinesOf,
  resolutionScopeVerdictOf,
  restoreBranchTip,
  settleTargetMerge,
  sidesOf,
  targetMergeCommandOf,
  treeOf,
});
