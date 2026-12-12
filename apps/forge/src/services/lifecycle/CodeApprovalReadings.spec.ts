/**
 * The git readings of the approval of the code, against recorded git answers. What matters: the branch's commit is the ref's, never a
 * worktree's HEAD; how far behind counts the main line's commits the branch lacks; a status names every uncommitted path once, both sides
 * of a rename; and every reading git cannot make answers `null` or `unknown`, never a guess.
 */
import { describe, expect, test } from 'bun:test';

import { commitResolved, revisionMissing }                        from '../../testing/RecordedAirlockGit.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { describeWhenGitIsRecorded }                              from '../../testing/ToolGuard.ts';
import { CodeApprovalReadings }                                   from './CodeApprovalReadings.ts';

const recordedGit = useRecordedGit();

const REPOSITORY_ROOT = '/example-agency/storefront';
const WORKTREE = '/example-agency/storefront/.example-worktrees/ticket-001';
const BRANCH_COMMIT = '1111111111111111111111111111111111111111';
const MERGE_COMMIT = '2222222222222222222222222222222222222222';

describe('the paths of a status', () => {
  test('names each uncommitted path once, in its order, untracked ones included', () => {
    expect(CodeApprovalReadings.uncommittedPathsOfStatus(' M src/basket.ts\0?? notes.txt\0MM src/basket.ts\0')).toEqual(['src/basket.ts', 'notes.txt']);
  });

  test('names both sides of a rename or a copy', () => {
    const status = 'R  src/total.ts\0src/sum.ts\0 M a file with spaces.ts\0';
    expect(CodeApprovalReadings.uncommittedPathsOfStatus(status)).toEqual(['src/total.ts', 'src/sum.ts', 'a file with spaces.ts']);
  });

  test('names nothing for a clean worktree', () => {
    expect(CodeApprovalReadings.uncommittedPathsOfStatus('')).toEqual([]);
  });
});

describeWhenGitIsRecorded('the readings against git', () => {
  test('read the branch\'s commit from its ref, and none for a branch git does not hold', async () => {
    const read = await recordedGit.playStage([commitResolved('refs/heads/ticket-001', BRANCH_COMMIT), revisionMissing('refs/heads/ticket-002')], () => Promise.resolve([
      CodeApprovalReadings.branchCommitOf(REPOSITORY_ROOT, 'ticket-001'),
      CodeApprovalReadings.branchCommitOf(REPOSITORY_ROOT, 'ticket-002'),
    ]));
    expect(read).toEqual([BRANCH_COMMIT, null]);
  });

  test('count how far behind the main line a branch is, and read nothing behind a branch git does not hold', async () => {
    const counted = await recordedGit.playStage([
      commitResolved('refs/heads/ticket-001', BRANCH_COMMIT),
      { gitArguments: ['rev-list', '--count', `${BRANCH_COMMIT}..refs/heads/main`], answeredAs: GIT_CALL_SHAPES.COUNT_OF_AN_EMPTY_RANGE },
      revisionMissing('refs/heads/ticket-002'),
    ], () => Promise.resolve([
      CodeApprovalReadings.branchReadingOf(REPOSITORY_ROOT, 'ticket-001', 'main'),
      CodeApprovalReadings.branchReadingOf(REPOSITORY_ROOT, 'ticket-002', 'main'),
    ]));
    expect(counted).toEqual([{ branchCommit: BRANCH_COMMIT, commitsBehind: 0 }, { branchCommit: null, commitsBehind: null }]);
  });

  test('count the commits an abandoned bring-up takes off as those neither where it started nor the target\'s branch holds', async () => {
    const counted = await recordedGit.playStage([
      { gitArguments: ['rev-list', '--count', `${BRANCH_COMMIT}..${MERGE_COMMIT}`, '^refs/heads/main'], answeredAs: GIT_CALL_SHAPES.COMMITS_AHEAD_ONE },
    ], () => Promise.resolve(CodeApprovalReadings.commitsTakenOffOf(WORKTREE, BRANCH_COMMIT, MERGE_COMMIT, 'main')));
    expect(counted).toBe(1);
  });

  test('read a clean worktree as holding no uncommitted path, and a modified one as its path', async () => {
    const statusArguments = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];
    const paths = await recordedGit.playStage([
      { gitArguments: statusArguments, answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_CLEAN_CHECKOUT },
      { gitArguments: statusArguments, answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_MODIFIED_PATH, filledIn: { [RECORDED_PLACEHOLDERS.PATH]: 'src/basket.ts' } },
    ], () => Promise.resolve([CodeApprovalReadings.uncommittedPathsOf(WORKTREE), CodeApprovalReadings.uncommittedPathsOf(WORKTREE)]));
    expect(paths).toEqual([[], ['src/basket.ts']]);
  });

  test('tell whether one commit descends from another', async () => {
    const verdicts = await recordedGit.playStage([
      { gitArguments: ['merge-base', '--is-ancestor', 'main', BRANCH_COMMIT], answeredAs: GIT_CALL_SHAPES.ANCESTOR_CONFIRMED },
      { gitArguments: ['merge-base', '--is-ancestor', 'main', BRANCH_COMMIT], answeredAs: GIT_CALL_SHAPES.ANCESTOR_DENIED },
    ], () => Promise.resolve([
      CodeApprovalReadings.descentOf(WORKTREE, 'main', BRANCH_COMMIT),
      CodeApprovalReadings.descentOf(WORKTREE, 'main', BRANCH_COMMIT),
    ]));
    expect(verdicts).toEqual(['descends', 'does-not-descend']);
  });
});
