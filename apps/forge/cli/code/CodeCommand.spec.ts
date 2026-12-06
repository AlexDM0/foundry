/**
 * `code approve --notes-file` reads its notes before any change: from the caller's folder, never the process's, and a file that cannot be read
 * or is not text is refused at exit 1 with its name, never thrown raw or stored garbled.
 */
import { writeFileSync } from 'node:fs';
import { join }          from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { useRecordedGitOutsideAnyRepository }             from '../../src/testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../src/testing/ScratchWorkspace.ts';
import { runCommandLine }                                 from '../Main.ts';
import { createCapturedCommandContext }                   from '../testing/CapturedCommandContext.ts';

const NOT_UTF_8_BYTES = new Uint8Array([0xc3, 0x28, 0x0a]);

let callerDirectory = '';

useRecordedGitOutsideAnyRepository();

beforeEach(() => {
  callerDirectory = createScratchDirectory('code-command');
});

afterEach(() => {
  removeScratchDirectory(callerDirectory);
});

async function runInTheCallersFolder(commandLineArguments: readonly string[]): Promise<{ exitCode: number; errorText: string }> {
  const context = createCapturedCommandContext({ currentDirectory: callerDirectory });
  const exitCode = await runCommandLine(commandLineArguments, context);
  return { exitCode, errorText: context.errorText() };
}

test('refuses a notes file that cannot be read, naming it', async () => {
  const { exitCode, errorText } = await runInTheCallersFolder(['code', 'approve', '001', '--notes-file', 'missing-notes.md']);
  expect(exitCode).toBe(1);
  expect(errorText).toContain('--notes-file missing-notes.md could not be read');
});

test('reads the notes file from the caller\'s folder, and refuses bytes that are not text', async () => {
  writeFileSync(join(callerDirectory, 'notes.md'), NOT_UTF_8_BYTES);
  const { exitCode, errorText } = await runInTheCallersFolder(['code', 'approve', '001', '--notes-file', 'notes.md']);
  expect(exitCode).toBe(1);
  expect(errorText).toContain('--notes-file notes.md is not valid UTF-8 text');
});
