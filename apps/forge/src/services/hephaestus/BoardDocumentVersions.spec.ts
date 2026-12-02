/**
 * A board document's versions are the commits of its file on the main line, as `git rev-list` lists them, newest first, whoever made each.
 * Git answers from `src/testing/RecordedGit.ts`.
 */
import { afterEach, beforeEach, expect } from 'bun:test';

import { BOARD_CONSTITUTION_PATH }                                from '../../shared/constants/BoardDocuments.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }         from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                  from '../../testing/ToolGuard.ts';
import { BoardDocumentVersions }                                  from './BoardDocumentVersions.ts';

const recordedGit = useRecordedGit();

const MAIN_LINE = 'main';
const OLDER_COMMIT = '1'.repeat(40);
const NEWER_COMMIT = '2'.repeat(40);

let projectDirectory = '';

beforeEach(() => {
  projectDirectory = createScratchDirectory('board-document-versions');
});

afterEach(() => {
  removeScratchDirectory(projectDirectory);
});

testWhenGitIsRecorded('are the commits git lists as changing the file on the main line, newest first', async () => {
  const reading = await recordedGit.playStage([{
    gitArguments: ['rev-list', '--end-of-options', MAIN_LINE, '--', BOARD_CONSTITUTION_PATH],
    answeredAs:   GIT_CALL_SHAPES.COMMITS_OF_A_PATH_LISTED,
    filledIn:     { [RECORDED_PLACEHOLDERS.SECOND_TIP]: NEWER_COMMIT, [RECORDED_PLACEHOLDERS.FIRST_TIP]: OLDER_COMMIT },
  }], async () => BoardDocumentVersions.versionsOf(projectDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH));

  expect(reading).toEqual({ verdict: 'read', commits: [NEWER_COMMIT, OLDER_COMMIT] });
});

testWhenGitIsRecorded('of a main line git cannot read are unreadable, never an empty history', async () => {
  const reading = await recordedGit.playStage([{
    gitArguments: ['rev-list', '--end-of-options', MAIN_LINE, '--', BOARD_CONSTITUTION_PATH],
    answeredAs:   GIT_CALL_SHAPES.COMMITS_OF_A_PATH_AT_A_MISSING_LINE,
  }], async () => BoardDocumentVersions.versionsOf(projectDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH));

  expect(reading.verdict).toBe('unreadable');
});
