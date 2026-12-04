/**
 * Forge's read-only copies of a ticket's files for one run, whatever the storage holds them: one file per name in
 * `<data>/tickets/read-copies/<number>/<run identity>/`, a folder that goes once the run ended, at the ticket's next run or with the ticket.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';

import { filesTicketArtifactLayoutOf } from './FilesTicketArtifactLayout.ts';

const READ_COPIES_FOLDER_NAME = 'read-copies';

const READ_ONLY_FILE_MODE = 0o444;

export interface ReadCopy {
  fileName: string;
  content:  Uint8Array;
}

export type ReadCopiesWriting = { verdict: 'written'; filePaths: readonly string[] } | { verdict: 'unwritable'; reason: string };

export type ReadCopiesRemoval = { verdict: 'removed' } | { verdict: 'unremovable'; reason: string };

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The first name that is not a ticket number or a single folder's name, so no path built from them leaves the ticket's copies. */
function unsafeNameIn(trackerDataFolder: string, ticketNumber: string, otherNames: readonly string[]): string | undefined {
  const layout = filesTicketArtifactLayoutOf(trackerDataFolder);
  if (!layout.ticketNumberIsStorable(ticketNumber)) return ticketNumber;
  return otherNames.find((name) => !layout.fileNameIsStorable(name));
}

function readCopiesFolderOfTicket(trackerDataFolder: string, ticketNumber: string): string {
  return join(filesTicketArtifactLayoutOf(trackerDataFolder).ticketsFolder, READ_COPIES_FOLDER_NAME, ticketNumber);
}

/** Null for a ticket number or a run identity that would leave the folder of the ticket's copies. */
function readCopyFolderOf(trackerDataFolder: string, ticketNumber: string, runIdentity: string): string | null {
  if (unsafeNameIn(trackerDataFolder, ticketNumber, [runIdentity]) !== undefined) return null;
  return join(readCopiesFolderOfTicket(trackerDataFolder, ticketNumber), runIdentity);
}

/** A run's copies are written once, into a folder this call creates, so no reader holds one open; a name that would leave it is refused. */
function writeReadCopies(trackerDataFolder: string, ticketNumber: string, runIdentity: string, copies: readonly ReadCopy[]): ReadCopiesWriting {
  const unsafeName = unsafeNameIn(trackerDataFolder, ticketNumber, [runIdentity, ...copies.map((copy) => copy.fileName)]);
  if (unsafeName !== undefined) return { verdict: 'unwritable', reason: `"${unsafeName}" is not a name a read copy can have` };
  const folder = join(readCopiesFolderOfTicket(trackerDataFolder, ticketNumber), runIdentity);
  if (existsSync(folder)) return { verdict: 'unwritable', reason: `the run "${runIdentity}" already has its read copies` };
  try {
    mkdirSync(dirname(folder), { recursive: true });
    mkdirSync(folder);
  } catch (error) {
    return { verdict: 'unwritable', reason: reasonOf(error) };
  }
  try {
    const filePaths = copies.map((copy) => {
      const filePath = join(folder, copy.fileName);
      writeFileSync(filePath, copy.content, { mode: READ_ONLY_FILE_MODE, flag: 'wx' });
      return filePath;
    });
    return { verdict: 'written', filePaths };
  } catch (error) {
    rmSync(folder, { recursive: true, force: true });
    return { verdict: 'unwritable', reason: reasonOf(error) };
  }
}

function removedFolder(folder: string): ReadCopiesRemoval {
  try {
    rmSync(folder, { recursive: true, force: true });
    return { verdict: 'removed' };
  } catch (error) {
    return { verdict: 'unremovable', reason: reasonOf(error) };
  }
}

function removeReadCopiesOfRun(trackerDataFolder: string, ticketNumber: string, runIdentity: string): ReadCopiesRemoval {
  const unsafeName = unsafeNameIn(trackerDataFolder, ticketNumber, [runIdentity]);
  if (unsafeName !== undefined) return { verdict: 'unremovable', reason: `"${unsafeName}" is not a name a read copy can have` };
  return removedFolder(join(readCopiesFolderOfTicket(trackerDataFolder, ticketNumber), runIdentity));
}

/** Every run's copies of the ticket: those a crash left, at the ticket's next run, and all of them when the ticket is removed. */
function removeReadCopiesOfTicket(trackerDataFolder: string, ticketNumber: string): ReadCopiesRemoval {
  const unsafeName = unsafeNameIn(trackerDataFolder, ticketNumber, []);
  if (unsafeName !== undefined) return { verdict: 'unremovable', reason: `"${unsafeName}" is not a ticket number` };
  return removedFolder(readCopiesFolderOfTicket(trackerDataFolder, ticketNumber));
}

/** The copies of every run of the ticket that is not live, such as one a crash or an ended run left, removed as the ticket's next run starts. */
function removeReadCopiesOfEndedRuns(trackerDataFolder: string, ticketNumber: string, liveRunIdentities: readonly string[]): ReadCopiesRemoval {
  const unsafeName = unsafeNameIn(trackerDataFolder, ticketNumber, []);
  if (unsafeName !== undefined) return { verdict: 'unremovable', reason: `"${unsafeName}" is not a ticket number` };
  const ticketFolder = readCopiesFolderOfTicket(trackerDataFolder, ticketNumber);
  if (!existsSync(ticketFolder)) return { verdict: 'removed' };
  try {
    for (const runIdentity of readdirSync(ticketFolder).filter((name) => !liveRunIdentities.includes(name))) {
      const removal = removedFolder(join(ticketFolder, runIdentity));
      if (removal.verdict === 'unremovable') return removal;
    }
    return { verdict: 'removed' };
  } catch (error) {
    return { verdict: 'unremovable', reason: reasonOf(error) };
  }
}

export const ReadCopyFolders = Object.freeze({
  readCopyFolderOf,
  writeReadCopies,
  removeReadCopiesOfRun,
  removeReadCopiesOfTicket,
  removeReadCopiesOfEndedRuns,
});
