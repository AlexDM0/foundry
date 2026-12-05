/**
 * A board document's versions are the commits of its file on the main line, as `git rev-list` lists them, newest first, whoever made each;
 * who applied it is the version whose commit is the newest, else that commit. A copy's origin is the draft's while the draft makes the copy,
 * so a copy that lives only in the draft still learns that forge's default changed. Git answers from `src/testing/RecordedGit.ts`.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import { BOARD_CONSTITUTION_PATH }                                from '../../shared/constants/BoardDocuments.ts';
import { pipelineDraftFixture, pipelineVersionFixture }           from '../../testing/BoardFixtures.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit } from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }         from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                  from '../../testing/ToolGuard.ts';
import { BoardDocumentVersions }                                  from './BoardDocumentVersions.ts';
import { InstructionFiles }                                       from './InstructionFiles.ts';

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

describe('the origin of a copy', () => {
  const DEFAULT_WHEN_COPIED = '# Builder\n\n- Compose before you add a part.\n';
  const DEFAULT_AFTER_AN_UPDATE = `${DEFAULT_WHEN_COPIED}- Name things in full.\n`;
  const BUILDER_COPY = { kind: 'instructions-copy' as const, agentStep: 'builder' as const };
  const copiedInTheDraft = pipelineDraftFixture({
    boardDocumentChanges: [{
      document: BUILDER_COPY,
      change:   {
        kind:                      'copy-from-default',
        markdown:                  'changed by the board',
        copiedFromDefaultMarkdown: DEFAULT_WHEN_COPIED,
        copiedFromDefaultHash:     InstructionFiles.contentHashOf(DEFAULT_WHEN_COPIED),
      },
      mainBlobWhenStarted: null,
    }],
  });
  const mainLineNeverAsked = (): never => {
    throw new Error('the main line is not asked for a copy the draft makes');
  };

  test('of a copy only in the draft is the draft\'s, and shows that forge\'s default changed after an update', () => {
    const origin = BoardDocumentVersions.copyOriginOf(copiedInTheDraft, 'builder', mainLineNeverAsked);

    expect(origin).toEqual({ from: 'draft', markdown: DEFAULT_WHEN_COPIED, contentHash: InstructionFiles.contentHashOf(DEFAULT_WHEN_COPIED) });
    expect(BoardDocumentVersions.defaultChangedSinceCopied(origin, InstructionFiles.contentHashOf(DEFAULT_WHEN_COPIED))).toBe(false);
    expect(BoardDocumentVersions.defaultChangedSinceCopied(origin, InstructionFiles.contentHashOf(DEFAULT_AFTER_AN_UPDATE))).toBe(true);
  });

  test('of a copy on the main line is its copied-from file there', () => {
    const originOnMain = { path: 'forge/agents/copied-from/builder.md', markdown: DEFAULT_WHEN_COPIED, blob: 'e'.repeat(40) };
    const origin = BoardDocumentVersions.copyOriginOf(null, 'builder', () => ({ verdict: 'read', constitution: originOnMain }));

    expect(origin).toEqual({ from: 'main-line', markdown: DEFAULT_WHEN_COPIED, contentHash: InstructionFiles.contentHashOf(DEFAULT_WHEN_COPIED) });
  });

  test('is none for a copy the draft takes out, or a step the main line holds no origin of, and then no notice shows', () => {
    const returned = pipelineDraftFixture({ boardDocumentChanges: [{ document: BUILDER_COPY, change: { kind: 'remove' }, mainBlobWhenStarted: 'e'.repeat(40) }] });

    expect(BoardDocumentVersions.copyOriginOf(returned, 'builder', mainLineNeverAsked)).toEqual({ from: 'none' });
    expect(BoardDocumentVersions.copyOriginOf(null, 'builder', () => ({ verdict: 'absent' }))).toEqual({ from: 'none' });
    expect(BoardDocumentVersions.defaultChangedSinceCopied({ from: 'none' }, InstructionFiles.contentHashOf(DEFAULT_AFTER_AN_UPDATE))).toBe(false);
  });

  test('of a main line git cannot read is unreadable', () => {
    const origin = BoardDocumentVersions.copyOriginOf(null, 'builder', () => ({ verdict: 'unreadable', problem: { code: 'main-line-unresolved', mainLine: MAIN_LINE } }));

    expect(origin).toEqual({ from: 'unreadable', problem: { code: 'main-line-unresolved', mainLine: MAIN_LINE } });
  });
});
