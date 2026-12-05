/**
 * A ticket's artifacts as forge serves them from forge 6.1: the list of its files with their versions and who delivers each, the storages
 * installed on the machine with the board's choice, and a file's bytes at a version; from forge 7.0 each markdown file's edit session.
 * Values only: a view words every standing and group.
 */
import type { ArtifactSessionDocument }                from './ArtifactSessionDocuments.ts';
import type { DeliversEntryDocument, StepKeyDocument } from './PipelineRecordDocuments.ts';

/** A row of the ticket's flow: a step by its key, or the merge's landing on main. */
export type FlowRowKeyDocument = StepKeyDocument | 'done-on-main';

/** The phase a file is listed under, in the pipeline's order. */
export type ArtifactGroupDocument = 'ticket' | 'build' | 'review' | 'merge' | 'after-the-merge';

/**
 * A Delivers entry with nothing matched yet, a file with a current version, one a later hand-over no longer held, or one whose bytes
 * differ from its version.
 */
export type ArtifactStandingDocument = 'not-delivered-yet' | 'delivered' | 'withdrawn' | 'damaged';

/** Where a file stands against the step that makes it; only a file at its step may change, and one past it is read only. */
export type ArtifactStepStandingDocument = 'before-its-step' | 'at-its-step' | 'past-its-step';

/** Who made a version, and at which row's step; a file no Delivers entry names is kept by forge. */
export type ArtifactDelivererDocument =
  | { readonly kind: 'agent'; readonly rowId: string; readonly runIdentity: string; readonly jobId: string }
  | { readonly kind: 'script'; readonly rowId: string; readonly runIdentity: string }
  | { readonly kind: 'person'; readonly rowId: string; readonly userId: 'USER' }
  | { readonly kind: 'edit-session'; readonly rowId: string; readonly jobId: string }
  | { readonly kind: 'kept-by-forge'; readonly rowId: string };

/** One version of a file: the hex SHA-256 of its bytes, of which a view shows the first four digits. */
export interface ArtifactVersionDocument {
  /** From forge 7.0: its place among the file's versions, oldest first from 1, which a session's anchors and proposals name. */
  readonly number:      number;
  readonly version:     string;
  readonly byteCount:   number;
  readonly at:          string;
  readonly deliveredBy: ArtifactDelivererDocument;
}

/** User's sign-off of a file at a version, by the approval row that asked it. */
export interface ArtifactSignOffDocument {
  readonly version:       string;
  readonly approvalRowId: string;
  readonly at:            string;
}

export interface TicketArtifactDocument {
  /** The file's name, or a Delivers entry with `*` while no file matched it. */
  readonly fileName:        string;
  readonly group:           ArtifactGroupDocument;
  /** The row whose Delivers entry the file matched; `null` for a file forge keeps. */
  readonly deliveringRowId: FlowRowKeyDocument | null;
  readonly deliversEntry:   DeliversEntryDocument | null;
  readonly standing:        ArtifactStandingDocument;
  /** `null` while not delivered, and once withdrawn. */
  readonly currentVersion:  ArtifactVersionDocument | null;
  /** Oldest first; a withdrawn file's versions stay readable here. */
  readonly earlierVersions: readonly ArtifactVersionDocument[];
  readonly signOffs:        readonly ArtifactSignOffDocument[];
  /** `null` for a file forge keeps. */
  readonly stepStanding:    ArtifactStepStandingDocument | null;
  readonly keptByForge:     boolean;
  /** For `meta.json` only: the time of its last entry. */
  readonly lastWrittenAt:   string | null;
  /** From forge 7.0: a markdown file's edit session; `null` for any other file and for a Delivers entry no file matched yet. */
  readonly session:         ArtifactSessionDocument | null;
}

/**
 * Why a held ticket's record cannot be used: none stored, one changed outside forge or unreadable with forge's sentence as `reason`, one of
 * an earlier format, or a storage that is not installed or not reachable, with its reason. No run of a held ticket starts.
 */
export type HeldTicketRecordDocument =
  | { readonly verdict: 'absent' }
  | { readonly verdict: 'damaged'; readonly reason: string }
  | { readonly verdict: 'older-format'; readonly formatVersion: number }
  | { readonly verdict: 'unreachable'; readonly reason: string };

/** `GET /api/v1/tickets/{ticketId}/artifacts`: the ticket's files in the pipeline's order, or the hold on a ticket whose record cannot be used. */
export interface ForgeTicketArtifactsDocument {
  readonly ticketId:         string;
  /** The storage the version the ticket was filed under names, installed or not. */
  readonly storageAdapterId: string;
  /** Where a person finds the ticket's stored files; `null` for a storage that offers no folder. */
  readonly folder:           string | null;
  readonly listing:
    | { readonly verdict: 'listed'; readonly artifacts: readonly TicketArtifactDocument[] }
    | { readonly verdict: 'held'; readonly record: HeldTicketRecordDocument };
}

export type StorageReachabilityDocument =
  | { readonly verdict: 'reachable' }
  | { readonly verdict: 'unreachable'; readonly reason: string };

/** A storage installed on the machine, never loaded from a repository. */
export interface InstalledStorageDocument {
  readonly adapterId:    string;
  readonly adapterName:  string;
  readonly description:  string;
  readonly reachability: StorageReachabilityDocument;
}

/** `GET /api/v1/artifact-storages`: what "Stored in" offers, and the storage the applied version names, `null` while none is applied. */
export interface ForgeArtifactStoragesDocument {
  readonly storages:    readonly InstalledStorageDocument[];
  readonly boardChoice: { readonly adapterId: string } | null;
}
