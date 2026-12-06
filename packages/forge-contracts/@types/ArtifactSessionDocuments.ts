/**
 * The edit session of a ticket's markdown file from forge 7.0, served beside the file in a ticket's artifacts: the messages to its agent, the
 * agent's proposals and the mode. A version is named by its place among the file's versions; lines are 1-based, a range includes both ends.
 * The text is agent-written: a reader renders it with raw HTML as text.
 */
import type { DocumentMessageState, DocumentProposalState, ProposalMode } from '../constants/BoardVocabulary.ts';

/** `board`: forge itself told the agent, such as an edit that conflicted or a hook's version offered again. */
export type DocumentMessageSender = 'person' | 'board';

export type CommentView = 'preview' | 'code';

/** How the file's next agent starts after the user's Compact or Clear: with the conversation so far, or with the file alone. */
export type FreshStartDocument = 'compact' | 'clear';

export interface LineRangeDocument {
  readonly from: number;
  readonly to:   number;
}

export interface ColumnRangeDocument {
  readonly from: number;
  readonly to:   number;
}

/** The mermaid node a comment was made on, at the lines of its source. */
export interface DiagramAnchorDocument {
  readonly lines:       LineRangeDocument;
  readonly diagramKind: string;
  readonly nodeId:      string;
  readonly nodeLabel:   string;
}

/** Where a comment was made, as sent: the version, the lines and the section it named then. */
export interface CommentAnchorDocument {
  readonly view:             CommentView;
  readonly versionNumber:    number;
  readonly lines:            LineRangeDocument;
  readonly columns?:         ColumnRangeDocument;
  /** The headings from the file's top down to the anchored lines. */
  readonly sectionPath:      readonly string[];
  readonly quote?:           string;
  readonly surroundingLines: LineRangeDocument;
  readonly diagram?:         DiagramAnchorDocument;
}

/** User's answer to the agent's question: its question, the chosen option's label and User's own words, each as User sent it. */
export interface DocumentAnswerDocument {
  readonly question: string;
  /** `null` for an answer of free text alone. */
  readonly choice:   string | null;
  /** The note beside the option, or the free text; `null` with neither. */
  readonly note:     string | null;
}

export interface DocumentMessageDocument {
  /** `M1`, `M2`, … */
  readonly messageId:      string;
  /** The `C<n>` number of an anchored message; `null` when unanchored, and on an answer to a decision. */
  readonly commentNumber:  number | null;
  /** The `E<n>` decision this message answers, the agent's own question, anchored where the question was; `null` on any other message. */
  readonly decisionId:     string | null;
  /** The answer in parts, with `decisionId`; `null` on any other message. */
  readonly answer:         DocumentAnswerDocument | null;
  readonly anchor:         CommentAnchorDocument | null;
  /** The anchor's lines at the current version; `null` when unanchored or orphaned. */
  readonly placement:      LineRangeDocument | null;
  /** The anchored text is gone; the anchor keeps its quote. */
  readonly orphaned:       boolean;
  readonly text:           string;
  readonly from:           DocumentMessageSender;
  readonly state:          DocumentMessageState;
  readonly queuedAt:       string;
  /** Set once Hephaestus wrote the message to the agent's session. */
  readonly deliveryNumber: number | null;
  /** The agent turn the message opened, for the chat's order. */
  readonly agentTurn:      number | null;
}

/** Lines `fromLine` to `toLine` replaced; `toLine` one before `fromLine` inserts before `fromLine`. */
export interface LineEditDocument {
  readonly fromLine:         number;
  readonly toLine:           number;
  readonly originalLines:    readonly string[];
  readonly replacementLines: readonly string[];
}

/** Who made a version a hook offers in place of the user's pinned one. */
export type OfferedVersionMakerDocument =
  | { readonly kind: 'agent'; readonly rowId: string; readonly runIdentity: string; readonly jobId: string }
  | { readonly kind: 'script'; readonly rowId: string; readonly runIdentity: string };

/** A hook's new version, made from changed inputs, offered in place of the user's pinned version: its Apply makes it current. */
export interface OfferedVersionDocument {
  /** The hex SHA-256 of its bytes. */
  readonly version:     string;
  readonly byteCount:   number;
  readonly deliveredBy: OfferedVersionMakerDocument;
}

export interface DocumentProposalDocument {
  /** `P1`, `P2`, … */
  readonly proposalId:       string;
  readonly jobId:            string;
  /** The version the agent edited; `null` for the file's first write. */
  readonly baseNumber:       number | null;
  /** Empty on a hook's offer. */
  readonly edits:            readonly LineEditDocument[];
  readonly summary:          string;
  readonly answersMessageId: string | null;
  /** A plan's proposal only: the spec version it was written for. */
  readonly forSpecNumber:    number | null;
  readonly state:            DocumentProposalState;
  readonly appliedNumber:    number | null;
  /** A hook's offer only; `null` on an agent's edit. */
  readonly offer:            OfferedVersionDocument | null;
  readonly at:               string;
  /** The lines the proposal's edits cover at the current version; `null` when they no longer stand there, or the proposal is not open. */
  readonly headLines:        LineRangeDocument | null;
}

/** A markdown file's edit session; a file the session never opened has no messages or proposals, in the mode `ask-first`. */
export interface ArtifactSessionDocument {
  readonly proposalMode:  ProposalMode;
  /** The version the file's agent called ready; `null` before it did. */
  readonly readyAtNumber: number | null;
  /** Set only while the agent the user compacted or cleared ends; the next agent starts as it says. */
  readonly freshStart:    FreshStartDocument | null;
  /** The live agent's job; `null` while none works the file. */
  readonly agentJobId:    string | null;
  readonly messages:      readonly DocumentMessageDocument[];
  readonly proposals:     readonly DocumentProposalDocument[];
}
