/**
 * Git's output of a change read as values. What matters: a subject or a path with tabs or spaces stays whole, a binary file counts no lines,
 * a patch that touches a file in two commits counts it once with its lines summed, and output in no known shape reads as `null`.
 */
import { describe, expect, test } from 'bun:test';

import { CodeChangeOutputUtil } from './CodeChangeOutputUtil.ts';

const FIRST_COMMIT  = '1111111111111111111111111111111111111111';
const SECOND_COMMIT = '2222222222222222222222222222222222222222';

describe('the commits of a log', () => {
  test('reads each commit with its author and its subject, in the order git printed them', () => {
    const output = `${FIRST_COMMIT}\0Alex Example\0Start the retry delay at 30 seconds\0\n${SECOND_COMMIT}\0Builder\0Test\tthat a fifth failure parks\0`;
    expect(CodeChangeOutputUtil.commitsOfLog(output)).toEqual([
      { commit: FIRST_COMMIT, authorName: 'Alex Example', subject: 'Start the retry delay at 30 seconds' },
      { commit: SECOND_COMMIT, authorName: 'Builder', subject: 'Test\tthat a fifth failure parks' },
    ]);
  });

  test('reads no commit from an empty range, and nothing from output missing a field', () => {
    expect(CodeChangeOutputUtil.commitsOfLog('')).toEqual([]);
    expect(CodeChangeOutputUtil.commitsOfLog(`${FIRST_COMMIT}\0Builder\0`)).toBeNull();
  });
});

describe('the files of a numstat', () => {
  test('reads each file with its counts in path order, a binary file with none, a path with spaces whole', () => {
    const output = '48\t6\tsrc/worker.ts\0-\t-\tassets/logo.png\0' + '3\t0\tdocs/a file.md\0';
    expect(CodeChangeOutputUtil.fileChangesOfNumstat(output)).toEqual([
      { path: 'assets/logo.png', linesAdded: null, linesRemoved: null },
      { path: 'docs/a file.md', linesAdded: 3, linesRemoved: 0 },
      { path: 'src/worker.ts', linesAdded: 48, linesRemoved: 6 },
    ]);
  });

  test('reads nothing from an entry in no numstat shape', () => {
    expect(CodeChangeOutputUtil.fileChangesOfNumstat('src/worker.ts\0')).toBeNull();
  });
});

describe('the files of a patch', () => {
  const patch = [
    'diff --git a/src/worker.ts b/src/worker.ts',
    '--- a/src/worker.ts',
    '+++ b/src/worker.ts',
    '@@ -1,3 +1,3 @@',
    ' const delay = 60;',
    '-const attempts = 4;',
    '+const attempts = 5;',
    '+const parked = true;',
    'diff --git a/src/old.ts b/src/old.ts',
    '--- a/src/old.ts',
    '+++ /dev/null',
    '@@ -1 +0,0 @@',
    '-export const old = 1;',
    'diff --git a/logo.png b/logo.png',
    'Binary files a/logo.png and b/logo.png differ',
    'diff --git a/src/worker.ts b/src/worker.ts',
    '--- a/src/worker.ts',
    '+++ b/src/worker.ts',
    '@@ -5 +5 @@',
    '--- a comment line that starts with two dashes',
    '+++ a comment line that starts with three pluses',
  ].join('\n');

  test('counts each file once, summing its hunks over every commit, a deleted file by its old path and a binary file with no counts', () => {
    expect(CodeChangeOutputUtil.fileChangesOfPatch(patch)).toEqual([
      { path: 'logo.png', linesAdded: null, linesRemoved: null },
      { path: 'src/old.ts', linesAdded: 0, linesRemoved: 1 },
      { path: 'src/worker.ts', linesAdded: 3, linesRemoved: 2 },
    ]);
  });

  test('reads a path holding a space without the tab git ends its header with, and a quoted path unquoted', () => {
    const spacedAndQuoted = [
      'diff --git a/docs/a file.md b/docs/a file.md',
      '--- a/docs/a file.md\t',
      '+++ b/docs/a file.md\t',
      '@@ -1 +1,2 @@',
      ' # Retries',
      '+Start the delay at 30 seconds.',
      'diff --git "a/say \\"hi\\".ts" "b/say \\"hi\\".ts"',
      '--- "a/say \\"hi\\".ts"',
      '+++ "b/say \\"hi\\".ts"',
      '@@ -1 +1 @@',
      '-export const word = 1;',
      '+export const word = 2;',
    ].join('\n');
    expect(CodeChangeOutputUtil.fileChangesOfPatch(spacedAndQuoted)).toEqual([
      { path: 'docs/a file.md', linesAdded: 1, linesRemoved: 0 },
      { path: 'say "hi".ts', linesAdded: 1, linesRemoved: 1 },
    ]);
  });

  test('reads no file from an empty patch', () => {
    expect(CodeChangeOutputUtil.fileChangesOfPatch('')).toEqual([]);
  });
});

describe('two readings of files summed', () => {
  test('sums a path in both, keeps a binary file binary, and keeps path order', () => {
    const summed = CodeChangeOutputUtil.fileChangesSummed(
      [{ path: 'b.ts', linesAdded: 2, linesRemoved: 1 }, { path: 'logo.png', linesAdded: 1, linesRemoved: 0 }],
      [{ path: 'a.ts', linesAdded: 4, linesRemoved: 0 }, { path: 'b.ts', linesAdded: 1, linesRemoved: 3 }, { path: 'logo.png', linesAdded: null, linesRemoved: null }],
    );
    expect(summed).toEqual([
      { path: 'a.ts', linesAdded: 4, linesRemoved: 0 },
      { path: 'b.ts', linesAdded: 3, linesRemoved: 4 },
      { path: 'logo.png', linesAdded: null, linesRemoved: null },
    ]);
  });
});
