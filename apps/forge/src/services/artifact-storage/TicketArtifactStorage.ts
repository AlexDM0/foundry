/**
 * The port of a storage of tickets' artifacts, with the ticket scope only: bytes by ticket, file name and version, and the ticket's record as
 * bytes. It holds no rule of the pipeline and never refuses for one; forge's side, `TicketArtifacts.ts`, is its only caller.
 */
import type { StorageAdapterId, StorageReachability } from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type { ArtifactVersion, TicketNumber }         from '../../domain/tracker-model/@types/TicketRecord.ts';

export interface ArtifactVersionAddress {
  ticketNumber: TicketNumber;
  fileName:     string;
  version:      ArtifactVersion;
}

export interface ArtifactVersionWrite extends ArtifactVersionAddress {
  content: Uint8Array;
}

export interface TicketRecordWrite {
  ticketNumber: TicketNumber;
  content:      Uint8Array;
}

export interface StoredArtifactFile {
  fileName: string;
  versions: readonly ArtifactVersion[];
}

export type StoredArtifactListing = { verdict: 'listed'; files: readonly StoredArtifactFile[] } | { verdict: 'unreachable'; reason: string };

export type StoredBytesReading = { verdict: 'read'; content: Uint8Array } | { verdict: 'absent' } | { verdict: 'unreachable'; reason: string };

export type StorageWriteOutcome = { verdict: 'written' } | { verdict: 'unreachable'; reason: string };

export interface TicketArtifactStorage {
  readonly adapterId:   StorageAdapterId;
  readonly adapterName: string;
  readonly description: string;

  reachability(): Promise<StorageReachability>;

  /** A version the storage already holds is left as it is, never rewritten; one that is not 64 lowercase hex digits is refused as unreachable. */
  writeArtifactVersion(request: ArtifactVersionWrite): Promise<StorageWriteOutcome>;
  /** Every file name of the ticket with every version held for it, in no order a caller may rely on; the record is never listed. */
  listArtifacts(ticketNumber: TicketNumber): Promise<StoredArtifactListing>;
  readArtifactVersion(request: ArtifactVersionAddress): Promise<StoredBytesReading>;

  readStoredTicketRecord(ticketNumber: TicketNumber): Promise<StoredBytesReading>;
  /** Replaces the record whole: a later read sees the old bytes or the new, never a mix. */
  writeTicketRecord(request: TicketRecordWrite): Promise<StorageWriteOutcome>;

  /** Afterwards the ticket reads as never written. */
  removeTicket(ticketNumber: TicketNumber): Promise<StorageWriteOutcome>;
  /** Where a person finds the ticket's stored files, for a report or a button to name; null when it has no place on this machine. */
  storedLocationOf(ticketNumber: TicketNumber): string | null;
}

/** What a storage is built with. */
export interface ArtifactStorageContext {
  /** The tracker's data folder, `<tracker folder>/<data folder>`. */
  trackerDataFolder: string;
}

/** A storage's identity as the pipeline selects it and "Stored in" shows it. */
export interface ArtifactStorageIdentity {
  adapterId:   StorageAdapterId;
  adapterName: string;
  description: string;
}
