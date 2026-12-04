/**
 * The tickets' session records as a store: one `artifact-sessions/<number>.json` per ticket whose documents are opened. A record that
 * cannot be read, or that names another ticket than its file, is a listing entry, never a throw.
 */
import { join } from 'node:path';

import { ArtifactSessionIngestion }                            from '../../adapters/artifact-sessions/ArtifactSessionIngestion.ts';
import type { ArtifactSessionRecord }                          from '../../domain/tracker-model/@types/ArtifactSession.ts';
import type { BoardContents, UnreadableArtifactSessionRecord } from './@types/BoardRecords.ts';
import { localStoreLayoutOf }                                  from './LocalStoreLayout.ts';
import { storeFolderFileNamesIn }                              from './StoreFolderListing.ts';
import type { Workspace }                                      from './Workspace.ts';

export type ArtifactSessionListing = BoardContents['artifactSessionListing'];

const SESSION_FILE_EXTENSION = '.json';

const SESSION_FILE_NAME_PATTERN = /^(\d+)\.json$/;

export function artifactSessionFilePathOf(workspace: Workspace, ticketNumber: string): string {
  return join(localStoreLayoutOf(workspace).artifactSessionRecordsFolder, `${ticketNumber}${SESSION_FILE_EXTENSION}`);
}

/** A file whose name is no ticket number is unreadable, named by that name and holding no ticket; ordered by file name. */
export function listArtifactSessions(workspace: Workspace): ArtifactSessionListing {
  const { artifactSessionRecordsFolder } = localStoreLayoutOf(workspace);
  const records: ArtifactSessionRecord[] = [];
  const unreadable: UnreadableArtifactSessionRecord[] = [];
  for (const fileName of storeFolderFileNamesIn(artifactSessionRecordsFolder, SESSION_FILE_EXTENSION)) {
    const location = join(artifactSessionRecordsFolder, fileName);
    const numberInFileName = SESSION_FILE_NAME_PATTERN.exec(fileName)?.[1] ?? null;
    if (numberInFileName === null) {
      unreadable.push({
        record: 'artifact-session', key: null, location, line: 0, problem: { code: 'file-name-not-a-ticket-number', fileName }
      });
      continue;
    }
    const reading = new ArtifactSessionIngestion(location, numberInFileName).read();
    if (reading.verdict === 'read') records.push(reading.record);
    else unreadable.push({
      record: 'artifact-session', key: numberInFileName, location, line: 0, problem: reading.problem
    });
  }
  return { records, unreadable };
}

/** Every session record `clear --all` removes with the tickets. */
export function everyArtifactSessionFilePathIn(workspace: Workspace): string[] {
  const { artifactSessionRecordsFolder } = localStoreLayoutOf(workspace);
  return storeFolderFileNamesIn(artifactSessionRecordsFolder, SESSION_FILE_EXTENSION).map((fileName) => join(artifactSessionRecordsFolder, fileName));
}
