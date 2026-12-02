/**
 * Trackers on disk for the specs that need one, from the bare minimum discovery finds to one as the store's own writers leave it, and the
 * readings the tracker service specs take of one. Test-only: nothing that ships may import `src/testing/`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative }  from 'node:path';

import { createLogFileWriter }         from '../adapters/log/LogFileWriter.ts';
import { createProgressFileWriter }    from '../adapters/progress/ProgressFileWriter.ts';
import { TicketRecordWriter }          from '../adapters/ticket-record/TicketRecordWriter.ts';
import { TicketStateFile }             from '../adapters/ticket-states/TicketStateFile.ts';
import type { LogRecord }              from '../domain/tracker-model/@types/LogRecord.ts';
import { filesTicketArtifactLayoutOf } from '../services/artifact-storage/FilesTicketArtifactLayout.ts';
import { localStoreLayoutOf }          from '../services/tracker/LocalStoreLayout.ts';
import { workspacePathsFor }           from '../services/tracker/Workspace.ts';
import type { Workspace }              from '../services/tracker/Workspace.ts';
import { ticketFixture }               from './BoardFixtures.ts';
import { folderFileContentsOf }        from './FolderFileContents.ts';
import { emptyProgress }               from './ProgressFixtures.ts';

/** A log.jsonl line that parses as JSON but fails validation, so the log reads unreadable while the progress file stays readable. */
export const BROKEN_LOG_TEXT = '{"at":"2026-09-18T20:05:00+02:00","kind":"note","fields":{"text":5}}\n';

export const EXAMPLE_TICKET_FILE_NAME = '001.json';

export const EXAMPLE_SESSION_NOTE: LogRecord = { at: '2026-09-18T10:15:00+02:00', kind: 'note', fields: { text: 'Example session started' } };

/** Just enough of a tracker for discovery to find one at this root: its directory and a progress file. */
export function writeMinimalTracker(rootDirectory: string): string {
  const workspace = workspacePathsFor(rootDirectory);
  mkdirSync(workspace.trackerDirectory, { recursive: true });
  writeFileSync(localStoreLayoutOf(workspace).progressRecordPath, '{"version":1}');
  return rootDirectory;
}

/** The started record of a ticket in the files storage, as filing writes it, so a ticket a spec plants is not held. */
export function writeEmptyTicketRecord(workspace: Workspace, ticketNumber: string): void {
  const recordPath = filesTicketArtifactLayoutOf(workspace.trackerDirectory).recordPathOf(ticketNumber);
  mkdirSync(dirname(recordPath), { recursive: true });
  writeFileSync(recordPath, TicketRecordWriter.contentsOf(ticketNumber, []));
}

/** An empty progress file, one note in log.jsonl and one ticket with its started record. */
export function writeReadableTracker(workspace: Workspace): void {
  createProgressFileWriter(localStoreLayoutOf(workspace).progressRecordPath).write(emptyProgress());
  createLogFileWriter(localStoreLayoutOf(workspace).logRecordPath).write([EXAMPLE_SESSION_NOTE]);
  const { ticketStateRecordsFolder } = localStoreLayoutOf(workspace);
  mkdirSync(ticketStateRecordsFolder, { recursive: true });
  const ticket = ticketFixture({ title: 'Example checkout page' });
  writeFileSync(join(ticketStateRecordsFolder, EXAMPLE_TICKET_FILE_NAME), TicketStateFile.contentsOf(ticket));
  writeEmptyTicketRecord(workspace, ticket.frontmatter.id);
}

/** Every stored file but the lock's records, which every lock hold writes. */
export function storedFileContentsOf(workspace: Workspace): Record<string, string> {
  const lockFolder = relative(workspace.trackerDirectory, localStoreLayoutOf(workspace).storeLockFolder);
  return Object.fromEntries(folderFileContentsOf(workspace.trackerDirectory, (relativePath) => relativePath.startsWith(lockFolder)));
}
