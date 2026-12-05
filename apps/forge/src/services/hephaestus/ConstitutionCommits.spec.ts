/**
 * The one commit of a set of changed board documents in its own worktree, in real folders, with git answering from the recorded answer sets of
 * `src/services/hephaestus/testing/ConstitutionCommitAnswers.ts`.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync
} from 'node:fs';
import { join } from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { BOARD_CONSTITUTION_PATH, BOARD_DOCUMENTS_FOLDER }     from '../../shared/constants/BoardDocuments.ts';
import { createPlantedRepository }                             from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit }                                      from '../../testing/RecordedGit.ts';
import { removeScratchDirectory }                              from '../../testing/ScratchWorkspace.ts';
import { TWO_TRACKER_PROJECTS }                                from '../../testing/TwoTrackerFixture.ts';
import { ConstitutionCommits, type ConstitutionCommitRequest } from './ConstitutionCommits.ts';
import { RECORDED_AIRLOCK_IDS }                                from './testing/AirlocksHarness.ts';
import {
  commitWorktreeOf,
  CONSTITUTION_COMMIT_IDS,
  ConstitutionCommitAnswers,
  DRAFT_CONSTITUTION_TEXT,
  SEVERAL_FILES_SUBJECT,
  type ConstitutionCommitWalk
} from './testing/ConstitutionCommitAnswers.ts';

const recordedGit = useRecordedGit();

const { MAIN_TIP } = RECORDED_AIRLOCK_IDS;
const { COMMITTED_TIP, MAIN_BLOB, OTHER_BLOB } = CONSTITUTION_COMMIT_IDS;

const BUILDER_INSTRUCTIONS_PATH = `${BOARD_DOCUMENTS_FOLDER}/agents/builder.md`;

const BUILDER_INSTRUCTIONS_TEXT = '# Builder\n\n- Compose before you add a part.\n';

const BUILDER_ORIGIN_PATH = `${BOARD_DOCUMENTS_FOLDER}/agents/copied-from/builder.md`;

const BUILDER_DEFAULT_TEXT = '# Builder\n';

let repository: string | null = null;

afterEach(() => {
  if (repository === null) return;
  removeScratchDirectory(`${repository}-worktrees`);
  removeScratchDirectory(repository);
  repository = null;
});

function plantedRequest(changes: Partial<ConstitutionCommitRequest> = {}): ConstitutionCommitRequest {
  repository = createPlantedRepository('constitution-commits');
  return {
    repositoryRoot: repository,
    worktreesRoot:  `${repository}-worktrees`,
    jobId:          'J1',
    targetTip:      MAIN_TIP,
    boardDocuments: [{ path: BOARD_CONSTITUTION_PATH, baseBlob: MAIN_BLOB, markdown: DRAFT_CONSTITUTION_TEXT }],
    signsCommits:   false,
    ...changes,
  };
}

function twoBoardDocuments(): ConstitutionCommitRequest['boardDocuments'] {
  return [
    { path: BOARD_CONSTITUTION_PATH, baseBlob: MAIN_BLOB, markdown: DRAFT_CONSTITUTION_TEXT },
    { path: BUILDER_INSTRUCTIONS_PATH, baseBlob: MAIN_BLOB, markdown: BUILDER_INSTRUCTIONS_TEXT },
  ];
}

function answering(request: ConstitutionCommitRequest, walk: Partial<ConstitutionCommitWalk> = {}): void {
  recordedGit.answerFrom(ConstitutionCommitAnswers.constitutionCommitAnswersOf({
    repository: request.repositoryRoot, jobId: request.jobId, mainTip: MAIN_TIP, committedTip: COMMITTED_TIP, ...walk
  }));
}

function commitCallsAsked(): (readonly string[])[] {
  return recordedGit.flowCalls().filter((asked) => asked[0] === 'commit');
}

describe('a commit', () => {
  test('writes the draft byte for byte in a detached worktree of the tip, stages that path and commits it with an update subject', () => {
    const request = plantedRequest();
    answering(request);

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'committed', commit: COMMITTED_TIP });

    const worktree = commitWorktreeOf(request.repositoryRoot, 'J1');
    expect(readFileSync(join(worktree, BOARD_CONSTITUTION_PATH), 'utf8')).toBe(DRAFT_CONSTITUTION_TEXT);
    expect(recordedGit.flowCalls()).toContainEqual(['worktree', 'add', '--quiet', '--detach', worktree, MAIN_TIP]);
    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', BOARD_CONSTITUTION_PATH]);
    expect(commitCallsAsked()).toEqual([['commit', '--no-verify', '-q', '-m', 'Update the repository constitution']]);
  });

  test('says it adds the constitution when main held no such file', () => {
    const request = plantedRequest({ boardDocuments: [{ path: BOARD_CONSTITUTION_PATH, baseBlob: null, markdown: DRAFT_CONSTITUTION_TEXT }] });
    answering(request, { mainBlob: null });

    expect(ConstitutionCommits.commitBoardDocuments(request).verdict).toBe('committed');
    expect(commitCallsAsked()).toEqual([['commit', '--no-verify', '-q', '-m', 'Add the repository constitution']]);
  });

  test('of a tracker below the repository\'s root commits the project\'s constitution, made from the repository\'s root', () => {
    const request = plantedRequest();
    const repositoryRoot = realpathSync(request.repositoryRoot);
    const projectRequest = { ...request, repositoryRoot: join(request.repositoryRoot, TWO_TRACKER_PROJECTS.GAIA.folder) };
    const constitutionPath = `${TWO_TRACKER_PROJECTS.GAIA.folder}/${BOARD_CONSTITUTION_PATH}`;
    mkdirSync(projectRequest.repositoryRoot, { recursive: true });
    recordedGit.answerFrom(ConstitutionCommitAnswers.constitutionCommitAnswersOf({
      repository: repositoryRoot, worktreesRoot: request.worktreesRoot, jobId: 'J1', mainTip: MAIN_TIP, committedTip: COMMITTED_TIP, constitutionPath
    }));

    expect(ConstitutionCommits.commitBoardDocuments(projectRequest)).toEqual({ verdict: 'committed', commit: COMMITTED_TIP });
    const worktree = commitWorktreeOf(repositoryRoot, 'J1', request.worktreesRoot);
    expect(readFileSync(join(worktree, constitutionPath), 'utf8')).toBe(DRAFT_CONSTITUTION_TEXT);
    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', constitutionPath]);
    expect(ConstitutionCommits.removeCommitWorktree(projectRequest.repositoryRoot, request.worktreesRoot, 'J1')).toBeNull();
  });

  test('of two changed board documents writes each, stages both paths alone and commits them in one commit with one subject', () => {
    const request = plantedRequest({ boardDocuments: twoBoardDocuments() });
    answering(request, { constitutionPaths: [BOARD_CONSTITUTION_PATH, BUILDER_INSTRUCTIONS_PATH] });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'committed', commit: COMMITTED_TIP });
    const worktree = commitWorktreeOf(request.repositoryRoot, 'J1');
    expect(readFileSync(join(worktree, BOARD_CONSTITUTION_PATH), 'utf8')).toBe(DRAFT_CONSTITUTION_TEXT);
    expect(readFileSync(join(worktree, BUILDER_INSTRUCTIONS_PATH), 'utf8')).toBe(BUILDER_INSTRUCTIONS_TEXT);
    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', BOARD_CONSTITUTION_PATH, BUILDER_INSTRUCTIONS_PATH]);
    expect(commitCallsAsked()).toEqual([['commit', '--no-verify', '-q', '-m', SEVERAL_FILES_SUBJECT]]);
  });

  test('of one board document other than the constitution commits it under the subject a list shares', () => {
    const request = plantedRequest({ boardDocuments: [{ path: BUILDER_INSTRUCTIONS_PATH, baseBlob: MAIN_BLOB, markdown: BUILDER_INSTRUCTIONS_TEXT }] });
    answering(request, { constitutionPaths: [BUILDER_INSTRUCTIONS_PATH] });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'committed', commit: COMMITTED_TIP });
    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', BUILDER_INSTRUCTIONS_PATH]);
    expect(commitCallsAsked()).toEqual([['commit', '--no-verify', '-q', '-m', SEVERAL_FILES_SUBJECT]]);
  });

  test('of a step\'s copy writes the copy and its origin, whose blob on main is not compared', () => {
    const request = plantedRequest({
      boardDocuments: [
        { path: BUILDER_INSTRUCTIONS_PATH, baseBlob: MAIN_BLOB, markdown: BUILDER_INSTRUCTIONS_TEXT },
        {
          path: BUILDER_ORIGIN_PATH, baseBlob: null, markdown: BUILDER_DEFAULT_TEXT, baseIsCompared: false
        },
      ],
    });
    answering(request, { constitutionPaths: [BUILDER_INSTRUCTIONS_PATH, BUILDER_ORIGIN_PATH] });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'committed', commit: COMMITTED_TIP });
    const worktree = commitWorktreeOf(request.repositoryRoot, 'J1');
    expect(readFileSync(join(worktree, BUILDER_INSTRUCTIONS_PATH), 'utf8')).toBe(BUILDER_INSTRUCTIONS_TEXT);
    expect(readFileSync(join(worktree, BUILDER_ORIGIN_PATH), 'utf8')).toBe(BUILDER_DEFAULT_TEXT);
    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', BUILDER_INSTRUCTIONS_PATH, BUILDER_ORIGIN_PATH]);
  });

  test('of a copy taken back to the default removes the copy and its origin, and stages both removals', () => {
    const request = plantedRequest({
      boardDocuments: [
        { path: BUILDER_INSTRUCTIONS_PATH, baseBlob: MAIN_BLOB, markdown: null },
        {
          path: BUILDER_ORIGIN_PATH, baseBlob: null, markdown: null, baseIsCompared: false
        },
      ],
    });
    const paths = [BUILDER_INSTRUCTIONS_PATH, BUILDER_ORIGIN_PATH];
    answering(request, { constitutionPaths: paths, removedPaths: paths });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'committed', commit: COMMITTED_TIP });
    const worktree = commitWorktreeOf(request.repositoryRoot, 'J1');
    expect(paths.map((path) => existsSync(join(worktree, path)))).toEqual([false, false]);
    expect(recordedGit.flowCalls()).toContainEqual(['add', '--', ...paths]);
    expect(commitCallsAsked()).toEqual([['commit', '--no-verify', '-q', '-m', SEVERAL_FILES_SUBJECT]]);
  });

  test('of a copy taken back to the default where main holds no origin stages the copy\'s removal alone, as git refuses a path it never knew', () => {
    const request = plantedRequest({
      boardDocuments: [
        { path: BUILDER_INSTRUCTIONS_PATH, baseBlob: MAIN_BLOB, markdown: null },
        {
          path: BUILDER_ORIGIN_PATH, baseBlob: null, markdown: null, baseIsCompared: false
        },
      ],
    });
    const paths = [BUILDER_INSTRUCTIONS_PATH, BUILDER_ORIGIN_PATH];
    answering(request, { constitutionPaths: paths, removedPaths: [BUILDER_INSTRUCTIONS_PATH], pathsMainLacks: [BUILDER_ORIGIN_PATH] });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'committed', commit: COMMITTED_TIP });
    expect(recordedGit.flowCalls().filter((asked) => asked[0] === 'add')).toEqual([['add', '--', BUILDER_INSTRUCTIONS_PATH]]);
  });

  test('the worktree it leaves is removed', () => {
    const request = plantedRequest();
    answering(request);
    ConstitutionCommits.commitBoardDocuments(request);

    expect(ConstitutionCommits.removeCommitWorktree(request.repositoryRoot, request.worktreesRoot, 'J1')).toBeNull();
    expect(existsSync(commitWorktreeOf(request.repositoryRoot, 'J1'))).toBe(false);
  });
});

describe('a refused commit', () => {
  test('main\'s blob other than the record\'s base refuses constitution-moved before any worktree is made', () => {
    const request = plantedRequest();
    answering(request, { mainBlob: OTHER_BLOB });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'refused', reason: 'constitution-moved', problem: null });
    expect(existsSync(commitWorktreeOf(request.repositoryRoot, 'J1'))).toBe(false);
  });

  test('another board document moved on main refuses board-document-on-main before any worktree is made', () => {
    const request = plantedRequest({ boardDocuments: [{ path: BUILDER_INSTRUCTIONS_PATH, baseBlob: MAIN_BLOB, markdown: BUILDER_INSTRUCTIONS_TEXT }] });
    answering(request, { constitutionPaths: [BUILDER_INSTRUCTIONS_PATH], mainBlob: OTHER_BLOB });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'refused', reason: 'board-document-on-main', problem: null });
    expect(existsSync(commitWorktreeOf(request.repositoryRoot, 'J1'))).toBe(false);
  });

  test('a commit git refuses is unsigned where the repository signs, else a git failure, each with git\'s text', () => {
    const signed = plantedRequest({ signsCommits: true });
    answering(signed, { commit: 'unsigned' });
    const unsigned = ConstitutionCommits.commitBoardDocuments(signed);
    expect(unsigned).toMatchObject({ verdict: 'refused', reason: 'constitution-commit-unsigned' });
    expect(unsigned.verdict === 'refused' && unsigned.problem?.code === 'git-exited' ? unsigned.problem.gitMessage : null).toContain('gpg failed to sign the data');
    removeScratchDirectory(`${signed.repositoryRoot}-worktrees`);
    removeScratchDirectory(signed.repositoryRoot);

    const unsignedRepository = plantedRequest();
    answering(unsignedRepository, { commit: 'unsigned' });
    expect(ConstitutionCommits.commitBoardDocuments(unsignedRepository)).toMatchObject({ verdict: 'refused', reason: 'git-failed' });
  });

  test('a commit that changes another path beside the constitution is refused constitution-commit-unexpected-paths', () => {
    const request = plantedRequest();
    answering(request, { paths: 'constitution-and-base' });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'refused', reason: 'constitution-commit-unexpected-paths', problem: null });
  });

  test('a list whose commit changes a path outside it is refused, so that path never lands', () => {
    const request = plantedRequest({ boardDocuments: twoBoardDocuments() });
    answering(request, { constitutionPaths: [BOARD_CONSTITUTION_PATH, BUILDER_INSTRUCTIONS_PATH], paths: 'constitution-and-base' });

    expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'refused', reason: 'constitution-commit-unexpected-paths', problem: null });
  });

  test('an empty list or one that names a path twice is refused before git is asked', () => {
    const empty = plantedRequest({ boardDocuments: [] });
    expect(ConstitutionCommits.commitBoardDocuments(empty)).toEqual({ verdict: 'refused', reason: 'constitution-commit-unexpected-paths', problem: null });
    removeScratchDirectory(empty.repositoryRoot);

    const rootConstitution = { path: BOARD_CONSTITUTION_PATH, baseBlob: MAIN_BLOB, markdown: DRAFT_CONSTITUTION_TEXT };
    const twice = plantedRequest({ boardDocuments: [rootConstitution, rootConstitution] });
    expect(ConstitutionCommits.commitBoardDocuments(twice)).toEqual({ verdict: 'refused', reason: 'constitution-commit-unexpected-paths', problem: null });
    expect(recordedGit.flowCalls()).toEqual([]);
  });

  test('a path outside the board\'s folder, or one that climbs out of it, is refused before git is asked or a file is written', () => {
    for (const path of ['CONSTITUTION.md', `${BOARD_DOCUMENTS_FOLDER}/../escaped.md`, `${BOARD_DOCUMENTS_FOLDER}\\escaped.md`]) {
      const request = plantedRequest({ boardDocuments: [{ path, baseBlob: MAIN_BLOB, markdown: DRAFT_CONSTITUTION_TEXT }] });
      expect(ConstitutionCommits.commitBoardDocuments(request)).toEqual({ verdict: 'refused', reason: 'constitution-commit-unexpected-paths', problem: null });
      expect(existsSync(join(request.repositoryRoot, 'escaped.md'))).toBe(false);
      removeScratchDirectory(request.repositoryRoot);
    }
    expect(recordedGit.flowCalls()).toEqual([]);
  });
});
