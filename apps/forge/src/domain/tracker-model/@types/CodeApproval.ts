/**
 * Where a ticket stands at Approve the code, and the values its log records name. The standing is computed from what is stored, never
 * stored itself.
 */
import type { JobEnding } from './Job.ts';

/** How a review of the code started, as the `code-review-started` record names it. */
export type CodeReviewStart = 'up-to-date' | 'as-it-is' | 'brought-up-to-date' | 'bring-up-abandoned';

/** Why a bring-up was abandoned, as the `code-bring-up-abandoned` record names it. */
export type BringUpAbandonCause = 'red-past-its-count' | 'cannot-resolve' | 'review-as-it-was-before' | 'stopped-by-user';

/** Why the code is put before User again, as the `code-asked-again` record names it. */
export type CodeAskedAgainCause = 'agent-change-at-the-merge' | 'changed-after-the-sign-off';

/** The git readings the domain cannot make, read at a toplevel and handed in; `null` where git cannot tell. */
export interface CodeBranchReading {
  /** The ticket branch's commit as forge's repository has it, never a worktree's HEAD. */
  branchCommit:  string | null;
  /** The commits of the main line the branch lacks. */
  commitsBehind: number | null;
}

/** The ask again that started the pass, as its record holds it. */
export interface CodeAskedAgain {
  because:       CodeAskedAgainCause;
  signedCommit:  string;
  putBeforeUser: string;
}

/**
 * `review` is N: the count of the ticket's approvals of the code, plus one while a review is open. A bring-up asked for has no job until
 * the pass launches one, so `bringing-up` names none until then.
 */
export type CodeApprovalStanding =
  | { stage: 'choosing'; review: number; commitsBehind: number | null; branchCommit: string | null }
  | { stage: 'bringing-up'; review: number; jobId: string | null }
  | { stage: 'bring-up-stalled'; review: number; jobId: string; ending: JobEnding }
  | { stage: 'in-review'; review: number; startedAt: string; startedHow: CodeReviewStart; askedAgain: CodeAskedAgain | null }
  | { stage: 'signed-off'; review: number; signedCommit: string }
  | { stage: 'moved-by-hand'; review: number; movedAt: string };

export type CodeApprovalStage = CodeApprovalStanding['stage'];
