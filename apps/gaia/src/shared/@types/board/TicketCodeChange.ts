/** A ticket's code change in Gaia's model: its branch's change since it left its target, who in the ticket's runs made each commit, the diff. */
import type { BoardHookId } from './BoardPipelineRecord.ts';

export type BoardCodeChangingStep =
  | 'builder'
  | 'merge-main-into-the-tree-in-build'
  | 'builder-fixes-the-merge'
  | 'merge-main-into-the-tree-in-review'
  | 'reviewer'
  | 're-review';

export type BoardAirlockMergePart = 'merge-main-in' | 'agent-change' | 'conflict-re-review' | 'landing';

/** Who in the ticket's runs made a commit: a step's job, a hook's, a bring-up's, the Airlock's, or the person at a review. */
export type BoardCommitMaker =
  | { readonly kind: 'step'; readonly step: BoardCodeChangingStep; readonly jobId: string }
  | { readonly kind: 'hook'; readonly hookId: BoardHookId; readonly jobId: string }
  | { readonly kind: 'bring-up'; readonly jobId: string }
  | { readonly kind: 'airlock'; readonly part: BoardAirlockMergePart; readonly jobId: string }
  | { readonly kind: 'person'; readonly review: number | null };

export interface BoardTicketCodeCommit {
  readonly commit:     string;
  readonly subject:    string;
  readonly authorName: string;
  /** `null` for a commit no run of the ticket made. */
  readonly madeBy:     BoardCommitMaker | null;
}

export type BoardTicketCodeChangeReading =
  | {
    readonly verdict:    'read';
    readonly fromCommit: string;
    readonly toCommit:   string;
    readonly commits:    readonly BoardTicketCodeCommit[];
    readonly files:      readonly { readonly path: string; readonly linesAdded: number | null; readonly linesRemoved: number | null }[];
    readonly diffText:   string;
  }
  | { readonly verdict: 'no-branch' }
  | { readonly verdict: 'unreadable' };

export interface BoardTicketCodeChange {
  readonly ticketId: string;
  readonly branch:   string;
  readonly target:   string;
  readonly reading:  BoardTicketCodeChangeReading;
}
