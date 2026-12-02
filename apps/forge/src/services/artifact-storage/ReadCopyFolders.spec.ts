/** A run's copies are read only, in the run's own folder under the ticket's, replaced whole by a second writing, and removed by run or by ticket. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join }                               from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { ReadCopyFolders }                                from './ReadCopyFolders.ts';

const TICKET = '003';
const PERMISSION_BITS = 0o777;
const WRITE_BITS = 0o222;

let dataFolder = '';

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

beforeEach(() => {
  dataFolder = createScratchDirectory('read-copy-folders');
});

afterEach(() => {
  removeScratchDirectory(dataFolder);
});

test('each copy is written read only, one file per name, in the run\'s folder', () => {
  const copies = [{ fileName: 'plan.md', content: bytesOf('plan') }, { fileName: 'meta.json', content: bytesOf('{}') }];
  const writing = ReadCopyFolders.writeReadCopies(dataFolder, TICKET, 'run-1', copies);
  const folder = join(dataFolder, 'tickets', 'read-copies', TICKET, 'run-1');
  expect(ReadCopyFolders.readCopyFolderOf(dataFolder, TICKET, 'run-1')).toBe(folder);
  expect(writing).toEqual({ verdict: 'written', filePaths: [join(folder, 'plan.md'), join(folder, 'meta.json')] });
  expect(readFileSync(join(folder, 'plan.md'), 'utf8')).toBe('plan');
  expect(statSync(join(folder, 'plan.md')).mode & PERMISSION_BITS & WRITE_BITS).toBe(0);
});

test('a second writing for the same run replaces the first whole', () => {
  ReadCopyFolders.writeReadCopies(dataFolder, TICKET, 'run-1', [{ fileName: 'old.md', content: bytesOf('old') }]);
  ReadCopyFolders.writeReadCopies(dataFolder, TICKET, 'run-1', [{ fileName: 'new.md', content: bytesOf('new') }]);
  expect(existsSync(join(ReadCopyFolders.readCopyFolderOf(dataFolder, TICKET, 'run-1'), 'old.md'))).toBe(false);
});

test('a name that would leave the run\'s folder is refused and nothing is written', () => {
  const writing = ReadCopyFolders.writeReadCopies(dataFolder, TICKET, 'run-1', [{ fileName: '../escape.md', content: bytesOf('x') }]);
  expect(writing).toEqual({ verdict: 'unwritable', reason: '"../escape.md" is not a name a read copy can have' });
  expect(existsSync(join(dataFolder, 'tickets'))).toBe(false);
});

test('copies go by run, and every run\'s copies go with the ticket', () => {
  for (const runIdentity of ['run-1', 'run-2']) {
    ReadCopyFolders.writeReadCopies(dataFolder, TICKET, runIdentity, [{ fileName: 'plan.md', content: bytesOf('plan') }]);
  }
  ReadCopyFolders.removeReadCopiesOfRun(dataFolder, TICKET, 'run-1');
  expect(existsSync(ReadCopyFolders.readCopyFolderOf(dataFolder, TICKET, 'run-1'))).toBe(false);
  expect(existsSync(ReadCopyFolders.readCopyFolderOf(dataFolder, TICKET, 'run-2'))).toBe(true);
  ReadCopyFolders.removeReadCopiesOfTicket(dataFolder, TICKET);
  expect(existsSync(join(dataFolder, 'tickets', 'read-copies', TICKET))).toBe(false);
});
