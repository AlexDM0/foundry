/**
 * The refs that keep recorded commits, in the ref-moves check: forge makes and drops them while other jobs run, for its own tickets and a
 * sibling tracker's, so a job is never refused for one, whether its tracker watches every ref or only its own. A ref beside them still is.
 */
import { posix } from 'node:path';

import { expect, test } from 'bun:test';

import type { GitPathStyle }     from '../../lib/git/GitPaths.ts';
import { KEPT_COMMIT_REFS_ROOT } from '../artifact-storage/TicketCommitRefs.ts';
import type { RefMovesAllowed }  from './@types/RefMoves.ts';
import { CustomsRefMovesCheck }  from './CustomsRefMovesCheck.ts';

const LINUX_STYLE: GitPathStyle = { pathModule: posix, foldsCase: false };
const OWN_WORKTREE = '/example/repository/.claude/worktrees/ticket-020';
const NO_REF_MOVES: RefMovesAllowed = {
  ownBranch: 'ticket-020', otherJobBranches: [], loggedJobBranches: [], recordedLandings: [], removedAfterLandings: [], madeTrackBranches: [], airlockWorktreeHeads: []
};
const WATCHING_ITS_OWN_REFS: RefMovesAllowed = {
  ...NO_REF_MOVES,
  watchedRefs: { mainLine: 'main', namespacePrefix: 'example/', worktreesRoot: '/example/repository/.claude/worktrees' },
};

const KEPT_OF_ANOTHER_TICKET = `${KEPT_COMMIT_REFS_ROOT}example-tracker/021/${'1'.repeat(40)}`;
const KEPT_OF_A_SIBLING_TRACKER = `${KEPT_COMMIT_REFS_ROOT}example-sibling-tracker/003/${'2'.repeat(40)}`;
const DROPPED_KEPT_REF = `${KEPT_COMMIT_REFS_ROOT}example-tracker/019/${'3'.repeat(40)}`;

test.each([
  ['watching every ref', NO_REF_MOVES],
  ['watching only its own refs', WATCHING_ITS_OWN_REFS],
])('a job whose tracker is %s is not refused when kept refs appear or go in its turn', (_watching, allowed) => {
  const snapshots = {
    launchRefs: { [DROPPED_KEPT_REF]: '3'.repeat(40) },
    nowRefs:    { [KEPT_OF_ANOTHER_TICKET]: '1'.repeat(40), [KEPT_OF_A_SIBLING_TRACKER]: '2'.repeat(40) },
  };
  expect(CustomsRefMovesCheck.foreignRefsMovedOf(LINUX_STYLE, snapshots, allowed, OWN_WORKTREE)).toEqual([]);
});

test('a ref of the program outside its kept refs still reads as moved for a tracker that watches every ref', () => {
  const besideTheKeptRefs = `${KEPT_COMMIT_REFS_ROOT.replace('/kept/', '/other/')}example`;
  const snapshots = { launchRefs: {}, nowRefs: { [besideTheKeptRefs]: '4'.repeat(40) } };
  expect(CustomsRefMovesCheck.foreignRefsMovedOf(LINUX_STYLE, snapshots, NO_REF_MOVES, OWN_WORKTREE)).toEqual([besideTheKeptRefs]);
});
