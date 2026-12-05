/**
 * A ticket's spec and plan as the Board edits them: each an artifact of its step, its versions and User's sign-offs read from the ticket's
 * record, its edit session from the board store. A version is known by its content hash, the SHA-256 the record holds; its number, its
 * place among the file's version entries, is for display.
 */
import type { ArtifactSessionOfFile } from './ArtifactSession.ts';

export type TicketDocumentKind = 'spec' | 'plan';

/** In pipeline order: where two documents disagree, the later one wins. */
export const TICKET_DOCUMENT_KINDS: readonly TicketDocumentKind[] = Object.freeze(['spec', 'plan']);

/** The most characters one version of a document holds (`document-too-long`). */
export const DOCUMENT_CHARACTER_LIMIT = 200_000;

export type DocumentAuthor = 'person' | 'agent';

export type DocumentApprover = 'person' | 'pipeline';

/** `out-of-date` is judged by nothing; it stays while the board document's mapper names it. */
export type DocumentStanding = 'unwritten' | 'drafting' | 'awaiting-review' | 'approved' | 'changed-since-approval' | 'out-of-date';

export interface DocumentVersion {
  number:      number;
  contentHash: string;
  author:      DocumentAuthor;
  jobId?:      string;
  at:          string;
}

/** User's sign-off of a version; with the document's approval off, the version its agent called ready, approved by the pipeline. */
export interface DocumentApproval {
  number:      number;
  contentHash: string;
  by:          DocumentApprover;
  at:          string;
}

export interface EditedDocument {
  readonly kind:       TicketDocumentKind;
  /** The file the document is, named by the first Delivers entry of its step in the ticket's own pipeline version. */
  readonly fileName:   string;
  /** On, User signs the document off; off, its agent's ready approves it for the pipeline. */
  readonly reviewIsOn: boolean;
  readonly versions:   readonly DocumentVersion[];
  readonly approvals:  readonly DocumentApproval[];
  readonly session:    ArtifactSessionOfFile;
}

/** A ticket's spec and plan with the text of every version they hold, keyed by content hash. */
export interface EditedDocuments {
  readonly ticketId:          string;
  readonly documents:         readonly EditedDocument[];
  readonly textOfContentHash: Readonly<Record<string, string>>;
}

/** A version's text as read through the port, by ticket; `null` for one that could not be read, which makes the ticket's documents unreadable. */
export interface DocumentTextReading {
  ticketId: string;
  version:  string;
  text:     string | null;
}
