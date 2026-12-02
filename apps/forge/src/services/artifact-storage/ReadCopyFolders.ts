/**
 * Forge's read-only copies of a ticket's files for one run, whatever the storage holds them: one file per name in
 * `<data>/tickets/read-copies/<number>/<run identity>/`, a folder that goes when the run ends.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join }                             from 'node:path';

import { filesTicketArtifactLayoutOf } from './FilesTicketArtifactLayout.ts';

const READ_COPIES_FOLDER_NAME = 'read-copies';

const READ_ONLY_FILE_MODE = 0o444;

export interface ReadCopy {
  fileName: string;
  content:  Uint8Array;
}

export type ReadCopiesWriting = { verdict: 'written'; filePaths: readonly string[] } | { verdict: 'unwritable'; reason: string };

function readCopiesFolderOfTicket(trackerDataFolder: string, ticketNumber: string): string {
  return join(filesTicketArtifactLayoutOf(trackerDataFolder).ticketsFolder, READ_COPIES_FOLDER_NAME, ticketNumber);
}

function readCopyFolderOf(trackerDataFolder: string, ticketNumber: string, runIdentity: string): string {
  return join(readCopiesFolderOfTicket(trackerDataFolder, ticketNumber), runIdentity);
}

/** Replaces any copies of the same run; a name that would leave the run's folder is refused, and nothing is left half written. */
function writeReadCopies(trackerDataFolder: string, ticketNumber: string, runIdentity: string, copies: readonly ReadCopy[]): ReadCopiesWriting {
  const layout = filesTicketArtifactLayoutOf(trackerDataFolder);
  const unsafeName = [ticketNumber, runIdentity, ...copies.map((copy) => copy.fileName)].find((name) => !layout.fileNameIsStorable(name));
  if (unsafeName !== undefined) return { verdict: 'unwritable', reason: `"${unsafeName}" is not a name a read copy can have` };
  const folder = readCopyFolderOf(trackerDataFolder, ticketNumber, runIdentity);
  try {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    // Not atomic: the folder is new and no run reads it before this returns. The mode makes each copy read only from its creation.
    const filePaths = copies.map((copy) => {
      const filePath = join(folder, copy.fileName);
      writeFileSync(filePath, copy.content, { mode: READ_ONLY_FILE_MODE, flag: 'wx' });
      return filePath;
    });
    return { verdict: 'written', filePaths };
  } catch (error) {
    rmSync(folder, { recursive: true, force: true });
    return { verdict: 'unwritable', reason: error instanceof Error ? error.message : String(error) };
  }
}

function removeReadCopiesOfRun(trackerDataFolder: string, ticketNumber: string, runIdentity: string): void {
  rmSync(readCopyFolderOf(trackerDataFolder, ticketNumber, runIdentity), { recursive: true, force: true });
}

/** Every run's copies of the ticket: those a crash left, at the ticket's next run, and all of them when the ticket is removed. */
function removeReadCopiesOfTicket(trackerDataFolder: string, ticketNumber: string): void {
  rmSync(readCopiesFolderOfTicket(trackerDataFolder, ticketNumber), { recursive: true, force: true });
}

export const ReadCopyFolders = Object.freeze({
  readCopyFolderOf,
  writeReadCopies,
  removeReadCopiesOfRun,
  removeReadCopiesOfTicket,
});
