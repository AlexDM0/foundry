/**
 * From forge 7.6, `GET /api/v1/tickets/{ticketId}/code-change`: the change of a ticket's branch since it left the line it lands on, read from
 * git when asked: each commit with who in the ticket's runs made it, the files it touches, and the diff a person reads.
 */
import type { BoardCodeFileChangeDocument } from './BoardPageDocuments.ts';
import type { HookIdDocument }              from './PipelineRecordDocuments.ts';

/** A step that changes the code: an agent's, or forge's own merge of the main line into the tree in Build or in Review. */
export type CodeChangingStepDocument =
  | 'builder'
  | 'merge-main-into-the-tree-in-build'
  | 'builder-fixes-the-merge'
  | 'merge-main-into-the-tree-in-review'
  | 'reviewer'
  | 're-review';

/** The part of Airlock merge that made a commit: forge's merge of the main line, an agent's change, the conflict re-review, the landing. */
export type AirlockMergePartDocument = 'merge-main-in' | 'agent-change' | 'conflict-re-review' | 'landing';

/** Who in the ticket's runs made a commit, as the ticket's record names the run: a step's job, a hook's, a bring-up's, the Airlock's, or User. */
export type CommitMakerDocument =
  | { readonly kind: 'step'; readonly step: CodeChangingStepDocument; readonly jobId: string }
  | { readonly kind: 'hook'; readonly hookId: HookIdDocument; readonly jobId: string }
  | { readonly kind: 'bring-up'; readonly jobId: string }
  | { readonly kind: 'airlock'; readonly part: AirlockMergePartDocument; readonly jobId: string }
  | { readonly kind: 'person'; readonly review: number | null; readonly userId: 'USER' };

/** One commit of the change, oldest first. */
export interface TicketCodeCommitDocument {
  readonly commit:     string;
  readonly subject:    string;
  readonly authorName: string;
  /** `null` for a commit no run in the ticket's record made: git's author alone names it. */
  readonly madeBy:     CommitMakerDocument | null;
}

/** The change as git reads it now, no branch for a ticket whose branch git does not hold, or `unreadable` where git cannot tell. */
export type TicketCodeChangeReadingDocument =
  | {
    readonly verdict:    'read';
    /** Where the branch left the line it lands on. */
    readonly fromCommit: string;
    readonly toCommit:   string;
    readonly commits:    readonly TicketCodeCommitDocument[];
    readonly files:      readonly BoardCodeFileChangeDocument[];
    /** Git's unified diff of the change; a binary file is named, not shown. */
    readonly diffText:   string;
  }
  | { readonly verdict: 'no-branch' }
  | { readonly verdict: 'unreadable' };

/** `GET /api/v1/tickets/{ticketId}/code-change`: the ticket's branch, the line it lands on and the change between them. */
export interface ForgeTicketCodeChangeDocument {
  readonly ticketId: string;
  readonly branch:   string;
  readonly target:   string;
  readonly reading:  TicketCodeChangeReadingDocument;
}
