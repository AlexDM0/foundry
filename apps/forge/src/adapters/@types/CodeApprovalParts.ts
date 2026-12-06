/**
 * What git tells of a ticket at Approve the code when the board is read: its branch and how far behind the line it lands on, the change
 * the user reviews, the worktree's uncommitted paths, and an agent's change at the merge. Hephaestus's services read them; an adapter maps
 * them into the contract's board document.
 */
import type {
  BringUpAbandonCause,
  CodeApprovalStanding,
  CodeAskedAgainCause,
  CodeBranchReading,
  CodeReviewStart
} from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { GatePhase }             from '../../domain/tracker-model/@types/GatePhase.ts';
import type { CodeApprovalOfferKind } from '../../domain/tracker-model/MoveOffers.ts';

/** Whether one commit holds another in its history; `unknown` where git cannot tell. */
export type CommitDescent = 'descends' | 'does-not-descend' | 'unknown';

export interface CodeCommit {
  commit:     string;
  subject:    string;
  authorName: string;
}

/** Both counts are `null` for a binary file. */
export interface CodeFileChange {
  path:         string;
  linesAdded:   number | null;
  linesRemoved: number | null;
}

/** A change between two commits: its commits oldest first, the files it touches in path order. */
export interface CodeChange {
  fromCommit: string;
  toCommit:   string;
  commits:    readonly CodeCommit[];
  files:      readonly CodeFileChange[];
}

/** What the user reviews; each fact `null` where git cannot tell. */
export interface CodeSummary {
  branch:                  string;
  target:                  string;
  branchReading:           CodeBranchReading;
  /** The tree of the branch's commit, which a green run judged when it is the row's green tree. */
  branchTree:              string | null;
  change:                  CodeChange | null;
  uncommittedPaths:        readonly string[] | null;
  /** `null` while no review started. */
  descendsFromReviewStart: CommitDescent | null;
}

/** The git a board read asks of a ticket at Approve the code, in the order it needs them: the branch first, then what the standing names. */
export interface CodeApprovalGitReads {
  branchReadingOf: (ticketId: string) => CodeBranchReading;
  summaryOf:       (ticketId: string, branchReading: CodeBranchReading, reviewStartCommit: string | null) => CodeSummary;
  /** An agent's change at the merge: the merge's resolution against git's automatic merge, and every commit after it; `null` where unread. */
  resolutionOf:    (signedCommit: string, mergeCommit: string, putBeforeUser: string) => CodeChange | null;
}

/** A ticket's change since its branch left its target, with git's diff of it; no branch, or `unreadable` where git cannot tell. */
export type CodeChangeWithDiffReading =
  | { verdict: 'read'; change: CodeChange; diffText: string }
  | { verdict: 'no-branch' }
  | { verdict: 'unreadable' };

/** The git a ticket's code change asks when it is read: its branch's and its target's names, and the change with its diff. */
export interface TicketCodeChangeGitReads {
  branchOf:         (ticketId: string) => string;
  targetOf:         (ticketId: string) => string;
  changeWithDiffOf: (ticketId: string) => CodeChangeWithDiffReading;
}

/** The review under way, as its `code-review-started` record names it. */
export interface CodeReviewStartFacts {
  how:       CodeReviewStart;
  commit:    string;
  startedAt: string;
}

/** The ask again that started the review, as its `code-asked-again` record names it, with the agent's change git read. */
export interface CodeAskedAgainFacts {
  because:        CodeAskedAgainCause;
  signedCommit:   string;
  putBeforeUser:  string;
  mergeCommit:    string | null;
  changedLines:   number | null;
  thresholdLines: number | null;
  resolution:     CodeChange | null;
}

/** The bring-up abandoned before the review, as its `code-bring-up-abandoned` record names it. */
export interface AbandonedBringUpFacts {
  because:         BringUpAbandonCause;
  resetTo:         string;
  leftAt:          string;
  commitsTakenOff: number;
  droppedPaths:    readonly string[];
}

/** The notes of an earlier review of the code and the sign-off that wrote them. */
export interface CodeReviewNotesFacts {
  review:       number;
  fileName:     string;
  signedCommit: string;
  signedAt:     string;
}

/** Where one gate of a bring-up's run stands; a gate after a red one never runs and stays `waiting`. */
export type BringUpGateStanding = 'waiting' | 'running' | 'passed' | 'failed' | 'cannot-run';

/** The gates a bring-up runs again, in run order, and the phase they are of. */
export interface BringUpGateFacts {
  phase: GatePhase;
  gates: readonly { name: string; standing: BringUpGateStanding }[];
}

/** The gates of the bring-up job that id names, read from its folder; `null` where they cannot be read. */
export type BringUpGatesOf = (jobId: string) => BringUpGateFacts | null;

/** The moves User may make at Approve the code now: the approval's own, and the move by hand past it. */
export type CodeApprovalOffer = CodeApprovalOfferKind | 'ticket-approval-move-past';

/** Everything the board document says of a ticket at Approve the code, gathered by Hephaestus from the Board, its log and git. */
export interface CodeApprovalFacts {
  standing:         CodeApprovalStanding;
  reviewStart:      CodeReviewStartFacts | null;
  askedAgain:       CodeAskedAgainFacts | null;
  abandonedBringUp: AbandonedBringUpFacts | null;
  /** While a bring-up runs or stalled; `null` in every other stage and where its gates cannot be read. */
  bringUpGates:     BringUpGateFacts | null;
  /** The phase and tree of the ticket's newest green run; both `null` before one passed. */
  greenPhase:       GatePhase | null;
  greenTree:        string | null;
  summary:          CodeSummary | null;
  earlierNotes:     readonly CodeReviewNotesFacts[];
  offers:           readonly CodeApprovalOffer[];
}
