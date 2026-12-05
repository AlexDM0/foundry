/** A ticket's artifacts as forge's side of the storage port answers them: by ticket number, file name and version, never by a path. */
import type {
  ArtifactVersion,
  TicketNumber,
  TicketRecordEntry,
  TicketRecordReading
} from './TicketRecord.ts';

/** The id of a storage, `files`, as the pipeline's `ticketArtifactStorage.adapterId` holds it. */
export type StorageAdapterId = string;

export type StorageReachability = { verdict: 'reachable' } | { verdict: 'unreachable'; reason: string };

/** What "Stored in" offers: an installed storage with its reachability. */
export interface InstalledStorageReading {
  adapterId:    StorageAdapterId;
  adapterName:  string;
  description:  string;
  reachability: StorageReachability;
}

/** Where a file stands against the step that makes it; only a file at its step may change. */
export type ArtifactStepStandingKind = 'before-its-step' | 'at-its-step' | 'past-its-step';

export type ArtifactContentProblem =
  | { code: 'no-content-under-the-version'; version: ArtifactVersion }
  | { code: 'content-differs-from-version'; version: ArtifactVersion };

export type UnusableTicketRecordReading = Exclude<TicketRecordReading, { verdict: 'read' }>;

export type ArtifactReading =
  | { verdict: 'read'; fileName: string; version: ArtifactVersion; content: Uint8Array }
  | { verdict: 'not-delivered' }
  | { verdict: 'withdrawn'; lastVersion: ArtifactVersion }
  | { verdict: 'damaged'; problem: ArtifactContentProblem }
  | { verdict: 'unreachable'; reason: string }
  | { verdict: 'record-unusable'; reading: UnusableTicketRecordReading };

/** The ticket's record, the one file forge keeps that no step delivers and no version names. */
export type TicketRecordFileName = 'meta.json';

export interface FilesForRunRequest {
  ticketNumber: TicketNumber;
  /** The run's Context or Reads names of delivered and stored files; `*` stands for any run of characters and never matches the record. */
  namedFiles:   readonly string[];
  /** The run's Context or Reads entries kept by forge that are no stored file: the record is served only when named here. */
  keptByForge?: readonly TicketRecordFileName[];
}

export interface FileForRun {
  fileName:    string;
  version:     ArtifactVersion | null;
  content:     Uint8Array;
  keptByForge: boolean;
}

export type TicketHeldReading = Extract<ArtifactReading, { verdict: 'record-unusable' | 'unreachable' }>;

export interface FilesForRunReading {
  /** Every current file a name matches, each once, at its current version, its content checked. */
  files:     readonly FileForRun[];
  /** Names that match no current file: a step that was off, a file not delivered or withdrawn. */
  unmatched: readonly string[];
  /** Current files whose stored content does not hash to their version: not handed, named to the run, which still starts. */
  damaged:   readonly string[];
  /** An unusable record or a storage not installed or unreachable: the ticket is held and the run does not start. */
  heldBy:    TicketHeldReading | null;
}

/** One version a change stores, its bytes already hashed into `version`. */
export interface QueuedArtifactVersion {
  fileName: string;
  version:  ArtifactVersion;
  content:  Uint8Array;
}

export interface QueuedTicketArtifactWrites {
  ticketNumber: TicketNumber;
  /** Filing: a record that no ticket state names is a crash's leftover, removed before the new record is written in its place. */
  startsRecord: boolean;
  versions:     readonly QueuedArtifactVersion[];
  /** Appended, in this order, to the record as it stands. */
  entries:      readonly TicketRecordEntry[];
}

/** What a change queued, per ticket, in the order it is written. */
export interface QueuedArtifactWrites {
  tickets:        readonly QueuedTicketArtifactWrites[];
  /** Removed after the hold's own write. */
  removedTickets: readonly TicketNumber[];
}

export type ArtifactWritesOutcome =
  | { verdict: 'written' }
  | { verdict: 'too-large'; ticketNumber: TicketNumber; fileName: string; byteCount: number }
  | { verdict: 'version-differs-from-content'; ticketNumber: TicketNumber; fileName: string; version: ArtifactVersion }
  | { verdict: 'not-at-its-step'; ticketNumber: TicketNumber; fileName: string }
  | { verdict: 'record-unusable'; ticketNumber: TicketNumber; reading: UnusableTicketRecordReading }
  | { verdict: 'unreachable'; ticketNumber: TicketNumber; reason: string };
