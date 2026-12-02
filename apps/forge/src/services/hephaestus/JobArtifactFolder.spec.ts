/** The job folder as Hephaestus lists and reads it: its own regular files only, a too large one only measured, a link never followed. */
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';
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
  const missing = JobArtifactFolder.handedOverFolderOf(JobArtifactFolder.artifactFolderOf(hatchDirectory));
  expect([missing.listed, missing.tooLarge, missing.unreadable]).toEqual([[], [], []]);
  expect(JobArtifactFolder.makeArtifactFolder(hatchDirectory)).toBe(join(hatchDirectory, 'hand-over'));
});

test('the listing measures the folder\'s own files and reads none; a file is read and hashed only when asked for', () => {
  const folder = JobArtifactFolder.makeArtifactFolder(hatchDirectory);
  writeFileSync(join(folder, 'summary.md'), 'Done.\n');
  writeFileSync(join(folder, 'empty.md'), '');
  mkdirSync(join(folder, 'drafts'));
  writeFileSync(join(folder, 'drafts', 'old.md'), 'Old.\n');
  writeFileSync(join(folder, 'large.bin'), '');
  truncateSync(join(folder, 'large.bin'), LARGEST_STORED_FILE_BYTES + 1);

  const listed = JobArtifactFolder.handedOverFolderOf(folder);

  expect(listed.listed).toEqual([{ fileName: 'empty.md', byteCount: 0 }, { fileName: 'summary.md', byteCount: 6 }]);
  expect(listed.tooLarge).toEqual([{ fileName: 'large.bin', byteCount: LARGEST_STORED_FILE_BYTES + 1 }]);
  expect(JobArtifactFolder.tooLargeFileNamesIn(folder)).toEqual(['large.bin']);
  const read = listed.read(['summary.md', 'empty.md']);
  expect(read.files.map((file) => [file.fileName, file.byteCount, file.version])).toEqual([
    ['summary.md', 6, ArtifactVersionUtil.versionOfText('Done.\n')],
    ['empty.md', 0, ArtifactVersionUtil.versionOfText('')],
  ]);
  expect(read.unreadable).toEqual([]);
});

test('a linked file is named unreadable and never read, and a linked folder holds no file', () => {
  const secret = join(hatchDirectory, 'secret.txt');
  writeFileSync(secret, 'Private.\n');
  const folder = JobArtifactFolder.makeArtifactFolder(hatchDirectory);
  symlinkSync(secret, join(folder, 'summary.md'));

  const listed = JobArtifactFolder.handedOverFolderOf(folder);
  expect(listed.listed).toEqual([]);
  expect(listed.unreadable).toEqual(['summary.md']);
  expect(listed.read(['summary.md'])).toEqual({ files: [], unreadable: ['summary.md'] });

  const elsewhere = join(hatchDirectory, 'elsewhere');
  mkdirSync(elsewhere);
  writeFileSync(join(elsewhere, 'summary.md'), 'Private.\n');
  rmSync(folder, { recursive: true });
  symlinkSync(elsewhere, folder);
  const linkedFolder = JobArtifactFolder.handedOverFolderOf(folder);
  expect([linkedFolder.listed, linkedFolder.unreadable]).toEqual([[], []]);
  expect(linkedFolder.read(['summary.md'])).toEqual({ files: [], unreadable: ['summary.md'] });
});

test('a resumed session\'s new folder gets the files of the folder it worked in, and keeps its own', () => {
  const earlier = JobArtifactFolder.makeArtifactFolder(join(hatchDirectory, 'J1'));
  const later   = JobArtifactFolder.makeArtifactFolder(join(hatchDirectory, 'J2'));
  writeFileSync(join(earlier, 'summary.md'), 'Earlier.\n');
  writeFileSync(join(earlier, 'risks.md'), 'A risk.\n');
  writeFileSync(join(later, 'risks.md'), 'Newer.\n');

  JobArtifactFolder.carryOverFiles(earlier, later);

  expect(readFileSync(join(later, 'summary.md'), 'utf8')).toBe('Earlier.\n');
  expect(readFileSync(join(later, 'risks.md'), 'utf8')).toBe('Newer.\n');
});

test('a new folder that is a link gets no file, and a file already there in its place is kept without an error', () => {
  const earlier = JobArtifactFolder.makeArtifactFolder(join(hatchDirectory, 'J1'));
  writeFileSync(join(earlier, 'summary.md'), 'Earlier.\n');
  const elsewhere = join(hatchDirectory, 'elsewhere');
  mkdirSync(elsewhere);
  writeFileSync(join(elsewhere, 'summary.md'), 'Kept.\n');
  const later = JobArtifactFolder.artifactFolderOf(join(hatchDirectory, 'J2'));
  mkdirSync(join(hatchDirectory, 'J2'));
  symlinkSync(elsewhere, later);

  expect(() => JobArtifactFolder.carryOverFiles(earlier, later)).not.toThrow();
  expect(readdirSync(elsewhere)).toEqual(['summary.md']);
  expect(readFileSync(join(elsewhere, 'summary.md'), 'utf8')).toBe('Kept.\n');
});

test('a link in the new folder in place of a carried file is never written through', () => {
  const earlier = JobArtifactFolder.makeArtifactFolder(join(hatchDirectory, 'J1'));
  const later   = JobArtifactFolder.makeArtifactFolder(join(hatchDirectory, 'J2'));
  writeFileSync(join(earlier, 'summary.md'), 'Earlier.\n');
  const outside = join(hatchDirectory, 'outside.md');
  symlinkSync(outside, join(later, 'summary.md'));

  expect(() => JobArtifactFolder.carryOverFiles(earlier, later)).not.toThrow();
  expect(readdirSync(hatchDirectory).includes('outside.md')).toBe(false);
});
