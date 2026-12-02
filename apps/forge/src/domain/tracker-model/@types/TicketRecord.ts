/** `meta.json`, a ticket's record: its entries are only ever added, and its seal tells a change made outside the record's writer. */
import type { StoredDocumentProblem, StoredRecordFieldProblem } from './StoredRecordProblem.ts';

/** Today's padded ticket id, `003`: the one key of a ticket in the board store and in its storage. */
export type TicketNumber = string;

/** The hex SHA-256 of an artifact's bytes, computed by forge's side; the screens show its first four digits. */
export type ArtifactVersion = string;

export interface TicketRecord {
  formatVersion: number;
  ticketNumber:  TicketNumber;
  /** In the order written; the current state of a file is the last of its version and withdrawal entries. */
  entries:       TicketRecordEntry[];
}

export type TicketRecordEntry =
  | ArtifactVersionEntry
  | ArtifactWithdrawalEntry
  | SignOffEntry
  | WaiverEntry;

export type TicketRecordEntryKind = TicketRecordEntry['entry'];

export interface ArtifactVersionEntry {
  entry:       'artifact-version';
  fileName:    string;
  version:     ArtifactVersion;
  byteCount:   number;
  at:          string;
  deliveredBy: ArtifactDeliverer;
}

/** A file a later hand-over of its row no longer held, a renamed Delivers entry's old file among them. */
export interface ArtifactWithdrawalEntry {
  entry:       'artifact-withdrawn';
  fileName:    string;
  rowId:       string;
  runIdentity: string;
  at:          string;
}

export type SignOffSubject = { kind: 'artifact'; fileName: string } | { kind: 'code' };

/** One per file and per approval or sign-off hook; the code's version is the commit that was taken. */
export interface SignOffEntry {
  entry:         'sign-off';
  subject:       SignOffSubject;
  version:       string;
  userId:        'USER';
  approvalRowId: string;
  at:            string;
}

/** A granted waiver of an Acceptance item: `acceptanceItem` is n of `A<n>` in the ticket's own document. */
export interface WaiverEntry {
  entry:          'waiver-granted';
  acceptanceItem: number;
  reason:         string;
  userId:         'USER';
  reviewRound:    number;
  at:             string;
}

/** Who made a version, and at which row's step: `rowId` is always the delivering row; `kept-by-forge` is a file no Delivers entry names. */
export type ArtifactDeliverer =
  | { kind: 'agent'; rowId: string; runIdentity: string; jobId: string }
  | { kind: 'script'; rowId: string; runIdentity: string }
  | { kind: 'person'; rowId: string; userId: 'USER' }
  | { kind: 'edit-session'; rowId: string; jobId: string }
  | { kind: 'kept-by-forge'; rowId: string };

export type ArtifactDelivererKind = ArtifactDeliverer['kind'];

/** Why a stored record cannot be used; `field` is the path of the value in the document, such as `entries[2].version`. */
export type TicketRecordProblem =
  | StoredDocumentProblem
  | StoredRecordFieldProblem
  | { readonly code: 'not-a-version'; readonly field: string }
  | { readonly code: 'seal-differs' }
  | { readonly code: 'names-another-ticket'; readonly storedTicketNumber: string };

/** The record as forge's side reads it; only `read` lets a file be judged or a hand-over be recorded. */
export type TicketRecordReading =
  | { verdict: 'read'; record: TicketRecord }
  | { verdict: 'absent' }
  | { verdict: 'damaged'; problem: TicketRecordProblem }
  | { verdict: 'older-format'; formatVersion: number }
  | { verdict: 'unreachable'; reason: string };
