/**
 * `readCommitAuthorship` against real git: the author's name and address and the committer's time of a commit, the same for a signed commit
 * where `log.showSignature` prints the signature program's lines into a plain `log`, and a commit git does not hold read as unreadable.
 */
import { chmodSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import { afterEach, expect, test } from 'bun:test';

import {
  commitFile,
  createScratchGitRepository,
  gitOutputIn,
  removeScratchDirectory
} from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsPresent } from '../../testing/ToolGuard.ts';
import { readCommitAuthorship }     from './CommitAuthorship.ts';
import { GitProcess }               from './GitProcess.ts';

/** The line the planted signature program prints, as gpg prints its check of a signature. */
const SIGNATURE_CHECK_LINE = 'gpg: Signature made by Example Agency';

const SIGNED_COMMIT_IDENTITY = 'Alex Example <alex.example@example.com> 1700000000 +0000';

const scratchDirectories: string[] = [];

afterEach(() => {
  for (const directory of scratchDirectories.splice(0)) removeScratchDirectory(directory);
});

function repositoryWithACommit(): { repositoryDirectory: string; commit: string } {
  const repositoryDirectory = createScratchGitRepository('commit-authorship');
  scratchDirectories.push(repositoryDirectory);
  return { repositoryDirectory, commit: commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n').trim() };
}

/** A commit with a signature header, which git hands to the repository's `gpg.program` to check: a program that prints one gpg line and fails. */
function signedCommitIn(repositoryDirectory: string, parent: string): string {
  const signatureProgram = join(repositoryDirectory, '.git', 'example-signature-check');
  writeFileSync(signatureProgram, `#!/bin/sh\necho '${SIGNATURE_CHECK_LINE}' >&2\nexit 1\n`);
  chmodSync(signatureProgram, 0o755);
  gitOutputIn(repositoryDirectory, ['config', 'gpg.program', signatureProgram]);
  const commitObject = [
    `tree ${gitOutputIn(repositoryDirectory, ['rev-parse', `${parent}^{tree}`])}`,
    `parent ${parent}`,
    `author ${SIGNED_COMMIT_IDENTITY}`,
    `committer ${SIGNED_COMMIT_IDENTITY}`,
    'gpgsig -----BEGIN PGP SIGNATURE-----',
    ' ',
    ' iQEzBAABCAAdFiEE',
    ' -----END PGP SIGNATURE-----',
    '',
    'Sign the example',
    '',
  ].join('\n');
  const written = GitProcess.run(repositoryDirectory, ['hash-object', '-t', 'commit', '-w', '--stdin'], 'hooks-off', commitObject);
  if (!GitProcess.succeeded(written)) throw new Error('git could not write the signed commit');
  return written.standardOutput.trim();
}

describeWhenGitIsPresent('the author of a commit', () => {
  test('reads the author and the commit time of a commit, as the commit holds them', () => {
    const { repositoryDirectory, commit } = repositoryWithACommit();
    const reading = readCommitAuthorship(repositoryDirectory, commit);
    expect(reading).toMatchObject({ verdict: 'read', authorship: { authorName: 'Alex Example', authorEmail: 'alex.example@example.com' } });
    expect(reading.verdict === 'read' ? reading.authorship.committedAt : '').toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/u);
  });

  test('reads a signed commit\'s author with no signature line where the repository sets log.showSignature', () => {
    const { repositoryDirectory, commit } = repositoryWithACommit();
    const signedCommit = signedCommitIn(repositoryDirectory, commit);
    gitOutputIn(repositoryDirectory, ['config', 'log.showSignature', 'true']);
    expect(gitOutputIn(repositoryDirectory, ['log', '-1', '--format=%an', signedCommit])).toStartWith(SIGNATURE_CHECK_LINE);

    const expectedAuthorship = { authorName: 'Alex Example', authorEmail: 'alex.example@example.com' };
    expect(readCommitAuthorship(repositoryDirectory, signedCommit)).toMatchObject({ verdict: 'read', authorship: expectedAuthorship });
  });

  test('reads a commit the repository does not hold as unreadable, never an author left empty', () => {
    const { repositoryDirectory } = repositoryWithACommit();
    expect(readCommitAuthorship(repositoryDirectory, '0123456789abcdef0123456789abcdef01234567').verdict).toBe('unreadable');
  });
});
