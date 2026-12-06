/**
 * The files a script hook reads, read when its run starts through the one call that serves a run, and the constitution at the main line,
 * written read only to the ticket's folder of read copies; the program gets their paths, never a way to fetch one. The copies of the
 * ticket's runs that are no longer live go first, an earlier instance of this run among them.
 */
import { basename } from 'node:path';

import type { Board }                   from '../../domain/tracker-model/Board.ts';
import { BOARD_CONSTITUTION_PATH }      from '../../shared/constants/BoardDocuments.ts';
import { ReadCopyFolders }              from '../artifact-storage/ReadCopyFolders.ts';
import type { TicketArtifacts }         from '../artifact-storage/TicketArtifacts.ts';
import type { ScriptHookLaunchRequest } from './@types/ScriptHookRun.ts';
import type { MainLineReads }           from './MainLineReads.ts';

export interface ScriptHookReadsSource {
  board:             Pick<Board, 'ticketIdsWithAnUnusableRecord' | 'jobs'>;
  ticketArtifacts:   Pick<TicketArtifacts, 'readFilesForRun'>;
  mainLineReads:     Pick<MainLineReads, 'mainConstitutionAt'>;
  trackerDataFolder: string;
}

/** `damaged` and `unmatched` are named, never handed: the run still starts without them. */
export type ScriptHookReading =
  | { verdict: 'written'; paths: readonly string[]; damaged: readonly string[]; unmatched: readonly string[] }
  | { verdict: 'ticket-held' }
  | { verdict: 'unwritable'; reason: string };

type ReadsRequest = Pick<ScriptHookLaunchRequest, 'runIdentity' | 'ticketNumber' | 'readNames' | 'readsKeptByForge' | 'readsConstitution' | 'mainLineTip'>;

/** One folder per instance of a run, named as a run of any other job is, so the sweep of a job's launch keeps a live one. */
function readCopiesNameOf(runIdentity: string, instance: number): string {
  return `${runIdentity}-${instance}`;
}

async function readsOf(source: ScriptHookReadsSource, request: ReadsRequest, instance: number): Promise<ScriptHookReading> {
  const { ticketNumber } = request;
  if (source.board.ticketIdsWithAnUnusableRecord().includes(ticketNumber)) return { verdict: 'ticket-held' };
  const otherLiveRuns = source.board.jobs().filter((job) => job.ticketIds.includes(ticketNumber) && job.id !== request.runIdentity);
  ReadCopyFolders.removeReadCopiesOfEndedRuns(source.trackerDataFolder, ticketNumber, otherLiveRuns.map((job) => readCopiesNameOf(job.id, job.childInstance)));
  const keptByForge = request.readsKeptByForge ?? [];
  const reading = request.readNames.length === 0 && keptByForge.length === 0
    ? {
      files: [], damaged: [], unmatched: [], heldBy: null
    }
    : await source.ticketArtifacts.readFilesForRun({ ticketNumber, namedFiles: request.readNames, ...(keptByForge.length === 0 ? {} : { keptByForge }) });
  if (reading.heldBy !== null) return { verdict: 'ticket-held' };
  const copies = reading.files.map((file) => ({ fileName: file.fileName, content: file.content }));
  const damaged = [...reading.damaged];
  const unmatched = [...reading.unmatched];
  if (request.readsConstitution) {
    const constitution = source.mainLineReads.mainConstitutionAt(request.mainLineTip);
    if (constitution.verdict === 'read') {
      copies.push({ fileName: basename(constitution.constitution.path), content: new TextEncoder().encode(constitution.constitution.markdown) });
    } else {
      (constitution.verdict === 'absent' ? unmatched : damaged).push(basename(BOARD_CONSTITUTION_PATH));
    }
  }
  if (copies.length === 0) return {
    verdict: 'written', paths: [], damaged, unmatched
  };
  const written = ReadCopyFolders.writeReadCopies(source.trackerDataFolder, ticketNumber, readCopiesNameOf(request.runIdentity, instance), copies);
  if (written.verdict === 'unwritable') return written;
  return {
    verdict: 'written', paths: written.filePaths, damaged, unmatched
  };
}

type RunOfTicket = Pick<ScriptHookLaunchRequest, 'runIdentity' | 'ticketNumber'>;

/** The copies of one instance of the run; one that cannot be removed goes at the ticket's next run. */
function removeReadsOfInstance(trackerDataFolder: string, request: RunOfTicket, instance: number): void {
  ReadCopyFolders.removeReadCopiesOfRun(trackerDataFolder, request.ticketNumber, readCopiesNameOf(request.runIdentity, instance));
}

/** The copies of every instance of the run up to `newestInstance`. */
function removeReadsOf(trackerDataFolder: string, request: RunOfTicket, newestInstance: number): void {
  for (let instance = 1; instance <= newestInstance; instance += 1) removeReadsOfInstance(trackerDataFolder, request, instance);
}

export const ScriptHookReads = Object.freeze({
  readCopiesNameOf,
  readsOf,
  removeReadsOf,
  removeReadsOfInstance,
});
