/**
 * Every mutating command, inside the lock: read the tracker into a Board, mutate, write progress, pipeline, constitution sources, the tickets
 * each after the content its hash keeps, documents, epics, drafts, profile runs, log.jsonl and the setup record, so progress is never behind
 * the tickets and an Apply closes its record last; through the fenced hold journal, skipping every file whose bytes are unchanged.
 */
import { createDraftFileWriter }                                                                   from '../../adapters/drafts/DraftFileWriter.ts';
import { createEpicFileWriter }                                                                    from '../../adapters/epics/EpicFileWriter.ts';
import type { JournaledFile }                                                                      from '../../adapters/hold-journal/HoldJournalIngestion.ts';
import { createLogFileWriter }                                                                     from '../../adapters/log/LogFileWriter.ts';
import { createLogRecordCollector }                                                                from '../../adapters/log/LogRecordCollector.ts';
import { BoardSettingsFileWriter }                                                                 from '../../adapters/pipeline/BoardSettingsFileWriter.ts';
import { ConstitutionSourcesFile }                                                                 from '../../adapters/pipeline/ConstitutionSourcesFile.ts';
import { GateProfilesFile }                                                                        from '../../adapters/pipeline/GateProfilesFile.ts';
import { PipelineDraftFileWriter }                                                                 from '../../adapters/pipeline/PipelineDraftFileWriter.ts';
import type { PipelineReading, UnreadablePipelineReading }                                         from '../../adapters/pipeline/PipelineFile.ts';
import { PipelineSetupFile }                                                                       from '../../adapters/pipeline/PipelineSetupFile.ts';
import { PipelineVersionFileWriter }                                                               from '../../adapters/pipeline/PipelineVersionFileWriter.ts';
import { type DefinitionBase, PipelineRecordsOfPipelineUtil }                                      from '../../adapters/pipeline/utils/PipelineRecordsOfPipelineUtil.ts';
import { createProgressFileWriter }                                                                from '../../adapters/progress/ProgressFileWriter.ts';
import { CommittedContentFile }                                                                    from '../../adapters/tickets/CommittedContentFile.ts';
import { TicketDocumentsFileWriter }                                                               from '../../adapters/tickets/TicketDocumentsFileWriter.ts';
import { createTicketFileWriter }                                                                  from '../../adapters/tickets/TicketFileWriter.ts';
import { PIPELINE_DEFINITION_FORMAT_VERSION, type PipelineVersionRecord }                          from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineRecordWrites }                                                               from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { Board }                                                                              from '../../domain/tracker-model/Board.ts';
import { noPipelineRecordWrites }                                                                  from '../../domain/tracker-model/BoardRecords.ts';
import { refusalIsBoardRefusal }                                                                   from '../../domain/tracker-model/BoardRefusal.ts';
import { createLogger }                                                                            from '../../domain/tracker-model/Logger.ts';
import { NO_IDENTIFIERS_ISSUED }                                                                   from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionUtil }                                                                  from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { OperationRefusal }                                                                        from '../../shared/OperationRefusal.ts';
import type { BoardContents, UnreadableRecords }                                                   from './@types/BoardRecords.ts';
import { boardOfContents }                                                                         from './BoardOfContents.ts';
import type { BoardTransaction }                                                                   from './BoardTransaction.ts';
import { draftFilePathOf }                                                                         from './DraftStore.ts';
import { epicFilePathOf, everyEpicFilePathIn }                                                     from './EpicStore.ts';
import type { LockTaker }                                                                          from './GenerationLock.ts';
import { commitHold }                                                                              from './HoldJournal.ts';
import { createLocalRecordAllocation, type LocalRecordAllocation }                                 from './LocalRecordAllocation.ts';
import { localStoreLayoutOf }                                                                      from './LocalStoreLayout.ts';
import { everyPipelineVersionFilePathIn, highestStoredVersionNumberOf, pipelineVersionFilePathOf } from './PipelineRecordStore.ts';
import {
  everyTicketDocumentFilePathIn,
  removeEmptyTicketDocumentFolders,
  ticketDocumentRecordPathOf,
  ticketDocumentVersionPathOf
} from './TicketDocumentStore.ts';
import { committedContentLocationOf, everyCommittedContentFilePathIn, everyTicketFilePathIn } from './TicketStore.ts';
import { withLock }                                                                           from './TrackerLock.ts';
import { requireLocalTracker }                                                                from './TrackerReader.ts';
import type { Workspace }                                                                     from './Workspace.ts';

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
}

export interface TrackerWritten<MutationResult> {
  result:            MutationResult;
  /** The Board just written; only this invocation holds it, so reading it after the lock is released reads what was written. */
  board:             Board;
  /** The records the read skipped, for the caller to report. */
  unreadableRecords: UnreadableRecords;
}

interface OpenBoard {
  contents:           BoardContents;
  logRecordCollector: ReturnType<typeof createLogRecordCollector>;
  board:              Board;
}

function openBoard(contents: BoardContents): OpenBoard {
  const logRecordCollector = createLogRecordCollector(contents.storedLog);
  const board              = boardOfContents(contents, createLogger(logRecordCollector.collect));
  return { contents, logRecordCollector, board };
}

function unreadableRecordsOf(contents: BoardContents): UnreadableRecords {
  return {
    tickets:         contents.listing.unreadable,
    epics:           contents.epicListing.unreadable,
    drafts:          contents.draftListing.unreadable,
    ticketDocuments: contents.ticketDocumentListing.unreadable,
  };
}

/** What the Board's moves of the versioned record write: a version, the draft, the board settings. */
function movesPipelineRecordWritesOf(board: Board): PipelineRecordWrites {
  return board.pipelineRecordWrites();
}

function unreadablePipelineOf(reading: PipelineReading): UnreadablePipelineReading | null {
  return reading.verdict === 'older' || reading.verdict === 'malformed' ? reading : null;
}

function versionsAreUnreadable(contents: BoardContents): boolean {
  const { verdict } = contents.pipelineRecords.versionsReading;
  return verdict === 'older' || verdict === 'malformed';
}

/** The applied definition a changed pipeline is built on; forge's default where none is applied or the stored versions are replaced. */
function definitionBaseOf(contents: BoardContents, replacesUnreadableVersions: boolean): { base: DefinitionBase; appliedVersion: PipelineVersionRecord | null } {
  const { versionsReading } = contents.pipelineRecords;
  const appliedVersion = !replacesUnreadableVersions && versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1) ?? null : null;
  if (appliedVersion === null) return { base: { definition: PipelineDefinitionUtil.defaultDefinitionOf(), identifiersIssued: { ...NO_IDENTIFIERS_ISSUED } }, appliedVersion };
  return { base: { definition: appliedVersion.definition, identifiersIssued: appliedVersion.identifiersIssued }, appliedVersion };
}

/**
 * A move that still changes today's `Pipeline` stores it as the record: the next version where the pipeline itself changed, applied by an
 * Apply when the setup record moves in the same hold, and the board settings where they changed. Only unreadable versions are replaced:
 * unreadable board settings alone are rewritten, and the readable versions stay.
 */
function pipelineRecordWritesOfChangedPipeline(workspace: Workspace, contents: BoardContents, board: Board, at: string): PipelineRecordWrites {
  const pipeline = board.pipelineChanged() ? board.pipeline() : null;
  if (pipeline === null) return noPipelineRecordWrites();
  const replacesUnreadableVersions = versionsAreUnreadable(contents);
  const { base, appliedVersion } = definitionBaseOf(contents, replacesUnreadableVersions);
  const changed = PipelineRecordsOfPipelineUtil.definitionOf(pipeline, base);
  const versionIsNew = appliedVersion === null || !PipelineDefinitionUtil.definitionsAreEqual(appliedVersion.definition, changed.definition);
  const nextVersion: PipelineVersionRecord | null = versionIsNew ? {
    formatVersion:     PIPELINE_DEFINITION_FORMAT_VERSION,
    versionNumber:     (appliedVersion?.versionNumber ?? highestStoredVersionNumberOf(workspace)) + 1,
    appliedAt:         at,
    appliedBy:         'USER',
    application:       board.pipelineSetupWrite().write === 'unchanged' ? 'update-pipeline' : 'apply-pipeline',
    appliedThrough:    'command-line',
    identifiersIssued: changed.identifiersIssued,
    definition:        changed.definition,
  } : null;

  const boardSettings = PipelineRecordsOfPipelineUtil.boardSettingsOf(pipeline);
  const { boardSettingsReading } = contents.pipelineRecords;
  const settingsAreUnreadable = boardSettingsReading.verdict === 'older' || boardSettingsReading.verdict === 'malformed';
  const storedSettingsText = boardSettingsReading.verdict === 'readable' ? BoardSettingsFileWriter.contentsOf(boardSettingsReading.boardSettings) : null;
  const { formatVersion: _formatVersion, ...settingsSet } = boardSettings;
  const settingsStayUnstored = boardSettingsReading.verdict === 'absent' && Object.keys(settingsSet).length === 0;
  const settingsDiffer = !settingsStayUnstored && storedSettingsText !== BoardSettingsFileWriter.contentsOf(boardSettings);
  const settingsChanged = replacesUnreadableVersions || settingsAreUnreadable || settingsDiffer;
  return {
    appliedVersion:            nextVersion,
    draft:                     { write: 'unchanged' },
    boardSettings:             settingsChanged ? boardSettings : null,
    removesUnreadablePipeline: replacesUnreadableVersions,
  };
}

function writesAnything(writes: Readonly<PipelineRecordWrites>): boolean {
  return writes.appliedVersion !== null || writes.draft.write !== 'unchanged' || writes.boardSettings !== null || writes.removesUnreadablePipeline;
}

/**
 * What the hold writes of the pipeline record: the moves' own writes where they set any, else today's changed `Pipeline` mapped into the
 * record. Never both, so one hold never writes two versions.
 */
export function pipelineRecordWritesOfHold(
  workspace: Workspace, contents: BoardContents, board: Board, movesWrites: Readonly<PipelineRecordWrites>, at: string,
): PipelineRecordWrites {
  return writesAnything(movesWrites) ? movesWrites : pipelineRecordWritesOfChangedPipeline(workspace, contents, board, at);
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
  workspace: Workspace, openedBoard: OpenBoard, records: LocalRecordAllocation, deletesEveryTicketFile: boolean, at: string,
  movesPipelineRecordWrites: Readonly<PipelineRecordWrites>,
): PlannedHold {
  const { contents, logRecordCollector, board } = openedBoard;
  const written = (filePath: string, fileContents: string): JournaledFile => ({ kind: 'written', filePath, contents: fileContents });
  const removed = (filePath: string): JournaledFile => ({ kind: 'removed', filePath });
  const layout  = localStoreLayoutOf(workspace);

  const files: JournaledFile[] = [written(layout.progressRecordPath, createProgressFileWriter(layout.progressRecordPath).contentsOf(contents.progress))];
  files.push(...pipelineRecordFilesOf(workspace, pipelineRecordWritesOfHold(workspace, contents, board, movesPipelineRecordWrites, at)));
  const sourcesWrite = board.constitutionSourcesWrite();
  if (sourcesWrite.write === 'sources') files.push(written(layout.constitutionSourcesRecordPath, ConstitutionSourcesFile.contentsOf(sourcesWrite.sources)));
  const ticketFileWriter = createTicketFileWriter();
  for (const ticket of board.changedTickets()) {
    const location = records.storedTicketLocationOf(ticket.frontmatter.id);
    const { contentHash, title } = ticket.frontmatter;
    // Kept first: alone it is harmless, while a ticket naming a hash with no kept content reads as unreadable.
    if (contentHash !== undefined) files.push(written(committedContentLocationOf(workspace, contentHash), CommittedContentFile.contentsOf({ title, body: ticket.body })));
    files.push(written(location, ticketFileWriter.contentsOf(ticket, location)));
  }
  const epicFileWriter = createEpicFileWriter();
  for (const epic of board.changedEpics()) {
    const location = epicFilePathOf(workspace, epic.frontmatter.key);
    files.push(written(location, epicFileWriter.contentsOf(epic, location)));
  }
  for (const epic of board.removedEpics()) files.push(removed(epicFilePathOf(workspace, epic.frontmatter.key)));
  for (const loadedRecord of board.changedTicketDocumentRecords()) {
    const { ticketId } = loadedRecord.record;
    const recordPath   = ticketDocumentRecordPathOf(workspace, ticketId);
    if (contents.ticketDocumentListing.unreadable.some((unreadable) => unreadable.key === ticketId)) {
      throw new OperationRefusal('refused', { kind: 'unreadable-file-in-the-way', filePath: recordPath, record: 'ticket-documents' });
    }
    // Each version's text first: a record naming a version with no text reads as unreadable.
    const versionHashes = new Set(loadedRecord.record.documents.flatMap((document) => document.versions.map((version) => version.contentHash)));
    for (const contentHash of versionHashes) {
      files.push(written(ticketDocumentVersionPathOf(workspace, ticketId, contentHash), loadedRecord.textOfContentHash[contentHash] ?? ''));
    }
    files.push(written(recordPath, TicketDocumentsFileWriter.contentsOf(loadedRecord.record)));
  }
  const draftFileWriter = createDraftFileWriter((draftId) => draftFilePathOf(workspace, draftId));
  for (const draft of board.changedDrafts()) files.push(written(draftFilePathOf(workspace, draft.id), draftFileWriter.contentsOf(draft)));
  for (const draft of board.removedDrafts()) files.push(removed(draftFilePathOf(workspace, draft.id)));
  const profilesWrite = board.gateProfilesWrite();
  if (profilesWrite.write === 'profiles') files.push(written(layout.gateProfilesRecordPath, GateProfilesFile.contentsOf(profilesWrite.profiles)));
  const deletedTicketFilePaths = deletesEveryTicketFile ? everyTicketFilePathIn(workspace) : [];
  files.push(...deletedTicketFilePaths.map(removed));
  if (deletesEveryTicketFile) {
    files.push(
      ...everyCommittedContentFilePathIn(workspace).map(removed),
      ...everyEpicFilePathIn(workspace).map(removed),
      ...everyTicketDocumentFilePathIn(workspace).map(removed),
    );
  }

  const logRecordsToWrite = logRecordCollector.recordsToWrite();
  if (logRecordsToWrite !== null) files.push(written(layout.logRecordPath, createLogFileWriter(layout.logRecordPath).contentsOf(logRecordsToWrite)));
  const setupWrite = board.pipelineSetupWrite();
  if (setupWrite.write === 'record') files.push(written(layout.pipelineSetupRecordPath, PipelineSetupFile.contentsOf(setupWrite.setup)));
  if (setupWrite.write === 'removed') files.push(removed(layout.pipelineSetupRecordPath));
  return { files, deletedTicketCount: deletedTicketFilePaths.length };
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
    const { contents, ticketLocations } = requireLocalTracker(workspace);
    const openedBoard                   = openBoard(contents);
    const unreadableRecords             = unreadableRecordsOf(contents);
    const records                       = createLocalRecordAllocation(workspace, openedBoard.board, unreadableRecords, ticketLocations);
    for (const ticketId of contents.listing.contentRestored) openedBoard.board.restoreKeptTicketContent(ticketId, at);

    const deletionCallbacks: ((deletedTicketCount: number) => void)[] = [];
    const result = await mutateWrappingBoardRefusals(mutate, {
      at,
      board:                          openedBoard.board,
      workspace,
      records,
      unreadableRecords,
      unreadablePipeline:             unreadablePipelineOf(openedBoard.contents.pipelineReading),
      storedLogEntryCount:            openedBoard.contents.storedLog.records.length,
      storedLogRecords:               openedBoard.contents.storedLog.records,
      deleteAllTicketFilesAfterwards: (onDeleted) => { deletionCallbacks.push(onDeleted); },
    });
    const plannedHold = plannedHoldOf(workspace, openedBoard, records, deletionCallbacks.length > 0, at, movesPipelineRecordWritesOf(openedBoard.board));
    commitHold(workspace, plannedHold.files, hold, afterFileWritten);
    if (deletionCallbacks.length > 0) removeEmptyTicketDocumentFolders(workspace);
    for (const onDeleted of deletionCallbacks) onDeleted(plannedHold.deletedTicketCount);
    return { result, board: openedBoard.board, unreadableRecords };
  }, now, lockTaker);
}
