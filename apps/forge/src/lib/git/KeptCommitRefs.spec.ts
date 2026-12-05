/**
 * The names the kept refs hand git, with git never started. What matters is that no caller text becomes a command: a name with a line break
 * or a space would add a line to the `update-ref --stdin` transaction, and a prefix with a glob character would list, and so drop, refs past
 * it. Each refusal is the failure of a git that was not started, so a caller handles it as every other failed keep or drop.
 */
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test
} from 'bun:test';

import { GitProcess }                                             from './GitProcess.ts';
import { KeptCommitRefs, type DropOutcome, type KeptRefsReading } from './KeptCommitRefs.ts';

const REPOSITORY_DIRECTORY = '/example/repository';
const COMMIT = 'a'.repeat(40);
const OTHER_COMMIT = 'b'.repeat(40);
const KEPT_PREFIX = 'refs/example-program/kept/example-tracker/003/';

let gitRunWatch: ReturnType<typeof spyOn<typeof GitProcess, 'run'>>;

beforeAll(() => {
  gitRunWatch = spyOn(GitProcess, 'run').mockImplementation(() => {
    throw new Error('the refused name started git');
  });
});

beforeEach(() => {
  gitRunWatch.mockClear();
});

afterAll(() => {
  gitRunWatch.mockRestore();
});

describe('a keep', () => {
  test.each([
    ['a line break in the ref name', `${KEPT_PREFIX}${COMMIT}\ndelete refs/heads/main`, COMMIT],
    ['a space in the ref name', `${KEPT_PREFIX}${COMMIT} ${COMMIT}`, COMMIT],
    ['a line break in the commit', `${KEPT_PREFIX}${COMMIT}`, `${COMMIT}\ndelete refs/heads/main`],
    ['a nul character in the ref name', `${KEPT_PREFIX}\0${COMMIT}`, COMMIT],
  ])('with %s starts no git, for any ref of the transaction', (_case, refName, commit) => {
    const outcome = KeptCommitRefs.keepCommits(REPOSITORY_DIRECTORY, [{ refName: `${KEPT_PREFIX}${OTHER_COMMIT}`, commit: OTHER_COMMIT }, { refName, commit }]);
    expect(outcome).toEqual({ verdict: 'git-failed', problem: { code: 'git-not-started', gitArguments: ['update-ref', '--stdin'] } });
    expect(gitRunWatch).not.toHaveBeenCalled();
  });
});

describe('a listing and a drop', () => {
  test.each([
    ['a glob star', 'refs/example-program/kept/*/003/'],
    ['a question mark', 'refs/example-program/kept/example-tracker/00?/'],
    ['a bracket', 'refs/example-program/kept/example-tracker/[0-9]/'],
    ['a line break', 'refs/example-program/kept/example-tracker\n/003/'],
    ['no refs root, so git would read it as an option', '--format=%(refname)'],
  ])('under a prefix with %s start no git', (_case, refPrefix) => {
    const listArguments = ['for-each-ref', '--format=%(refname)%00%(objectname)', refPrefix.replace(/\/$/u, '')];
    const failure: KeptRefsReading & DropOutcome = { verdict: 'git-failed', problem: { code: 'git-not-started', gitArguments: listArguments } };
    expect(KeptCommitRefs.keptRefsUnder(REPOSITORY_DIRECTORY, refPrefix)).toEqual(failure);
    expect(KeptCommitRefs.dropKeptRefs(REPOSITORY_DIRECTORY, refPrefix)).toEqual(failure);
    expect(gitRunWatch).not.toHaveBeenCalled();
  });
});
