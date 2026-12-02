/**
 * A reader holding the file sees the whole old or the whole new content, never a prefix, and a failed write leaves the old file; links
 * and modes survive, a chain resolving as the kernel resolves it.
 */
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  statSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';
import * as fileSystem              from 'node:fs';
import { chmod, readFile, readdir } from 'node:fs/promises';
import { join }                     from 'node:path';
import {
  afterAll,
  expect,
  spyOn,
  test
} from 'bun:test';

import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { testWhenNotRunningAsRoot }                       from '../../testing/ToolGuard.ts';
import {
  createFileAtomically,
  createWholeFileAtomically,
  removeHeldFile,
  writeBytesAtomically,
  writeFileAtomically,
  writeFileAtomicallyThroughLinks,
  writeOwnerOnlyFileAtomically
} from './AtomicFile.ts';
import type { FileReplace }                                from './FileReplace.ts';
import { REAL_FILE_REPLACE_PRIMITIVES }                    from './FileReplaceFor.ts';
import { createPosixFileReplace }                          from './PosixFileReplace.ts';
import { HELD_FILE_RETRY_TRIES, createWindowsFileReplace } from './WindowsFileReplace.ts';


const LARGE_CONTENT_REPEATS = 200_000;
const TARGET_FILE_NAME      = 'document.json';

const scratchDirectories: string[] = [];

function trackedScratchDirectory(): string {
  const directory = createScratchDirectory('atomic-file');
  scratchDirectories.push(directory);
  return directory;
}

// The permission test may have left a directory unwritable, which would stop its removal.
afterAll(async () => {
  for (const directory of scratchDirectories) {
    await chmod(directory, 0o700).catch(() => {});
    removeScratchDirectory(directory);
  }
});

async function unexpectedLeftovers(directory: string, expectedNames: string[]): Promise<string[]> {
  return (await readdir(directory)).filter((name) => !expectedNames.includes(name));
}

test('a reader holding the file across the write sees the whole old content or the whole new one, never a prefix', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, TARGET_FILE_NAME);
  const oldContent = 'old'.repeat(LARGE_CONTENT_REPEATS);
  const newContent = 'new'.repeat(LARGE_CONTENT_REPEATS);
  writeFileSync(filePath, oldContent);

  // The reads are served off a thread pool while the main thread is blocked inside the synchronous write, so this is a real race.
  const concurrentReads = Array.from({ length: 40 }, () => readFile(filePath, 'utf8'));
  writeFileAtomically(filePath, newContent);
  const observed = await Promise.all(concurrentReads);

  const torn = observed.filter((content) => content !== oldContent && content !== newContent);
  expect(observed.length, 'the burst actually ran').toBe(40);
  expect(torn.map((content) => content.length), 'no reader saw a partial file').toEqual([]);
  expect(readFileSync(filePath, 'utf8')).toBe(newContent);
});

test('a successful write leaves no temporary file beside the target', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, TARGET_FILE_NAME);
  writeFileAtomically(filePath, '{"version":1}');
  writeFileAtomically(filePath, '{"version":1,"project":"Example Agency"}');
  expect(readFileSync(filePath, 'utf8')).toBe('{"version":1,"project":"Example Agency"}');
  expect(await unexpectedLeftovers(directory, [TARGET_FILE_NAME])).toEqual([]);
});

test('the parent directory is created when it is not there yet', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, 'example-folder', 'nested', '001-example.md');
  writeFileAtomically(filePath, '# 001 — Example\n');
  expect(readFileSync(filePath, 'utf8')).toBe('# 001 — Example\n');
});

test('a symlinked target stays a symlink and its content lands on the file it points at', async () => {
  const directory = trackedScratchDirectory();
  const realDirectory = join(directory, 'real');
  mkdirSync(realDirectory);
  const realPath = join(realDirectory, TARGET_FILE_NAME);
  const linkPath = join(directory, TARGET_FILE_NAME);
  writeFileSync(realPath, '{"version":1}');
  symlinkSync(realPath, linkPath);

  writeFileAtomically(linkPath, '{"version":1,"project":"Example Agency"}');

  expect(lstatSync(linkPath).isSymbolicLink(), 'the link is still a link').toBe(true);
  expect(readFileSync(realPath, 'utf8')).toBe('{"version":1,"project":"Example Agency"}');
  expect(await unexpectedLeftovers(realDirectory, [TARGET_FILE_NAME])).toEqual([]);
});

testWhenNotRunningAsRoot('a restricted file comes back with the same permission bits', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, TARGET_FILE_NAME);
  writeFileSync(filePath, '{"version":1}', { mode: 0o600 });
  writeFileAtomically(filePath, '{"version":1,"project":"Example Agency"}');
  expect(statSync(filePath).mode & 0o777).toBe(0o600);
});

// The mode handed to `open` is masked by the umask, so a group- or world-writable file would lose those bits without an explicit `fchmod`.
test('a file with bits the umask would mask comes back with the same permission bits', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, TARGET_FILE_NAME);
  writeFileSync(filePath, '{"version":1}');
  chmodSync(filePath, 0o666);
  const previousUmask = process.umask(0o022);
  try {
    writeFileAtomically(filePath, '{"version":1,"project":"Example Agency"}');
  } finally {
    process.umask(previousUmask);
  }
  expect(statSync(filePath).mode & 0o777).toBe(0o666);
});

test('an owner-only write is 0600 from the temporary file\'s creation through the rename, under an open umask too', () => {
  const target = join(trackedScratchDirectory(), 'secret');
  const temporaryModes: number[] = [];
  const real = createPosixFileReplace(REAL_FILE_REPLACE_PRIMITIVES);
  const inspecting: FileReplace = {
    ...real,
    replaceFile: (temporaryPath, finalPath) => {
      temporaryModes.push(statSync(temporaryPath).mode & 0o777);
      return real.replaceFile(temporaryPath, finalPath);
    },
  };
  const previousUmask = process.umask(0);
  try {
    writeOwnerOnlyFileAtomically(target, 'example', inspecting);
  } finally {
    process.umask(previousUmask);
  }
  expect(temporaryModes).toEqual([0o600]);
  expect(statSync(target).mode & 0o777).toBe(0o600);
  writeFileSync(target, 'wider');
  chmodSync(target, 0o644);
  writeOwnerOnlyFileAtomically(target, 'example');
  expect(statSync(target).mode & 0o777).toBe(0o600);
});

test('an owner-only write of bytes stores every byte as it is, none of them read as text', () => {
  const target = join(trackedScratchDirectory(), TARGET_FILE_NAME);
  const bytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0xfe, 0x0a]);
  writeOwnerOnlyFileAtomically(target, bytes);
  expect([...readFileSync(target)]).toEqual([...bytes]);
  expect(statSync(target).mode & 0o777).toBe(0o600);
});

test('a replacing write and a create-whole write of bytes store every byte as it is, none of them read as text', () => {
  const directory = trackedScratchDirectory();
  const bytes = Uint8Array.from([0xef, 0xbb, 0xbf, 0x00, 0xff, 0xfe, 0xc3, 0x28]);
  writeBytesAtomically(join(directory, 'replaced'), bytes);
  expect(createWholeFileAtomically(join(directory, 'created'), bytes)).toBe('created');
  expect([...readFileSync(join(directory, 'replaced'))]).toEqual([...bytes]);
  expect([...readFileSync(join(directory, 'created'))]).toEqual([...bytes]);
});

testWhenNotRunningAsRoot('a write that cannot be performed leaves the previous file exactly as it was', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, TARGET_FILE_NAME);
  writeFileSync(filePath, '{"version":1}');
  await chmod(directory, 0o500);

  expect(() => writeFileAtomically(filePath, '{"version":1,"project":"Example Agency"}')).toThrow();

  await chmod(directory, 0o700);
  expect(readFileSync(filePath, 'utf8')).toBe('{"version":1}');
  expect(await unexpectedLeftovers(directory, [TARGET_FILE_NAME])).toEqual([]);
});

// A disk that fills partway stores a short count with no error, then refuses the next write; a spy plays it, since no spec can fill one.
test('a write the disk cuts short leaves the previous file exactly as it was and no temporary file', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, TARGET_FILE_NAME);
  writeFileSync(filePath, '{"version":1}');
  const realWriteSync = fileSystem.writeSync;
  let writeCount = 0;
  const fillingDisk = spyOn(fileSystem, 'writeSync').mockImplementation(((descriptor: number, buffer: Uint8Array, offset: number, length: number) => {
    writeCount += 1;
    if (writeCount > 1) throw Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' });
    return realWriteSync(descriptor, buffer, offset, Math.floor(length / 2));
  }) as typeof fileSystem.writeSync);
  try {
    expect(() => writeFileAtomically(filePath, '{"version":1,"project":"Example Agency"}')).toThrow('ENOSPC');
  } finally {
    fillingDisk.mockRestore();
  }

  expect(readFileSync(filePath, 'utf8')).toBe('{"version":1}');
  expect(await unexpectedLeftovers(directory, [TARGET_FILE_NAME])).toEqual([]);
});

test('an empty string is a legitimate content, not a no-op', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, 'empty.txt');
  writeFileSync(filePath, 'previous');
  writeFileAtomically(filePath, '');
  expect(readFileSync(filePath, 'utf8')).toBe('');
  expect(existsSync(filePath)).toBe(true);
});

test('the create-exclusive write creates a missing file whole and leaves no temporary file beside it', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, TARGET_FILE_NAME);

  expect(createFileAtomically(filePath, 'created')).toBe('created');

  expect(readFileSync(filePath, 'utf8')).toBe('created');
  expect(await unexpectedLeftovers(directory, [TARGET_FILE_NAME])).toEqual([]);
});

// The guarantee a first write rests on: no path through it can truncate a file that already exists.
test('the create-exclusive write refuses an existing file, leaving its bytes and no temporary file behind', async () => {
  const directory = trackedScratchDirectory();
  const filePath = join(directory, TARGET_FILE_NAME);
  writeFileSync(filePath, 'existing content');

  expect(createFileAtomically(filePath, 'new content')).toBe('already-exists');

  expect(readFileSync(filePath, 'utf8')).toBe('existing content');
  expect(await unexpectedLeftovers(directory, [TARGET_FILE_NAME])).toEqual([]);
});

/** `temporary/dotfiles` is a symlinked folder, and the link inside it climbs out with `..`: spelled, that lands on `temporary/shared`. */
function linkChainThroughASymlinkedFolder(directory: string): { linkPath: string; realPath: string; spelledStrayFolder: string } {
  mkdirSync(join(directory, 'Dropbox', 'dotfiles'), { recursive: true });
  mkdirSync(join(directory, 'Dropbox', 'shared'));
  mkdirSync(join(directory, 'repository'));
  symlinkSync(join(directory, 'Dropbox', 'dotfiles'), join(directory, 'dotfiles'));
  symlinkSync('../shared/CLAUDE.md', join(directory, 'Dropbox', 'dotfiles', 'CLAUDE.md'));
  const linkPath = join(directory, 'repository', 'CLAUDE.md');
  symlinkSync('../dotfiles/CLAUDE.md', linkPath);
  return { linkPath, realPath: join(directory, 'Dropbox', 'shared', 'CLAUDE.md'), spelledStrayFolder: join(directory, 'shared') };
}

test('writing through a relative dangling link keeps the link and creates its target beside the folder the link sits in', async () => {
  const directory = trackedScratchDirectory();
  mkdirSync(join(directory, 'case'));
  mkdirSync(join(directory, 'shared'));
  const linkPath = join(directory, 'case', 'CLAUDE.md');
  symlinkSync('../shared/CLAUDE.md', linkPath);

  writeFileAtomicallyThroughLinks(linkPath, '# Example Agency\n');

  expect(lstatSync(linkPath).isSymbolicLink(), 'the link is still a link').toBe(true);
  expect(readlinkSync(linkPath)).toBe('../shared/CLAUDE.md');
  expect(readFileSync(join(directory, 'shared', 'CLAUDE.md'), 'utf8')).toBe('# Example Agency\n');
});

test('writing through a two-hop dangling chain keeps both links and creates the last, missing path', async () => {
  const directory = trackedScratchDirectory();
  const firstLinkPath = join(directory, 'CLAUDE.md');
  const secondLinkPath = join(directory, 'AGENTS.md');
  symlinkSync('AGENTS.md', firstLinkPath);
  symlinkSync('missing-instructions.md', secondLinkPath);

  writeFileAtomicallyThroughLinks(firstLinkPath, '# Example Agency\n');

  expect(lstatSync(firstLinkPath).isSymbolicLink()).toBe(true);
  expect(lstatSync(secondLinkPath).isSymbolicLink()).toBe(true);
  expect(readFileSync(join(directory, 'missing-instructions.md'), 'utf8')).toBe('# Example Agency\n');
});

test('a path that is no link, present or absent, is written in place', async () => {
  const directory = trackedScratchDirectory();
  const presentPath = join(directory, 'CLAUDE.md');
  const absentPath = join(directory, 'absent.md');
  writeFileSync(presentPath, '# Example Agency\n');

  writeFileAtomicallyThroughLinks(presentPath, 'rewritten\n');
  writeFileAtomicallyThroughLinks(absentPath, 'created\n');

  expect(readFileSync(presentPath, 'utf8')).toBe('rewritten\n');
  expect(readFileSync(absentPath, 'utf8')).toBe('created\n');
  expect(await unexpectedLeftovers(directory, ['CLAUDE.md', 'absent.md'])).toEqual([]);
});

// Following a relative hop by its spelling would write a stray file under `temporary/shared` and leave the real file unchanged.
test('a live chain whose relative hop climbs out of a symlinked folder writes the file the kernel resolves', async () => {
  const directory = trackedScratchDirectory();
  const { linkPath, realPath, spelledStrayFolder } = linkChainThroughASymlinkedFolder(directory);
  writeFileSync(realPath, '# Real\n');

  writeFileAtomicallyThroughLinks(linkPath, '# Rewritten\n');

  expect(readFileSync(realPath, 'utf8')).toBe('# Rewritten\n');
  expect(lstatSync(linkPath).isSymbolicLink()).toBe(true);
  expect(existsSync(spelledStrayFolder), 'no stray folder at the spelled path').toBe(false);
});

test('a dangling chain whose relative hop climbs out of a symlinked folder creates its target under the physical folder', async () => {
  const directory = trackedScratchDirectory();
  const { linkPath, realPath, spelledStrayFolder } = linkChainThroughASymlinkedFolder(directory);

  writeFileAtomicallyThroughLinks(linkPath, '# Created\n');

  expect(readFileSync(realPath, 'utf8')).toBe('# Created\n');
  expect(lstatSync(linkPath).isSymbolicLink()).toBe(true);
  expect(existsSync(spelledStrayFolder), 'no stray folder at the spelled path').toBe(false);
});

// Answering the link itself would let the rename replace the link with a regular file.
test('a link cycle is refused with ELOOP and stays a link', async () => {
  const directory = trackedScratchDirectory();
  const firstLinkPath = join(directory, 'first.md');
  symlinkSync('second.md', firstLinkPath);
  symlinkSync('first.md', join(directory, 'second.md'));

  expect(() => writeFileAtomicallyThroughLinks(firstLinkPath, 'content')).toThrow(expect.objectContaining({ code: 'ELOOP' }));

  expect(lstatSync(firstLinkPath).isSymbolicLink()).toBe(true);
  expect(readlinkSync(firstLinkPath)).toBe('second.md');
  expect(await unexpectedLeftovers(directory, ['first.md', 'second.md'])).toEqual([]);
});

function windowsFileReplaceFailingRenames(failedTries: number): FileReplace {
  let triesMade = 0;
  return createWindowsFileReplace({
    ...REAL_FILE_REPLACE_PRIMITIVES,
    wait:   () => {},
    rename: (fromPath, toPath) => {
      triesMade += 1;
      if (triesMade <= failedTries) throw Object.assign(new Error('held'), { code: 'EBUSY' });
      renameSync(fromPath, toPath);
    },
  });
}

test('a write onto a file held for fewer tries than the budget lands', async () => {
  const directory = trackedScratchDirectory();
  const targetPath = join(directory, TARGET_FILE_NAME);

  writeFileAtomically(targetPath, 'new', windowsFileReplaceFailingRenames(HELD_FILE_RETRY_TRIES - 1));

  expect(await readFile(targetPath, 'utf8')).toBe('new');
  expect(await readdir(directory)).toEqual([TARGET_FILE_NAME]);
});

test('a write onto a file held past the budget throws what held it and leaves the old file', async () => {
  const directory = trackedScratchDirectory();
  const targetPath = join(directory, TARGET_FILE_NAME);
  writeFileSync(targetPath, 'old');

  expect(() => writeFileAtomically(targetPath, 'new', windowsFileReplaceFailingRenames(HELD_FILE_RETRY_TRIES))).toThrow(expect.objectContaining({ code: 'EBUSY' }));

  expect(await readFile(targetPath, 'utf8')).toBe('old');
  expect(await readdir(directory)).toEqual([TARGET_FILE_NAME]);
});

test('removing a held file throws what held it once the tries are spent', () => {
  const fileReplace = createPosixFileReplace({
    ...REAL_FILE_REPLACE_PRIMITIVES,
    unlink: () => {
      throw Object.assign(new Error('held'), { code: 'EACCES' });
    },
  });

  expect(() => removeHeldFile('/held', fileReplace)).toThrow(expect.objectContaining({ code: 'EACCES' }));
});

test('where links fail a create still lands, and a create that must be whole is refused, cleaning its temporary file', async () => {
  const directory = trackedScratchDirectory();
  const fileReplace = createPosixFileReplace({
    ...REAL_FILE_REPLACE_PRIMITIVES,
    link: () => {
      throw Object.assign(new Error('no links here'), { code: 'EPERM' });
    },
  });

  expect(createFileAtomically(join(directory, 'created'), 'contents', fileReplace)).toBe('created');
  expect(() => createWholeFileAtomically(join(directory, 'whole'), 'contents', fileReplace)).toThrow('no links here');

  expect(await readFile(join(directory, 'created'), 'utf8')).toBe('contents');
  expect(await readdir(directory)).toEqual(['created']);
});

test('a dangling link into a folder that does not exist is refused with ENOENT and creates no folder', async () => {
  const directory = trackedScratchDirectory();
  const linkPath = join(directory, 'CLAUDE.md');
  symlinkSync('missing-folder/CLAUDE.md', linkPath);

  expect(() => writeFileAtomicallyThroughLinks(linkPath, 'content')).toThrow(expect.objectContaining({ code: 'ENOENT' }));

  expect(existsSync(join(directory, 'missing-folder'))).toBe(false);
  expect(readlinkSync(linkPath)).toBe('missing-folder/CLAUDE.md');
});
