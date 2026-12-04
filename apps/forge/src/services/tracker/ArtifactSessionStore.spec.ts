/**
 * The tickets' session records as a store. What matters: a record is read back by the ticket its file names, and a file whose name is no
 * ticket number holds no ticket and is named by what is wrong with it, never as a field it does not lack.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { UnreadableRecordProblemWording }                  from '../../adapters/UnreadableRecordProblemWording.ts';
import { ArtifactSessionWriter }                           from '../../adapters/artifact-sessions/ArtifactSessionWriter.ts';
import type { ArtifactSessionRecord }                      from '../../domain/tracker-model/@types/ArtifactSession.ts';
import { createScratchDirectory, removeScratchDirectory }  from '../../testing/ScratchWorkspace.ts';
import { artifactSessionFilePathOf, listArtifactSessions } from './ArtifactSessionStore.ts';
import { localStoreLayoutOf }                              from './LocalStoreLayout.ts';
import { workspacePathsFor, type Workspace }               from './Workspace.ts';

let workspace: Workspace;

beforeEach(() => {
  workspace = workspacePathsFor(createScratchDirectory('artifact-session-store'));
  mkdirSync(localStoreLayoutOf(workspace).artifactSessionRecordsFolder, { recursive: true });
});

afterEach(() => {
  removeScratchDirectory(workspace.rootDirectory);
});

function sessionRecordOf(ticketNumber: string): ArtifactSessionRecord {
  return { formatVersion: 1, ticketNumber, files: {} };
}

test('reads a record back by the ticket its file names', () => {
  writeFileSync(artifactSessionFilePathOf(workspace, '004'), ArtifactSessionWriter.contentsOf(sessionRecordOf('004')));

  expect(listArtifactSessions(workspace)).toEqual({ records: [sessionRecordOf('004')], unreadable: [] });
});

test('lists a file whose name is no ticket number as unreadable, naming the ticket its record names, and holds no ticket', () => {
  const location = join(localStoreLayoutOf(workspace).artifactSessionRecordsFolder, 'notes.json');
  writeFileSync(location, ArtifactSessionWriter.contentsOf(sessionRecordOf('004')));

  expect(listArtifactSessions(workspace)).toEqual({
    records:    [],
    unreadable: [{
      record:  'artifact-session',
      key:     null,
      location,
      line:    0,
      problem: {
        code: 'file-name-names-another-ticket', field: 'ticketNumber', numberInFileName: 'notes', storedNumber: '004'
      },
    }],
  });
});

test('lists a file whose name is no ticket number and whose record names that name as unreadable, holding no ticket', () => {
  const location = join(localStoreLayoutOf(workspace).artifactSessionRecordsFolder, 'notes.json');
  writeFileSync(location, ArtifactSessionWriter.contentsOf(sessionRecordOf('notes')));

  const listing = listArtifactSessions(workspace);

  expect(listing.records).toEqual([]);
  expect(listing.unreadable.map((unreadable) => [unreadable.key, UnreadableRecordProblemWording.artifactSessionSentenceOf(unreadable.problem)]))
    .toEqual([[null, 'the file name notes is not a ticket number']]);
});
