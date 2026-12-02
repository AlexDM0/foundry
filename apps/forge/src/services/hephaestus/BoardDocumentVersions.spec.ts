/**
 * A board document's versions are the commits of its file on the main line, read from git and kept nowhere else: a change that a pull
 * brought is a version as forge's own commit is, and reading them writes nothing. Git answers from `src/testing/RecordedGit.ts`.
 */
import { readdirSync } from 'node:fs';

import { afterEach, beforeEach, expect } from 'bun:test';

import { BOARD_CONSTITUTION_PATH }                                from '../../shared/constants/BoardDocuments.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }         from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                  from '../../testing/ToolGuard.ts';
import { BoardDocumentVersions }                                  from './BoardDocumentVersions.ts';

const recordedGit = useRecordedGit();

const MAIN_LINE = 'main';
const FORGE_COMMIT = '1'.repeat(40);
const PULLED_COMMIT = '2'.repeat(40);

let projectDirectory = '';

beforeEach(() => {
  projectDirectory = createScratchDirectory('board-document-versions');
});

afterEach(() => {
  removeScratchDirectory(projectDirectory);
});

testWhenGitIsRecorded('are the commits that changed the file on the main line, newest first, a pulled change among them, and their read writes nothing', async () => {
  const reading = await recordedGit.playStage([{
    gitArguments: ['rev-list', '--end-of-options', MAIN_LINE, '--', BOARD_CONSTITUTION_PATH],
    answeredAs:   GIT_CALL_SHAPES.COMMITS_OF_A_PATH_LISTED,
    filledIn:     { [RECORDED_PLACEHOLDERS.SECOND_TIP]: PULLED_COMMIT, [RECORDED_PLACEHOLDERS.FIRST_TIP]: FORGE_COMMIT },
  }], async () => BoardDocumentVersions.versionsOf(projectDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH));

  expect(reading).toEqual({ verdict: 'read', commits: [PULLED_COMMIT, FORGE_COMMIT] });
  expect(readdirSync(projectDirectory)).toEqual([]);
});

testWhenGitIsRecorded('of a main line git cannot read are unreadable, never an empty history', async () => {
  const reading = await recordedGit.playStage([{
    gitArguments: ['rev-list', '--end-of-options', MAIN_LINE, '--', BOARD_CONSTITUTION_PATH],
    answeredAs:   GIT_CALL_SHAPES.COMMITS_OF_A_PATH_AT_A_MISSING_LINE,
  }], async () => BoardDocumentVersions.versionsOf(projectDirectory, MAIN_LINE, BOARD_CONSTITUTION_PATH));

  expect(reading.verdict).toBe('unreadable');
});
