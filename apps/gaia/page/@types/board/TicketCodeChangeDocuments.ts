/**
 * A ticket's code change as the page reads it for "Open the diff": its branch's change since it left the line it lands on, each commit with
 * who in the ticket's runs made it, the files it touches and git's diff of it, or why none can be read.
 */
import type { PAGE_CONTRACT_VERSIONS } from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardHookIdDocument }    from './BoardPipelineRecordDocuments.ts';

export type BoardCodeChangingStepDocument =
  | 'builder'
  | 'merge-main-into-the-tree-in-build'
  | 'builder-fixes-the-merge'
  | 'merge-main-into-the-tree-in-review'
  | 'reviewer'
  | 're-review';

export type BoardAirlockMergePartDocument = 'merge-main-in' | 'agent-change' | 'conflict-re-review' | 'landing';

/** Who in the ticket's runs made a commit: a step's job, a hook's, a bring-up's, the Airlock's, or the person at a review of the code. */
export type BoardCommitMakerDocument =
  | { readonly kind: 'step'; readonly step: BoardCodeChangingStepDocument; readonly jobId: string }
  | { readonly kind: 'hook'; readonly hookId: BoardHookIdDocument; readonly jobId: string }
  | { readonly kind: 'bring-up'; readonly jobId: string }
  | { readonly kind: 'airlock'; readonly part: BoardAirlockMergePartDocument; readonly jobId: string }
  | { readonly kind: 'person'; readonly review: number | null };

export interface BoardTicketCodeCommitDocument {
  readonly commit:     string;
  readonly subject:    string;
  readonly authorName: string;
  /** `null` for a commit no run of the ticket made: git's author alone names it. */
  readonly madeBy:     BoardCommitMakerDocument | null;
}

/** `GET /api/v1/forges/<trackerId>/tickets/<ticketId>/code-change`. */
export interface GaiaTicketCodeChangeDocument {
  readonly ticketCodeChangeVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaTicketCodeChange;
  readonly ticketId:                string;
  readonly branch:                  string;
  /** The line the ticket lands on. */
  readonly target:                  string;
  readonly reading:
    | {
      readonly verdict:    'read';
      /** Where the branch left its target. */
      readonly fromCommit: string;
      readonly toCommit:   string;
      /** Oldest first. */
      readonly commits:    readonly BoardTicketCodeCommitDocument[];
      readonly files:      readonly { readonly path: string; readonly linesAdded: number | null; readonly linesRemoved: number | null }[];
      /** Git's unified diff, shown as text, never as HTML. */
      readonly diffText:   string;
    }
    | { readonly verdict: 'no-branch' }
    | { readonly verdict: 'unreadable' };
}
