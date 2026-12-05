/**
 * A ticket's spec and plan as Gaia holds them, read from a forge's artifacts of a ticket in the spec-then-plan route: each document's
 * standing, versions, sign-offs, messages to its agent and the agent's proposals, and the head's Markdown as source text; and the edit
 * session's parts every markdown file shares. Line numbers are 1-based, and a range includes both ends.
 */
import type {
  BoardCommentView,
  BoardDocumentApprover,
  BoardDocumentAuthor,
  BoardDocumentMessageSender,
  BoardDocumentMessageState,
  BoardDocumentProposalState,
  BoardDocumentStanding,
  BoardProposalMode,
  BoardTicketDocumentKind,
} from './BoardVocabulary.ts';

export interface BoardLineRange {
  readonly from: number;
  readonly to:   number;
}

export interface BoardColumnRange {
  readonly from: number;
  readonly to:   number;
}

export interface BoardDocumentVersion {
  readonly number:      number;
  readonly contentHash: string;
  readonly author:      BoardDocumentAuthor;
  readonly jobId:       string | null;
  readonly at:          string;
}

export interface BoardDocumentApproval {
  readonly number:            number;
  readonly contentHash:       string;
  readonly by:                BoardDocumentApprover;
  readonly at:                string;
  /** A plan's approval only: the spec version it was approved on. */
  readonly onSpecNumber:      number | null;
  readonly onSpecContentHash: string | null;
}

export interface BoardDiagramAnchor {
  readonly lines:       BoardLineRange;
  readonly diagramKind: string;
  readonly nodeId:      string;
  readonly nodeLabel:   string;
}

/** Where a comment was made, as sent. */
export interface BoardCommentAnchor {
  readonly view:             BoardCommentView;
  readonly versionNumber:    number;
  readonly lines:            BoardLineRange;
  readonly columns:          BoardColumnRange | null;
  readonly sectionPath:      readonly string[];
  readonly quote:            string | null;
  readonly surroundingLines: BoardLineRange;
  readonly diagram:          BoardDiagramAnchor | null;
}

/** User's answer to the document agent's question in parts: its question, the chosen option's label and User's own words. */
export interface BoardDocumentAnswer {
  readonly question: string;
  /** `null` for an answer of free text alone. */
  readonly choice:   string | null;
  /** The note beside the option, or the free text; `null` with neither. */
  readonly note:     string | null;
}

export interface BoardDocumentMessage {
  readonly messageId:      string;
  readonly commentNumber:  number | null;
  /** The decision this message answers, the document agent's own question, anchored where the question was; `null` on any other. */
  readonly decisionId:     string | null;
  /** The answer in parts, with `decisionId`. */
  readonly answer:         BoardDocumentAnswer | null;
  readonly anchor:         BoardCommentAnchor | null;
  /** The anchor's lines at the head version; `null` when unanchored or orphaned. */
  readonly placement:      BoardLineRange | null;
  readonly orphaned:       boolean;
  readonly text:           string;
  readonly from:           BoardDocumentMessageSender;
  readonly state:          BoardDocumentMessageState;
  readonly queuedAt:       string;
  readonly deliveryNumber: number | null;
  readonly agentTurn:      number | null;
}

export interface BoardLineEdit {
  readonly fromLine:         number;
  readonly toLine:           number;
  readonly originalLines:    readonly string[];
  readonly replacementLines: readonly string[];
}

/** A hook's new version offered in place of User's pinned one, and who made it. */
export interface BoardOfferedVersion {
  readonly version:     string;
  readonly byteCount:   number;
  readonly deliveredBy:
    | { readonly kind: 'agent'; readonly rowId: string; readonly runIdentity: string; readonly jobId: string }
    | { readonly kind: 'script'; readonly rowId: string; readonly runIdentity: string };
}

export interface BoardDocumentProposal {
  readonly proposalId:       string;
  readonly jobId:            string;
  readonly baseNumber:       number | null;
  readonly edits:            readonly BoardLineEdit[];
  readonly summary:          string;
  readonly answersMessageId: string | null;
  readonly forSpecNumber:    number | null;
  readonly state:            BoardDocumentProposalState;
  readonly appliedNumber:    number | null;
  /** A hook's offer only; `null` on an agent's edit. */
  readonly offer:            BoardOfferedVersion | null;
  readonly at:               string;
  readonly headLines:        BoardLineRange | null;
}

export interface BoardTicketDocument {
  readonly document:        BoardTicketDocumentKind;
  /** The file the document is, which the edit session's commands name; empty while the ticket's steps name none. */
  readonly fileName:        string;
  readonly standing:        BoardDocumentStanding;
  readonly reviewer:        BoardDocumentApprover;
  readonly holdsAcceptance: boolean;
  readonly editable:        boolean;
  readonly proposalMode:    BoardProposalMode;
  readonly head:            BoardDocumentVersion | null;
  /** The head's source text, agent-written: drawn as text, never as HTML. */
  readonly markdown:        string;
  readonly versions:        readonly BoardDocumentVersion[];
  readonly approvals:       readonly BoardDocumentApproval[];
  readonly messages:        readonly BoardDocumentMessage[];
  readonly proposals:       readonly BoardDocumentProposal[];
  readonly agentJobId:      string | null;
}

export interface BoardTicketDocuments {
  readonly ticketId:  string;
  readonly documents: readonly BoardTicketDocument[];
}
