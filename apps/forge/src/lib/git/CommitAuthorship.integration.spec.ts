/**
 * `readCommitAuthorship` against real git: the author's name and address and the committer's time of a commit, the same under a
 * `log.showSignature` setting that would print gpg's lines into the answer, and a commit git does not hold read as unreadable.
 */
import { afterEach, expect, test } from 'bun:test';

import { commitFile, createScratchGitRepository, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { readCommitAuthorship }                                           from './CommitAuthorship.ts';
import { GitProcess }                                                     from './GitProcess.ts';

const scratchDirectories: string[] = [];

afterEach(() => {
  for (const directory of scratchDirectories.splice(0)) removeScratchDirectory(directory);
});

function repositoryWithACommit(): { repositoryDirectory: string; commit: string } {
  const repositoryDirectory = createScratchGitRepository('commit-authorship');
  scratchDirectories.push(repositoryDirectory);
  return { repositoryDirectory, commit: commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n').trim() };
}

test('reads the author and the commit time of a commit, as the commit holds them', () => {
  const { repositoryDirectory, commit } = repositoryWithACommit();
  const reading = readCommitAuthorship(repositoryDirectory, commit);
  expect(reading).toMatchObject({ verdict: 'read', authorship: { authorName: 'Alex Example', authorEmail: 'alex.example@example.com' } });
  expect(reading.verdict === 'read' ? reading.authorship.committedAt : '').toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/u);
});

test('reads the same author where the repository sets log.showSignature', () => {
  const { repositoryDirectory, commit } = repositoryWithACommit();
  GitProcess.run(repositoryDirectory, ['config', 'log.showSignature', 'true']);
  expect(readCommitAuthorship(repositoryDirectory, commit)).toMatchObject({ verdict: 'read', authorship: { authorName: 'Alex Example' } });
});

test('reads a commit the repository does not hold as unreadable, never an author left empty', () => {
  const { repositoryDirectory } = repositoryWithACommit();
  expect(readCommitAuthorship(repositoryDirectory, '0123456789abcdef0123456789abcdef01234567').verdict).toBe('unreadable');
});
