/**
 * The edit session of a ticket's files, `<data>/artifact-sessions/<number>.json` in the board store: per file the messages to its agent,
 * the agent's proposals, the proposal mode, the version the agent called ready and the counters. A version is named by its number, its
 * place among the file's version entries in the ticket's record. Line numbers are 1-based, and a range includes both ends.
 */
export const ARTIFACT_SESSION_FORMAT_VERSION = 1;

export type ProposalMode = 'ask-first' | 'auto-apply';

/** `board`: forge itself tells the agent, such as an effect reading's result or an edit that conflicted. */
export type DocumentMessageSender = 'person' | 'board';

export type DocumentMessageState = 'queued' | 'sent' | 'applied' | 'withdrawn';

export type DocumentProposalState = 'proposed' | 'applied' | 'discarded' | 'conflicted';

export type CommentView = 'preview' | 'code';

export interface LineRange {
  from: number;
  to:   number;
}

export interface ColumnRange {
  from: number;
  to:   number;
}

export interface DiagramAnchor {
  lines:       LineRange;
  diagramKind: string;
  nodeId:      string;
  nodeLabel:   string;
}

export interface CommentAnchor {
  view:             CommentView;
  versionNumber:    number;
  lines:            LineRange;
  columns?:         ColumnRange;
  sectionPath:      string[];
  quote?:           string;
  surroundingLines: LineRange;
  diagram?:         DiagramAnchor;
}

/** User's answer to the agent's question, in parts: its question, the option User chose and User's own words. */
export interface DocumentAnswer {
  question: string;
  /** The chosen option's label; `null` for an answer of free text alone. */
  choice:   string | null;
  /** User's note beside the option, or the free text; `null` with neither. */
  note:     string | null;
}

export interface DocumentMessage {
  /** `M<n>`. */
  messageId:       string;
  /** `C<n>`, only on an anchored message that answers no decision. */
  commentNumber?:  number;
  /** `E<n>`, only on User's answer to the agent's own question, anchored where the question was. */
  decisionId?:     string;
  /** Written with `decisionId`. */
  answer?:         DocumentAnswer;
  /** As sent, never rewritten. */
  anchor?:         CommentAnchor;
  /** The anchor at the current version; absent when unanchored or orphaned. */
  placement?:      LineRange;
  orphaned?:       true;
  text:            string;
  from:            DocumentMessageSender;
  state:           DocumentMessageState;
  queuedAt:        string;
  /** Set when Hephaestus writes the message to the session. */
  deliveryNumber?: number;
  /** The agent turn the message opened, for the chat's order. */
  agentTurn?:      number;
}

/** Lines `fromLine` to `toLine` replaced; `toLine` one before `fromLine` inserts before `fromLine`. */
export interface LineEdit {
  fromLine:         number;
  toLine:           number;
  originalLines:    string[];
  replacementLines: string[];
}

/** A hook's new file, made from changed inputs, offered in place of a person's pinned version: its bytes are stored, its entry waits. */
export interface OfferedVersion {
  version:     string;
  byteCount:   number;
  deliveredBy: { kind: 'agent'; rowId: string; runIdentity: string; jobId: string } | { kind: 'script'; rowId: string; runIdentity: string };
}

export interface DocumentProposal {
  /** `P<n>`. */
  proposalId:        string;
  jobId:             string;
  /** `null`: the file's first write. */
  baseNumber:        number | null;
  edits:             LineEdit[];
  summary:           string;
  answersMessageId?: string;
  forSpecNumber?:    number;
  state:             DocumentProposalState;
  appliedNumber?:    number;
  /** Only on a hook's offer, whose Apply makes the offered version current; it has no edits. */
  offer?:            OfferedVersion;
  at:                string;
}

/** How the file's next agent starts after User's Compact or Clear: with the conversation so far, or with the file alone. */
export type FreshStart = 'compact' | 'clear';

/** One file's edit session. */
export interface ArtifactSessionOfFile {
  messages:           DocumentMessage[];
  proposals:          DocumentProposal[];
  proposalMode:       ProposalMode;
  /** The version the agent called ready. */
  readyAtNumber?:     number;
  /** Written only while the agent User compacted or cleared ends its session; its end drops it. */
  freshStart?:        FreshStart;
  nextMessageNumber:  number;
  nextCommentNumber:  number;
  nextProposalNumber: number;
}

/** A ticket's edit sessions, keyed by file name; the record's being there opens the ticket's documents to their agents, unless it says not. */
export interface ArtifactSessionRecord {
  formatVersion:    typeof ARTIFACT_SESSION_FORMAT_VERSION;
  ticketNumber:     string;
  /** Written `false` only by the session of a file that is no spec or plan, so the record opens no document; the documents' opening drops it. */
  documentsOpened?: false;
  files:            Record<string, ArtifactSessionOfFile>;
}
