/** Who made a commit and when it was committed, as git records them in the commit itself. */
import type { GitRunFailure } from './@types/GitProblem.ts';
import { GitProcess }         from './GitProcess.ts';

/** The author's name and address, and the committer's time in strict ISO 8601, as the commit holds them. */
export interface CommitAuthorship {
  authorName:  string;
  authorEmail: string;
  committedAt: string;
}

export type CommitAuthorshipReading = { verdict: 'read'; authorship: CommitAuthorship } | { verdict: 'unreadable'; problem: GitRunFailure };

/** NUL between the fields, which no name, address or time holds. */
const AUTHORSHIP_FORMAT = '--format=%an%x00%ae%x00%cI';

const AUTHORSHIP_FIELD_COUNT = 3;

/**
 * A commit git cannot show, or an answer not of three fields, is `unreadable`, never an author left empty. `--no-show-signature`, as a
 * `log.showSignature` setting would print gpg's lines into the author's name.
 */
export function readCommitAuthorship(directory: string, commit: string): CommitAuthorshipReading {
  const logArguments = ['log', '-1', '--no-show-signature', AUTHORSHIP_FORMAT, '--end-of-options', commit, '--'];
  const run = GitProcess.run(directory, logArguments);
  if (!GitProcess.succeeded(run)) return { verdict: 'unreadable', problem: GitProcess.failureOf(run, logArguments) };
  const fields = run.standardOutput.replace(/\n$/u, '').split('\0');
  const [authorName, authorEmail, committedAt] = fields;
  if (fields.length !== AUTHORSHIP_FIELD_COUNT || authorName === undefined || authorEmail === undefined || committedAt === undefined) {
    return { verdict: 'unreadable', problem: GitProcess.failureOf(run, logArguments) };
  }
  return { verdict: 'read', authorship: { authorName, authorEmail, committedAt } };
}
