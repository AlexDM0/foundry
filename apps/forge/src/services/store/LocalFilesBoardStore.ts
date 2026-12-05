/**
 * The store port over today's tracker files: every write is one `writeTracker` hold, every read goes without the lock, and the stored
 * pipeline is judged once, in the reading a write opens the Board on.
 */
import { createHash }   from 'node:crypto';
import { readFileSync } from 'node:fs';

import { storedFileTextOf }                                                   from '../../adapters/StoredFileText.ts';
import { LogFileIngestion }                                                   from '../../adapters/log/LogFileIngestion.ts';
import { LogRecordMappingUtil }                                               from '../../adapters/log/utils/LogRecordMappingUtil.ts';
import { GateProfilesFile }                                                   from '../../adapters/pipeline/GateProfilesFile.ts';
import type { DocumentTextReading }                                           from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { TicketRecordReading }                                           from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { ControlCommand }                                                from '../../shared/@types/ControlCommand.ts';
import { installedArtifactStoragesFor, type InstalledTicketArtifactStorages } from '../artifact-storage/InstalledArtifactStorages.ts';
import type { CommitRefProblem }                                              from '../artifact-storage/TicketCommitRefs.ts';
import { ControlService, type ControlResultOf }                               from '../control/ControlService.ts';
import type {
  LogRecordsReading,
  NewTracker,
  RecordReference,
  StoredBoardReading,
  UnfinishedWriteReading
} from '../tracker/@types/BoardRecords.ts';
import type { LockTaker }         from '../tracker/GenerationLock.ts';
import { readHoldJournal }        from '../tracker/HoldJournal.ts';
import { singleRecordFilePathOf } from '../tracker/LocalRecordAllocation.ts';
import { localStoreLayoutOf }     from '../tracker/LocalStoreLayout.ts';
import {
  highestStoredVersionNumberOf,
  pipelineVersionFilePathOf,
  readBoardSettings,
  readPipelineDraft,
  readPipelineVersion,
  readPipelineVersions
} from '../tracker/PipelineRecordStore.ts';
import { listTickets }                             from '../tracker/TicketStore.ts';
import { createTracker }                           from '../tracker/TrackerCreation.ts';
import { ticketArtifactsOfContents, writeTracker } from '../tracker/TrackerPipeline.ts';
import {
  readTracker,
  requireProgressFile,
  requireTracker,
  appliedPipelineReadingOf
} from '../tracker/TrackerReader.ts';
import type { Workspace } from '../tracker/Workspace.ts';
import type {
  BoardStore,
  CommandRequest,
  CommandWritten,
  StoreReadFace,
  TransactionRequest,
  TransactionWritten
} from './BoardStore.ts';

export interface LocalFilesBoardStoreOptions {
  workspace:         Workspace;
  /** The caller's clock, for the lock's records only. */
  now:               () => Date;
  /** This process as the lock's taker, and how it judges a holder it finds. */
  lockTaker:         LockTaker;
  /** Called after each file a write stores; the step a spec interrupts to cut a write short. */
  afterFileWritten?: (location: string) => void;
  /** The storages of the tickets' files, built for this tracker; absent builds every installed one. */
  artifactStorages?: InstalledTicketArtifactStorages;
}

function unfinishedWriteOf(workspace: Workspace): UnfinishedWriteReading {
  const journalReading = readHoldJournal(workspace);
  switch (journalReading.verdict) {
    case 'absent':    return { verdict: 'none' };
    case 'readable':  return { verdict: 'pending' };
    case 'malformed': return { verdict: 'malformed', location: localStoreLayoutOf(workspace).holdJournalPath, problem: journalReading.problem };
  }
}

function storedBoardReadingOf(workspace: Workspace): StoredBoardReading {
  const reading = readTracker(workspace);
  if (reading.verdict !== 'readable') return reading;
  return { verdict: 'readable', contents: reading.contents, unfinishedWrite: unfinishedWriteOf(workspace) };
}

function storedPipelineTextOf(workspace: Workspace): string | null {
  const olderPipeline = storedFileTextOf(localStoreLayoutOf(workspace).pipelineRecordPath);
  if (olderPipeline.verdict !== 'absent') return olderPipeline.verdict === 'readable' ? olderPipeline.text : null;
  const highestVersionNumber = highestStoredVersionNumberOf(workspace);
  if (highestVersionNumber === 0) return null;
  const appliedVersion = storedFileTextOf(pipelineVersionFilePathOf(workspace, highestVersionNumber));
  return appliedVersion.verdict === 'readable' ? appliedVersion.text : null;
}

function logRecordsReadingOf(workspace: Workspace): LogRecordsReading {
  const storedLog = LogRecordMappingUtil.storedLogOf(new LogFileIngestion(localStoreLayoutOf(workspace).logRecordPath).read());
  return storedLog.verdict === 'readable' ? { verdict: 'readable', records: storedLog.records } : { verdict: 'unreadable', problem: storedLog.problem };
}

function fileTextOrEmpty(filePath: string): string {
  try {
    return readFileSync(filePath, 'utf8');
  } catch {
    return '';
  }
}

/** Only the progress record, the log and the gate profile runs: reading every ticket on every wake would cost too much. */
function revisionOf(workspace: Workspace): string {
  const layout = localStoreLayoutOf(workspace);
  const digest = createHash('sha256');
  digest.update(fileTextOrEmpty(layout.progressRecordPath)).update('\0').update(fileTextOrEmpty(layout.logRecordPath)).update('\0');
  // A Stop of a running profile changes only this file.
  digest.update(fileTextOrEmpty(layout.gateProfilesRecordPath)).update('\0');
  return digest.digest('hex');
}

export function createLocalFilesBoardStore(options: LocalFilesBoardStoreOptions): BoardStore {
  const {
    workspace, now, lockTaker, afterFileWritten
  } = options;
  const artifactStorages = options.artifactStorages ?? installedArtifactStoragesFor(workspace);
  const writeOptions = {
    workspace, now, lockTaker, artifactStorages, ...(afterFileWritten === undefined ? {} : { afterFileWritten })
  };

  let ticketRecordsAsLastWritten: ReadonlyMap<string, TicketRecordReading> = new Map();
  let documentTextsAsLastWritten: readonly DocumentTextReading[] = [];

  /** A hold of its own after the write that missed a ref: the write stands, and the log tells the next sweep what to keep. */
  async function logCommitRefProblems(problems: readonly CommitRefProblem[], at: string): Promise<void> {
    if (problems.length === 0) return;
    await writeTracker({
      ...writeOptions,
      at,
      mutate: (transaction) => {
        for (const problem of problems) {
          const gitMessage = problem.failure.code === 'git-exited' ? problem.failure.gitMessage.trim() : '';
          transaction.board.logRecordedCommitNotKept(problem.ticketNumber, problem.action === 'keep' ? problem.commit : null, gitMessage, transaction.at);
        }
      },
    });
  }

  async function apply<Command extends ControlCommand>(request: CommandRequest<Command>): Promise<CommandWritten<ControlResultOf<Command['kind']>>> {
    const written = await writeTracker({
      ...writeOptions,
      at:     request.at,
      mutate: (transaction) => ControlService.apply(request.command, transaction, request.context),
    });
    await logCommitRefProblems(written.commitRefProblems, request.at);
    ticketRecordsAsLastWritten = written.board.ticketRecordReadingsAsWritten();
    documentTextsAsLastWritten = written.board.heldDocumentTexts();
    return {
      outcome: written.result.outcome, result: written.result.result, board: written.board, unreadableRecords: written.unreadableRecords
    };
  }

  /** No timeout and no retry: the hold lasts as long as the mutation, an `await` and git inside it included. */
  async function transact<Result>(request: TransactionRequest<Result>): Promise<TransactionWritten<Result>> {
    const written = await writeTracker({ ...writeOptions, at: request.at, mutate: request.mutate });
    await logCommitRefProblems(written.commitRefProblems, request.at);
    ticketRecordsAsLastWritten = written.board.ticketRecordReadingsAsWritten();
    documentTextsAsLastWritten = written.board.heldDocumentTexts();
    return { result: written.result, board: written.board, unreadableRecords: written.unreadableRecords };
  }

  const reads: StoreReadFace = Object.freeze({
    readBoard:                  () => storedBoardReadingOf(workspace),
    requireBoard:               () => requireTracker(workspace),
    requireProgress:            () => requireProgressFile(workspace),
    readAppliedPipeline:        () => appliedPipelineReadingOf(workspace),
    storedPipelineText:         () => storedPipelineTextOf(workspace),
    readPipelineVersions:       () => readPipelineVersions(workspace),
    readPipelineVersion:        (versionNumber: number) => readPipelineVersion(workspace, versionNumber),
    readPipelineDraft:          () => readPipelineDraft(workspace),
    readBoardSettings:          () => readBoardSettings(workspace),
    readGateProfiles:           () => GateProfilesFile.read(localStoreLayoutOf(workspace).gateProfilesRecordPath),
    readLogRecords:             () => logRecordsReadingOf(workspace),
    listTickets:                () => listTickets(workspace),
    readUnfinishedWrite:        () => unfinishedWriteOf(workspace),
    revision:                   () => revisionOf(workspace),
    locationOf:                 (reference: RecordReference) => singleRecordFilePathOf(workspace, reference),
    ticketArtifacts:            () => ticketArtifactsOfContents(artifactStorages, requireTracker(workspace)),
    ticketRecordsAsLastWritten: () => ticketRecordsAsLastWritten,
    documentTextsAsLastWritten: () => documentTextsAsLastWritten,
  });

  return Object.freeze({
    commands:     Object.freeze({ apply }),
    transactions: Object.freeze({ transact }),
    reads,
    initialise:   (newTracker: NewTracker) => createTracker(workspace, newTracker, now, lockTaker),
  });
}
