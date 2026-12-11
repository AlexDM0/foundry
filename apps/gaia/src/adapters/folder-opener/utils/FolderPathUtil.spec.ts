/**
 * The paths the folder opener opens. What matters: an absolute folder is opened, also one whose own name starts with a dot; a relative
 * path, a `.` or `..` step, the root alone and a name with an extension, which macOS may run as a program, are not.
 */
import { describe, expect, test } from 'bun:test';

import { FolderPathUtil } from './FolderPathUtil.ts';

describe('a plain folder path', () => {
  test('is an absolute path, a hidden folder and a trailing separator among them', () => {
    expect([
      '/Users/example/development/example-atelier/.forge/tickets/001',
      '/Users/example/development/example-atelier/.forge',
      '/Users/example/development/example-atelier/',
    ].map(FolderPathUtil.isPlainFolderPath)).toEqual([true, true, true]);
  });

  test('is never relative, never steps through . or .., and is not the root alone', () => {
    expect([
      'example-atelier/.forge/tickets/001',
      '/Users/example/../example/tickets/001',
      '/Users/example/./tickets/001',
      '/',
      '',
    ].map(FolderPathUtil.isPlainFolderPath)).toEqual([false, false, false, false, false]);
  });

  test('never ends in a name with an extension, which macOS may open as a program', () => {
    expect(['/Applications/Example.app', '/Users/example/Example Notes.bundle/', '/Users/example/archive.v2'].map(FolderPathUtil.isPlainFolderPath))
      .toEqual([false, false, false]);
  });
});
