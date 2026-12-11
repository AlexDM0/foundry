/**
 * A document's versions are its file's commits on the main line, newest first; who applied it is the version whose commit is the newest,
 * else that commit with its author and time, the one case git is asked for them; a copy's origin is the draft's while the draft makes the
 * copy. Git answers from `src/testing/RecordedGit.ts`, the author of a commit and of one the repository does not hold included.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { CommitAuthorshipReading }                           from '../../lib/git/CommitAuthorship.ts';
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

testWhenGitIsRecorded('the author of a commit is its name, address and the time it was committed, as git gives them', async () => {
  const reading = await recordedGit.playStage([{
    gitArguments: ['log', '-1', '--no-show-signature', '--format=%an%x00%ae%x00%cI', '--end-of-options', OLDER_COMMIT, '--'],
    answeredAs:   GIT_CALL_SHAPES.AUTHORSHIP_OF_A_COMMIT,
    filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: OLDER_COMMIT },
  }], async () => BoardDocumentVersions.authorshipOf(projectDirectory, OLDER_COMMIT));

  // The time is when the recording was taken, so only its form is held.
  const committedAtForm = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/u;
  const authorship = { authorName: 'Alex Example', authorEmail: 'alex.example@example.com', committedAt: expect.stringMatching(committedAtForm) };
  expect(reading).toEqual({ verdict: 'read', authorship });
});

testWhenGitIsRecorded('the author of a commit the repository does not hold is unreadable, never a commit with no author', async () => {
  const reading = await recordedGit.playStage([{
    gitArguments: ['log', '-1', '--no-show-signature', '--format=%an%x00%ae%x00%cI', '--end-of-options', OLDER_COMMIT, '--'],
    answeredAs:   GIT_CALL_SHAPES.AUTHORSHIP_OF_AN_UNKNOWN_COMMIT,
  }], async () => BoardDocumentVersions.authorshipOf(projectDirectory, OLDER_COMMIT));

  expect(reading.verdict).toBe('unreadable');
});

describe('who applied a board document', () => {
  const version = pipelineVersionFixture({ versionNumber: 4, application: 'update-pipeline', boardDocumentsCommit: NEWER_COMMIT });
  const authorship = { authorName: 'Alex Example', authorEmail: 'alex@example.com', committedAt: '2026-11-30T09:15:00+01:00' };
  const askedOf: string[] = [];
  const authorshipOfCommit = (commit: string): CommitAuthorshipReading => {
    askedOf.push(commit);
    return { verdict: 'read', authorship };
  };

  beforeEach(() => {
    askedOf.length = 0;
  });

  test('is the version whose "Update pipeline" commit last changed its file, and git is asked no author', () => {
    expect(BoardDocumentVersions.applierOf([NEWER_COMMIT, OLDER_COMMIT], [pipelineVersionFixture(), version], authorshipOfCommit)).toEqual({
      verdict: 'read',
      applier: {
        by: 'version', versionNumber: 4, appliedBy: 'USER', appliedAt: version.appliedAt, commit: NEWER_COMMIT,
      }
    });
    expect(askedOf).toEqual([]);
  });

  test('is the newest commit of the file where no version made it, with its author and the time it was committed', () => {
    expect(BoardDocumentVersions.applierOf([OLDER_COMMIT], [version], authorshipOfCommit)).toEqual({
      verdict: 'read',
      applier: {
        by: 'commit', commit: OLDER_COMMIT, author: { name: 'Alex Example', email: 'alex@example.com' }, at: '2026-11-30T09:15:00+01:00'
      }
    });
    expect(askedOf).toEqual([OLDER_COMMIT]);
  });

  test('of a commit whose author git cannot tell is unreadable, never a commit with no author', () => {
    const problem = { code: 'git-not-started', gitArguments: ['log'] } as const;
    expect(BoardDocumentVersions.applierOf([OLDER_COMMIT], [version], () => ({ verdict: 'unreadable', problem }))).toEqual({ verdict: 'unreadable', problem });
  });

  test('is no one for a file the main line never held', () => {
    expect(BoardDocumentVersions.applierOf([], [version], authorshipOfCommit)).toEqual({ verdict: 'read', applier: { by: 'none' } });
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
