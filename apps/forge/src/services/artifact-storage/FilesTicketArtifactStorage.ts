/**
 * The storage on files, the one this forge installs: a ticket's artifacts and record under the tracker's data folder. A file system error is
 * answered as `unreachable` with the system's reason, never thrown, and nothing here decodes, parses or hashes content.
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync
} from 'node:fs';

import { createWholeFileAtomically, writeBytesAtomically } from '../../lib/atomic-file/AtomicFile.ts';
import { filesTicketArtifactLayoutOf }                     from './FilesTicketArtifactLayout.ts';
import type {
  ArtifactStorageContext,
  ArtifactStorageIdentity,
  StorageWriteOutcome,
  StoredArtifactFile,
  StoredBytesReading,
  TicketArtifactStorage
} from './TicketArtifactStorage.ts';

type Unreachable = { verdict: 'unreachable'; reason: string };

function unreachableOf(error: unknown): Unreachable {
  return { verdict: 'unreachable', reason: error instanceof Error ? error.message : String(error) };
}

function unstorableName(name: string): Unreachable {
  return { verdict: 'unreachable', reason: `"${name}" is not a name this storage can hold` };
}

function storedBytesAt(filePath: string): StoredBytesReading {
  try {
    return { verdict: 'read', content: new Uint8Array(readFileSync(filePath)) };
  } catch (error) {
    return existsSync(filePath) ? unreachableOf(error) : { verdict: 'absent' };
  }
}

function writtenBy(write: () => void): StorageWriteOutcome {
  try {
    write();
    return { verdict: 'written' };
  } catch (error) {
    return unreachableOf(error);
  }
}

function folderNamesIn(folderPath: string): string[] {
  return existsSync(folderPath) ? readdirSync(folderPath, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name) : [];
}

function fileNamesIn(folderPath: string): string[] {
  return readdirSync(folderPath, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name);
}

export function createFilesTicketArtifactStorage(context: ArtifactStorageContext, identity: ArtifactStorageIdentity): TicketArtifactStorage {
  const layout = filesTicketArtifactLayoutOf(context.trackerDataFolder);
  const unstorableNameIn = (ticketNumber: string, fileName?: string, version?: string): Unreachable | null => {
    if (!layout.ticketNumberIsStorable(ticketNumber)) return unstorableName(ticketNumber);
    if (fileName !== undefined && !layout.fileNameIsStorable(fileName)) return unstorableName(fileName);
    return version === undefined || layout.versionIsStorable(version) ? null : unstorableName(version);
  };

  return {
    adapterId:   identity.adapterId,
    adapterName: identity.adapterName,
    description: identity.description,

    reachability: async () => ({ verdict: 'reachable' }),

    writeArtifactVersion: async ({
      ticketNumber, fileName, version, content
    }) => {
      const unstorable = unstorableNameIn(ticketNumber, fileName, version);
      if (unstorable !== null) return unstorable;
      // A version is its bytes, so one already there is the same version and is kept as it is.
      return writtenBy(() => { createWholeFileAtomically(layout.versionPathOf(ticketNumber, fileName, version), content); });
    },

    listArtifacts: async (ticketNumber) => {
      const unstorable = unstorableNameIn(ticketNumber);
      if (unstorable !== null) return unstorable;
      try {
        const files: StoredArtifactFile[] = folderNamesIn(layout.artifactsFolderOf(ticketNumber)).map((fileName) => ({
          fileName,
          versions: fileNamesIn(layout.fileFolderOf(ticketNumber, fileName)).flatMap((storedName) => layout.versionOfStoredName(fileName, storedName) ?? []),
        }));
        return { verdict: 'listed', files: files.filter((file) => file.versions.length > 0) };
      } catch (error) {
        return unreachableOf(error);
      }
    },

    readArtifactVersion: async ({ ticketNumber, fileName, version }) => {
      const unstorable = unstorableNameIn(ticketNumber, fileName, version);
      return unstorable ?? storedBytesAt(layout.versionPathOf(ticketNumber, fileName, version));
    },

    readStoredTicketRecord: async (ticketNumber) => unstorableNameIn(ticketNumber) ?? storedBytesAt(layout.recordPathOf(ticketNumber)),

    writeTicketRecord: async ({ ticketNumber, content }) => {
      const unstorable = unstorableNameIn(ticketNumber);
      return unstorable ?? writtenBy(() => { writeBytesAtomically(layout.recordPathOf(ticketNumber), content); });
    },

    removeTicket: async (ticketNumber) => {
      const unstorable = unstorableNameIn(ticketNumber);
      return unstorable ?? writtenBy(() => { rmSync(layout.ticketFolderOf(ticketNumber), { recursive: true, force: true }); });
    },

    storedLocationOf: (ticketNumber) => (layout.ticketNumberIsStorable(ticketNumber) ? layout.ticketFolderOf(ticketNumber) : null),
  };
}
