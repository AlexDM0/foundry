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

/**
 * A file whose name is no ticket number is unreadable and holds no ticket, named by its record's own problem or by the ticket it names;
 * ordered by file name.
 */
export function listArtifactSessions(workspace: Workspace): ArtifactSessionListing {
  const { artifactSessionRecordsFolder } = localStoreLayoutOf(workspace);
  const records: ArtifactSessionRecord[] = [];
  const unreadable: UnreadableArtifactSessionRecord[] = [];
  for (const fileName of storeFolderFileNamesIn(artifactSessionRecordsFolder, SESSION_FILE_EXTENSION)) {
    const location = join(artifactSessionRecordsFolder, fileName);
    const nameInFileName = fileName.slice(0, -SESSION_FILE_EXTENSION.length);
    const reading = new ArtifactSessionIngestion(location, nameInFileName).read();
    const key = SESSION_FILE_NAME_PATTERN.test(fileName) ? nameInFileName : null;
    if (reading.verdict === 'read' && key !== null) records.push(reading.record);
    else unreadable.push({
      record:  'artifact-session',
      key,
      location,
      line:    0,
      problem: reading.verdict === 'malformed' ? reading.problem : {
        code: 'file-name-names-another-ticket', field: 'ticketNumber', numberInFileName: nameInFileName, storedNumber: reading.record.ticketNumber
      },
    });
  }
  return { records, unreadable };
}

/** Every session record `clear --all` removes with the tickets. */
export function everyArtifactSessionFilePathIn(workspace: Workspace): string[] {
  const { artifactSessionRecordsFolder } = localStoreLayoutOf(workspace);
  return storeFolderFileNamesIn(artifactSessionRecordsFolder, SESSION_FILE_EXTENSION).map((fileName) => join(artifactSessionRecordsFolder, fileName));
}
