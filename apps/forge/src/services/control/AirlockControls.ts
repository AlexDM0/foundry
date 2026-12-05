/**
 * User's moves at Approve the code: approve the code at the branch's commit with the review's notes, review it as it is, bring the branch
 * up to date first, go back from a stalled bring-up, and the commit a move by hand past it hands over. Each reads git in the hold, at the
 * repository root for the branch and in the ticket's worktree for its state. `merge accept` and `merge update` are refused as replaced.
 */
import type { Logged }                     from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { CodeBranchReading }          from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { CodeApprovalHandOver }       from '../../domain/tracker-model/CodeApprovalMoves.ts';
import { GitProcess }                      from '../../lib/git/GitProcess.ts';
import type { ControlCommandOf }           from '../../shared/@types/ControlCommand.ts';
import { type BranchNames, branchNamesOf } from '../../shared/BranchNames.ts';
import { OperationRefusal }                from '../../shared/OperationRefusal.ts';
import { WorktreesFolder }                 from '../../shared/WorktreesFolder.ts';
import { ArtifactVersionUtil }             from '../../shared/utils/ArtifactVersionUtil.ts';
import { CodeApprovalReadings }            from '../lifecycle/CodeApprovalReadings.ts';
import { MergeRun }                        from '../lifecycle/MergeRun.ts';
import { mainLineOf, mergeTargetRuleOf }   from '../lifecycle/MergeTargets.ts';
import type { BoardTransaction }           from '../tracker/BoardTransaction.ts';
import { ticketIdOfReference }             from './ControlTicketLookup.ts';

interface CodeApprovalSubject {
  ticketId:       string;
  target:         string;
  repositoryRoot: string;
  worktree:       string;
  branchNames:    BranchNames;
}

/** The verb that does the work of each retired kind now. */
const REPLACEMENT_OF_RETIRED_KIND = {
  'merge-accept': 'code approve',
  'merge-update': 'code bring-up',
} as const;

function subjectOf(change: BoardTransaction, ticketReference: string): CodeApprovalSubject {
  const ticket = change.board.ticketByReference(ticketIdOfReference(change, ticketReference));
  if (ticket === undefined) throw new OperationRefusal('refused', { kind: 'no-readable-ticket', reference: ticketReference });
  const ticketId = ticket.frontmatter.id;
  const repositoryRoot = change.workspace.rootDirectory;
  const branchNames = branchNamesOf(change.board.branchNamespace());
  const targetOf = mergeTargetRuleOf(mainLineOf(repositoryRoot), branchNames.trackBranchPrefix);
  return {
    ticketId, target: targetOf(change.board.ticketLineOf(ticketId)), repositoryRoot, worktree: WorktreesFolder.ticketWorktreeOf(repositoryRoot, ticketId), branchNames
  };
}

function treeOfCommit(repositoryRoot: string, commit: string): string | null {
  const run = GitProcess.run(repositoryRoot, ['rev-parse', '--verify', '--quiet', `${commit}^{tree}`]);
  return GitProcess.succeeded(run) ? run.standardOutput.trim() : null;
}

function branchReadingOf(subject: CodeApprovalSubject): CodeBranchReading {
  return CodeApprovalReadings.branchReadingOf(subject.repositoryRoot, subject.branchNames.ticketBranchOf(subject.ticketId), subject.target);
}

/** What a move by hand past Approve the code hands over: the branch's commit as forge's repository has it now; `null` where git cannot read it. */
export function codeHandOverOf(change: BoardTransaction, ticketReference: string): CodeApprovalHandOver | null {
  const subject = subjectOf(change, ticketReference);
  const commit = CodeApprovalReadings.branchCommitOf(subject.repositoryRoot, subject.branchNames.ticketBranchOf(subject.ticketId));
  return commit === null ? null : { commit, tree: treeOfCommit(subject.repositoryRoot, commit), target: subject.target };
}

/** The review's start, as its `code-review-started` record named it: the commit a commit taken must descend from. */
function reviewStartOf(change: BoardTransaction, ticketId: string, branchReading: CodeBranchReading): string | null {
  const standing = change.board.codeApprovalStandingOf(ticketId, branchReading);
  if (standing.stage !== 'in-review') return null;
  const started = change.board.logRecordsSoFar().findLast((record) => record.kind === 'code-review-started' && record.ticketId === ticketId);
  return started?.kind === 'code-review-started' ? started.fields.commit : null;
}

/**
 * The branch's commit as forge's repository has it is taken, never a worktree's HEAD. Uncommitted changes in forge's worktree and a commit
 * that does not descend from the review's start each ask one confirm, named as facts; neither a stale green nor a predicted conflict refuses.
 */
function approveTheCode(command: ControlCommandOf<'code-approve'>, change: BoardTransaction): Logged & { changed: boolean } {
  const subject = subjectOf(change, command.ticketReference);
  const { ticketId, worktree } = subject;
  const branchReading = branchReadingOf(subject);
  const commit = branchReading.branchCommit;
  if (commit === null) throw new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: { reason: 'code-branch-unreadable', ticketId } });
  const reviewStart = reviewStartOf(change, ticketId, branchReading);
  const uncommittedPaths = change.board.ticketIsAtApproveTheCode(ticketId) ? CodeApprovalReadings.uncommittedPathsOf(worktree) ?? [] : [];
  const descends = reviewStart === null ? 'descends' : CodeApprovalReadings.descentOf(subject.repositoryRoot, reviewStart, commit);
  const unconfirmedPaths = command.confirmed.includes('uncommitted-changes') ? [] : uncommittedPaths;
  const unconfirmedStart = descends === 'descends' || command.confirmed.includes('not-descending-from-the-review-start') ? null : reviewStart;
  if (unconfirmedPaths.length > 0 || unconfirmedStart !== null) {
    throw new OperationRefusal('refused', {
      kind: 'code-approval-needs-a-confirm', ticketId, uncommittedPaths: unconfirmedPaths, worktree, reviewStart: unconfirmedStart, commit
    });
  }
  const content = new TextEncoder().encode(command.notes);
  return change.board.approveTheCode(ticketId, {
    commit,
    tree:   treeOfCommit(subject.repositoryRoot, commit),
    target: subject.target,
    notes:  { version: ArtifactVersionUtil.versionOf(content), byteCount: content.byteLength, content },
  }, change.at);
}

function reviewAsItIs(command: ControlCommandOf<'code-review-as-it-is'>, change: BoardTransaction): Logged {
  const subject = subjectOf(change, command.ticketReference);
  return change.board.reviewCodeAsItIs(subject.ticketId, branchReadingOf(subject), change.at);
}

/** A bring-up starts only from a clean worktree, since its merge and an abandon's reset both need one. */
function bringUp(command: ControlCommandOf<'code-bring-up'>, change: BoardTransaction): Logged {
  const subject = subjectOf(change, command.ticketReference);
  const branchReading = branchReadingOf(subject);
  const paths = CodeApprovalReadings.uncommittedPathsOf(subject.worktree) ?? [];
  if (paths.length > 0) throw new OperationRefusal('refused', { kind: 'code-bring-up-with-uncommitted-changes', ticketId: subject.ticketId, paths });
  const mainLineCommit = CodeApprovalReadings.branchCommitOf(subject.repositoryRoot, subject.target);
  if (mainLineCommit === null) throw new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: { reason: 'code-branch-unreadable', ticketId: subject.ticketId } });
  return change.board.askCodeBringUp(subject.ticketId, branchReading, mainLineCommit, change.at);
}

/**
 * "Review it as it was before" at a stall: a merge left in progress is aborted, and uncommitted paths that remain are dropped only once User
 * confirms; the branch goes back to where the bring-up started after the hold, with the commits taken off kept.
 */
function abandonBringUp(command: ControlCommandOf<'code-bring-up-abandon'>, change: BoardTransaction): Logged {
  const subject = subjectOf(change, command.ticketReference);
  const { ticketId, worktree } = subject;
  const branchReading = branchReadingOf(subject);
  const standing = change.board.codeApprovalStandingOf(ticketId, branchReading);
  if (standing.stage !== 'bring-up-stalled') {
    throw new OperationRefusal('refused', {
      kind:         'board-refusal',
      boardRefusal: {
        reason: 'code-bring-up-not-offered', ticketId, move: 'bring-up-abandon', stage: standing.stage
      }
    });
  }
  MergeRun.abortMerge(worktree);
  const paths = CodeApprovalReadings.uncommittedPathsOf(worktree) ?? [];
  if (paths.length > 0 && !command.confirmed.includes('drops-uncommitted-changes')) {
    throw new OperationRefusal('refused', { kind: 'code-bring-up-abandon-needs-a-confirm', ticketId, paths });
  }
  const leftAt = MergeRun.headOf(worktree) ?? branchReading.branchCommit;
  if (leftAt === null) throw new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: { reason: 'code-branch-unreadable', ticketId } });
  const resetTo = change.board.bringUpStartOf(ticketId) ?? leftAt;
  return change.board.abandonStalledBringUp(ticketId, branchReading, {
    resetTo, leftAt, commitsTakenOff: CodeApprovalReadings.commitsBetweenOf(worktree, resetTo, leftAt) ?? 0, droppedPaths: paths,
  }, change.at);
}

function refuseARetiredKind(command: ControlCommandOf<'merge-accept' | 'merge-update'>): never {
  throw new OperationRefusal('refused', { kind: 'command-replaced', commandKind: command.kind, replacedBy: REPLACEMENT_OF_RETIRED_KIND[command.kind] });
}

export const AIRLOCK_CONTROLS = {
  'code-approve':          approveTheCode,
  'code-review-as-it-is':  reviewAsItIs,
  'code-bring-up':         bringUp,
  'code-bring-up-abandon': abandonBringUp,
  'merge-accept':          refuseARetiredKind,
  'merge-update':          refuseARetiredKind,
} as const;
