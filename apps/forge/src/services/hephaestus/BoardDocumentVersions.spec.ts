/**
 * A board document's versions are the commits of its file on the main line, as `git rev-list` lists them, newest first, whoever made each;
 * who applied it is the version whose commit is the newest, else that commit. Git answers from `src/testing/RecordedGit.ts`.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import { BOARD_CONSTITUTION_PATH }                                from '../../shared/constants/BoardDocuments.ts';
import { pipelineVersionFixture }                                 from '../../testing/BoardFixtures.ts';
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

describe('who applied a board document', () => {
  const version = pipelineVersionFixture({ versionNumber: 4, application: 'update-pipeline', boardDocumentsCommit: NEWER_COMMIT });

  test('is the version whose "Update pipeline" commit last changed its file', () => {
    expect(BoardDocumentVersions.applierOf([NEWER_COMMIT, OLDER_COMMIT], [pipelineVersionFixture(), version])).toEqual({
      by: 'version', versionNumber: 4, appliedBy: 'USER', appliedAt: version.appliedAt, commit: NEWER_COMMIT,
    });
  });

  test('is the newest commit of the file where no version made it, as a pull or a merge brings one', () => {
    expect(BoardDocumentVersions.applierOf([OLDER_COMMIT], [version])).toEqual({ by: 'commit', commit: OLDER_COMMIT });
  });

  test('is no one for a file the main line never held', () => {
    expect(BoardDocumentVersions.applierOf([], [version])).toEqual({ by: 'none' });
  });
});
