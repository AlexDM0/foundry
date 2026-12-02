/** The job folder as Hephaestus reads it: its own files read and hashed, a too large one only measured, a subfolder never counted. */
import { mkdirSync, writeFileSync, truncateSync } from 'node:fs';
import { join }                                   from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { ArtifactVersionUtil }                            from '../../shared/utils/ArtifactVersionUtil.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { LARGEST_STORED_FILE_BYTES }                      from '../artifact-storage/TicketArtifacts.ts';
import { JobArtifactFolder }                              from './JobArtifactFolder.ts';

let hatchDirectory = '';

beforeEach(() => {
  hatchDirectory = createScratchDirectory('job-artifact-folder');
});

afterEach(() => {
  removeScratchDirectory(hatchDirectory);
});

test('the folder is made at launch beside the Hatch files, and a folder that is not there holds no file', () => {
  expect(JobArtifactFolder.handedOverFolderOf(JobArtifactFolder.artifactFolderOf(hatchDirectory))).toEqual({ files: [], tooLarge: [], unreadable: [] });
  expect(JobArtifactFolder.makeArtifactFolder(hatchDirectory)).toBe(join(hatchDirectory, 'artifacts'));
});

test('each file is read and hashed, a subfolder is not counted, and a file larger than forge stores is only measured', () => {
  const folder = JobArtifactFolder.makeArtifactFolder(hatchDirectory);
  writeFileSync(join(folder, 'summary.md'), 'Done.\n');
  writeFileSync(join(folder, 'empty.md'), '');
  mkdirSync(join(folder, 'drafts'));
  writeFileSync(join(folder, 'drafts', 'old.md'), 'Old.\n');
  writeFileSync(join(folder, 'large.bin'), '');
  truncateSync(join(folder, 'large.bin'), LARGEST_STORED_FILE_BYTES + 1);

  const read = JobArtifactFolder.handedOverFolderOf(folder);

  expect(read.files.map((file) => [file.fileName, file.byteCount, file.version])).toEqual([
    ['empty.md', 0, ArtifactVersionUtil.versionOfText('')],
    ['summary.md', 6, ArtifactVersionUtil.versionOfText('Done.\n')],
  ]);
  expect(read.tooLarge).toEqual([{ fileName: 'large.bin', byteCount: LARGEST_STORED_FILE_BYTES + 1 }]);
  expect(JobArtifactFolder.tooLargeFileNamesIn(folder)).toEqual(['large.bin']);
});
