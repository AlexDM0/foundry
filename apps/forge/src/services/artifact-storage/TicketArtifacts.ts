/**
 * Forge's side of the storage port, and the only caller of a storage: the version as the SHA-256 of the bytes, which version is current by
 * the ticket's record, content and a record checked on every read and answered as verdicts, and the writes a change queued, checked again.
 */
import { TicketRecordIngestion } from '../../adapters/ticket-record/TicketRecordIngestion.ts';
import { TicketRecordWriter }    from '../../adapters/ticket-record/TicketRecordWriter.ts';
import type {
  ArtifactReading,
  ArtifactStepStandingKind,
  ArtifactWritesOutcome,
  FileForRun,
  FilesForRunReading,
  FilesForRunRequest,
  InstalledStorageReading,
  QueuedArtifactWrites,
  StorageAdapterId,
  TicketHeldReading,
  TicketRecordFileName
} from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type {
  ArtifactVersion,
  ArtifactVersionEntry,
  TicketNumber,
  TicketRecordEntry,
  TicketRecordReading
} from '../../domain/tracker-model/@types/TicketRecord.ts';
import { RecordedCommitUtil }         from '../../domain/tracker-model/utils/RecordedCommitUtil.ts';
import { ArtifactVersionUtil }        from '../../shared/utils/ArtifactVersionUtil.ts';
import type { TicketArtifactStorage } from './TicketArtifactStorage.ts';

/** The largest file forge stores from a hand-over: 64 MiB. */
export const LARGEST_STORED_FILE_BYTES = 67_108_864;

export interface TicketArtifactsOptions {
  /** Every installed storage, built for this tracker. */
  storages:          readonly TicketArtifactStorage[];
  /** The storage a ticket's pipeline version selects, which may name one that is not installed. */
  storageIdOfTicket: (ticketNumber: TicketNumber) => StorageAdapterId;
}

/** What the tracker's write supplies: the standing the Board judged by, and the hold's own write, done between the records and the removals. */
export interface ArtifactWritesOfAHold {
  standingOfFile:     (ticketNumber: TicketNumber, fileName: string) => ArtifactStepStandingKind;
  commitHold:         () => void | Promise<void>;
  /**
   * Called before a record that names a commit, or cannot be read, is removed, so the refs that keep its commits go first and no ref
   * outlives its record; absent, a removal keeps no ref in step.
   */
  dropKeptCommitsOf?: (ticketNumber: TicketNumber) => KeptCommitsDrop;
}

export type KeptCommitsDrop = 'dropped' | 'not-dropped';

export interface TicketArtifacts {
  readTicketRecord(ticketNumber: TicketNumber): Promise<TicketRecordReading>;
  /** The file at a version; without one, at the current version the record names. */
  readArtifact(request: { ticketNumber: TicketNumber; fileName: string; version?: ArtifactVersion }): Promise<ArtifactReading>;
  /** The one call that serves a run the ticket's files. */
  readFilesForRun(request: FilesForRunRequest): Promise<FilesForRunReading>;
  /** Where a person finds the ticket's stored files, or null for no button. */
  locationOf(ticketNumber: TicketNumber): string | null;
  installedStorages(): Promise<readonly InstalledStorageReading[]>;
  /** Content first, then each ticket's record whole, then the hold's own write, then the removals; nothing is written once a check fails. */
  performArtifactWrites(queue: QueuedArtifactWrites, hold: ArtifactWritesOfAHold): Promise<ArtifactWritesOutcome>;
}

type CurrentFileState = { kind: 'current'; entry: ArtifactVersionEntry } | { kind: 'withdrawn'; lastVersion: ArtifactVersion };

type Unreachable = { verdict: 'unreachable'; reason: string };

const WILDCARD = '*';

const TICKET_RECORD_FILE_NAME: TicketRecordFileName = 'meta.json';

/** The last of each file's version and withdrawal entries: what the record holds as current. */
function currentFileStatesOf(entries: readonly TicketRecordEntry[]): Map<string, CurrentFileState> {
  const states = new Map<string, CurrentFileState>();
  for (const entry of entries) {
    if (entry.entry === 'artifact-version') states.set(entry.fileName, { kind: 'current', entry });
    if (entry.entry !== 'artifact-withdrawn') continue;
    const lastState = states.get(entry.fileName);
    if (lastState?.kind === 'current') states.set(entry.fileName, { kind: 'withdrawn', lastVersion: lastState.entry.version });
  }
  return states;
}

/** Two names that differ only in letter case are one name, since a file system that ignores case would keep them as one. */
function namePatternOf(name: string): RegExp {
  const pattern = name.split(WILDCARD).map((part) => RegExp.escape(part)).join('.*');
  return new RegExp(`^${pattern}$`, 'iu');
}

function storageNotInstalled(adapterId: StorageAdapterId): Unreachable {
  return { verdict: 'unreachable', reason: `the storage "${adapterId}" is not installed on this machine` };
}

/** A record read whole that names no commit has no kept ref; one absent or unreachable is no record to remove, and one not read may name any. */
async function dropKeptCommitsBeforeRemoval(storage: TicketArtifactStorage, ticketNumber: TicketNumber, hold: ArtifactWritesOfAHold): Promise<KeptCommitsDrop> {
  if (hold.dropKeptCommitsOf === undefined) return 'dropped';
  const stored = await storage.readStoredTicketRecord(ticketNumber);
  if (stored.verdict !== 'read') return 'dropped';
  const reading = new TicketRecordIngestion(stored.content, ticketNumber).read();
  if (reading.verdict === 'read' && RecordedCommitUtil.commitsNamedBy(reading.record.entries).length === 0) return 'dropped';
  return hold.dropKeptCommitsOf(ticketNumber);
}

export function createTicketArtifacts(options: TicketArtifactsOptions): TicketArtifacts {
  const storageOf = (ticketNumber: TicketNumber): TicketArtifactStorage | Unreachable => {
    const adapterId = options.storageIdOfTicket(ticketNumber);
    return options.storages.find((storage) => storage.adapterId === adapterId) ?? storageNotInstalled(adapterId);
  };

  async function readTicketRecord(ticketNumber: TicketNumber): Promise<TicketRecordReading> {
    const storage = storageOf(ticketNumber);
    if ('verdict' in storage) return storage;
    const stored = await storage.readStoredTicketRecord(ticketNumber);
    if (stored.verdict !== 'read') return stored;
    return new TicketRecordIngestion(stored.content, ticketNumber).read();
  }

  /** The stored bytes of a version the record names, checked against it: a mismatch or a missing version is damage, never a new version. */
  async function checkedVersion(storage: TicketArtifactStorage, ticketNumber: TicketNumber, fileName: string, version: ArtifactVersion): Promise<ArtifactReading> {
    const stored = await storage.readArtifactVersion({ ticketNumber, fileName, version });
    if (stored.verdict === 'unreachable') return stored;
    if (stored.verdict === 'absent') return { verdict: 'damaged', problem: { code: 'no-content-under-the-version', version } };
    if (ArtifactVersionUtil.versionOf(stored.content) !== version) return { verdict: 'damaged', problem: { code: 'content-differs-from-version', version } };
    return {
      verdict: 'read', fileName, version, content: stored.content
    };
  }

  async function readArtifact(request: { ticketNumber: TicketNumber; fileName: string; version?: ArtifactVersion }): Promise<ArtifactReading> {
    const { ticketNumber, fileName, version } = request;
    const storage = storageOf(ticketNumber);
    if ('verdict' in storage) return storage;
    const recordReading = await readTicketRecord(ticketNumber);
    if (recordReading.verdict !== 'read') return recordReading.verdict === 'unreachable' ? recordReading : { verdict: 'record-unusable', reading: recordReading };
    const { entries } = recordReading.record;
    if (version !== undefined) {
      const versionIsRecorded = entries.some((entry) => entry.entry === 'artifact-version' && entry.fileName === fileName && entry.version === version);
      return versionIsRecorded ? checkedVersion(storage, ticketNumber, fileName, version) : { verdict: 'not-delivered' };
    }
    const state = currentFileStatesOf(entries).get(fileName);
    if (state === undefined) return { verdict: 'not-delivered' };
    if (state.kind === 'withdrawn') return { verdict: 'withdrawn', lastVersion: state.lastVersion };
    return checkedVersion(storage, ticketNumber, fileName, state.entry.version);
  }

  async function readFilesForRun(request: FilesForRunRequest): Promise<FilesForRunReading> {
    const held = (heldBy: TicketHeldReading): FilesForRunReading => ({
      files: [], unmatched: [], damaged: [], heldBy
    });
    const storage = storageOf(request.ticketNumber);
    if ('verdict' in storage) return held(storage);
    const storedRecord = await storage.readStoredTicketRecord(request.ticketNumber);
    if (storedRecord.verdict === 'unreachable') return held(storedRecord);
    const recordReading = storedRecord.verdict === 'absent' ? storedRecord : new TicketRecordIngestion(storedRecord.content, request.ticketNumber).read();
    if (recordReading.verdict !== 'read') return held({ verdict: 'record-unusable', reading: recordReading });

    const currentEntries = [...currentFileStatesOf(recordReading.record.entries).values()]
      .flatMap((state) => (state.kind === 'current' ? [state.entry] : []))
      .sort((a, b) => a.fileName.localeCompare(b.fileName));
    const matchedEntries = new Set<ArtifactVersionEntry>();
    const unmatched: string[] = [];
    for (const name of request.namedFiles) {
      const pattern = namePatternOf(name);
      const matches = currentEntries.filter((entry) => pattern.test(entry.fileName));
      if (matches.length === 0) unmatched.push(name);
      for (const match of matches) matchedEntries.add(match);
    }

    const files: FileForRun[] = [];
    const damaged: string[] = [];
    // The record as read at this call, seal included: every entry written before it, and no earlier state, since the record has no version.
    if (request.keptByForge?.includes(TICKET_RECORD_FILE_NAME) === true && storedRecord.verdict === 'read') files.push({
      fileName: TICKET_RECORD_FILE_NAME, version: null, content: storedRecord.content, keptByForge: true
    });
    for (const entry of currentEntries.filter((current) => matchedEntries.has(current))) {
      const reading = await checkedVersion(storage, request.ticketNumber, entry.fileName, entry.version);
      if (reading.verdict === 'unreachable') return held(reading);
      if (reading.verdict === 'read') files.push({
        fileName: entry.fileName, version: entry.version, content: reading.content, keptByForge: entry.deliveredBy.kind === 'kept-by-forge'
      });
      else damaged.push(entry.fileName);
    }
    return {
      files, unmatched, damaged, heldBy: null
    };
  }

  async function installedStorages(): Promise<readonly InstalledStorageReading[]> {
    return Promise.all(options.storages.map(async (storage) => ({
      adapterId:    storage.adapterId,
      adapterName:  storage.adapterName,
      description:  storage.description,
      reachability: await storage.reachability(),
    })));
  }

  /**
   * What `performArtifactWrites` judges before it writes anything: every storage there, every version small enough and named by the hash of
   * its bytes, since a stored version is never rewritten, and every file at its step.
   */
  function firstRefusalOf(queue: QueuedArtifactWrites, hold: ArtifactWritesOfAHold): ArtifactWritesOutcome | null {
    for (const ticket of queue.tickets) {
      const storage = storageOf(ticket.ticketNumber);
      if ('verdict' in storage) return { ...storage, ticketNumber: ticket.ticketNumber };
      const oversized = ticket.versions.find((version) => version.content.byteLength > LARGEST_STORED_FILE_BYTES);
      if (oversized !== undefined) return {
        verdict: 'too-large', ticketNumber: ticket.ticketNumber, fileName: oversized.fileName, byteCount: oversized.content.byteLength
      };
      const misnamed = ticket.versions.find((version) => ArtifactVersionUtil.versionOf(version.content) !== version.version);
      if (misnamed !== undefined) return {
        verdict: 'version-differs-from-content', ticketNumber: ticket.ticketNumber, fileName: misnamed.fileName, version: misnamed.version
      };
      const changedFileNames = [
        ...ticket.versions.map((version) => version.fileName),
        ...ticket.entries.flatMap((entry) => (entry.entry === 'artifact-version' || entry.entry === 'artifact-withdrawn' ? [entry.fileName] : [])),
      ];
      const fileNotAtItsStep = changedFileNames.find((fileName) => hold.standingOfFile(ticket.ticketNumber, fileName) !== 'at-its-step');
      if (fileNotAtItsStep !== undefined) return { verdict: 'not-at-its-step', ticketNumber: ticket.ticketNumber, fileName: fileNotAtItsStep };
    }
    return null;
  }

  async function performArtifactWrites(queue: QueuedArtifactWrites, hold: ArtifactWritesOfAHold): Promise<ArtifactWritesOutcome> {
    const refusal = firstRefusalOf(queue, hold);
    if (refusal !== null) return refusal;

    const earlierEntriesByTicket = new Map<TicketNumber, readonly TicketRecordEntry[]>();
    for (const ticket of queue.tickets.filter((queued) => !queued.startsRecord)) {
      const recordReading = await readTicketRecord(ticket.ticketNumber);
      if (recordReading.verdict === 'unreachable') return { ...recordReading, ticketNumber: ticket.ticketNumber };
      // Filing writes every ticket's record, so a ticket with none had it removed outside forge: damage, never a fresh record.
      if (recordReading.verdict !== 'read') return { verdict: 'record-unusable', ticketNumber: ticket.ticketNumber, reading: recordReading };
      earlierEntriesByTicket.set(ticket.ticketNumber, recordReading.record.entries);
    }

    for (const ticket of queue.tickets) {
      const storage = storageOf(ticket.ticketNumber) as TicketArtifactStorage;
      // A record no ticket state names is a crash's leftover: filing takes its number again and starts the record afresh.
      if (ticket.startsRecord) await dropKeptCommitsBeforeRemoval(storage, ticket.ticketNumber, hold);
      const removal = ticket.startsRecord ? await storage.removeTicket(ticket.ticketNumber) : { verdict: 'written' as const };
      if (removal.verdict === 'unreachable') return { ...removal, ticketNumber: ticket.ticketNumber };
      for (const version of ticket.versions) {
        const written = await storage.writeArtifactVersion({ ticketNumber: ticket.ticketNumber, ...version });
        if (written.verdict === 'unreachable') return { ...written, ticketNumber: ticket.ticketNumber };
      }
    }
    for (const ticket of queue.tickets) {
      const storage = storageOf(ticket.ticketNumber) as TicketArtifactStorage;
      const entries = [...(earlierEntriesByTicket.get(ticket.ticketNumber) ?? []), ...ticket.entries];
      const written = await storage.writeTicketRecord({ ticketNumber: ticket.ticketNumber, content: TicketRecordWriter.contentsOf(ticket.ticketNumber, entries) });
      if (written.verdict === 'unreachable') return { ...written, ticketNumber: ticket.ticketNumber };
    }

    await hold.commitHold();
    for (const ticketNumber of queue.removedTickets) {
      const storage = storageOf(ticketNumber);
      // A removal that fails after the hold leaves a record no ticket state names, which the next filing of that number or `clear` removes.
      if ('verdict' in storage) continue;
      // A record whose refs could not be dropped stays as such a leftover, so the next filing of its number drops them before it goes.
      if (await dropKeptCommitsBeforeRemoval(storage, ticketNumber, hold) === 'not-dropped') continue;
      await storage.removeTicket(ticketNumber);
    }
    return { verdict: 'written' };
  }

  return {
    readTicketRecord,
    readArtifact,
    readFilesForRun,
    locationOf: (ticketNumber) => {
      const storage = storageOf(ticketNumber);
      return 'verdict' in storage ? null : storage.storedLocationOf(ticketNumber);
    },
    installedStorages,
    performArtifactWrites,
  };
}
