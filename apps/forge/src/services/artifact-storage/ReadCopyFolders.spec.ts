/** A run's copies are read only, in the run's own folder under the ticket's, written once, and removed by run or by ticket, never past them. */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';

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

test('a second writing for the same run is refused and leaves the first copies as they are', () => {
  ReadCopyFolders.writeReadCopies(dataFolder, TICKET, 'run-1', [{ fileName: 'old.md', content: bytesOf('old') }]);
  const second = ReadCopyFolders.writeReadCopies(dataFolder, TICKET, 'run-1', [{ fileName: 'new.md', content: bytesOf('new') }]);
  expect(second).toEqual({ verdict: 'unwritable', reason: 'the run "run-1" already has its read copies' });
  const folder = join(dataFolder, 'tickets', 'read-copies', TICKET, 'run-1');
  expect(readFileSync(join(folder, 'old.md'), 'utf8')).toBe('old');
  expect(existsSync(join(folder, 'new.md'))).toBe(false);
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
  const ticketFolder = join(dataFolder, 'tickets', 'read-copies', TICKET);
  expect(ReadCopyFolders.removeReadCopiesOfRun(dataFolder, TICKET, 'run-1')).toEqual({ verdict: 'removed' });
  expect(existsSync(join(ticketFolder, 'run-1'))).toBe(false);
  expect(existsSync(join(ticketFolder, 'run-2'))).toBe(true);
  expect(ReadCopyFolders.removeReadCopiesOfTicket(dataFolder, TICKET)).toEqual({ verdict: 'removed' });
  expect(existsSync(join(dataFolder, 'tickets', 'read-copies', TICKET))).toBe(false);
});

test('the copies of every run that is not live go, and a live run\'s copies stay', () => {
  for (const runIdentity of ['run-1', 'run-2', 'run-3']) {
    ReadCopyFolders.writeReadCopies(dataFolder, TICKET, runIdentity, [{ fileName: 'plan.md', content: bytesOf('plan') }]);
  }
  expect(ReadCopyFolders.removeReadCopiesOfEndedRuns(dataFolder, TICKET, ['run-2'])).toEqual({ verdict: 'removed' });
  expect(readdirSync(join(dataFolder, 'tickets', 'read-copies', TICKET))).toEqual(['run-2']);
  expect(ReadCopyFolders.removeReadCopiesOfEndedRuns(dataFolder, '004', [])).toEqual({ verdict: 'removed' });
  expect(ReadCopyFolders.removeReadCopiesOfEndedRuns(dataFolder, '..', []).verdict).toBe('unremovable');
});

test('a ticket number or a run identity that would leave the ticket\'s copies is refused, and nothing outside them is removed', () => {
  ReadCopyFolders.writeReadCopies(dataFolder, TICKET, 'run-1', [{ fileName: 'plan.md', content: bytesOf('plan') }]);
  const storedRecord = join(dataFolder, 'tickets', TICKET, 'meta.json');
  mkdirSync(join(dataFolder, 'tickets', TICKET), { recursive: true });
  writeFileSync(storedRecord, '{}');
  for (const runIdentity of ['..', '', '.', 'a/b']) {
    expect(ReadCopyFolders.removeReadCopiesOfRun(dataFolder, TICKET, runIdentity).verdict).toBe('unremovable');
    expect(ReadCopyFolders.readCopyFolderOf(dataFolder, TICKET, runIdentity)).toBeNull();
  }
  for (const ticketNumber of ['..', '', 'read-copies', 'abc']) {
    expect(ReadCopyFolders.removeReadCopiesOfTicket(dataFolder, ticketNumber).verdict).toBe('unremovable');
    expect(ReadCopyFolders.writeReadCopies(dataFolder, ticketNumber, 'run-2', []).verdict).toBe('unwritable');
  }
  expect(existsSync(storedRecord)).toBe(true);
  expect(existsSync(join(dataFolder, 'tickets', 'read-copies', TICKET, 'run-1', 'plan.md'))).toBe(true);
});
