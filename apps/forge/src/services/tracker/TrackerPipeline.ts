/**
 * Every mutating command, inside the lock: read the tracker into a Board with the open tickets' records and document texts, mutate, write
 * the queued artifacts through the storage port, then the board's records in `docs/cli.md`'s order through the fenced hold journal,
 * skipping every file whose bytes are unchanged, so progress is never behind the tickets and an Apply closes its record last.
 */
import { ArtifactSessionWriter }                                                                   from '../../adapters/artifact-sessions/ArtifactSessionWriter.ts';
import { createDraftFileWriter }                                                                   from '../../adapters/drafts/DraftFileWriter.ts';
import { createEpicFileWriter }                                                                    from '../../adapters/epics/EpicFileWriter.ts';
import type { JournaledFile }                                                                      from '../../adapters/hold-journal/HoldJournalIngestion.ts';
import { createLogFileWriter }                                                                     from '../../adapters/log/LogFileWriter.ts';
import { createLogRecordCollector }                                                                from '../../adapters/log/LogRecordCollector.ts';
import { BoardSettingsFileWriter }                                                                 from '../../adapters/pipeline/BoardSettingsFileWriter.ts';
import { ConstitutionSourcesFile }                                                                 from '../../adapters/pipeline/ConstitutionSourcesFile.ts';
import { GateProfilesFile }                                                                        from '../../adapters/pipeline/GateProfilesFile.ts';
import { PipelineDraftFileWriter }                                                                 from '../../adapters/pipeline/PipelineDraftFileWriter.ts';
import { PipelineSetupFile }                                                                       from '../../adapters/pipeline/PipelineSetupFile.ts';
import { PipelineVersionFileWriter }                                                               from '../../adapters/pipeline/PipelineVersionFileWriter.ts';
import { createProgressFileWriter }                                                                from '../../adapters/progress/ProgressFileWriter.ts';
import { TicketStateFile }                                                                         from '../../adapters/ticket-states/TicketStateFile.ts';
import type { PipelineRecordWrites }                                                               from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { UnreadablePipelineRecordReading }                                                    from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { ArtifactWritesOutcome }                                                              from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type { TicketRecordReading }                                                                from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { Board }                                                                              from '../../domain/tracker-model/Board.ts';
import { refusalIsBoardRefusal }                                                                   from '../../domain/tracker-model/BoardRefusal.ts';
import { createLogger }                                                                            from '../../domain/tracker-model/Logger.ts';
import { DEFAULT_TICKET_ARTIFACT_STORAGE_ID }                                                      from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { SETTLED_TICKET_STATUSES }                                                                 from '../../domain/tracker-model/constants/Statuses.ts';
import { AppliedPipelineUtil }                                                                     from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { OperationRefusal }                                                                        from '../../shared/OperationRefusal.ts';
import { installedArtifactStoragesFor, type InstalledTicketArtifactStorages }                      from '../artifact-storage/InstalledArtifactStorages.ts';
import { ReadCopyFolders }                                                                         from '../artifact-storage/ReadCopyFolders.ts';
import { createTicketArtifacts, type TicketArtifacts }                                             from '../artifact-storage/TicketArtifacts.ts';
import { type CommitRefProblem, createTicketCommitRefs }                                           from '../artifact-storage/TicketCommitRefs.ts';
import type { BoardContents, UnreadableRecords }                                                   from './@types/BoardRecords.ts';
import { artifactSessionFilePathOf, everyArtifactSessionFilePathIn }                               from './ArtifactSessionStore.ts';
import { boardOfContents }                                                                         from './BoardOfContents.ts';
import type { BoardTransaction }                                                                   from './BoardTransaction.ts';
import { holdDocumentTextsOf }                                                                     from './DocumentTextReads.ts';
import { draftFilePathOf }                                                                         from './DraftStore.ts';
import { epicFilePathOf, everyEpicFilePathIn }                                                     from './EpicStore.ts';
import type { LockTaker }                                                                          from './GenerationLock.ts';
import { commitHold }                                                                              from './HoldJournal.ts';
import { createLocalRecordAllocation, type LocalRecordAllocation }                                 from './LocalRecordAllocation.ts';
import { localStoreLayoutOf }                                                                      from './LocalStoreLayout.ts';
import { everyPipelineVersionFilePathIn, highestStoredVersionNumberOf, pipelineVersionFilePathOf } from './PipelineRecordStore.ts';
import { projectLocationOf }                                                                       from './ProjectLocation.ts';
import { everyTicketStateFilePathIn }                                                              from './TicketStore.ts';
import { withLock }                                                                                from './TrackerLock.ts';
import { requireLocalTracker }                                                                     from './TrackerReader.ts';
import type { Workspace }                                                                          from './Workspace.ts';

export interface TrackerWriteRequest<MutationResult> {
  workspace:         Workspace;
  /** Already resolved by the caller; the Board stamps and logs with it. */
  at:                string;
  /** The caller's clock, for the lock's records. */
  now:               () => Date;
  mutate:            (change: BoardTransaction) => MutationResult | Promise<MutationResult>;
  /** Called after each file the hold writes; the step a spec interrupts to cut the hold short. */
  afterFileWritten?: (filePath: string) => void;
  /** This process as the lock's taker, and how it judges a holder it finds. */
  lockTaker:         LockTaker;
  /** The storages of the tickets' files, built for this tracker; absent builds every installed one. */
  artifactStorages?: InstalledTicketArtifactStorages;
}

export interface TrackerWritten<MutationResult> {
  result:            MutationResult;
  /** The Board just written; only this invocation holds it, so reading it after the lock is released reads what was written. */
  board:             Board;
  /** The records the read skipped, for the caller to report. */
  unreadableRecords: UnreadableRecords;
  /** Recorded commits whose ref was not made, and refs not dropped: the write stands, and the caller logs each for the next sweep. */
  commitRefProblems: readonly CommitRefProblem[];
}

interface OpenBoard {
  contents:           BoardContents;
  logRecordCollector: ReturnType<typeof createLogRecordCollector>;
  board:              Board;
}

function openBoard(contents: BoardContents, ticketRecordReadings: ReadonlyMap<string, TicketRecordReading>): OpenBoard {
  const logRecordCollector = createLogRecordCollector(contents.storedLog);
  const board              = boardOfContents(contents, createLogger(logRecordCollector.collect), ticketRecordReadings);
  return { contents, logRecordCollector, board };
}

function unreadableRecordsOf(contents: BoardContents): UnreadableRecords {
  return {
    tickets:          contents.listing.unreadable,
    epics:            contents.epicListing.unreadable,
    drafts:           contents.draftListing.unreadable,
    artifactSessions: contents.artifactSessionListing.unreadable,
  };
}

/** What the Board's moves of the versioned record write: a version, the draft, the board settings. */
function movesPipelineRecordWritesOf(board: Board): PipelineRecordWrites {
  return board.pipelineRecordWrites();
}

/** The pipeline the board runs when the board cannot use it, older or malformed, naming the file judged; `null` when it was read or is absent. */
function unreadablePipelineOf(contents: BoardContents): UnreadablePipelineRecordReading | null {
  const reading = AppliedPipelineUtil.readingOf(contents.pipelineRecords);
  return reading.verdict === 'older' || reading.verdict === 'malformed' ? reading : null;
}

/**
 * The move numbers a version one above the applied one, so its file is new and no version file is rewritten; over an unreadable pipeline
 * the store numbers it, since only the store sees the names of the files it removes.
 */
export function pipelineRecordFilesOf(workspace: Workspace, writes: PipelineRecordWrites): JournaledFile[] {
  const layout = localStoreLayoutOf(workspace);
  const files: JournaledFile[] = [];
  const removedFilePaths = writes.removesUnreadablePipeline ? [layout.pipelineRecordPath, ...everyPipelineVersionFilePathIn(workspace)] : [];
  files.push(...removedFilePaths.map((filePath): JournaledFile => ({ kind: 'removed', filePath })));
  if (writes.appliedVersion !== null) {
    // Numbered above every removed file's name, so a number is never given to a second definition.
    const appliedVersion = writes.removesUnreadablePipeline ? { ...writes.appliedVersion, versionNumber: highestStoredVersionNumberOf(workspace) + 1 } : writes.appliedVersion;
    const filePath = pipelineVersionFilePathOf(workspace, appliedVersion.versionNumber);
    files.push({ kind: 'written', filePath, contents: PipelineVersionFileWriter.contentsOf(appliedVersion) });
  }
  if (writes.draft.write === 'written') files.push({ kind: 'written', filePath: layout.pipelineDraftRecordPath, contents: PipelineDraftFileWriter.contentsOf(writes.draft.draft) });
  if (writes.draft.write === 'removed') files.push({ kind: 'removed', filePath: layout.pipelineDraftRecordPath });
  if (writes.boardSettings !== null) files.push({ kind: 'written', filePath: layout.boardSettingsRecordPath, contents: BoardSettingsFileWriter.contentsOf(writes.boardSettings) });
  return files;
}

interface PlannedHold {
  files:              JournaledFile[];
  deletedTicketCount: number;
}

/**
 * Every file the hold writes, in the order it writes them: a log line never describes an unstored change, so the log follows every file
 * but the setup record, which goes last so an Apply's close follows everything it stored.
 */
function plannedHoldOf(
  workspace: Workspace, openedBoard: OpenBoard, records: LocalRecordAllocation, deletesEveryTicketFile: boolean,
  movesPipelineRecordWrites: Readonly<PipelineRecordWrites>,
): PlannedHold {
  const { contents, logRecordCollector, board } = openedBoard;
  const written = (filePath: string, fileContents: string): JournaledFile => ({ kind: 'written', filePath, contents: fileContents });
  const removed = (filePath: string): JournaledFile => ({ kind: 'removed', filePath });
  const layout  = localStoreLayoutOf(workspace);

  const files: JournaledFile[] = [written(layout.progressRecordPath, createProgressFileWriter(layout.progressRecordPath).contentsOf(contents.progress))];
  files.push(...pipelineRecordFilesOf(workspace, movesPipelineRecordWrites));
  const sourcesWrite = board.constitutionSourcesWrite();
  if (sourcesWrite.write === 'sources') files.push(written(layout.constitutionSourcesRecordPath, ConstitutionSourcesFile.contentsOf(sourcesWrite.sources)));
  for (const ticket of board.changedTickets()) files.push(written(records.storedTicketLocationOf(ticket.frontmatter.id), TicketStateFile.contentsOf(ticket)));
  const epicFileWriter = createEpicFileWriter();
  for (const epic of board.changedEpics()) {
    const location = epicFilePathOf(workspace, epic.frontmatter.key);
    files.push(written(location, epicFileWriter.contentsOf(epic, location)));
  }
  for (const epic of board.removedEpics()) files.push(removed(epicFilePathOf(workspace, epic.frontmatter.key)));
  for (const sessionRecord of board.changedArtifactSessionRecords()) {
    const recordPath = artifactSessionFilePathOf(workspace, sessionRecord.ticketNumber);
    if (contents.artifactSessionListing.unreadable.some((unreadable) => unreadable.key === sessionRecord.ticketNumber)) {
      throw new OperationRefusal('refused', { kind: 'unreadable-file-in-the-way', filePath: recordPath, record: 'artifact-session' });
    }
    files.push(written(recordPath, ArtifactSessionWriter.contentsOf(sessionRecord)));
  }
  const draftFileWriter = createDraftFileWriter((draftId) => draftFilePathOf(workspace, draftId));
  for (const draft of board.changedDrafts()) files.push(written(draftFilePathOf(workspace, draft.id), draftFileWriter.contentsOf(draft)));
  for (const draft of board.removedDrafts()) files.push(removed(draftFilePathOf(workspace, draft.id)));
  const profilesWrite = board.gateProfilesWrite();
  if (profilesWrite.write === 'profiles') files.push(written(layout.gateProfilesRecordPath, GateProfilesFile.contentsOf(profilesWrite.profiles)));
  const deletedTicketFilePaths = deletesEveryTicketFile ? everyTicketStateFilePathIn(workspace) : [];
  files.push(...deletedTicketFilePaths.map(removed));
  if (deletesEveryTicketFile) {
    files.push(
      ...everyEpicFilePathIn(workspace).map(removed),
      ...everyArtifactSessionFilePathIn(workspace).map(removed),
    );
  }

  const logRecordsToWrite = logRecordCollector.recordsToWrite();
  if (logRecordsToWrite !== null) files.push(written(layout.logRecordPath, createLogFileWriter(layout.logRecordPath).contentsOf(logRecordsToWrite)));
  const setupWrite = board.pipelineSetupWrite();
  if (setupWrite.write === 'record') files.push(written(layout.pipelineSetupRecordPath, PipelineSetupFile.contentsOf(setupWrite.setup)));
  if (setupWrite.write === 'removed') files.push(removed(layout.pipelineSetupRecordPath));
  return { files, deletedTicketCount: deletedTicketFilePaths.length };
}

/** The storage port over the tracker's installed storages, each ticket going to the storage the version it was filed under names. */
export function ticketArtifactsOfContents(storages: InstalledTicketArtifactStorages, contents: Readonly<BoardContents>): TicketArtifacts {
  const { versionsReading } = contents.pipelineRecords;
  const versions = versionsReading.verdict === 'readable' ? versionsReading.versions : [];
  return createTicketArtifacts({
    storages,
    storageIdOfTicket: (ticketNumber) => {
      const filedUnder = contents.listing.tickets.find((ticket) => ticket.frontmatter.id === ticketNumber)?.frontmatter.pipelineVersion ?? null;
      const version = filedUnder === null ? undefined : versions.find((candidate) => candidate.versionNumber === filedUnder);
      return version?.definition.ticketArtifactStorage.adapterId ?? DEFAULT_TICKET_ARTIFACT_STORAGE_ID;
    },
  });
}

/** Each record a change may judge, read before the Board opens: every ticket neither delivered nor abandoned. */
async function openTicketRecordReadingsOf(ticketArtifacts: TicketArtifacts, contents: Readonly<BoardContents>): Promise<ReadonlyMap<string, TicketRecordReading>> {
  const openTickets = contents.listing.tickets.filter((ticket) => !SETTLED_TICKET_STATUSES.includes(ticket.frontmatter.status));
  const readings = await Promise.all(openTickets.map(async (ticket) => [ticket.frontmatter.id, await ticketArtifacts.readTicketRecord(ticket.frontmatter.id)] as const));
  return new Map(readings);
}

/** Every ticket number the store holds a state of as the hold read it, an unreadable one among them: `clear --all` removes each one's files. */
function everyStoredTicketNumberOf(contents: Readonly<BoardContents>): string[] {
  const numbers = [...contents.listing.tickets.map((ticket) => ticket.frontmatter.id), ...contents.listing.unreadable.flatMap((unreadable) => unreadable.key ?? [])];
  return [...new Set(numbers)];
}

function refuseAnUnwrittenOutcome(outcome: ArtifactWritesOutcome): void {
  if (outcome.verdict === 'written') return;
  throw new OperationRefusal('unrepaired', {
    kind:     'ticket-artifacts-not-written',
    ticketId: outcome.ticketNumber,
    outcome:  outcome.verdict,
    fileName: 'fileName' in outcome ? outcome.fileName : null,
    reason:   'reason' in outcome ? outcome.reason : null,
  });
}

/** A Board refusal is one the caller can act on, wrapped with its detail for the command line to word; nothing has been written when it is thrown. */
async function mutateWrappingBoardRefusals<MutationResult>(
  mutate: (change: BoardTransaction) => MutationResult | Promise<MutationResult>,
  change: BoardTransaction,
): Promise<MutationResult> {
  try {
    return await mutate(change);
  } catch (error) {
    if (refusalIsBoardRefusal(error)) throw new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: error.detail });
    throw error;
  }
}

export function writeTracker<MutationResult>(request: TrackerWriteRequest<MutationResult>): Promise<TrackerWritten<MutationResult>> {
  const {
    workspace, at, now, mutate, afterFileWritten, lockTaker
  } = request;

  return withLock(workspace, async (hold) => {
    const { contents }        = requireLocalTracker(workspace);
    const ticketArtifacts     = ticketArtifactsOfContents(request.artifactStorages ?? installedArtifactStoragesFor(workspace), contents);
    const openedBoard         = openBoard(contents, await openTicketRecordReadingsOf(ticketArtifacts, contents));
    await holdDocumentTextsOf(openedBoard.board, ticketArtifacts);
    const unreadableRecords   = unreadableRecordsOf(contents);
    const records             = createLocalRecordAllocation(workspace, openedBoard.board, unreadableRecords);
    const storedTicketNumbers = everyStoredTicketNumberOf(contents);

    const deletionCallbacks: ((deletedTicketCount: number) => void)[] = [];
    const result = await mutateWrappingBoardRefusals(mutate, {
      at,
      board:                          openedBoard.board,
      workspace,
      records,
      unreadableRecords,
      unreadablePipeline:             unreadablePipelineOf(openedBoard.contents),
      storedLogEntryCount:            openedBoard.contents.storedLog.records.length,
      storedLogRecords:               openedBoard.contents.storedLog.records,
      deleteAllTicketFilesAfterwards: (onDeleted) => { deletionCallbacks.push(onDeleted); },
    });
    const deletesEveryTicket = deletionCallbacks.length > 0;
    const plannedHold = plannedHoldOf(workspace, openedBoard, records, deletesEveryTicket, movesPipelineRecordWritesOf(openedBoard.board));
    const queued = openedBoard.board.queuedArtifactWrites();
    const removedTickets = deletesEveryTicket ? storedTicketNumbers : queued.removedTickets;
    const commitRefs = createTicketCommitRefs({ repositoryDirectory: projectLocationOf(workspace.rootDirectory).repositoryRoot, trackerId: contents.progress.trackerId });
    const commitRefProblems: CommitRefProblem[] = [];
    const outcome = await ticketArtifacts.performArtifactWrites({ ...queued, removedTickets }, {
      standingOfFile:    (ticketNumber, fileName) => openedBoard.board.standingOfQueuedTicketFile(ticketNumber, fileName),
      commitHold:        () => { commitHold(workspace, plannedHold.files, hold, afterFileWritten); },
      dropKeptCommitsOf: (ticketNumber) => {
        const problem = commitRefs.dropKeptCommitsOf(ticketNumber);
        if (problem === null) return 'dropped';
        commitRefProblems.push(problem);
        return 'not-dropped';
      },
    });
    refuseAnUnwrittenOutcome(outcome);
    // After the hold: the entries are written before their commits' refs, and a branch is removed only after the keep was tried.
    commitRefProblems.push(...commitRefs.keepRecordedCommits(queued.tickets.filter((ticket) => !removedTickets.includes(ticket.ticketNumber))));
    for (const ticketNumber of removedTickets) ReadCopyFolders.removeReadCopiesOfTicket(workspace.trackerDirectory, ticketNumber);
    for (const onDeleted of deletionCallbacks) onDeleted(plannedHold.deletedTicketCount);
    return {
      result, board: openedBoard.board, unreadableRecords, commitRefProblems
    };
  }, now, lockTaker);
}
