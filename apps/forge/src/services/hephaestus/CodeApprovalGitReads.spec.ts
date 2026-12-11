/**
 * A ticket's code change as a client asks for it: the branch's commit, where it left its target, its commits, its files with their counts
 * and git's diff of the same range, each answered from `src/testing/RecordedGit.ts`. A branch git cannot resolve is no branch.
 */
import { afterEach, beforeEach, expect } from 'bun:test';

import type { TicketLine }                                        from '../../domain/tracker-model/@types/Track.ts';
import { branchNamesOf }                                          from '../../shared/BranchNames.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }         from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                  from '../../testing/ToolGuard.ts';
import { ticketCodeChangeGitReadsOf }                             from './CodeApprovalGitReads.ts';

const recordedGit = useRecordedGit();

const MAIN_LINE = 'main';
const TICKET_ID = '001';
const BRANCH_COMMIT = '3'.repeat(40);
const FORK_POINT = '4'.repeat(40);
const ON_THE_MAIN_LINE: TicketLine = { kind: 'main-line' };

let repositoryRoot = '';

beforeEach(() => {
  repositoryRoot = createScratchDirectory('code-approval-git-reads');
});

afterEach(() => {
  removeScratchDirectory(repositoryRoot);
});

function gitReads() {
  return ticketCodeChangeGitReadsOf({
    repositoryRoot, mainLine: MAIN_LINE, branchNames: branchNamesOf(null), ticketLineOf: () => ON_THE_MAIN_LINE,
  });
}

function branchResolvedStep(branch: string) {
  return {
    gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `refs/heads/${branch}^{commit}`],
    answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
    filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: BRANCH_COMMIT },
  } as const;
}

testWhenGitIsRecorded('is the branch\'s commits and files since it left the main line, with git\'s diff of that same range', async () => {
  const branch = gitReads().branchOf(TICKET_ID);
  const range = `refs/heads/${MAIN_LINE}...${BRANCH_COMMIT}`;
  const reading = await recordedGit.playStage([
    branchResolvedStep(branch),
    {
      gitArguments: ['merge-base', '--end-of-options', `refs/heads/${MAIN_LINE}`, BRANCH_COMMIT],
      answeredAs:   GIT_CALL_SHAPES.FORK_POINT_OF_A_BRANCH,
      filledIn:     { [RECORDED_PLACEHOLDERS.FIRST_TIP]: FORK_POINT },
    },
    {
      gitArguments: ['log', '-z', '--reverse', '--no-show-signature', '--format=%H%x00%an%x00%s', '--end-of-options', `refs/heads/${MAIN_LINE}..${BRANCH_COMMIT}`, '--'],
      answeredAs:   GIT_CALL_SHAPES.COMMITS_SINCE_THE_TARGET,
      filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: BRANCH_COMMIT },
    },
    {
      gitArguments: ['diff', '--numstat', '-z', '--no-renames', '--no-ext-diff', '--no-textconv', '--end-of-options', range, '--'],
      answeredAs:   GIT_CALL_SHAPES.FILES_SINCE_THE_TARGET,
    },
    {
      gitArguments: ['diff', '--no-color', '--no-renames', '--no-ext-diff', '--no-textconv', '--end-of-options', range, '--'],
      answeredAs:   GIT_CALL_SHAPES.DIFF_SINCE_THE_TARGET,
    },
  ], async () => gitReads().changeWithDiffOf(TICKET_ID));

  expect(reading.verdict === 'read' ? reading.change : reading).toEqual({
    fromCommit: FORK_POINT,
    toCommit:   BRANCH_COMMIT,
    commits:    [{ commit: BRANCH_COMMIT, authorName: 'Alex Example', subject: 'Change base.ts' }],
    files:      [{ path: 'base.ts', linesAdded: 1, linesRemoved: 1 }, { path: 'feature.ts', linesAdded: 1, linesRemoved: 0 }],
  });
  expect(reading.verdict === 'read' ? reading.diffText : '').toContain('+export const feature = true;');
});

testWhenGitIsRecorded('of a branch git cannot resolve is no branch, and git is asked nothing more', async () => {
  const branch = gitReads().branchOf(TICKET_ID);
  const reading = await recordedGit.playStage([{
    gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `refs/heads/${branch}^{commit}`],
    answeredAs:   GIT_CALL_SHAPES.RESOLVED_MISSING_REVISION,
  }], async () => gitReads().changeWithDiffOf(TICKET_ID));

  expect(reading).toEqual({ verdict: 'no-branch' });
});
