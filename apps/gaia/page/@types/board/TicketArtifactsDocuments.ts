/**
 * A ticket's artifacts and the storages installed on a forge's machine as the page reads them: each file of the ticket in the pipeline's
 * order with its versions and who delivers it, or the hold on a ticket whose record cannot be used; and what "Stored in" offers. A file's
 * bytes come from their own route, unchanged.
 */
import type { PAGE_CONTRACT_VERSIONS }                           from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardDeliversEntryDocument, BoardStepKeyDocument } from './BoardPipelineRecordDocuments.ts';

export type BoardFlowRowKeyDocument = BoardStepKeyDocument | 'done-on-main';

/** The phase a file is listed under; a group that holds nothing is not shown. */
export type BoardArtifactGroupDocument = 'ticket' | 'build' | 'review' | 'merge' | 'after-the-merge';

export type BoardArtifactStandingDocument = 'not-delivered-yet' | 'delivered' | 'withdrawn' | 'damaged';

/** Where a file stands against the step that makes it; only a file at its step may change. */
export type BoardArtifactStepStandingDocument = 'before-its-step' | 'at-its-step' | 'past-its-step';

/** Who made a version, and at which row's step. */
export type BoardArtifactDelivererDocument =
  | { readonly kind: 'agent'; readonly rowId: string; readonly runIdentity: string; readonly jobId: string }
  | { readonly kind: 'script'; readonly rowId: string; readonly runIdentity: string }
  | { readonly kind: 'person'; readonly rowId: string }
  | { readonly kind: 'edit-session'; readonly rowId: string; readonly jobId: string }
  | { readonly kind: 'kept-by-forge'; readonly rowId: string };

/** One version of a file: the hex SHA-256 of its bytes, of which a view shows the first four digits. */
export interface BoardArtifactVersionDocument {
  readonly version:     string;
  readonly byteCount:   number;
  readonly at:          string;
  readonly deliveredBy: BoardArtifactDelivererDocument;
}

export interface BoardArtifactSignOffDocument {
  readonly version:       string;
  readonly approvalRowId: string;
  readonly at:            string;
}

export interface BoardTicketArtifactDocument {
  /** The file's name, or a Delivers entry with `*` while no file matched it. */
  readonly fileName:        string;
  readonly group:           BoardArtifactGroupDocument;
  /** `null` for a file forge keeps. */
  readonly deliveringRowId: BoardFlowRowKeyDocument | null;
  readonly deliversEntry:   BoardDeliversEntryDocument | null;
  readonly standing:        BoardArtifactStandingDocument;
  readonly currentVersion:  BoardArtifactVersionDocument | null;
  /** Oldest first; a withdrawn file's versions stay readable. */
  readonly earlierVersions: readonly BoardArtifactVersionDocument[];
  readonly signOffs:        readonly BoardArtifactSignOffDocument[];
  readonly stepStanding:    BoardArtifactStepStandingDocument | null;
  readonly keptByForge:     boolean;
  /** For `meta.json` only: the time of its last entry. */
  readonly lastWrittenAt:   string | null;
}

/** Why a held ticket's record cannot be used; `reason` is the forge's own sentence, shown as it is. */
export type BoardHeldTicketRecordDocument =
  | { readonly verdict: 'absent' }
  | { readonly verdict: 'damaged'; readonly reason: string }
  | { readonly verdict: 'older-format'; readonly formatVersion: number }
  | { readonly verdict: 'unreachable'; readonly reason: string };

/** `GET /api/v1/forges/<trackerId>/tickets/<ticketId>/artifacts`. */
export interface GaiaTicketArtifactsDocument {
  readonly ticketArtifactsVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts;
  readonly ticketId:               string;
  readonly storageAdapterId:       string;
  /** Where a person finds the ticket's stored files; `null` offers no "Open the ticket's folder". */
  readonly folder:                 string | null;
  readonly listing:
    | { readonly verdict: 'listed'; readonly artifacts: readonly BoardTicketArtifactDocument[] }
    | { readonly verdict: 'held'; readonly record: BoardHeldTicketRecordDocument };
}

export type BoardStorageReachabilityDocument = { readonly verdict: 'reachable' } | { readonly verdict: 'unreachable'; readonly reason: string };

export interface BoardInstalledStorageDocument {
  readonly adapterId:    string;
  readonly adapterName:  string;
  readonly description:  string;
  readonly reachability: BoardStorageReachabilityDocument;
}

/** `GET /api/v1/forges/<trackerId>/artifact-storages`: what "Stored in" offers, and the applied version's choice, `null` before an Apply. */
export interface GaiaArtifactStoragesDocument {
  readonly ticketArtifactsVersion: typeof PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts;
  readonly storages:               readonly BoardInstalledStorageDocument[];
  readonly boardChoice:            { readonly adapterId: string } | null;
}
