/**
 * The store port, the forge's only way to its stored board: a command face, a transaction face and a lock-free read side. A write reads
 * the open tickets' records before the Board opens and writes what it queued for their storage first. A write that throws writes nothing:
 * a `BoardRefusal` leaves as `OperationRefusal('refused', board-refusal)`, a lock, tracker, storage or journal failure as `unrepaired`.
 */
import type { DocumentTextReading } from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { GateProfilesReading } from '../../domain/tracker-model/@types/GateProfile.ts';
import type {
  BoardSettingsFileReading,
  PipelineDraftReading,
  PipelineVersionReading,
  PipelineVersionsReading
} from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { AppliedPipelineReading } from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { TicketRecordReading }    from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { TrackerProgress }        from '../../domain/tracker-model/@types/TrackerProgress.ts';
import type { Board }                  from '../../domain/tracker-model/Board.ts';
import type { ControlCommand }         from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }         from '../../shared/@types/ControlContext.ts';
import type { TicketArtifacts }        from '../artifact-storage/TicketArtifacts.ts';
import type { ControlResultOf }        from '../control/ControlService.ts';
import type {
  BoardContents,
  LogRecordsReading,
  NewTracker,
  RecordReference,
  StoredBoardReading,
  TicketListing,
  TrackerCreation,
  UnfinishedWriteReading,
  UnreadableRecords
} from '../tracker/@types/BoardRecords.ts';
import type { BoardTransaction } from '../tracker/BoardTransaction.ts';

export interface BoardStore {
  readonly commands:     StoreCommandFace;
  readonly transactions: StoreTransactionFace;
  readonly reads:        StoreReadFace;
  /** Creates the board's records; an existing board is never replaced. */
  initialise(newTracker: NewTracker): Promise<TrackerCreation>;
}

export interface CommandRequest<Command extends ControlCommand> {
  command: Command;
  /** Already resolved by the caller; the Board stamps and logs with it. */
  at:      string;
  context: ControlContext;
}

export interface CommandWritten<Result> {
  /** `nothing-to-do` when the applier answered `changed: false`. */
  outcome:           'done' | 'nothing-to-do';
  result:            Result;
  /** The board as this write left it; only the caller holds it. */
  board:             Board;
  unreadableRecords: UnreadableRecords;
}

/** The face of the CLI and the command endpoint: one command, applied in one exclusive write, or refused writing nothing. */
export interface StoreCommandFace {
  apply<Command extends ControlCommand>(request: CommandRequest<Command>): Promise<CommandWritten<ControlResultOf<Command['kind']>>>;
}

export interface TransactionRequest<Result> {
  at:     string;
  mutate: (transaction: BoardTransaction) => Result | Promise<Result>;
}

export interface TransactionWritten<Result> {
  result:            Result;
  board:             Board;
  unreadableRecords: UnreadableRecords;
}

/**
 * Hephaestus's face: everything `mutate` changes is written together after it returns, or nothing when it throws. The write is
 * exclusive for as long as `mutate` runs, an `await` and a git call inside it included; a remote adapter cannot offer that.
 */
export interface StoreTransactionFace {
  transact<Result>(request: TransactionRequest<Result>): Promise<TransactionWritten<Result>>;
}

/** Lock-free reads, shared by both faces: a read may see a write that is half done, and never waits for one. */
export interface StoreReadFace {
  readBoard():           StoredBoardReading;
  /** Unrepaired `unreadable-tracker` when the board cannot be read. */
  requireBoard():        BoardContents;
  /** The progress record alone; the log is not read, so a broken log does not stop it. */
  requireProgress():     TrackerProgress;
  /** The pipeline the board runs, the applied version with the board settings, as the store judges it: what every write's Board reads. */
  readAppliedPipeline(): AppliedPipelineReading;
  /**
   * The pipeline as stored, for display: an older board's `pipeline.json`, else the applied version's file; `null` when none is stored or it
   * cannot be read as text.
   */
  storedPipelineText():  string | null;
  /** Every readable applied version, lowest number first; an older file or a damaged applied version makes the pipeline unreadable. */
  readPipelineVersions(): PipelineVersionsReading;
  /** One version by its number, the applied one or an earlier one a ticket names. */
  readPipelineVersion(versionNumber: number): PipelineVersionReading;
  readPipelineDraft():   PipelineDraftReading;
  readBoardSettings():   BoardSettingsFileReading;
  readGateProfiles():    GateProfilesReading;
  readLogRecords():      LogRecordsReading;
  listTickets():         TicketListing;
  readUnfinishedWrite(): UnfinishedWriteReading;
  /**
   * The identity of the stored progress record, log and gate profile runs: equal strings mean none of the three changed. A change to a
   * ticket body, an epic or a draft alone does not change it.
   */
  revision():            string;
  /** Where a record is kept, for a report or a refusal to name; never for reading or writing it. */
  locationOf(record: RecordReference): string;
  /** The tickets' files through the storage port, each ticket in the storage its pipeline version names; reads only, never a write. */
  ticketArtifacts():     TicketArtifacts;
  /**
   * The open tickets' records as this store's newest write left them, for a Board that only reads: a waiver among them. Empty before the
   * store's first write; reading a record needs the storage, which a read without the lock does not wait on.
   */
  ticketRecordsAsLastWritten(): ReadonlyMap<string, TicketRecordReading>;
  /** The texts of the open tickets' documents as this store's newest write held them, for that Board that only reads; empty before it. */
  documentTextsAsLastWritten(): readonly DocumentTextReading[];
}
