/**
 * Gathers the answers of real git that `src/testing/RecordedGit.ts` gives the default specs: one case for each call shape, asked in the git
 * state its name says. Each case checks the answer is the one the shape stands for, so a recording never holds a wrong state.
 * `bun run record src/lib/git/GitProcess.ts` runs this spec and writes the answers to `src/testing/recordings/<os>/`.
 */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';

import {
  afterAll,
  describe,
  expect,
  test
} from 'bun:test';

import { recordAnswer }         from '../../testing/RecordedAnswers.ts';
import {
  GIT_CALL_SHAPES,
  type GitCallShape,
  RECORDED_PLACEHOLDERS,
  recordedLongConflictedPaths
} from '../../testing/RecordedGit.ts';
import {
  RECORDED_FLOW_BRING_UP_CONFLICT,
  RECORDED_FLOW_BUILDER_COPY,
  RECORDED_FLOW_BUILDER_FILE,
  RECORDED_FLOW_CHANGED_CONSTITUTION,
  RECORDED_FLOW_REVIEWER_FIX_IN_THE_CODE_TEXT,
  RECORDED_FLOW_COMMITS,
  RECORDED_FLOW_CONFLICT,
  RECORDED_FLOW_CONFLICT_RESOLUTION,
  RECORDED_FLOW_ELSEWHERE_FOLDER,
  RECORDED_FLOW_HOOK_INSTRUCTIONS,
  RECORDED_FLOW_IGNORE_FILE_TEXT,
  RECORDED_FLOW_TICKET_BRANCH,
  RECORDED_FLOW_UNNORMALISED_FILE,
  RECORDED_FLOW_MAIN_LINE,
  RECORDED_FLOW_MOVED_MAIN_FILE,
  RECORDED_FLOW_PERSON_COMMIT,
  RECORDED_FLOW_PLACE_FOLDERS,
  RECORDED_FLOW_PLACEHOLDERS,
  RECORDED_FLOW_PLACES,
  RECORDED_FLOW_SESSION_COMMIT,
  RECORDED_FLOW_SESSION_FILE,
  RECORDED_FLOW_SETUP_CONSTITUTION,
  RECORDED_FLOW_STAGES,
  RECORDED_FOLDER_FLOW_COMMIT,
  RECORDED_FOLDER_FLOW_CONFLICT_PATH,
  RECORDED_FOLDER_FLOW_MERGED_TREE_FIX,
  RECORDED_FOLDER_FLOW_PROJECT,
  RECORDED_FOLDER_FLOW_SKILL_IGNORE_TEXT,
  recordedFlowCallShapeOf,
  type RecordedFlowCall,
  type RecordedFlowCommitStageName,
  type RecordedFlowPlace,
  type RecordedFlowStageName
} from '../../testing/RecordedGitFlow.ts';
import {
  addWorktree,
  commitFile,
  createScratchDirectory,
  createScratchGitRepository,
  gitOutputIn,
  removeScratchDirectory,
  SCRATCH_COMMIT_IDENTITY_ARGUMENTS
} from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsPresent }              from '../../testing/ToolGuard.ts';
import { DIFF_OPTIONS, readMergeResolutionDiff } from './BranchDiffs.ts';
import { GitProcess, type GitRun }               from './GitProcess.ts';
import { GIT_PATHSPEC_ARGUMENT_CHARACTERS }      from './constants/GitConventions.ts';
import { GitArgumentsUtil }                      from './utils/GitArgumentsUtil.ts';

/** The board's constitution as a board names it, written out: lib reads no shared constant. */
const BOARD_CONSTITUTION_FILE = 'forge/constitution.md';

const EXAMPLE_FOLDER = '.example-cache/';
const EXAMPLE_ORIGIN = 'https://example.invalid/example-agency.git';
const EXAMPLE_MISSING_FILE = 'CLAUDE.md';
const EXAMPLE_FILE_TEXT = 'Example Agency rule: name things fully.';
const NOT_IGNORED_EXIT_CODE = 1;
const NO_SUCH_OBJECT_EXIT_CODE = 1;
const NO_SUCH_REMOTE_EXIT_CODE = 2;
const OUTSIDE_EXIT_CODE = 128;
const CHECK_FOUND_EXIT_CODE = 2;

/** The scratch root may sit inside a repository on a developer's machine, so the walk up stops above the folder asked in. */
function ceilingDirectoryAbove(directory: string): string {
  return dirname(realpathSync(directory));
}

const scratchDirectories: string[] = [];

afterAll(() => {
  for (const directory of scratchDirectories) removeScratchDirectory(directory);
});

function scratchRepository(): string {
  const repositoryDirectory = createScratchGitRepository('recorded-git-answers');
  scratchDirectories.push(repositoryDirectory);
  return repositoryDirectory;
}

function recordedRun(callShape: GitCallShape, directory: string, gitArguments: readonly string[], ceilingDirectory?: string): GitRun {
  const answer = GitProcess.run(directory, gitArguments, 'hooks-off', undefined, ceilingDirectory);
  if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
  recordAnswer(callShape, answer);
  return answer;
}

interface FlowRepository {
  directory: string;
  /** Each placeholder's value in this repository, in the order a recorded text is searched for them. */
  values:    Map<string, string>;
}

/** A repository standing as `init` leaves one: `.gitignore` and the local settings untracked, the worktrees folder ignored, on `master`. */
function flowRepository(): FlowRepository {
  const directory = realpathSync(scratchRepository());
  gitOutputIn(directory, ['branch', '-m', RECORDED_FLOW_MAIN_LINE]);
  // The machine's own configuration may sign every commit; the recorded repository signs none, whatever machine records it.
  gitOutputIn(directory, ['config', 'commit.gpgsign', 'false']);
  writeFileSync(join(directory, '.gitignore'), RECORDED_FLOW_IGNORE_FILE_TEXT);
  mkdirSync(join(directory, '.claude'));
  writeFileSync(join(directory, '.claude', 'settings.local.json'), '{}\n');
  const values = new Map<string, string>([
    [RECORDED_FLOW_PLACEHOLDERS.REPOSITORY, directory],
    [RECORDED_FLOW_PLACEHOLDERS.MAIN_TIP, gitOutputIn(directory, ['rev-parse', 'HEAD'])],
    [RECORDED_FLOW_PLACEHOLDERS.MAIN_TREE, gitOutputIn(directory, ['rev-parse', 'HEAD^{tree}'])],
  ]);
  return { directory, values };
}

function fillIn(flow: FlowRepository, gitArguments: readonly string[]): string[] {
  return gitArguments.map((argument) => [...flow.values].reduce((filled, [placeholder, value]) => filled.replaceAll(placeholder, value), argument));
}

function withPlaceholders(flow: FlowRepository, text: string): string {
  return [...flow.values].reduce((replaced, [placeholder, value]) => replaced.replaceAll(value, placeholder), text);
}

function placeFolderOf(flow: FlowRepository, place: RecordedFlowPlace): string {
  const [, folder = ''] = RECORDED_FLOW_PLACE_FOLDERS.find(([candidate]) => candidate === place) ?? [];
  return folder.replace(RECORDED_FLOW_PLACEHOLDERS.REPOSITORY, flow.directory);
}

function requireTransitionTo(stage: RecordedFlowStageName, nextStage: RecordedFlowStageName): RecordedFlowCall {
  const transition = RECORDED_FLOW_STAGES[stage].find((call) => call.nextStage === nextStage);
  if (transition === undefined) throw new Error(`the stage "${stage}" has no call leading to "${nextStage}"`);
  return transition;
}

function recordFlowCall(stage: RecordedFlowStageName, flow: FlowRepository, call: RecordedFlowCall): void {
  const directory = placeFolderOf(flow, call.place);
  mkdirSync(directory, { recursive: true });
  const answer = GitProcess.run(directory, fillIn(flow, call.gitArguments), call.hookPolicy ?? 'hooks-off', call.standardInput);
  const callShape = recordedFlowCallShapeOf(stage, call.place, call.gitArguments);
  if (answer === null) throw new Error(`${callShape} could not be started`);
  expect(answer.exitCode, `${callShape}: ${answer.standardError}`).toBe(call.exitCode ?? 0);
  if (call.leavesFolder !== undefined) expect(existsSync(fillIn(flow, [call.leavesFolder]).join(''))).toBe(true);
  if (call.removesFolder !== undefined) expect(existsSync(fillIn(flow, [call.removesFolder]).join(''))).toBe(false);
  recordAnswer(callShape, { ...answer, standardOutput: withPlaceholders(flow, answer.standardOutput), standardError: withPlaceholders(flow, answer.standardError) });
}

/** Records every call of the stage that leaves the repository as it stands; the session's commit is the walk's to record. */
function recordFlowStage(stage: RecordedFlowStageName, flow: FlowRepository): void {
  const standingCalls = RECORDED_FLOW_STAGES[stage].filter((call) => call.nextStage === undefined && !RECORDED_FLOW_SESSION_COMMIT.includes(call)
    && !RECORDED_FLOW_CONFLICT_RESOLUTION.includes(call));
  for (const call of standingCalls) recordFlowCall(stage, flow, call);
}

/** A session process's own commit: it writes the session file, stages it and commits, each call recorded. */
function recordSessionCommit(flow: FlowRepository): void {
  const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
  writeFileSync(join(worktree, RECORDED_FLOW_SESSION_FILE.path), RECORDED_FLOW_SESSION_FILE.text);
  for (const call of RECORDED_FLOW_SESSION_COMMIT) recordFlowCall('worktree made', flow, call);
  flow.values.set(RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
  flow.values.set(RECORDED_FLOW_PLACEHOLDERS.TICKET_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
}

function commitInTheTicketWorktree(flow: FlowRepository, stage: RecordedFlowCommitStageName): void {
  const { path, message } = RECORDED_FLOW_COMMITS[stage];
  const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
  mkdirSync(dirname(join(worktree, path)), { recursive: true });
  writeFileSync(join(worktree, path), 'built\n');
  gitOutputIn(worktree, ['add', path]);
  gitOutputIn(worktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', message]);
  flow.values.set(RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
  flow.values.set(RECORDED_FLOW_PLACEHOLDERS.TICKET_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
}

/** A later commit in the ticket's worktree on the ticket tip, which the recorded answers name as `tip` and `tree`; the ticket tip stays the first. */
function commitOnTheTicketTip(flow: FlowRepository, stage: RecordedFlowCommitStageName, tip: string, tree: string): void {
  const { path, message } = RECORDED_FLOW_COMMITS[stage];
  const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
  writeFileSync(join(worktree, path), 'changed\n');
  gitOutputIn(worktree, ['add', path]);
  gitOutputIn(worktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', message]);
  flow.values.set(tip, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
  flow.values.set(tree, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
}

/** Commits `path` holding `text` on the main line, which moves the main tip and tree the recorded answers name as placeholders. */
function commitOnTheMainLine(flow: FlowRepository, path: string, text: string): void {
  writeFileSync(join(flow.directory, path), text);
  gitOutputIn(flow.directory, ['add', path]);
  gitOutputIn(flow.directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', `Change ${path}`]);
  flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MAIN_TIP, gitOutputIn(flow.directory, ['rev-parse', 'HEAD']));
  flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MAIN_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
}

/** A repository whose project folder `init` is about to track: the folder's `.gitignore` committed on `master`, nothing else. */
function folderFlowRepository(): FlowRepository {
  const directory = realpathSync(scratchRepository());
  gitOutputIn(directory, ['branch', '-m', RECORDED_FLOW_MAIN_LINE]);
  gitOutputIn(directory, ['config', 'commit.gpgsign', 'false']);
  // Hephaestus's merge-in names no identity of its own, so the recorded repository holds one.
  for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(directory, ['config', key ?? '', value ?? '']);
  const ignoreFile = join(RECORDED_FOLDER_FLOW_PROJECT.prefix, '.gitignore');
  mkdirSync(join(directory, RECORDED_FOLDER_FLOW_PROJECT.prefix), { recursive: true });
  writeFileSync(join(directory, ignoreFile), RECORDED_FLOW_IGNORE_FILE_TEXT);
  gitOutputIn(directory, ['add', ignoreFile]);
  gitOutputIn(directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', 'Add the project']);
  const values = new Map<string, string>([
    [RECORDED_FLOW_PLACEHOLDERS.REPOSITORY, directory],
    [RECORDED_FLOW_PLACEHOLDERS.MAIN_TIP, gitOutputIn(directory, ['rev-parse', 'HEAD'])],
    [RECORDED_FLOW_PLACEHOLDERS.MAIN_TREE, gitOutputIn(directory, ['rev-parse', 'HEAD^{tree}'])],
  ]);
  return { directory, values };
}

/** `init` ran: its `.gitignore` lines for the skills, left uncommitted, and the ticket worktree added on the namespaced branch. */
function folderFlowWorktreeMade(flow: FlowRepository): string {
  writeFileSync(join(flow.directory, RECORDED_FOLDER_FLOW_PROJECT.prefix, '.gitignore'), `${RECORDED_FLOW_IGNORE_FILE_TEXT}${RECORDED_FOLDER_FLOW_SKILL_IGNORE_TEXT}`);
  recordFlowCall('folder tracker ready', flow, requireTransitionTo('folder tracker ready', 'folder worktree made'));
  return placeFolderOf(flow, RECORDED_FLOW_PLACES.PROJECT_TICKET_WORKTREE);
}

function commitFilesIn(flow: FlowRepository, directory: string, texts: Readonly<Record<string, string>>, tip: string, tree: string): void {
  for (const [path, text] of Object.entries(texts)) {
    writeFileSync(join(directory, path), text);
    gitOutputIn(directory, ['add', path]);
  }
  gitOutputIn(directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', RECORDED_FOLDER_FLOW_COMMIT.message]);
  flow.values.set(tip, gitOutputIn(directory, ['rev-parse', 'HEAD']));
  flow.values.set(tree, gitOutputIn(directory, ['rev-parse', 'HEAD^{tree}']));
}

/** The ticket branch and the moved main line each changing the conflict file their own way, the session folder holding its resolution. */
function conflictingFlowRepository(): { flow: FlowRepository; worktree: string } {
  const flow = flowRepository();
  gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
  const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
  const commitIn = (directory: string, text: string, tip: string, tree: string): void => {
    writeFileSync(join(directory, RECORDED_FLOW_CONFLICT.path), text);
    gitOutputIn(directory, ['add', RECORDED_FLOW_CONFLICT.path]);
    gitOutputIn(directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', `Change ${RECORDED_FLOW_CONFLICT.path}`]);
    flow.values.set(tip, gitOutputIn(directory, ['rev-parse', 'HEAD']));
    flow.values.set(tree, gitOutputIn(directory, ['rev-parse', 'HEAD^{tree}']));
  };
  const sessionFolder = placeFolderOf(flow, RECORDED_FLOW_PLACES.SESSION_FOLDER);
  mkdirSync(sessionFolder, { recursive: true });
  writeFileSync(join(sessionFolder, RECORDED_FLOW_CONFLICT.path), RECORDED_FLOW_CONFLICT.resolvedText);
  commitIn(worktree, RECORDED_FLOW_CONFLICT.branchText, RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP, RECORDED_FLOW_PLACEHOLDERS.TICKET_TREE);
  commitIn(flow.directory, RECORDED_FLOW_CONFLICT.mainLineText, RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TIP, RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TREE);
  // Hephaestus's merge-in names no identity of its own, so the recorded repository holds one.
  for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(flow.directory, ['config', key ?? '', value ?? '']);
  return { flow, worktree };
}

interface ConflictedMerge {
  repositoryDirectory: string;
  branchTip:           string;
  targetTip:           string;
  mergeCommit:         string;
  /** Runs the call in the repository and records its answer with the three commits as placeholders. */
  recordedRun:         (callShape: GitCallShape, gitArguments: readonly string[]) => GitRun;
}

/** Each path changed on both sides from one base, merged with conflicts, and committed with `resolutionOf` as each file's content. */
function conflictedMergeIn(repositoryDirectory: string, paths: readonly string[], lineEnding: string, resolutionOf: (path: string) => string): ConflictedMerge {
  const writeEach = (contentOf: (path: string) => string): void => {
    for (const path of paths) writeFileSync(join(repositoryDirectory, path), contentOf(path));
  };
  const commitEverything = (message: string): string => {
    gitOutputIn(repositoryDirectory, ['add', '--', ...paths]);
    gitOutputIn(repositoryDirectory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', message]);
    return gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD']).trim();
  };
  writeEach(() => `base line${lineEnding}`);
  const baseCommit = commitEverything('Add the base files');
  writeEach(() => `branch line${lineEnding}`);
  const branchTip = commitEverything('Change the files on the branch');
  gitOutputIn(repositoryDirectory, ['checkout', '-q', '-b', 'example-target', baseCommit]);
  writeEach(() => `target line${lineEnding}`);
  const targetTip = commitEverything('Change the files on the target');
  gitOutputIn(repositoryDirectory, ['checkout', '-q', '-']);
  expect(GitProcess.run(repositoryDirectory, ['merge', '-q', '--no-ff', '--no-commit', 'example-target'])?.exitCode).not.toBe(0);
  writeEach(resolutionOf);
  const mergeCommit = commitEverything('Merge the example target');
  const placeholdersOf = (text: string): string => text.replaceAll(mergeCommit, RECORDED_PLACEHOLDERS.COMMIT)
    .replaceAll(branchTip, RECORDED_PLACEHOLDERS.FIRST_TIP).replaceAll(targetTip, RECORDED_PLACEHOLDERS.SECOND_TIP);
  return {
    repositoryDirectory,
    branchTip,
    targetTip,
    mergeCommit,
    recordedRun: (callShape, gitArguments) => {
      const answer = GitProcess.run(repositoryDirectory, gitArguments);
      if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
      const recorded = { ...answer, standardOutput: placeholdersOf(answer.standardOutput), standardError: placeholdersOf(answer.standardError) };
      recordAnswer(callShape, recorded);
      return recorded;
    },
  };
}

describeWhenGitIsPresent('the git answers the default specs replay', () => {
  test('the version answers its version line', () => {
    expect(recordedRun(GIT_CALL_SHAPES.VERSION, scratchRepository(), ['version']).standardOutput).toMatch(/^git version \d+\.\d+/);
  });

  test('the common folder asked at the root of a repository answers .git, relative to the root', () => {
    const answer = recordedRun(GIT_CALL_SHAPES.COMMON_FOLDER_AT_THE_ROOT, scratchRepository(), ['rev-parse', '--git-common-dir']);
    expect(answer).toEqual({ exitCode: 0, standardOutput: '.git\n', standardError: '' });
  });

  test('the common folder asked in a linked worktree answers the main checkout\'s .git, recorded with the repository as its placeholder', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const worktreeDirectory = addWorktree(repositoryDirectory, 'example-worktree');
    const answer = GitProcess.run(worktreeDirectory, ['rev-parse', '--git-common-dir']);
    expect(answer?.standardOutput).toBe(`${join(repositoryDirectory, '.git')}\n`);
    if (answer === null) return;
    recordAnswer(GIT_CALL_SHAPES.COMMON_FOLDER_IN_A_WORKTREE, { ...answer, standardOutput: answer.standardOutput.replace(repositoryDirectory, RECORDED_PLACEHOLDERS.REPOSITORY) });
  });

  test('the common folder asked in a bare repository answers the repository itself, and it says it is bare', () => {
    const bareDirectory = join(createScratchDirectory('recorded-git-bare'), 'bare.git');
    scratchDirectories.push(dirname(bareDirectory));
    Bun.spawnSync(['git', 'init', '-q', '--bare', bareDirectory]);
    expect(recordedRun(GIT_CALL_SHAPES.COMMON_FOLDER_OF_A_BARE, bareDirectory, ['rev-parse', '--git-common-dir']).standardOutput).toBe('.\n');
    expect(recordedRun(GIT_CALL_SHAPES.BARE_ASKED_IN_A_BARE, bareDirectory, ['rev-parse', '--is-bare-repository']).standardOutput).toBe('true\n');
    expect(recordedRun(GIT_CALL_SHAPES.TOP_LEVEL_OF_A_BARE, bareDirectory, ['rev-parse', '--show-toplevel']).exitCode).toBe(OUTSIDE_EXIT_CODE);
  });

  test('the common folder and the top level asked outside any repository answer exit 128', () => {
    const outsideDirectory = createScratchDirectory('recorded-git-outside');
    scratchDirectories.push(outsideDirectory);
    const ceilingEnvironment = ceilingDirectoryAbove(outsideDirectory);
    expect(recordedRun(GIT_CALL_SHAPES.COMMON_FOLDER_OUTSIDE, outsideDirectory, ['rev-parse', '--git-common-dir'], ceilingEnvironment).exitCode).toBe(OUTSIDE_EXIT_CODE);
    expect(recordedRun(GIT_CALL_SHAPES.TOP_LEVEL_OUTSIDE, outsideDirectory, ['rev-parse', '--show-toplevel'], ceilingEnvironment).exitCode).toBe(OUTSIDE_EXIT_CODE);
  });

  test('the origin URL answers exit 2 with no origin, and the URL once one is set, recorded with the URL as its placeholder', () => {
    const repositoryDirectory = scratchRepository();
    expect(recordedRun(GIT_CALL_SHAPES.ORIGIN_URL_UNSET, repositoryDirectory, ['remote', 'get-url', 'origin']).exitCode).toBe(NO_SUCH_REMOTE_EXIT_CODE);
    gitOutputIn(repositoryDirectory, ['remote', 'add', 'origin', EXAMPLE_ORIGIN]);
    const answer = GitProcess.run(repositoryDirectory, ['remote', 'get-url', 'origin']);
    expect(answer?.standardOutput).toBe(`${EXAMPLE_ORIGIN}\n`);
    if (answer === null) return;
    recordAnswer(GIT_CALL_SHAPES.ORIGIN_URL_SET, { ...answer, standardOutput: answer.standardOutput.replace(EXAMPLE_ORIGIN, RECORDED_PLACEHOLDERS.ORIGIN) });
  });

  test('a repository with one checkout and one commit answers its branch, its worktree list, its commit and a missing file, recorded with placeholders', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const branch = gitOutputIn(repositoryDirectory, ['symbolic-ref', '--quiet', '--short', 'HEAD']).trim();
    const commit = gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD']).trim();
    const placeholdersOf = (text: string): string => text.replaceAll(repositoryDirectory, RECORDED_PLACEHOLDERS.REPOSITORY)
      .replaceAll(commit, RECORDED_PLACEHOLDERS.COMMIT).replaceAll(`'${branch}'`, `'${RECORDED_PLACEHOLDERS.BRANCH}'`)
      .replaceAll(`refs/heads/${branch}`, `refs/heads/${RECORDED_PLACEHOLDERS.BRANCH}`).replaceAll(EXAMPLE_MISSING_FILE, RECORDED_PLACEHOLDERS.PATH);
    const recordedWithPlaceholders = (callShape: GitCallShape, gitArguments: readonly string[], branchOutput = false): GitRun | null => {
      const answer = GitProcess.run(repositoryDirectory, gitArguments);
      if (answer === null) return null;
      const standardOutput = branchOutput ? answer.standardOutput.replace(branch, RECORDED_PLACEHOLDERS.BRANCH) : placeholdersOf(answer.standardOutput);
      const recorded = { ...answer, standardOutput, standardError: placeholdersOf(answer.standardError) };
      recordAnswer(callShape, recorded);
      return recorded;
    };

    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.CURRENT_BRANCH, ['symbolic-ref', '--quiet', '--short', 'HEAD'], true))
      .toEqual({ exitCode: 0, standardOutput: '<branch>\n', standardError: '' });
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.WORKTREE_LIST_MAIN_ONLY, ['worktree', 'list', '--porcelain'])?.standardOutput)
      .toBe('worktree <repository>\nHEAD <commit>\nbranch refs/heads/<branch>\n\n');
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.BRANCH_VERIFIED, ['rev-parse', '--verify', '--quiet', branch])?.standardOutput).toBe('<commit>\n');
    const resolvedArguments = ['rev-parse', '--verify', '--quiet', '--end-of-options', `${branch}^{commit}`];
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED, resolvedArguments)?.standardOutput).toBe('<commit>\n');
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.FILE_NOT_ON_BRANCH, ['show', `${branch}:${EXAMPLE_MISSING_FILE}`]))
      .toEqual({ exitCode: OUTSIDE_EXIT_CODE, standardOutput: '', standardError: 'fatal: path \'<path>\' does not exist in \'<branch>\'' });
  });

  test('a file on a branch answers its text byte for byte, recorded with the text as its placeholder', () => {
    const repositoryDirectory = scratchRepository();
    const branch = gitOutputIn(repositoryDirectory, ['symbolic-ref', '--quiet', '--short', 'HEAD']).trim();
    commitFile(repositoryDirectory, 'example-rule.md', `${EXAMPLE_FILE_TEXT}\n`);
    const answer = GitProcess.run(repositoryDirectory, ['show', `${branch}:example-rule.md`]);
    expect(answer).toEqual({ exitCode: 0, standardOutput: `${EXAMPLE_FILE_TEXT}\n`, standardError: '' });
    if (answer === null) return;
    recordAnswer(GIT_CALL_SHAPES.FILE_ON_BRANCH, { ...answer, standardOutput: answer.standardOutput.replace(EXAMPLE_FILE_TEXT, RECORDED_PLACEHOLDERS.TEXT) });
  });

  test('a path on a commit answers its blob id, and a path not on it answers nothing, recorded with the commit and the blob as placeholders', () => {
    const repositoryDirectory = scratchRepository();
    const commit = commitFile(repositoryDirectory, 'example-rule.md', `${EXAMPLE_FILE_TEXT}\n`).trim();
    const blob   = gitOutputIn(repositoryDirectory, ['rev-parse', `${commit}:example-rule.md`]).trim();
    const blobArgumentsOf = (path: string): string[] => ['rev-parse', '--verify', '--quiet', '--end-of-options', `${commit}:${path}`];

    const found = GitProcess.run(repositoryDirectory, blobArgumentsOf('example-rule.md'));
    expect(found).toEqual({ exitCode: 0, standardOutput: `${blob}\n`, standardError: '' });
    const missing = GitProcess.run(repositoryDirectory, blobArgumentsOf(EXAMPLE_MISSING_FILE));
    expect(missing).toEqual({ exitCode: NO_SUCH_OBJECT_EXIT_CODE, standardOutput: '', standardError: '' });
    if (found === null || missing === null) return;
    recordAnswer(GIT_CALL_SHAPES.BLOB_OF_A_PATH, { ...found, standardOutput: found.standardOutput.replace(blob, RECORDED_PLACEHOLDERS.BLOB) });
    recordAnswer(GIT_CALL_SHAPES.BLOB_OF_A_MISSING_PATH, missing);
  });

  test('the tips of a target and two branches answer one id per line, and a last branch that does not resolve fails the whole call', () => {
    const repositoryDirectory = scratchRepository();
    const branch = gitOutputIn(repositoryDirectory, ['symbolic-ref', '--quiet', '--short', 'HEAD']).trim();
    const tips = new Map<string, string>([[RECORDED_PLACEHOLDERS.COMMIT, gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD']).trim()]]);
    for (const [ticketBranch, placeholder] of [['ticket-1', RECORDED_PLACEHOLDERS.FIRST_TIP], ['ticket-2', RECORDED_PLACEHOLDERS.SECOND_TIP]] as const) {
      gitOutputIn(repositoryDirectory, ['checkout', '-q', '-b', ticketBranch, branch]);
      tips.set(placeholder, commitFile(repositoryDirectory, `${ticketBranch}.txt`, `${ticketBranch}\n`).trim());
    }
    gitOutputIn(repositoryDirectory, ['checkout', '-q', branch]);
    const placeholdersOf = (text: string): string => [...tips].reduce((replaced, [placeholder, tip]) => replaced.replaceAll(tip, placeholder), text);
    const recordedWithPlaceholders = (callShape: GitCallShape, branches: readonly string[]): GitRun | null => {
      const answer = GitProcess.run(repositoryDirectory, ['rev-parse', '--end-of-options', branch, ...branches]);
      if (answer === null) return null;
      const recorded = { ...answer, standardOutput: placeholdersOf(answer.standardOutput), standardError: placeholdersOf(answer.standardError) };
      recordAnswer(callShape, recorded);
      return recorded;
    };

    const allResolving = recordedWithPlaceholders(GIT_CALL_SHAPES.TIPS_ALL_RESOLVING, ['ticket-1', 'ticket-2']);
    expect(allResolving?.exitCode).toBe(0);
    expect(allResolving?.standardOutput).toEndWith('<commit>\n<first tip>\n<second tip>\n');
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.TIPS_LAST_NOT_RESOLVING, ['ticket-1', 'ticket-3'])?.exitCode).toBe(OUTSIDE_EXIT_CODE);
  });

  test('a folder no rule ignores answers exit 1 with no output', () => {
    const answer = recordedRun(GIT_CALL_SHAPES.CHECK_IGNORE_NOT_IGNORED, scratchRepository(), ['check-ignore', '-q', EXAMPLE_FOLDER]);
    expect(answer).toEqual({ exitCode: NOT_IGNORED_EXIT_CODE, standardOutput: '', standardError: '' });
  });

  test('the tree of a commit with a reserved name, a symbolic link and a case collision lists each entry, planted through the index', () => {
    const repositoryDirectory = scratchRepository();
    const storedObjectOf = (text: string): string => Bun.spawnSync(['git', 'hash-object', '-w', '--stdin'], { cwd: repositoryDirectory, stdin: Buffer.from(text) })
      .stdout.toString().trim();
    const blob = storedObjectOf('Example Agency\n');
    const target = storedObjectOf('example.txt');
    for (const path of ['aux.c', 'README.md', 'readme.md']) gitOutputIn(repositoryDirectory, ['update-index', '--add', '--cacheinfo', `100644,${blob},${path}`]);
    gitOutputIn(repositoryDirectory, ['update-index', '--add', '--cacheinfo', `120000,${target},example-link`]);
    gitOutputIn(repositoryDirectory, ['commit', '-q', '-m', 'Example unportable tree']);
    const answer = recordedRun(GIT_CALL_SHAPES.TREE_OF_AN_UNPORTABLE_COMMIT, repositoryDirectory, ['ls-tree', '-r', '-z', '--full-tree', 'HEAD']);
    expect(answer.standardOutput.split('\0').filter((line) => line !== '').map((line) => line.slice(line.indexOf('\t') + 1)))
      .toEqual(expect.arrayContaining(['README.md', 'aux.c', 'example-link', 'readme.md']));
  });

  test('the diff of an unchanged worktree against HEAD answers exit 0 with no output', () => {
    const answer = recordedRun(GIT_CALL_SHAPES.DIFF_OF_AN_UNCHANGED_TREE, scratchRepository(), ['diff', '--no-ext-diff', 'HEAD', '--']);
    expect(answer).toEqual({ exitCode: 0, standardOutput: '', standardError: '' });
  });

  test('the diff of a worktree with a changed tracked file answers exit 0 with the file\'s diff', () => {
    const repositoryDirectory = scratchRepository();
    commitFile(repositoryDirectory, 'source.txt', 'unformatted\n');
    writeFileSync(join(repositoryDirectory, 'source.txt'), 'formatted\n');
    const answer = recordedRun(GIT_CALL_SHAPES.DIFF_OF_A_REFORMATTED_FILE, repositoryDirectory, ['diff', '--no-ext-diff', 'HEAD', '--']);
    expect(answer.exitCode).toBe(0);
    expect(answer.standardOutput).toContain('-unformatted\n+formatted');
    const restore = recordedRun(GIT_CALL_SHAPES.CHECKOUT_OF_A_REFORMATTED_FILE, repositoryDirectory, ['checkout', '-q', '--', '.']);
    expect(restore).toEqual({ exitCode: 0, standardOutput: '', standardError: '' });
    expect(readFileSync(join(repositoryDirectory, 'source.txt'), 'utf8')).toBe('unformatted\n');
  });

  test('a revision that does not exist resolves to exit 1 with no output', () => {
    const resolveArguments = ['rev-parse', '--verify', '--quiet', '--end-of-options', 'refs/heads/example-missing^{commit}'];
    const answer = recordedRun(GIT_CALL_SHAPES.RESOLVED_MISSING_REVISION, scratchRepository(), resolveArguments);
    expect(answer).toEqual({ exitCode: 1, standardOutput: '', standardError: '' });
  });

  test('a repository with no commit yet resolves its branch to exit 1 with no output, and HEAD names that branch, recorded with the branch as its placeholder', () => {
    const repositoryDirectory = createScratchDirectory('recorded-git-unborn');
    scratchDirectories.push(repositoryDirectory);
    gitOutputIn(repositoryDirectory, ['init', '-q', '-b', 'example-main']);
    const resolveArguments = ['rev-parse', '--verify', '--quiet', '--end-of-options', 'example-main^{commit}'];
    expect(recordedRun(GIT_CALL_SHAPES.UNBORN_BRANCH_COMMIT_UNRESOLVED, repositoryDirectory, resolveArguments)).toEqual({ exitCode: 1, standardOutput: '', standardError: '' });
    const head = GitProcess.run(repositoryDirectory, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
    expect(head).toEqual({ exitCode: 0, standardOutput: 'example-main\n', standardError: '' });
    const recordedHead = { exitCode: 0, standardOutput: `${RECORDED_PLACEHOLDERS.BRANCH}\n`, standardError: '' };
    recordAnswer(GIT_CALL_SHAPES.CURRENT_UNBORN_BRANCH, recordedHead);
  });

  test('a repository with no commit yet refuses a detached worktree of its branch, then gets an empty root commit, and a branch that exists is not created again', () => {
    const repositoryDirectory = createScratchDirectory('recorded-git-first-commit');
    scratchDirectories.push(repositoryDirectory);
    gitOutputIn(repositoryDirectory, ['init', '-q', '-b', 'example-main']);
    const snapshot = join(repositoryDirectory, 'example-snapshot');
    const unbornAdd = GitProcess.run(repositoryDirectory, ['worktree', 'add', '--quiet', '--detach', snapshot, 'example-main']);
    expect(unbornAdd).toEqual({ exitCode: 128, standardOutput: '', standardError: 'fatal: invalid reference: example-main' });
    expect(existsSync(snapshot)).toBe(false);
    const recordedUnbornAdd = { exitCode: 128, standardOutput: '', standardError: `fatal: invalid reference: ${RECORDED_PLACEHOLDERS.BRANCH}` };
    recordAnswer(GIT_CALL_SHAPES.DETACHED_WORKTREE_OF_AN_UNBORN, recordedUnbornAdd);
    const tree = GitProcess.run(repositoryDirectory, ['mktree'], 'hooks-off', '');
    expect(tree?.exitCode).toBe(0);
    expect(tree?.standardOutput).toMatch(/^[0-9a-f]{40,64}\n$/);
    recordAnswer(GIT_CALL_SHAPES.EMPTY_TREE_MADE, { exitCode: 0, standardOutput: `${RECORDED_PLACEHOLDERS.TREE}\n`, standardError: '' });
    const commitArguments = [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit-tree', (tree?.standardOutput ?? '').trim(), '-m', 'Start the example'];
    const commit = GitProcess.run(repositoryDirectory, commitArguments);
    expect(commit?.exitCode).toBe(0);
    expect(commit?.standardOutput).toMatch(/^[0-9a-f]{40,64}\n$/);
    recordAnswer(GIT_CALL_SHAPES.EMPTY_ROOT_COMMIT_MADE, { exitCode: 0, standardOutput: `${RECORDED_PLACEHOLDERS.COMMIT}\n`, standardError: '' });
    const createArguments = ['update-ref', 'refs/heads/example-main', (commit?.standardOutput ?? '').trim(), ''];
    expect(recordedRun(GIT_CALL_SHAPES.UNBORN_BRANCH_CREATED, repositoryDirectory, createArguments)).toEqual({ exitCode: 0, standardOutput: '', standardError: '' });
    const createdAgain = GitProcess.run(repositoryDirectory, createArguments);
    expect(createdAgain?.exitCode).toBe(128);
    expect(createdAgain?.standardError).toContain('refs/heads/example-main');
    const recordedRefusal = createdAgain?.standardError.replaceAll((commit?.standardOutput ?? '').trim(), RECORDED_PLACEHOLDERS.COMMIT) ?? '';
    const recordedBranchRefusal = recordedRefusal.replaceAll('example-main', RECORDED_PLACEHOLDERS.BRANCH);
    recordAnswer(GIT_CALL_SHAPES.EXISTING_BRANCH_NOT_CREATED, { exitCode: 128, standardOutput: '', standardError: recordedBranchRefusal });
  });

  test('a worktree on a new branch, added quietly and not, then read clean', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const trackWorktree = join(`${repositoryDirectory}-worktrees`, 'track-example');
    const ticketWorktree = join(`${repositoryDirectory}-worktrees`, 'ticket-example');
    scratchDirectories.push(`${repositoryDirectory}-worktrees`);
    const startBranch = gitOutputIn(repositoryDirectory, ['rev-parse', '--abbrev-ref', 'HEAD']);
    const quietAddArguments = ['worktree', 'add', '--quiet', '-b', 'track-example', trackWorktree, startBranch];
    expect(recordedRun(GIT_CALL_SHAPES.QUIET_WORKTREE_ADD_ON_A_NEW_BRANCH, repositoryDirectory, quietAddArguments).exitCode).toBe(0);
    const addArguments = ['worktree', 'add', '-b', 'ticket-example', ticketWorktree, 'track-example'];
    expect(recordedRun(GIT_CALL_SHAPES.WORKTREE_ADD_ON_A_NEW_BRANCH, repositoryDirectory, addArguments).exitCode).toBe(0);
    const status = recordedRun(GIT_CALL_SHAPES.STATUS_OF_A_CLEAN_WORKTREE, ticketWorktree, ['status', '--porcelain=v1', '--untracked-files=all', '--no-renames']);
    expect(status).toEqual({ exitCode: 0, standardOutput: '', standardError: '' });
  });

  test('a forced removal of a folder that is a repository of its own answers exit 128, recorded with the folder as its placeholder, and a prune answers exit 0', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const leftoverDirectory = join(createScratchDirectory('recorded-git-leftover'), 'leftover');
    scratchDirectories.push(dirname(leftoverDirectory));
    Bun.spawnSync(['git', 'init', '-q', leftoverDirectory]);
    const answer = GitProcess.run(repositoryDirectory, ['worktree', 'remove', '--force', leftoverDirectory]);
    expect(answer?.exitCode).toBe(OUTSIDE_EXIT_CODE);
    if (answer === null) return;
    const recorded = { ...answer, standardError: answer.standardError.replaceAll(leftoverDirectory, RECORDED_PLACEHOLDERS.PATH) };
    expect(recorded.standardError).toContain(`'${RECORDED_PLACEHOLDERS.PATH}' is not a working tree`);
    recordAnswer(GIT_CALL_SHAPES.WORKTREE_REMOVE_OF_A_LEFTOVER, recorded);
    const prune = recordedRun(GIT_CALL_SHAPES.WORKTREE_PRUNE_WITH_NOTHING_STALE, repositoryDirectory, ['worktree', 'prune']);
    expect(prune).toEqual({ exitCode: 0, standardOutput: '', standardError: '' });
  });

  test('the tree of a commit answers its tree id, one id for the empty tree and another once a file is committed', () => {
    const repositoryDirectory = scratchRepository();
    const treeArguments = ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}'];
    const emptyTree = recordedRun(GIT_CALL_SHAPES.TREE_OF_AN_EMPTY_COMMIT, repositoryDirectory, treeArguments);
    commitFile(repositoryDirectory, 'example.txt', 'Example Agency\n');
    const treeWithAFile = recordedRun(GIT_CALL_SHAPES.TREE_OF_A_COMMIT_WITH_A_FILE, repositoryDirectory, treeArguments);
    expect(emptyTree.standardOutput).toMatch(/^[0-9a-f]{40,64}\n$/);
    expect(treeWithAFile.standardOutput).toMatch(/^[0-9a-f]{40,64}\n$/);
    expect(treeWithAFile.standardOutput).not.toBe(emptyTree.standardOutput);
  });

  test('a track worktree and a detached worktree: added on an existing branch and detached, read, checked out, removed, and branches deleted', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const worktreesRoot = `${repositoryDirectory}-worktrees`;
    scratchDirectories.push(worktreesRoot);
    const trackWorktree = join(worktreesRoot, 'track-example');
    const detachedWorktree = join(worktreesRoot, 'constitution-commit-example');
    const commit = commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n').trim();
    const placeholdersOf = (text: string, worktree: string | null): string => (worktree === null ? text : text.replaceAll(worktree, RECORDED_PLACEHOLDERS.PATH))
      .replaceAll(repositoryDirectory, RECORDED_PLACEHOLDERS.REPOSITORY).replaceAll(commit, RECORDED_PLACEHOLDERS.COMMIT)
      .replaceAll('track-example', RECORDED_PLACEHOLDERS.BRANCH).replaceAll('merged-example', RECORDED_PLACEHOLDERS.BRANCH);
    const recordedIn = (callShape: GitCallShape, directory: string, gitArguments: readonly string[], worktree: string | null = null, ceilingDirectory?: string): GitRun => {
      const answer = GitProcess.run(directory, gitArguments, 'hooks-off', undefined, ceilingDirectory);
      if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
      const recorded = { ...answer, standardOutput: placeholdersOf(answer.standardOutput, worktree), standardError: placeholdersOf(answer.standardError, worktree) };
      recordAnswer(callShape, recorded);
      return recorded;
    };

    gitOutputIn(repositoryDirectory, ['branch', 'track-example']);
    expect(recordedIn(GIT_CALL_SHAPES.WORKTREE_ADD_ON_AN_EXISTING_BRANCH, repositoryDirectory, ['worktree', 'add', '--quiet', trackWorktree, 'track-example']).exitCode).toBe(0);
    expect(recordedIn(GIT_CALL_SHAPES.WORKTREE_ADD_DETACHED, repositoryDirectory, ['worktree', 'add', '--quiet', '--detach', detachedWorktree, commit]).exitCode).toBe(0);
    const topLevelArguments = ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'];
    expect(recordedIn(GIT_CALL_SHAPES.WORKTREE_TOP_AND_COMMON_FOLDER, detachedWorktree, topLevelArguments, detachedWorktree).standardOutput).toBe('<path>\n<repository>/.git\n');
    expect(recordedIn(GIT_CALL_SHAPES.ABSOLUTE_COMMON_FOLDER_AT_THE_ROOT, repositoryDirectory, ['rev-parse', '--path-format=absolute', '--git-common-dir']).standardOutput)
      .toBe('<repository>/.git\n');
    const statusArguments = ['status', '--porcelain=v1', '--untracked-files=no'];
    expect(recordedIn(GIT_CALL_SHAPES.STATUS_OF_TRACKED_FILES_CLEAN, detachedWorktree, statusArguments).standardOutput).toBe('');
    writeFileSync(join(detachedWorktree, 'base.ts'), 'export const base = 2;\n');
    expect(recordedIn(GIT_CALL_SHAPES.STATUS_OF_TRACKED_FILES_MODIFIED, detachedWorktree, statusArguments).standardOutput).toBe(' M base.ts\n');
    writeFileSync(join(detachedWorktree, 'base.ts'), 'export const base = 1;\n');
    expect(recordedIn(GIT_CALL_SHAPES.BRANCH_OF_A_WORKTREE, trackWorktree, ['symbolic-ref', '--quiet', 'HEAD']).standardOutput).toBe('refs/heads/<branch>\n');
    expect(recordedIn(GIT_CALL_SHAPES.WORKTREE_REMOVE_OF_A_CLEAN_WORKTREE, repositoryDirectory, ['worktree', 'remove', detachedWorktree]).exitCode).toBe(0);
    expect(existsSync(detachedWorktree)).toBe(false);

    commitFile(trackWorktree, 'cart.ts', 'export const cart = 1;\n');
    gitOutputIn(repositoryDirectory, ['worktree', 'remove', trackWorktree]);
    expect(recordedIn(GIT_CALL_SHAPES.BRANCH_DELETE_OF_AN_UNMERGED_BRANCH, repositoryDirectory, ['branch', '-d', 'track-example']).standardError).toContain('<branch>');
    gitOutputIn(repositoryDirectory, ['branch', 'merged-example']);
    expect(recordedIn(GIT_CALL_SHAPES.BRANCH_DELETE_OF_A_MERGED_BRANCH, repositoryDirectory, ['branch', '-d', 'merged-example']).exitCode).toBe(0);

    const outsideDirectory = createScratchDirectory('recorded-git-no-repository');
    scratchDirectories.push(outsideDirectory);
    expect(recordedIn(GIT_CALL_SHAPES.TOP_LEVEL_IN_NO_REPOSITORY, outsideDirectory, topLevelArguments, outsideDirectory, ceilingDirectoryAbove(outsideDirectory)).exitCode)
      .toBe(OUTSIDE_EXIT_CODE);
  });

  test('an Airlock merge-in stopped on a conflict: the main line one commit ahead of the branch, and the unmerged paths', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const worktreesRoot = `${repositoryDirectory}-worktrees`;
    scratchDirectories.push(worktreesRoot);
    const ticketWorktree = join(worktreesRoot, 'ticket-example');
    const mainLine = gitOutputIn(repositoryDirectory, ['symbolic-ref', '--quiet', '--short', 'HEAD']).trim();
    const base = commitFile(repositoryDirectory, 'shared.txt', 'first line\n').trim();
    const mainTip = commitFile(repositoryDirectory, 'shared.txt', 'the main line\n').trim();
    gitOutputIn(repositoryDirectory, ['worktree', 'add', '-q', '-b', 'ticket-example', ticketWorktree, base]);
    commitFile(ticketWorktree, 'shared.txt', 'the branch line\n');
    expect(recordedRun(GIT_CALL_SHAPES.COMMITS_AHEAD_ONE, repositoryDirectory, ['rev-list', '--count', `ticket-example..${mainLine}`]).standardOutput).toBe('1\n');

    expect(Bun.spawnSync(['git', ...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'merge', '--no-ff', '--no-edit', '--quiet', mainTip], { cwd: ticketWorktree }).exitCode).not.toBe(0);
    expect(recordedRun(GIT_CALL_SHAPES.UNMERGED_FILES_ONE, ticketWorktree, ['ls-files', '-u']).standardOutput).toContain('\tshared.txt\n');
  });

  /** The name the scratch repository's commits carry. */
  const SCRATCH_AUTHOR_NAME = 'Alex Example';

  test('a branch\'s code change since its target: the fork point, the commits, the files and the diff, and the author of a commit', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const target = gitOutputIn(repositoryDirectory, ['symbolic-ref', '--quiet', '--short', 'HEAD']).trim();
    const forkPoint = commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n').trim();
    gitOutputIn(repositoryDirectory, ['checkout', '-q', '-b', 'ticket-example']);
    writeFileSync(join(repositoryDirectory, 'feature.ts'), 'export const feature = true;\n');
    gitOutputIn(repositoryDirectory, ['add', 'feature.ts']);
    const commit = commitFile(repositoryDirectory, 'base.ts', 'export const base = 2;\n').trim();
    const recordedWithPlaceholders = (callShape: GitCallShape, gitArguments: readonly string[]): GitRun => {
      const answer = GitProcess.run(repositoryDirectory, gitArguments);
      if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
      const placeholdersOf = (text: string): string => text.replaceAll(commit, RECORDED_PLACEHOLDERS.COMMIT).replaceAll(forkPoint, RECORDED_PLACEHOLDERS.FIRST_TIP);
      recordAnswer(callShape, { ...answer, standardOutput: placeholdersOf(answer.standardOutput), standardError: placeholdersOf(answer.standardError) });
      return answer;
    };
    const range = `refs/heads/${target}...${commit}`;

    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.FORK_POINT_OF_A_BRANCH, ['merge-base', '--end-of-options', `refs/heads/${target}`, commit]).standardOutput)
      .toBe(`${forkPoint}\n`);
    const commitsArguments = ['log', '-z', '--reverse', '--no-show-signature', '--format=%H%x00%an%x00%s', '--end-of-options', `${forkPoint}..${commit}`, '--'];
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.COMMITS_SINCE_THE_TARGET, commitsArguments).standardOutput).toStartWith(`${commit}\0`);
    const filesArguments = ['diff', '--numstat', '-z', '--no-renames', '--no-ext-diff', '--no-textconv', '--end-of-options', range, '--'];
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.FILES_SINCE_THE_TARGET, filesArguments).standardOutput).toBe('1\t1\tbase.ts\0' + '1\t0\tfeature.ts\0');
    const diffArguments = ['diff', '--no-color', '--no-renames', '--no-ext-diff', '--no-textconv', '--end-of-options', range, '--'];
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.DIFF_SINCE_THE_TARGET, diffArguments).standardOutput).toContain('+export const feature = true;');

    const authorshipOf = (revision: string): string[] => ['log', '-1', '--no-show-signature', '--format=%an%x00%ae%x00%cI', '--end-of-options', revision, '--'];
    const [authorName] = recordedWithPlaceholders(GIT_CALL_SHAPES.AUTHORSHIP_OF_A_COMMIT, authorshipOf(commit)).standardOutput.split('\0');
    expect(authorName).toBe(SCRATCH_AUTHOR_NAME);
    const absentCommit = '0123456789abcdef0123456789abcdef01234567';
    expect(recordedWithPlaceholders(GIT_CALL_SHAPES.AUTHORSHIP_OF_AN_UNKNOWN_COMMIT, authorshipOf(absentCommit)).exitCode).toBe(128);
  });

  test('a board document changed by two of three commits lists both, newest first, and a main line the repository does not hold fails', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    mkdirSync(join(repositoryDirectory, dirname(BOARD_CONSTITUTION_FILE)), { recursive: true });
    const first = commitFile(repositoryDirectory, BOARD_CONSTITUTION_FILE, '# Example Agency\n').trim();
    commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n');
    const tip = commitFile(repositoryDirectory, BOARD_CONSTITUTION_FILE, '# Example Agency\n\nWrite tests first.\n').trim();
    const listed = GitProcess.run(repositoryDirectory, ['rev-list', '--end-of-options', tip, '--', BOARD_CONSTITUTION_FILE]);
    if (listed === null) throw new Error('git rev-list could not be started');
    const withTips = listed.standardOutput.replaceAll(tip, RECORDED_PLACEHOLDERS.SECOND_TIP).replaceAll(first, RECORDED_PLACEHOLDERS.FIRST_TIP);
    recordAnswer(GIT_CALL_SHAPES.COMMITS_OF_A_PATH_LISTED, { ...listed, standardOutput: withTips });
    expect(withTips).toBe(`${RECORDED_PLACEHOLDERS.SECOND_TIP}\n${RECORDED_PLACEHOLDERS.FIRST_TIP}\n`);
    const missingLineArguments = ['rev-list', '--end-of-options', 'example-missing-line', '--', BOARD_CONSTITUTION_FILE];
    expect(recordedRun(GIT_CALL_SHAPES.COMMITS_OF_A_PATH_AT_A_MISSING_LINE, repositoryDirectory, missingLineArguments).exitCode).not.toBe(0);
  });

  test('a main line answers a missing revision\'s tree, a batch of one clean prediction, a modified checkout\'s status and its blocked fast-forward', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    gitOutputIn(repositoryDirectory, ['checkout', '-q', '-B', 'main']);
    commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n');
    gitOutputIn(repositoryDirectory, ['checkout', '-q', '-b', 'ticket-example']);
    const branchTip = commitFile(repositoryDirectory, 'base.ts', 'export const base = 2;\n').trim();
    gitOutputIn(repositoryDirectory, ['checkout', '-q', 'main']);
    const branchTree = gitOutputIn(repositoryDirectory, ['rev-parse', 'ticket-example^{tree}']).trim();
    const recordedWith = (callShape: GitCallShape, gitArguments: readonly string[], values: Readonly<Record<string, string>>, standardInput?: string): GitRun => {
      const answer = GitProcess.run(repositoryDirectory, gitArguments, 'hooks-off', standardInput);
      if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
      const placeholdersOf = (text: string): string => Object.entries(values).reduce((replaced, [placeholder, value]) => replaced.replaceAll(value, placeholder), text);
      recordAnswer(callShape, { ...answer, standardOutput: placeholdersOf(answer.standardOutput), standardError: placeholdersOf(answer.standardError) });
      return answer;
    };

    expect(recordedWith(GIT_CALL_SHAPES.TREE_OF_A_MISSING_REVISION, ['rev-parse', '--verify', '--quiet', 'example-missing^{tree}'], {}).exitCode).not.toBe(0);
    const batchArguments = ['merge-tree', '--stdin', '--name-only', '--no-messages', '-z'];
    const batch = recordedWith(GIT_CALL_SHAPES.BATCH_OF_ONE_CLEAN_PREDICTION, batchArguments, { [RECORDED_PLACEHOLDERS.TREE]: branchTree }, 'main ticket-example\n');
    expect(batch.standardOutput).toBe(`1\0${branchTree}\0\0`);
    writeFileSync(join(repositoryDirectory, 'base.ts'), 'export const base = 9;\n');
    expect(recordedWith(GIT_CALL_SHAPES.NUL_STATUS_OF_A_MODIFIED_BASE, ['status', '--porcelain=v1', '-z', '--untracked-files=all'], {}).standardOutput).toBe(' M base.ts\0');
    const blocked = recordedWith(GIT_CALL_SHAPES.FAST_FORWARD_BLOCKED_BY_MODIFIED, ['merge', '--ff-only', '--quiet', branchTip], { [RECORDED_PLACEHOLDERS.COMMIT]: branchTip });
    expect(blocked.exitCode).not.toBe(0);
  });

  test('the state the test run leak check reads: the top level, the branches, the worktree list and the short status, before and after a planted change', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const branch = gitOutputIn(repositoryDirectory, ['symbolic-ref', '--quiet', '--short', 'HEAD']).trim();
    const plantedWorktree = `${repositoryDirectory}-worktrees/planted`;
    scratchDirectories.push(`${repositoryDirectory}-worktrees`);
    const placeholdersOf = (text: string): string => text.replaceAll(plantedWorktree, RECORDED_PLACEHOLDERS.PATH)
      .replaceAll(repositoryDirectory, RECORDED_PLACEHOLDERS.REPOSITORY).replaceAll(/\b[0-9a-f]{40}\b/g, RECORDED_PLACEHOLDERS.COMMIT)
      .replaceAll(new RegExp(`^${branch}$`, 'gm'), RECORDED_PLACEHOLDERS.BRANCH).replaceAll(`refs/heads/${branch}\n`, `refs/heads/${RECORDED_PLACEHOLDERS.BRANCH}\n`);
    const recordedWith = (callShape: GitCallShape, gitArguments: readonly string[]): string => {
      const answer = GitProcess.run(repositoryDirectory, gitArguments, 'hooks-off');
      if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
      const recorded = { ...answer, standardOutput: placeholdersOf(answer.standardOutput), standardError: placeholdersOf(answer.standardError) };
      recordAnswer(callShape, recorded);
      return recorded.standardOutput;
    };
    const branchNames = ['for-each-ref', '--format=%(refname:short)', 'refs/heads'];
    const shortStatus = ['status', '--porcelain', '--untracked-files=all'];

    expect(recordedWith(GIT_CALL_SHAPES.TOP_LEVEL_AT_THE_ROOT, ['rev-parse', '--show-toplevel'])).toBe('<repository>\n');
    expect(recordedWith(GIT_CALL_SHAPES.BRANCH_NAMES_OF_ONE, branchNames)).toBe('<branch>\n');
    expect(recordedWith(GIT_CALL_SHAPES.SHORT_STATUS_CLEAN, shortStatus)).toBe('');
    gitOutputIn(repositoryDirectory, ['branch', 'planted-branch']);
    expect(recordedWith(GIT_CALL_SHAPES.BRANCH_NAMES_WITH_A_NEW_BRANCH, branchNames)).toBe('<branch>\nplanted-branch\n');
    gitOutputIn(repositoryDirectory, ['branch', '-D', 'planted-branch']);
    gitOutputIn(repositoryDirectory, ['worktree', 'add', '-q', '-b', 'worktree/planted', plantedWorktree]);
    expect(recordedWith(GIT_CALL_SHAPES.BRANCH_NAMES_WITH_A_WORKTREE_BRANCH, branchNames)).toBe('<branch>\nworktree/planted\n');
    expect(recordedWith(GIT_CALL_SHAPES.WORKTREE_LIST_WITH_A_LINKED, ['worktree', 'list', '--porcelain']))
      .toBe('worktree <repository>\nHEAD <commit>\nbranch refs/heads/<branch>\n\nworktree <path>\nHEAD <commit>\nbranch refs/heads/worktree/planted\n\n');
    writeFileSync(join(repositoryDirectory, 'planted-file.txt'), '');
    expect(recordedWith(GIT_CALL_SHAPES.SHORT_STATUS_OF_A_NEW_FILE, shortStatus)).toBe('?? planted-file.txt\n');
  });

  test('a ticket\'s flow, stage by stage: the tracker ready, the pipeline, document and ticket agent worktrees, the ticket worktree, the session\'s commit, the merge', () => {
    const flow = flowRepository();
    recordFlowStage('tracker ready', flow);
    recordFlowCall('tracker ready', flow, requireTransitionTo('tracker ready', 'pipeline agent worktree made'));
    recordFlowStage('pipeline agent worktree made', flow);
    recordFlowCall('pipeline agent worktree made', flow, requireTransitionTo('pipeline agent worktree made', 'tracker ready'));
    recordFlowCall('tracker ready', flow, requireTransitionTo('tracker ready', 'document agent worktree made'));
    recordFlowStage('document agent worktree made', flow);
    recordFlowCall('document agent worktree made', flow, requireTransitionTo('document agent worktree made', 'tracker ready'));
    recordFlowCall('tracker ready', flow, requireTransitionTo('tracker ready', 'ticket agent worktree made'));
    recordFlowStage('ticket agent worktree made', flow);
    recordFlowCall('ticket agent worktree made', flow, requireTransitionTo('ticket agent worktree made', 'tracker ready'));
    recordFlowCall('tracker ready', flow, requireTransitionTo('tracker ready', 'worktree made'));
    recordFlowStage('worktree made', flow);
    recordSessionCommit(flow);
    recordFlowStage('tree changed', flow);
    recordFlowCall('tree changed', flow, requireTransitionTo('tree changed', 'branch merged'));
    recordFlowStage('branch merged', flow);
  });

  test.each(['tree changed with trailer', 'agent config changed'] as const)('a ticket\'s flow whose session commit is the %s stage', (stage) => {
    const flow = flowRepository();
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
    commitInTheTicketWorktree(flow, stage);
    recordFlowStage(stage, flow);
  });

  test('a ticket worktree forked off a main line that holds the builder file: the main line\'s reads and the worktree\'s reads', () => {
    const flow = flowRepository();
    commitOnTheMainLine(flow, RECORDED_FLOW_BUILDER_FILE.path, RECORDED_FLOW_BUILDER_FILE.text);
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
    recordFlowStage('builder file committed', flow);
  });

  test('a main line holding a board\'s copy of the builder\'s instructions: its reads, and the worktree added on it', () => {
    const flow = flowRepository();
    mkdirSync(join(flow.directory, dirname(RECORDED_FLOW_BUILDER_COPY.path)), { recursive: true });
    commitOnTheMainLine(flow, RECORDED_FLOW_BUILDER_COPY.path, RECORDED_FLOW_BUILDER_COPY.text);
    recordFlowStage('builder copy committed', flow);
    recordFlowCall('builder copy committed', flow, requireTransitionTo('builder copy committed', 'builder copy worktree made'));
    recordFlowStage('builder copy worktree made', flow);
  });

  test('a setup\'s Apply: the constitution committed in its own worktree on the main line\'s tip, landed, both worktrees removed, and a ticket worktree', () => {
    const flow = flowRepository();
    gitOutputIn(flow.directory, ['config', 'user.name', 'Alex Example']);
    gitOutputIn(flow.directory, ['config', 'user.email', 'alex@example.com']);
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'pipeline agent worktree made').gitArguments));
    recordFlowCall('pipeline agent worktree made', flow, requireTransitionTo('pipeline agent worktree made', 'constitution commit worktree made'));
    const commitWorktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.CONSTITUTION_COMMIT);
    mkdirSync(dirname(join(commitWorktree, RECORDED_FLOW_SETUP_CONSTITUTION.path)), { recursive: true });
    writeFileSync(join(commitWorktree, RECORDED_FLOW_SETUP_CONSTITUTION.path), RECORDED_FLOW_SETUP_CONSTITUTION.text);
    recordFlowStage('constitution commit worktree made', flow);
    recordFlowCall('constitution commit worktree made', flow, requireTransitionTo('constitution commit worktree made', 'constitution committed'));
    const constitutionTip = gitOutputIn(commitWorktree, ['rev-parse', 'HEAD']);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TIP, constitutionTip);
    recordFlowStage('constitution committed', flow);
    recordFlowCall('constitution committed', flow, requireTransitionTo('constitution committed', 'constitution landed'));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
    recordFlowStage('constitution landed', flow);
    recordFlowCall('constitution landed', flow, requireTransitionTo('constitution landed', 'setup applied'));
    recordFlowStage('setup applied', flow);
    recordFlowCall('setup applied', flow, requireTransitionTo('setup applied', 'constitution spec agent worktree made'));
    recordFlowStage('constitution spec agent worktree made', flow);
    recordFlowCall('constitution spec agent worktree made', flow, requireTransitionTo('constitution spec agent worktree made', 'constitution plan agent worktree made'));
    recordFlowStage('constitution plan agent worktree made', flow);
    recordFlowCall('constitution plan agent worktree made', flow, requireTransitionTo('constitution plan agent worktree made', 'constitution spec agent worktree made'));
    recordFlowCall('constitution spec agent worktree made', flow, requireTransitionTo('constitution spec agent worktree made', 'constitution plan agent worktree made'));
    recordFlowCall('constitution plan agent worktree made', flow, requireTransitionTo('constitution plan agent worktree made', 'constitution plan agent alone'));
    recordFlowStage('constitution plan agent alone', flow);
    recordFlowCall('constitution plan agent alone', flow, requireTransitionTo('constitution plan agent alone', 'setup applied'));
    recordFlowCall('setup applied', flow, requireTransitionTo('setup applied', 'constitution spec agent worktree made'));
    recordFlowCall('constitution spec agent worktree made', flow, requireTransitionTo('constitution spec agent worktree made', 'setup applied'));
    recordFlowCall('setup applied', flow, requireTransitionTo('setup applied', 'constitution plan agent alone'));
    recordFlowCall('constitution plan agent alone', flow, requireTransitionTo('constitution plan agent alone', 'setup applied'));
    recordFlowCall('setup applied', flow, requireTransitionTo('setup applied', 'constitution worktree made'));
    recordFlowStage('constitution worktree made', flow);
    commitInTheTicketWorktree(flow, 'constitution tree changed');
    recordFlowStage('constitution tree changed', flow);
    recordFlowCall('constitution tree changed', flow, requireTransitionTo('constitution tree changed', 'constitution review round committed'));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP, gitOutputIn(placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE), ['rev-parse', 'HEAD']));
    recordFlowStage('constitution review round committed', flow);
    recordFlowCall('constitution review round committed', flow, requireTransitionTo('constitution review round committed', 'constitution reviewed branch landed'));
    recordFlowStage('constitution reviewed branch landed', flow);
  });

  test('a main line holding a CRLF file under a text attribute: its reads, the worktree added on it, and that worktree changed straight after checkout', () => {
    const flow = flowRepository();
    gitOutputIn(flow.directory, ['config', 'core.autocrlf', 'false']);
    commitOnTheMainLine(flow, RECORDED_FLOW_UNNORMALISED_FILE.path, RECORDED_FLOW_UNNORMALISED_FILE.text);
    commitOnTheMainLine(flow, '.gitattributes', RECORDED_FLOW_UNNORMALISED_FILE.attributes);
    recordFlowStage('line endings normalised', flow);
    recordFlowCall('line endings normalised', flow, requireTransitionTo('line endings normalised', 'unnormalised worktree made'));
    recordFlowStage('unnormalised worktree made', flow);
    const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
    expect(gitOutputIn(worktree, ['status', '--porcelain=v1', '--untracked-files=all', '--no-renames'])).toContain(RECORDED_FLOW_UNNORMALISED_FILE.path);
  });

  test('a ticket\'s flow whose main line moved past the fork point once the session committed', () => {
    const flow = flowRepository();
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
    commitInTheTicketWorktree(flow, 'tree changed');
    writeFileSync(join(flow.directory, RECORDED_FLOW_MOVED_MAIN_FILE.path), RECORDED_FLOW_MOVED_MAIN_FILE.text);
    gitOutputIn(flow.directory, ['add', RECORDED_FLOW_MOVED_MAIN_FILE.path]);
    gitOutputIn(flow.directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', 'Move the main line']);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TIP, gitOutputIn(flow.directory, ['rev-parse', 'HEAD']));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
    const [mergedTree = ''] = gitOutputIn(flow.directory, ['merge-tree', '--write-tree', RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_TICKET_BRANCH]).split('\n');
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TREE, mergedTree);
    // Hephaestus's merge-in names no identity of its own, so the recorded repository holds one.
    for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(flow.directory, ['config', key ?? '', value ?? '']);
    recordFlowStage('main moved', flow);
    recordFlowCall('main moved', flow, requireTransitionTo('main moved', 'main merged in'));
    const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    expect(gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}'])).toBe(mergedTree);
    recordFlowStage('main merged in', flow);
    recordFlowCall('main merged in', flow, requireTransitionTo('main merged in', 'merged branch landed'));
    recordFlowStage('merged branch landed', flow);
  });

  test('a ticket branch conflicting with the moved main line: the merge-in stopped, the Airlock agent\'s resolution and the landing', () => {
    const { flow, worktree } = conflictingFlowRepository();
    recordFlowStage('branch conflicting with main', flow);
    recordFlowCall('branch conflicting with main', flow, requireTransitionTo('branch conflicting with main', 'merge conflicted'));
    recordFlowStage('merge conflicted', flow);
    writeFileSync(join(worktree, RECORDED_FLOW_CONFLICT.path), RECORDED_FLOW_CONFLICT.resolvedText);
    for (const call of RECORDED_FLOW_CONFLICT_RESOLUTION) recordFlowCall('merge conflicted', flow, call);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
    recordFlowStage('conflict resolved', flow);
    recordFlowCall('conflict resolved', flow, requireTransitionTo('conflict resolved', 'resolved branch landed'));
    recordFlowStage('resolved branch landed', flow);
  });

  test('a merge-in conflicting with the moved main line, aborted by User\'s merge update: the branch as it stood before', () => {
    const { flow } = conflictingFlowRepository();
    recordFlowCall('branch conflicting with main', flow, requireTransitionTo('branch conflicting with main', 'merge conflicted'));
    recordFlowCall('merge conflicted', flow, requireTransitionTo('merge conflicted', 'branch conflicting with main'));
    expect(gitOutputIn(placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE), ['status', '--porcelain'])).toBe('');
  });

  test('a review round that changed nothing: forge\'s empty round commit on the ticket tip, its reads and the landing of the reviewed tip', () => {
    const flow = flowRepository();
    // The round commit names no identity of its own, so the recorded repository holds one.
    for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(flow.directory, ['config', key ?? '', value ?? '']);
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
    commitInTheTicketWorktree(flow, 'tree changed');
    recordFlowCall('tree changed', flow, requireTransitionTo('tree changed', 'review round committed'));
    const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    recordFlowStage('review round committed', flow);
    recordFlowCall('review round committed', flow, requireTransitionTo('review round committed', 'reviewed branch landed'));
    recordFlowStage('reviewed branch landed', flow);
  });

  test('two tickets: the second\'s worktree once the first\'s builder committed, its commit, the first\'s landing, and the second\'s merge-in and landing', () => {
    const flow = flowRepository();
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
    commitInTheTicketWorktree(flow, 'tree changed');
    recordFlowCall('tree changed', flow, requireTransitionTo('tree changed', 'second worktree made'));
    recordFlowStage('second worktree made', flow);
    const { path, message } = RECORDED_FLOW_COMMITS['second tree changed'];
    const secondWorktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.SECOND_TICKET_WORKTREE);
    writeFileSync(join(secondWorktree, path), 'built\n');
    gitOutputIn(secondWorktree, ['add', path]);
    gitOutputIn(secondWorktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', message]);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.SECOND_TICKET_TIP, gitOutputIn(secondWorktree, ['rev-parse', 'HEAD']));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.SECOND_TICKET_TREE, gitOutputIn(secondWorktree, ['rev-parse', 'HEAD^{tree}']));
    recordFlowStage('second tree changed', flow);
    recordFlowCall('second tree changed', flow, requireTransitionTo('second tree changed', 'first of two landed'));
    recordFlowStage('first of two landed', flow);
    // Hephaestus's merge-in names no identity of its own, so the recorded repository holds one.
    for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(flow.directory, ['config', key ?? '', value ?? '']);
    recordFlowCall('first of two landed', flow, requireTransitionTo('first of two landed', 'second main merged in'));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP, gitOutputIn(secondWorktree, ['rev-parse', 'HEAD']));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TREE, gitOutputIn(secondWorktree, ['rev-parse', 'HEAD^{tree}']));
    recordFlowStage('second main merged in', flow);
    recordFlowCall('second main merged in', flow, requireTransitionTo('second main merged in', 'second merged branch landed'));
    recordFlowStage('second merged branch landed', flow);
  });

  test('a hook\'s snapshot of the builder\'s commit: added detached once the session committed, read for its launch, and removed', () => {
    const flow = flowRepository();
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
    commitInTheTicketWorktree(flow, 'tree changed');
    recordFlowCall('tree changed', flow, requireTransitionTo('tree changed', 'hook snapshot made'));
    recordFlowStage('hook snapshot made', flow);
    recordFlowCall('hook snapshot made', flow, requireTransitionTo('hook snapshot made', 'tree changed'));
  });

  test('a main line holding an agent hook\'s instructions: its reads, the ticket worktree on it, the builder\'s commit and the landing', () => {
    const flow = flowRepository();
    mkdirSync(join(flow.directory, dirname(RECORDED_FLOW_HOOK_INSTRUCTIONS.path)), { recursive: true });
    commitOnTheMainLine(flow, RECORDED_FLOW_HOOK_INSTRUCTIONS.path, RECORDED_FLOW_HOOK_INSTRUCTIONS.text);
    recordFlowStage('hook instructions committed', flow);
    recordFlowCall('hook instructions committed', flow, requireTransitionTo('hook instructions committed', 'hook instructions worktree made'));
    recordFlowStage('hook instructions worktree made', flow);
    commitInTheTicketWorktree(flow, 'hook instructions tree changed');
    recordFlowStage('hook instructions tree changed', flow);
    recordFlowCall('hook instructions tree changed', flow, requireTransitionTo('hook instructions tree changed', 'hook instructions branch merged'));
    recordFlowStage('hook instructions branch merged', flow);
  });

  describe('the approval of the code\'s cases', () => {
    /**
     * The ticket branch at User's commit after the sign-off, the main line moved with User's file changed its own way, the merge-in stopped on
     * it and the Airlock agent's resolution committed. A second walk leaves its stages unrecorded, so each call shape keeps one answer.
     */
    function signedPersonConflictResolved(stagesOnTheWay: 'recorded' | 'unrecorded'): FlowRepository {
      const flow = flowRepository();
      const recordStage = (stage: RecordedFlowStageName): void => {
        if (stagesOnTheWay === 'recorded') recordFlowStage(stage, flow);
      };
      // Hephaestus's merge-in names no identity of its own, so the recorded repository holds one.
      for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(flow.directory, ['config', key ?? '', value ?? '']);
      gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
      commitInTheTicketWorktree(flow, 'tree changed');
      commitAsUserInTheTicketWorktree(flow);
      recordStage('person committed after the sign-off');
      writeFileSync(join(flow.directory, RECORDED_FLOW_PERSON_COMMIT.path), RECORDED_FLOW_CONFLICT.mainLineText);
      gitOutputIn(flow.directory, ['add', RECORDED_FLOW_PERSON_COMMIT.path]);
      gitOutputIn(flow.directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', `Change ${RECORDED_FLOW_PERSON_COMMIT.path}`]);
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TIP, gitOutputIn(flow.directory, ['rev-parse', 'HEAD']));
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
      recordStage('signed person commit conflicting with main');
      const mergeIn = requireTransitionTo('signed person commit conflicting with main', 'signed person merge conflicted');
      if (stagesOnTheWay === 'recorded') recordFlowCall('signed person commit conflicting with main', flow, mergeIn);
      else expect(GitProcess.run(placeFolderOf(flow, mergeIn.place), fillIn(flow, mergeIn.gitArguments), mergeIn.hookPolicy ?? 'hooks-off')?.exitCode).toBe(mergeIn.exitCode ?? 0);
      recordStage('signed person merge conflicted');
      const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
      writeFileSync(join(worktree, RECORDED_FLOW_PERSON_COMMIT.path), RECORDED_FLOW_CONFLICT.resolvedText);
      gitOutputIn(worktree, ['add', RECORDED_FLOW_PERSON_COMMIT.path]);
      gitOutputIn(worktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '--no-edit']);
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
      const { PERSON_TIP, MOVED_MAIN_TIP } = RECORDED_FLOW_PLACEHOLDERS;
      const automaticMerge = GitProcess.run(worktree, fillIn(flow, ['merge-tree', '--write-tree', '--no-messages', PERSON_TIP, MOVED_MAIN_TIP]), 'hooks-off');
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.AUTOMATIC_MERGE_TREE, automaticMerge?.standardOutput.split('\n')[0] ?? '');
      recordStage('signed person conflict resolved');
      return flow;
    }

    /** Commits the moved main line's file on the main line past the ticket branch's fork point, its tip and tree the moved ones. */
    function moveTheMainLinePastTheForkPoint(flow: FlowRepository): void {
      writeFileSync(join(flow.directory, RECORDED_FLOW_MOVED_MAIN_FILE.path), RECORDED_FLOW_MOVED_MAIN_FILE.text);
      gitOutputIn(flow.directory, ['add', RECORDED_FLOW_MOVED_MAIN_FILE.path]);
      gitOutputIn(flow.directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', 'Move the main line']);
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TIP, gitOutputIn(flow.directory, ['rev-parse', 'HEAD']));
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
    }

    /** User's own commit on the ticket branch, under User's own name, which moves the person tip and tree the recorded answers name. */
    function commitAsUserInTheTicketWorktree(flow: FlowRepository): void {
      const { path, text, message } = RECORDED_FLOW_PERSON_COMMIT;
      const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
      writeFileSync(join(worktree, path), text);
      gitOutputIn(worktree, ['add', path]);
      gitOutputIn(worktree, ['-c', 'user.name=Alex Example', '-c', 'user.email=alex@example.com', 'commit', '-q', '-m', message]);
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.PERSON_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.PERSON_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
    }

    test('User\'s own commit on the ticket branch once its review started: its reads, the approval\'s descent read and its landing', () => {
      const flow = flowRepository();
      gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
      commitInTheTicketWorktree(flow, 'tree changed');
      commitAsUserInTheTicketWorktree(flow);
      recordFlowStage('person committed in review', flow);
      recordFlowCall('person committed in review', flow, requireTransitionTo('person committed in review', 'person commit landed'));
      recordFlowStage('person commit landed', flow);
    });

    test('User\'s own commit landed while git refuses the keep of its recorded commits, the refusal recorded on the landed main line', () => {
      const flow = flowRepository();
      gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
      commitInTheTicketWorktree(flow, 'tree changed');
      commitAsUserInTheTicketWorktree(flow);
      recordFlowStage('person committed, its landing keep refused', flow);
      const landingCall = requireTransitionTo('person committed, its landing keep refused', 'person commit landed, its keep refused');
      recordFlowCall('person committed, its landing keep refused', flow, landingCall);
      recordFlowStage('person commit landed, its keep refused', flow);
    });

    test('a ticket behind the moved main line at Approve the code, then its merge of the main line in its worktree, by User or a bring-up\'s agent, and its landing', () => {
      const flow = flowRepository();
      gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'worktree made').gitArguments));
      commitInTheTicketWorktree(flow, 'tree changed');
      moveTheMainLinePastTheForkPoint(flow);
      recordFlowStage('behind at approve the code', flow);
      expect(gitOutputIn(flow.directory, fillIn(flow, ['rev-list', '--count', `${RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP}..refs/heads/${RECORDED_FLOW_MAIN_LINE}`]))).toBe('1');
      const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
      gitOutputIn(worktree, ['-c', 'user.name=Alex Example', '-c', 'user.email=alex@example.com', 'merge', '--no-ff', '--no-edit', '--quiet', RECORDED_FLOW_MAIN_LINE]);
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
      recordFlowStage('main merged in by User', flow);
      recordFlowStage('brought up by its agent', flow);
      recordFlowCall('main merged in by User', flow, requireTransitionTo('main merged in by User', 'merged by User landed'));
      recordFlowStage('merged by User landed', flow);
    });

    test('a signed branch User committed on after the sign-off, its conflict with the moved main line resolved, and the resolution landed as signed', () => {
      const flow = signedPersonConflictResolved('recorded');
      recordFlowCall('signed person conflict resolved', flow, requireTransitionTo('signed person conflict resolved', 'signed resolution landed'));
      recordFlowStage('signed resolution landed', flow);
    });

    test('a signed resolution whose main line moved again after the new sign-off: the main line merged in again and the merge landed', () => {
      const flow = signedPersonConflictResolved('unrecorded');
      writeFileSync(join(flow.directory, RECORDED_FLOW_MOVED_MAIN_FILE.path), RECORDED_FLOW_MOVED_MAIN_FILE.text);
      gitOutputIn(flow.directory, ['add', RECORDED_FLOW_MOVED_MAIN_FILE.path]);
      gitOutputIn(flow.directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', 'Move the main line again']);
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_AGAIN_TIP, gitOutputIn(flow.directory, ['rev-parse', 'HEAD']));
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_AGAIN_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
      recordFlowStage('main moved after the new sign-off', flow);
      recordFlowCall('main moved after the new sign-off', flow, requireTransitionTo('main moved after the new sign-off', 'main merged in after the new sign-off'));
      const worktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE);
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REMERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
      flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REMERGED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
      recordFlowStage('main merged in after the new sign-off', flow);
      recordFlowCall('main merged in after the new sign-off', flow, requireTransitionTo('main merged in after the new sign-off', 'remerged branch landed'));
      recordFlowStage('remerged branch landed', flow);
    });
  });

  test('an agent hook\'s no returned to the builder: the hook\'s snapshot of the builder\'s commit, the builder\'s commit on the returned work, '
    + 'the second run\'s snapshot of it and its landing', () => {
    const flow = flowRepository();
    mkdirSync(join(flow.directory, dirname(RECORDED_FLOW_HOOK_INSTRUCTIONS.path)), { recursive: true });
    commitOnTheMainLine(flow, RECORDED_FLOW_HOOK_INSTRUCTIONS.path, RECORDED_FLOW_HOOK_INSTRUCTIONS.text);
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('hook instructions committed', 'hook instructions worktree made').gitArguments));
    commitInTheTicketWorktree(flow, 'returned hook first commit');
    recordFlowStage('returned hook first commit', flow);
    recordFlowCall('returned hook first commit', flow, requireTransitionTo('returned hook first commit', 'returned hook first snapshot made'));
    recordFlowStage('returned hook first snapshot made', flow);
    recordFlowCall('returned hook first snapshot made', flow, requireTransitionTo('returned hook first snapshot made', 'returned hook first commit'));
    commitOnTheTicketTip(flow, 'returned hook second commit', RECORDED_FLOW_PLACEHOLDERS.RETURNED_TIP, RECORDED_FLOW_PLACEHOLDERS.RETURNED_TREE);
    recordFlowStage('returned hook second commit', flow);
    recordFlowCall('returned hook second commit', flow, requireTransitionTo('returned hook second commit', 'returned hook second snapshot made'));
    recordFlowStage('returned hook second snapshot made', flow);
    recordFlowCall('returned hook second snapshot made', flow, requireTransitionTo('returned hook second snapshot made', 'returned hook second commit'));
    recordFlowCall('returned hook second commit', flow, requireTransitionTo('returned hook second commit', 'returned hook branch merged'));
    recordFlowStage('returned hook branch merged', flow);
  });

  test('a hook that may change the code: the builder\'s commit, the hook\'s commit on it in the ticket\'s worktree and its landing', () => {
    const flow = flowRepository();
    mkdirSync(join(flow.directory, dirname(RECORDED_FLOW_HOOK_INSTRUCTIONS.path)), { recursive: true });
    commitOnTheMainLine(flow, RECORDED_FLOW_HOOK_INSTRUCTIONS.path, RECORDED_FLOW_HOOK_INSTRUCTIONS.text);
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('hook instructions committed', 'hook instructions worktree made').gitArguments));
    commitInTheTicketWorktree(flow, 'changing hook builder commit');
    recordFlowStage('changing hook builder commit', flow);
    commitOnTheTicketTip(flow, 'changing hook commit', RECORDED_FLOW_PLACEHOLDERS.HOOK_TIP, RECORDED_FLOW_PLACEHOLDERS.HOOK_TREE);
    recordFlowStage('changing hook commit', flow);
    recordFlowCall('changing hook commit', flow, requireTransitionTo('changing hook commit', 'changing hook branch merged'));
    recordFlowStage('changing hook branch merged', flow);
  });

  test('a track\'s flow: its branch made at the main line\'s tip, its ticket landed on it, its merge-to-main ticket forked off it and landed on the '
    + 'main line, and the track removed', () => {
    const flow = flowRepository();
    const walk: readonly (readonly [RecordedFlowStageName, RecordedFlowStageName])[] = [
      ['track hooks tracker ready', 'track branch made'],
      ['track branch made', 'track worktree made'],
    ];
    for (const [stage, nextStage] of walk) {
      recordFlowStage(stage, flow);
      recordFlowCall(stage, flow, requireTransitionTo(stage, nextStage));
    }
    recordFlowStage('track worktree made', flow);
    commitInTheTicketWorktree(flow, 'track tree changed');
    const walkAfterTheCommit: readonly (readonly [RecordedFlowStageName, RecordedFlowStageName])[] = [
      ['track tree changed', 'track ticket integrated'],
      ['track ticket integrated', 'track merge worktree made'],
    ];
    for (const [stage, nextStage] of walkAfterTheCommit) {
      recordFlowStage(stage, flow);
      recordFlowCall(stage, flow, requireTransitionTo(stage, nextStage));
    }
    recordFlowStage('track merge worktree made', flow);
    const { path, message } = RECORDED_FLOW_COMMITS['track merge tree changed'];
    const mergeTicketWorktree = placeFolderOf(flow, RECORDED_FLOW_PLACES.SECOND_TICKET_WORKTREE);
    writeFileSync(join(mergeTicketWorktree, path), 'merged\n');
    gitOutputIn(mergeTicketWorktree, ['add', path]);
    gitOutputIn(mergeTicketWorktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', message]);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.SECOND_TICKET_TIP, gitOutputIn(mergeTicketWorktree, ['rev-parse', 'HEAD']));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.SECOND_TICKET_TREE, gitOutputIn(mergeTicketWorktree, ['rev-parse', 'HEAD^{tree}']));
    // The round commit names no identity of its own, so the recorded repository holds one.
    for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(flow.directory, ['config', key ?? '', value ?? '']);
    recordFlowStage('track merge tree changed', flow);
    recordFlowCall('track merge tree changed', flow, requireTransitionTo('track merge tree changed', 'track merge reviewed'));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP, gitOutputIn(mergeTicketWorktree, ['rev-parse', 'HEAD']));
    const walkToTheMainLine: readonly (readonly [RecordedFlowStageName, RecordedFlowStageName])[] = [
      ['track merge reviewed', 'track merged to main'],
      ['track merged to main', 'track removed'],
    ];
    for (const [stage, nextStage] of walkToTheMainLine) {
      recordFlowStage(stage, flow);
      recordFlowCall(stage, flow, requireTransitionTo(stage, nextStage));
    }
    recordFlowStage('track removed', flow);
  });

  test('a track\'s Merge to main with nothing to merge: the main line unmoved, its merge-to-main ticket builds no commit, is reviewed and lands', () => {
    const flow = flowRepository();
    const takeTransition = (stage: RecordedFlowStageName, nextStage: RecordedFlowStageName): void => {
      const transition = requireTransitionTo(stage, nextStage);
      gitOutputIn(placeFolderOf(flow, transition.place), fillIn(flow, transition.gitArguments));
    };
    takeTransition('track hooks tracker ready', 'track branch made');
    takeTransition('track branch made', 'track worktree made');
    commitInTheTicketWorktree(flow, 'track tree changed');
    takeTransition('track tree changed', 'track ticket integrated');
    takeTransition('track ticket integrated', 'track merge worktree made');
    // The round commit names no identity of its own, so the recorded repository holds one.
    for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(flow.directory, ['config', key ?? '', value ?? '']);
    recordFlowStage('nothing to merge built', flow);
    recordFlowCall('nothing to merge built', flow, requireTransitionTo('nothing to merge built', 'nothing to merge reviewed'));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP, gitOutputIn(placeFolderOf(flow, RECORDED_FLOW_PLACES.SECOND_TICKET_WORKTREE), ['rev-parse', 'HEAD']));
    const walkToTheMainLine: readonly (readonly [RecordedFlowStageName, RecordedFlowStageName])[] = [
      ['nothing to merge reviewed', 'nothing to merge landed'],
      ['nothing to merge landed', 'nothing to merge track removed'],
    ];
    for (const [stage, nextStage] of walkToTheMainLine) {
      recordFlowStage(stage, flow);
      recordFlowCall(stage, flow, requireTransitionTo(stage, nextStage));
    }
    recordFlowStage('nothing to merge track removed', flow);
  });

  test('a folder tracker\'s flow, stage by stage: its init, the ticket worktree on its namespaced branch, the builder\'s commit, the landing', () => {
    const flow = folderFlowRepository();
    recordFlowStage('folder tracker ready', flow);
    const worktree = folderFlowWorktreeMade(flow);
    recordFlowStage('folder worktree made', flow);
    const { TICKET_TIP, TICKET_TREE } = RECORDED_FLOW_PLACEHOLDERS;
    commitFilesIn(flow, worktree, { [RECORDED_FOLDER_FLOW_COMMIT.path]: RECORDED_FOLDER_FLOW_COMMIT.text }, TICKET_TIP, TICKET_TREE);
    recordFlowStage('folder tree changed', flow);
    recordFlowCall('folder tree changed', flow, requireTransitionTo('folder tree changed', 'folder branch merged'));
    recordFlowStage('folder branch merged', flow);
  });

  test('a folder tracker\'s ticket branch conflicting with the moved main line: the merge-in stopped, the resolution in scope and the landing', () => {
    const flow = folderFlowRepository();
    const worktree = folderFlowWorktreeMade(flow);
    const placeholders = RECORDED_FLOW_PLACEHOLDERS;
    const branchTexts = { [RECORDED_FOLDER_FLOW_COMMIT.path]: RECORDED_FOLDER_FLOW_COMMIT.text, [RECORDED_FOLDER_FLOW_CONFLICT_PATH]: RECORDED_FLOW_CONFLICT.branchText };
    commitFilesIn(flow, worktree, branchTexts, placeholders.TICKET_TIP, placeholders.TICKET_TREE);
    const mainLineTexts = { [RECORDED_FOLDER_FLOW_CONFLICT_PATH]: RECORDED_FLOW_CONFLICT.mainLineText };
    commitFilesIn(flow, flow.directory, mainLineTexts, placeholders.MOVED_MAIN_TIP, placeholders.MOVED_MAIN_TREE);
    recordFlowStage('folder branch conflicting with main', flow);
    recordFlowCall('folder branch conflicting with main', flow, requireTransitionTo('folder branch conflicting with main', 'folder merge conflicted'));
    recordFlowStage('folder merge conflicted', flow);
    writeFileSync(join(worktree, RECORDED_FOLDER_FLOW_CONFLICT_PATH), RECORDED_FLOW_CONFLICT.resolvedText);
    gitOutputIn(worktree, ['add', RECORDED_FOLDER_FLOW_CONFLICT_PATH]);
    gitOutputIn(worktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '--no-edit']);
    flow.values.set(placeholders.MERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    flow.values.set(placeholders.MERGED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
    const automaticMerge = GitProcess.run(worktree, fillIn(flow, ['merge-tree', '--write-tree', '--no-messages', placeholders.TICKET_TIP, placeholders.MOVED_MAIN_TIP]));
    const [automaticMergeTree = ''] = (automaticMerge?.standardOutput ?? '').split('\n');
    flow.values.set(placeholders.AUTOMATIC_MERGE_TREE, automaticMergeTree);
    recordFlowStage('folder conflict resolved', flow);
    recordFlowCall('folder conflict resolved', flow, requireTransitionTo('folder conflict resolved', 'folder resolved branch landed'));
    recordFlowStage('folder resolved branch landed', flow);
  });

  test('a folder tracker\'s red merged tree: the Airlock agent\'s fix on the resolution, in scope, and the landing', () => {
    const flow = folderFlowRepository();
    const worktree = folderFlowWorktreeMade(flow);
    const placeholders = RECORDED_FLOW_PLACEHOLDERS;
    const branchTexts = { [RECORDED_FOLDER_FLOW_COMMIT.path]: RECORDED_FOLDER_FLOW_COMMIT.text, [RECORDED_FOLDER_FLOW_CONFLICT_PATH]: RECORDED_FLOW_CONFLICT.branchText };
    commitFilesIn(flow, worktree, branchTexts, placeholders.TICKET_TIP, placeholders.TICKET_TREE);
    const mainLineTexts = { [RECORDED_FOLDER_FLOW_CONFLICT_PATH]: RECORDED_FLOW_CONFLICT.mainLineText };
    commitFilesIn(flow, flow.directory, mainLineTexts, placeholders.MOVED_MAIN_TIP, placeholders.MOVED_MAIN_TREE);
    recordFlowCall('folder branch conflicting with main', flow, requireTransitionTo('folder branch conflicting with main', 'folder merge conflicted'));
    writeFileSync(join(worktree, RECORDED_FOLDER_FLOW_CONFLICT_PATH), RECORDED_FLOW_CONFLICT.resolvedText);
    gitOutputIn(worktree, ['add', RECORDED_FOLDER_FLOW_CONFLICT_PATH]);
    gitOutputIn(worktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '--no-edit']);
    flow.values.set(placeholders.MERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    flow.values.set(placeholders.MERGED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
    const automaticMerge = GitProcess.run(worktree, fillIn(flow, ['merge-tree', '--write-tree', '--no-messages', placeholders.TICKET_TIP, placeholders.MOVED_MAIN_TIP]));
    const [automaticMergeTree = ''] = (automaticMerge?.standardOutput ?? '').split('\n');
    flow.values.set(placeholders.AUTOMATIC_MERGE_TREE, automaticMergeTree);
    const fix = RECORDED_FOLDER_FLOW_MERGED_TREE_FIX;
    writeFileSync(join(worktree, fix.path), fix.text);
    gitOutputIn(worktree, ['add', fix.path]);
    gitOutputIn(worktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', fix.message]);
    flow.values.set(placeholders.FIXED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    flow.values.set(placeholders.FIXED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
    recordFlowStage('folder merged tree fixed', flow);
    recordFlowCall('folder merged tree fixed', flow, requireTransitionTo('folder merged tree fixed', 'folder fixed branch landed'));
    recordFlowStage('folder fixed branch landed', flow);
  });

  test('a ticket branch checked out in another worktree already, so adding the ticket worktree on it is refused', () => {
    const flow = flowRepository();
    gitOutputIn(flow.directory, ['branch', RECORDED_FLOW_TICKET_BRANCH]);
    gitOutputIn(flow.directory, ['worktree', 'add', '-q', join(flow.directory, RECORDED_FLOW_ELSEWHERE_FOLDER), RECORDED_FLOW_TICKET_BRANCH]);
    recordFlowStage('ticket branch checked out elsewhere', flow);
  });

  test('a linked worktree answers its binary diff, its untracked files, each one\'s addition, its index lock path, its removal and a prune', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const worktreesDirectory = `${repositoryDirectory}-worktrees`;
    scratchDirectories.push(worktreesDirectory);
    commitFile(repositoryDirectory, 'basket.ts', 'export const total = 1;\n');
    const worktree = join(worktreesDirectory, 'ticket-012');
    gitOutputIn(repositoryDirectory, ['worktree', 'add', '-q', '-b', 'ticket-012', worktree]);
    const untrackedArguments = ['ls-files', '--others', '--exclude-standard', '-z'];
    const additionArguments = ['diff', '--binary', '--no-index', '--', '/dev/null', 'coupon.ts'];

    expect(recordedRun(GIT_CALL_SHAPES.BINARY_DIFF_OF_AN_UNCHANGED_TREE, worktree, ['diff', '--binary', 'HEAD']).standardOutput).toBe('');
    expect(recordedRun(GIT_CALL_SHAPES.NO_UNTRACKED_FILE, worktree, untrackedArguments).standardOutput).toBe('');
    writeFileSync(join(worktree, 'basket.ts'), 'export const total = 2;\n');
    writeFileSync(join(worktree, 'coupon.ts'), 'export const coupon = 3;\n');
    expect(recordedRun(GIT_CALL_SHAPES.BINARY_DIFF_OF_A_CHANGED_FILE, worktree, ['diff', '--binary', 'HEAD']).standardOutput).toContain('+export const total = 2;');
    expect(recordedRun(GIT_CALL_SHAPES.ONE_UNTRACKED_FILE, worktree, untrackedArguments).standardOutput).toBe('coupon.ts\0');
    const addition = recordedRun(GIT_CALL_SHAPES.ADDITION_OF_A_READABLE_FILE, worktree, additionArguments);
    expect(addition.exitCode).toBe(1);
    expect(addition.standardOutput).toContain('+export const coupon = 3;');
    chmodSync(join(worktree, 'coupon.ts'), 0o000);
    const unreadable = recordedRun(GIT_CALL_SHAPES.ADDITION_OF_AN_UNREADABLE_FILE, worktree, additionArguments);
    chmodSync(join(worktree, 'coupon.ts'), 0o644);
    expect(unreadable.exitCode).not.toBe(1);

    const lockPath = GitProcess.run(worktree, ['rev-parse', '--git-path', 'index.lock']);
    expect(lockPath?.standardOutput).toBe(`${join(repositoryDirectory, '.git', 'worktrees', 'ticket-012', 'index.lock')}\n`);
    if (lockPath === null) return;
    const lockPathOutput = lockPath.standardOutput.replace(repositoryDirectory, RECORDED_PLACEHOLDERS.REPOSITORY).replace('ticket-012', RECORDED_PLACEHOLDERS.BRANCH);
    recordAnswer(GIT_CALL_SHAPES.INDEX_LOCK_PATH_IN_A_WORKTREE, { ...lockPath, standardOutput: lockPathOutput });
    expect(recordedRun(GIT_CALL_SHAPES.WORKTREE_REMOVE_OF_A_LINKED, repositoryDirectory, ['worktree', 'remove', '--force', worktree]).exitCode).toBe(0);
    expect(existsSync(worktree)).toBe(false);
    gitOutputIn(repositoryDirectory, ['worktree', 'add', '-q', worktree, 'ticket-012']);
    removeScratchDirectory(worktreesDirectory);
    expect(recordedRun(GIT_CALL_SHAPES.WORKTREE_PRUNE_OF_A_GONE_WORKTREE, repositoryDirectory, ['worktree', 'prune']).exitCode).toBe(0);
    expect(gitOutputIn(repositoryDirectory, ['worktree', 'list', '--porcelain'])).not.toContain('ticket-012');
  });

  test.each([
    ['a clean CRLF resolution', '\r\n', 'branch line\r\ntarget line\r\n', GIT_CALL_SHAPES.CHECK_OF_A_CLEAN_CRLF_RESOLUTION, 0],
    ['a trailing space before the CRLF', '\r\n', 'branch line\r\ntarget line \r\n', GIT_CALL_SHAPES.CHECK_OF_A_CRLF_TRAILING_SPACE, CHECK_FOUND_EXIT_CODE],
    [
      'a conflict marker left in a CRLF file',
      '\r\n',
      '<<<<<<< HEAD\r\nbranch line\r\n=======\r\ntarget line\r\n>>>>>>> example-target\r\n',
      GIT_CALL_SHAPES.CHECK_OF_A_CRLF_CONFLICT_MARKER,
      CHECK_FOUND_EXIT_CODE,
    ],
  ] as const)('a merge with conflicts, committed with %s, answers its merge, its rule, its check and its parents', (...[, lineEnding, resolution, checkShape, checkExitCode]) => {
    const conflicted = conflictedMergeIn(scratchRepository(), ['example.txt'], lineEnding, () => resolution);
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.NO_UNMERGED_PATH, ['ls-files', '-u']).standardOutput).toBe('');
    const merges = conflicted.recordedRun(GIT_CALL_SHAPES.MERGE_IN_RANGE, ['rev-list', '--merges', '--reverse', `${conflicted.branchTip}..HEAD`, `^${conflicted.targetTip}`]);
    expect(merges.standardOutput).toBe('<commit>\n');
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.WHITESPACE_RULE_UNSET, ['config', '--get', 'core.whitespace']).exitCode).toBe(1);
    expect(conflicted.recordedRun(checkShape, ['-c', 'core.whitespace=cr-at-eol', 'diff', '--check', conflicted.branchTip, 'HEAD', '--', 'example.txt']).exitCode)
      .toBe(checkExitCode);
    const parents = conflicted.recordedRun(GIT_CALL_SHAPES.PARENTS_OF_THE_MERGE, ['rev-list', '--parents', '-n', '1', conflicted.mergeCommit]);
    expect(parents.standardOutput).toBe('<commit> <first tip> <second tip>\n');
  });

  test('a merge with a conflict resolved to both sides answers what the agents\' change at the merge measures, with no commit after it', () => {
    const conflicted = conflictedMergeIn(scratchRepository(), ['example.txt'], '\n', () => 'branch line\ntarget line\n');
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.PARENTS_OF_THE_MEASURED_MERGE, ['rev-list', '--parents', '--max-count=1', conflicted.mergeCommit]).standardOutput)
      .toBe('<commit> <first tip> <second tip>\n');
    const automaticArguments = ['-c', 'merge.conflictStyle=merge', 'merge-tree', '--write-tree', '--no-messages', '--name-only', conflicted.branchTip, conflicted.targetTip];
    const automatic = GitProcess.run(conflicted.repositoryDirectory, automaticArguments);
    const [automaticTree = ''] = (automatic?.standardOutput ?? '').split('\n');
    expect(automatic?.exitCode).toBe(1);
    const automaticOutput = (automatic?.standardOutput ?? '').replace(automaticTree, RECORDED_PLACEHOLDERS.TREE);
    recordAnswer(GIT_CALL_SHAPES.AUTOMATIC_MERGE_OF_THE_PARENTS, { exitCode: automatic?.exitCode ?? 0, standardOutput: automaticOutput, standardError: '' });
    const resolution = readMergeResolutionDiff(conflicted.repositoryDirectory, conflicted.mergeCommit);
    expect(resolution.verdict === 'read' ? resolution.diffText.split('\n').filter((line) => /^-[<=>]{7}/.test(line)) : []).toHaveLength(3);
    const resolutionArguments = ['diff', ...DIFF_OPTIONS, automaticTree, conflicted.mergeCommit];
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.RESOLUTION_AGAINST_THE_AUTOMATIC, resolutionArguments).standardOutput).toContain('-=======');
    const range = `${conflicted.mergeCommit}..HEAD`;
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.MERGES_OF_AN_EMPTY_RANGE, ['rev-list', '--merges', range]).standardOutput).toBe('');
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.COMMITS_OF_AN_EMPTY_RANGE, ['rev-list', '--reverse', range]).standardOutput).toBe('');
    const patchArguments = ['log', '--patch', '--format=', '--no-show-signature', ...DIFF_OPTIONS, range];
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.PATCH_OF_AN_EMPTY_RANGE, patchArguments).standardOutput).toBe('');
  });

  test('a repository whose core.whitespace allows a trailing space answers its rule, and the check under it passes a trailing space before the CRLF', () => {
    const repositoryDirectory = scratchRepository();
    gitOutputIn(repositoryDirectory, ['config', 'core.whitespace', '-blank-at-eol']);
    const conflicted = conflictedMergeIn(repositoryDirectory, ['example.txt'], '\r\n', () => 'branch line\r\ntarget line \r\n');
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.WHITESPACE_RULE_SET, ['config', '--get', 'core.whitespace']).standardOutput).toBe('-blank-at-eol\n');
    const checkArguments = ['-c', 'core.whitespace=-blank-at-eol,cr-at-eol', 'diff', '--check', conflicted.branchTip, 'HEAD', '--', 'example.txt'];
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.CHECK_OF_AN_ALLOWED_TRAILING_SPACE, checkArguments).exitCode).toBe(0);
  });

  test('a merge of several hundred long conflicted paths answers each argv\'s check, the last one holding a trailing space', () => {
    const paths = recordedLongConflictedPaths();
    const lastPath = paths.at(-1);
    const repositoryDirectory = scratchRepository();
    mkdirSync(join(repositoryDirectory, dirname(paths[0] ?? '')));
    const conflicted = conflictedMergeIn(repositoryDirectory, paths, '\n', (path) => (path === lastPath ? 'branch line\ntarget line \n' : 'branch line\ntarget line\n'));
    const chunks = GitArgumentsUtil.pathspecChunksOf(paths, GIT_PATHSPEC_ARGUMENT_CHARACTERS);
    const checkOf = (chunk: readonly string[]): string[] => ['-c', 'core.whitespace=cr-at-eol', 'diff', '--check', conflicted.branchTip, 'HEAD', '--', ...chunk];
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.CHECK_OF_CLEAN_LONG_PATHS, checkOf(chunks[0] ?? [])).exitCode).toBe(0);
    expect(conflicted.recordedRun(GIT_CALL_SHAPES.CHECK_OF_A_LONG_PATH_TRAILING_SPACE, checkOf(chunks.at(-1) ?? [])).exitCode).toBe(CHECK_FOUND_EXIT_CODE);
  });

  test('a main checkout and a feature commit answer what a landing asks: the status, the names, the trees, the hashes and the fast-forward', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    gitOutputIn(repositoryDirectory, ['checkout', '-q', '-B', 'main']);
    const mainTip = commitFile(repositoryDirectory, 'base.ts', 'export const base = true;\n');
    const featureWorktree = join(`${repositoryDirectory}-worktrees`, 'feature');
    scratchDirectories.push(`${repositoryDirectory}-worktrees`);
    gitOutputIn(repositoryDirectory, ['worktree', 'add', '-q', '-b', 'feature', featureWorktree, 'main']);
    const mergedCommit = commitFile(featureWorktree, 'feature.ts', 'export const feature = true;\n');
    const heldCommit = commitFile(featureWorktree, 'base.ts', 'export const base = false;\n');
    const placeholdersOf = (text: string): string => text.replaceAll(mergedCommit, RECORDED_PLACEHOLDERS.COMMIT)
      .replaceAll(mainTip, RECORDED_PLACEHOLDERS.FIRST_TIP).replaceAll(heldCommit, RECORDED_PLACEHOLDERS.SECOND_TIP);
    const recordedIn = (callShape: GitCallShape, gitArguments: readonly string[], standardInput?: string): GitRun => {
      const answer = GitProcess.run(repositoryDirectory, gitArguments, 'hooks-off', standardInput);
      if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
      const recorded = { ...answer, standardOutput: placeholdersOf(answer.standardOutput), standardError: placeholdersOf(answer.standardError) };
      recordAnswer(callShape, recorded);
      return recorded;
    };
    const statusArguments = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];

    expect(recordedIn(GIT_CALL_SHAPES.LANDING_CHECKOUT_CLEAN, statusArguments).standardOutput).toBe('');
    expect(recordedIn(GIT_CALL_SHAPES.NAMES_THE_FEATURE_CHANGES, ['diff', '--name-only', '--no-renames', '-z', 'HEAD', mergedCommit, '--']).standardOutput).toBe('feature.ts\0');
    expect(recordedIn(GIT_CALL_SHAPES.NAMES_THE_HELD_COMMIT_CHANGES, ['diff', '--name-only', '--no-renames', '-z', 'HEAD', heldCommit, '--']).standardOutput)
      .toBe('base.ts\0feature.ts\0');
    expect(recordedIn(GIT_CALL_SHAPES.TREE_OF_THE_HELD_COMMIT, ['ls-tree', '-r', '-z', '--full-tree', heldCommit]).standardOutput).toContain('\tfeature.ts\0');
    expect(recordedIn(GIT_CALL_SHAPES.TREE_OF_THE_LANDING_BASE, ['ls-tree', '-r', '-z', '--full-tree', 'HEAD']).standardOutput).toEndWith('\tbase.ts\0');
    writeFileSync(join(repositoryDirectory, 'feature.ts'), 'export const feature = true;\n');
    expect(recordedIn(GIT_CALL_SHAPES.HASHES_OF_BASE_AND_FEATURE, ['hash-object', '--stdin-paths'], 'base.ts\nfeature.ts\n').standardOutput).toMatch(/^([0-9a-f]{40}\n){2}$/);
    expect(recordedIn(GIT_CALL_SHAPES.LANDING_CHECKOUT_WITH_FEATURE_FILE, statusArguments).standardOutput).toBe('?? feature.ts\0');
    expect(recordedIn(GIT_CALL_SHAPES.FAST_FORWARD_BLOCKED_BY_FEATURE, ['merge', '--ff-only', '--quiet', mergedCommit]).exitCode).not.toBe(0);
    removeScratchDirectory(join(repositoryDirectory, 'feature.ts'));
    expect(recordedIn(GIT_CALL_SHAPES.NOT_AN_ANCESTOR_OF_THE_TIP, ['merge-base', '--is-ancestor', mergedCommit, mainTip]).exitCode).toBe(1);
    expect(recordedIn(GIT_CALL_SHAPES.FAST_FORWARD_TO_THE_FEATURE, ['merge', '--ff-only', '--quiet', mergedCommit]).exitCode).toBe(0);
    expect(recordedIn(GIT_CALL_SHAPES.ANCESTOR_OF_THE_TIP, ['merge-base', '--is-ancestor', mergedCommit, mergedCommit]).exitCode).toBe(0);
  });

  test('a constitution commit: a detached worktree written, staged, committed, its paths read, a failing signer refused, and removed', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const worktreesRoot = `${repositoryDirectory}-worktrees`;
    scratchDirectories.push(worktreesRoot);
    const commitWorktree = join(worktreesRoot, 'constitution-commits', 'J1');
    gitOutputIn(repositoryDirectory, ['config', 'user.name', 'Alex Example']);
    gitOutputIn(repositoryDirectory, ['config', 'user.email', 'alex@example.invalid']);
    // The machine's own configuration may sign every commit; the recorded repository signs none unless the case asks for a signer.
    gitOutputIn(repositoryDirectory, ['config', 'commit.gpgsign', 'false']);
    commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n');
    mkdirSync(join(repositoryDirectory, dirname(BOARD_CONSTITUTION_FILE)), { recursive: true });
    const targetTip = commitFile(repositoryDirectory, BOARD_CONSTITUTION_FILE, '# Example Agency\n').trim();
    const {
      COMMIT, FIRST_TIP, PATH, SECOND_TIP
    } = RECORDED_PLACEHOLDERS;
    const recordedIn = (callShape: GitCallShape, directory: string, gitArguments: readonly string[], replaced: Readonly<Record<string, string>> = {}): GitRun => {
      const answer = GitProcess.run(directory, gitArguments, 'hooks-off', undefined, dirname(commitWorktree));
      if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
      const withPlaceholders = (text: string): string => Object.entries(replaced).reduce((output, [value, placeholder]) => output.replaceAll(value, placeholder), text);
      const recorded = { ...answer, standardOutput: withPlaceholders(answer.standardOutput), standardError: withPlaceholders(answer.standardError) };
      recordAnswer(callShape, recorded);
      return recorded;
    };
    const quietSuccess = { exitCode: 0, standardOutput: '', standardError: '' };
    const subject = 'Add the repository constitution';
    expect(recordedIn(GIT_CALL_SHAPES.COMMIT_SIGNING_OFF, repositoryDirectory, ['config', '--bool', 'commit.gpgsign']).standardOutput).toBe('false\n');

    gitOutputIn(repositoryDirectory, ['worktree', 'add', '--quiet', '--detach', commitWorktree, targetTip]);
    writeFileSync(join(commitWorktree, BOARD_CONSTITUTION_FILE), '# Example Agency\n\n- Keep the basket page fast.\n');
    expect(recordedIn(GIT_CALL_SHAPES.STAGE_OF_A_CHANGED_PATH, commitWorktree, ['add', '--', BOARD_CONSTITUTION_FILE])).toEqual(quietSuccess);
    expect(recordedIn(GIT_CALL_SHAPES.COMMIT_OF_A_STAGED_PATH, commitWorktree, ['commit', '--no-verify', '-q', '-m', subject])).toEqual(quietSuccess);
    const commit = gitOutputIn(commitWorktree, ['rev-parse', 'HEAD']).trim();
    const pathsArguments = ['diff', '--name-only', '--no-renames', '-z', targetTip, commit, '--'];
    const tips = { [targetTip]: FIRST_TIP, [commit]: SECOND_TIP };
    expect(recordedIn(GIT_CALL_SHAPES.PATHS_BETWEEN_TWO_COMMITS, commitWorktree, pathsArguments, { ...tips, [BOARD_CONSTITUTION_FILE]: PATH }).standardOutput).toBe(`${PATH}\0`);

    writeFileSync(join(repositoryDirectory, BOARD_CONSTITUTION_FILE), '# Example Agency, changed by hand\n');
    const nulStatusArguments = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];
    const pathPlaceholder = { [BOARD_CONSTITUTION_FILE]: PATH };
    expect(recordedIn(GIT_CALL_SHAPES.NUL_STATUS_OF_A_MODIFIED_PATH, repositoryDirectory, nulStatusArguments, pathPlaceholder).standardOutput).toBe(` M ${PATH}\0`);
    const trackedStatusArguments = ['status', '--porcelain=v1', '--untracked-files=no'];
    expect(recordedIn(GIT_CALL_SHAPES.TRACKED_STATUS_OF_A_MODIFIED_PATH, repositoryDirectory, trackedStatusArguments, pathPlaceholder).standardOutput).toBe(` M ${PATH}\n`);
    const fastForwardArguments = ['merge', '--ff-only', '--quiet', commit];
    const blocked = recordedIn(GIT_CALL_SHAPES.FAST_FORWARD_BLOCKED_BY_A_PATH, repositoryDirectory, fastForwardArguments, { ...pathPlaceholder, [commit]: COMMIT });
    expect(blocked.exitCode).not.toBe(0);
    expect(blocked.standardError).toContain(PATH);
    expect(gitOutputIn(repositoryDirectory, ['rev-parse', 'HEAD']).trim()).toBe(targetTip);
    gitOutputIn(repositoryDirectory, ['checkout', '--quiet', '--', BOARD_CONSTITUTION_FILE]);

    writeFileSync(join(commitWorktree, BOARD_CONSTITUTION_FILE), '# Example Agency\n\n- Name things in full.\n');
    writeFileSync(join(commitWorktree, 'base.ts'), 'export const base = 2;\n');
    gitOutputIn(commitWorktree, ['add', '--', BOARD_CONSTITUTION_FILE, 'base.ts']);
    gitOutputIn(commitWorktree, ['commit', '--no-verify', '-q', '-m', subject]);
    const widerCommit = gitOutputIn(commitWorktree, ['rev-parse', 'HEAD']).trim();
    const widerArguments = ['diff', '--name-only', '--no-renames', '-z', commit, widerCommit, '--'];
    const widerTips = { [commit]: FIRST_TIP, [widerCommit]: SECOND_TIP, [BOARD_CONSTITUTION_FILE]: PATH };
    const widerPaths = recordedIn(GIT_CALL_SHAPES.TWO_PATHS_BETWEEN_TWO_COMMITS, commitWorktree, widerArguments, widerTips);
    expect(widerPaths.standardOutput).toBe(`base.ts\0${PATH}\0`);

    gitOutputIn(repositoryDirectory, ['config', 'commit.gpgsign', 'true']);
    gitOutputIn(repositoryDirectory, ['config', 'gpg.program', 'false']);
    writeFileSync(join(commitWorktree, BOARD_CONSTITUTION_FILE), '# Example Agency\n\n- Keep every change small.\n');
    gitOutputIn(commitWorktree, ['add', '--', BOARD_CONSTITUTION_FILE]);
    const unsigned = recordedIn(GIT_CALL_SHAPES.COMMIT_UNSIGNED_BY_A_FAILING_SIGNER, commitWorktree, ['commit', '--no-verify', '-q', '-m', subject]);
    expect(unsigned.exitCode).not.toBe(0);
    expect(unsigned.standardError).toContain('gpg failed to sign');
    expect(gitOutputIn(commitWorktree, ['rev-parse', 'HEAD']).trim()).toBe(widerCommit);
    gitOutputIn(commitWorktree, ['reset', '--hard', '--quiet']);
    gitOutputIn(repositoryDirectory, ['config', 'commit.gpgsign', 'false']);

    rmSync(join(commitWorktree, BOARD_CONSTITUTION_FILE));
    expect(recordedIn(GIT_CALL_SHAPES.STAGE_OF_A_REMOVED_PATH, commitWorktree, ['add', '--', BOARD_CONSTITUTION_FILE])).toEqual(quietSuccess);
    gitOutputIn(commitWorktree, ['commit', '--no-verify', '-q', '-m', subject]);
    const removingCommit = gitOutputIn(commitWorktree, ['rev-parse', 'HEAD']).trim();
    const removedBlobArguments = ['rev-parse', '--verify', '--quiet', '--end-of-options', `${removingCommit}:${BOARD_CONSTITUTION_FILE}`];
    const removedBlob = recordedIn(GIT_CALL_SHAPES.BLOB_OF_A_REMOVED_PATH, commitWorktree, removedBlobArguments, { [removingCommit]: COMMIT, [BOARD_CONSTITUTION_FILE]: PATH });
    expect(removedBlob.exitCode).not.toBe(0);

    expect(recordedIn(GIT_CALL_SHAPES.FORCED_REMOVE_OF_A_CLEAN_WORKTREE, repositoryDirectory, ['worktree', 'remove', '--force', commitWorktree])).toEqual(quietSuccess);
    expect(existsSync(commitWorktree)).toBe(false);
  });

  test('an Airlock walk answers its merge predictions, its merge-ins, a conflict, its tree reads and a fast-forward landing, recorded with placeholders', () => {
    const repositoryDirectory = realpathSync(scratchRepository());
    const target = gitOutputIn(repositoryDirectory, ['symbolic-ref', '--quiet', '--short', 'HEAD']).trim();
    commitFile(repositoryDirectory, 'base.ts', 'export const base = 1;\n');
    const worktreesFolder = `${repositoryDirectory}-worktrees`;
    scratchDirectories.push(worktreesFolder);
    const cleanWorktree = join(worktreesFolder, 'ticket-clean');
    const conflictWorktree = join(worktreesFolder, 'ticket-conflict');
    gitOutputIn(repositoryDirectory, ['worktree', 'add', '-q', '-b', 'ticket-clean', cleanWorktree, target]);
    gitOutputIn(repositoryDirectory, ['worktree', 'add', '-q', '-b', 'ticket-conflict', conflictWorktree, target]);
    commitFile(cleanWorktree, 'checkout.ts', 'export const checkout = 1;\n');
    const conflictTip = commitFile(conflictWorktree, 'base.ts', 'export const base = 2;\n');
    const targetTip = commitFile(repositoryDirectory, 'base.ts', 'export const base = 3;\n');
    const recordedIn = (directory: string, callShape: GitCallShape, gitArguments: readonly string[], replaced: Readonly<Record<string, string>> = {}): GitRun => {
      const answer = GitProcess.run(directory, gitArguments);
      if (answer === null) throw new Error(`git ${gitArguments.join(' ')} could not be started`);
      const withPlaceholders = (text: string): string => Object.entries(replaced).reduce((output, [value, placeholder]) => output.replaceAll(value, placeholder), text);
      const recorded = { ...answer, standardOutput: withPlaceholders(answer.standardOutput), standardError: withPlaceholders(answer.standardError) };
      recordAnswer(callShape, recorded);
      return recorded;
    };
    const {
      BRANCH, PATH, REPOSITORY, TREE
    } = RECORDED_PLACEHOLDERS;
    const cleanTree = gitOutputIn(repositoryDirectory, ['rev-parse', 'refs/heads/ticket-clean^{tree}']).trim();

    expect(recordedIn(repositoryDirectory, GIT_CALL_SHAPES.TREE_OF_A_REVISION, ['rev-parse', '--verify', '--quiet', 'refs/heads/ticket-clean^{tree}'], { [cleanTree]: TREE }))
      .toEqual({ exitCode: 0, standardOutput: `${TREE}\n`, standardError: '' });
    expect(recordedIn(cleanWorktree, GIT_CALL_SHAPES.BRANCH_OF_A_WORKTREE, ['symbolic-ref', '--quiet', 'HEAD'], { 'ticket-clean': BRANCH }).standardOutput)
      .toBe(`refs/heads/${BRANCH}\n`);
    const predictionArguments = (branch: string): string[] => ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', '--end-of-options', target, branch];
    const cleanPrediction = GitProcess.run(repositoryDirectory, predictionArguments('ticket-clean'));
    const predictedTree = cleanPrediction?.standardOutput.split('\0')[0] ?? '';
    expect(recordedIn(repositoryDirectory, GIT_CALL_SHAPES.MERGE_TREE_OF_A_CLEAN_MERGE, predictionArguments('ticket-clean'), { [predictedTree]: TREE }))
      .toEqual({ exitCode: 0, standardOutput: `${TREE}\0`, standardError: '' });
    const conflictPrediction = GitProcess.run(repositoryDirectory, predictionArguments('ticket-conflict'));
    const conflictTree = conflictPrediction?.standardOutput.split('\0')[0] ?? '';
    expect(recordedIn(repositoryDirectory, GIT_CALL_SHAPES.MERGE_TREE_OF_A_CONFLICT, predictionArguments('ticket-conflict'), { [conflictTree]: TREE, 'base.ts': PATH }))
      .toEqual({ exitCode: 1, standardOutput: `${TREE}\0${PATH}\0`, standardError: '' });

    const cleanTip = gitOutputIn(cleanWorktree, ['rev-parse', 'HEAD']).trim();
    expect(recordedIn(cleanWorktree, GIT_CALL_SHAPES.ANCESTOR_DENIED, ['merge-base', '--is-ancestor', targetTip, cleanTip]).exitCode).toBe(1);
    expect(recordedIn(cleanWorktree, GIT_CALL_SHAPES.MERGE_IN_CLEAN, ['merge', '--no-ff', '--no-edit', '--quiet', targetTip]).exitCode).toBe(0);
    const mergedTip = gitOutputIn(cleanWorktree, ['rev-parse', 'HEAD']).trim();
    expect(recordedIn(cleanWorktree, GIT_CALL_SHAPES.ANCESTOR_CONFIRMED, ['merge-base', '--is-ancestor', targetTip, mergedTip]).exitCode).toBe(0);
    const conflicted = recordedIn(conflictWorktree, GIT_CALL_SHAPES.MERGE_IN_CONFLICTED, ['merge', '--no-ff', '--no-edit', '--quiet', targetTip], { 'base.ts': PATH });
    expect(conflicted.exitCode).toBe(1);
    expect(conflicted.standardOutput).toContain(`Merge conflict in ${PATH}`);
    expect(recordedIn(conflictWorktree, GIT_CALL_SHAPES.UNMERGED_FILES_OF_A_CONFLICT, ['diff', '--name-only', '--diff-filter=U', '-z'], { 'base.ts': PATH }).standardOutput)
      .toBe(`${PATH}\0`);
    expect(recordedIn(conflictWorktree, GIT_CALL_SHAPES.MERGE_ABORT_OF_A_CONFLICT, ['merge', '--abort']).exitCode).toBe(0);
    const quietSuccess = { exitCode: 0, standardOutput: '', standardError: '' };
    expect(recordedIn(conflictWorktree, GIT_CALL_SHAPES.HARD_RESET_TO_A_COMMIT, ['reset', '--hard', '--quiet', conflictTip])).toEqual(quietSuccess);
    writeFileSync(join(conflictWorktree, 'base.ts'), 'export const base = 4;\n');
    const blocked = recordedIn(conflictWorktree, GIT_CALL_SHAPES.MERGE_IN_BLOCKED_BY_A_LOCAL_CHANGE, ['merge', '--no-ff', '--no-edit', '--quiet', targetTip], { 'base.ts': PATH });
    expect(blocked.exitCode).not.toBe(0);
    expect(blocked.standardError).toContain(PATH);
    expect(recordedIn(conflictWorktree, GIT_CALL_SHAPES.NO_UNMERGED_FILE_OF_A_REFUSED_MERGE, ['diff', '--name-only', '--diff-filter=U', '-z']).standardOutput).toBe('');

    const statusArguments = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];
    expect(recordedIn(repositoryDirectory, GIT_CALL_SHAPES.NUL_STATUS_OF_A_CLEAN_CHECKOUT, statusArguments).standardOutput).toBe('');
    const changedArguments = ['diff', '--name-only', '--no-renames', '-z', 'HEAD', mergedTip, '--'];
    expect(recordedIn(repositoryDirectory, GIT_CALL_SHAPES.FILES_CHANGED_UP_TO_A_COMMIT, changedArguments, { 'checkout.ts': PATH }).standardOutput).toBe(`${PATH}\0`);
    expect(recordedIn(repositoryDirectory, GIT_CALL_SHAPES.FAST_FORWARD_TO_A_COMMIT, ['merge', '--ff-only', '--quiet', mergedTip])).toEqual(quietSuccess);
    expect(recordedIn(repositoryDirectory, GIT_CALL_SHAPES.COUNT_OF_AN_EMPTY_RANGE, ['rev-list', '--count', `ticket-clean..${target}`]).standardOutput).toBe('0\n');
    const topAndCommonArguments = ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'];
    const worktreePlaceholders = { [cleanWorktree]: PATH, [repositoryDirectory]: REPOSITORY };
    expect(recordedIn(cleanWorktree, GIT_CALL_SHAPES.WORKTREE_TOP_AND_COMMON_FOLDER, topAndCommonArguments, worktreePlaceholders).standardOutput)
      .toBe(`${PATH}\n${REPOSITORY}/.git\n`);
    const commonArguments = ['rev-parse', '--path-format=absolute', '--git-common-dir'];
    expect(recordedIn(repositoryDirectory, GIT_CALL_SHAPES.ABSOLUTE_COMMON_FOLDER_AT_THE_ROOT, commonArguments, { [repositoryDirectory]: REPOSITORY }).standardOutput)
      .toBe(`${REPOSITORY}/.git\n`);
  });

  test('a folder the .gitignore names answers exit 0 with no output', () => {
    const repositoryDirectory = scratchRepository();
    writeFileSync(join(repositoryDirectory, '.gitignore'), `${EXAMPLE_FOLDER}\n`);
    const answer = recordedRun(GIT_CALL_SHAPES.CHECK_IGNORE_ALREADY_IGNORED, repositoryDirectory, ['check-ignore', '-q', EXAMPLE_FOLDER]);
    expect(answer).toEqual({ exitCode: 0, standardOutput: '', standardError: '' });
  });
});

interface CommittedFile {
  readonly path:    string;
  readonly message: string;
  readonly text?:   string;
}

/** The main line holds the constitution, as a setup's Apply leaves it, and the ticket's builder committed on a worktree off it. */
function landedConstitutionBuilt(): { flow: FlowRepository; worktree: string } {
  const flow = flowRepository();
  // Forge's round commit and Hephaestus's merge-in name no identity of their own, so the recorded repository holds one.
  for (const [key, value] of [['user.name', 'Alex Example'], ['user.email', 'alex@example.com']]) gitOutputIn(flow.directory, ['config', key ?? '', value ?? '']);
  mkdirSync(join(flow.directory, dirname(RECORDED_FLOW_SETUP_CONSTITUTION.path)), { recursive: true });
  writeFileSync(join(flow.directory, RECORDED_FLOW_SETUP_CONSTITUTION.path), RECORDED_FLOW_SETUP_CONSTITUTION.text);
  gitOutputIn(flow.directory, ['add', RECORDED_FLOW_SETUP_CONSTITUTION.path]);
  gitOutputIn(flow.directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', 'Add the repository constitution']);
  flow.values.set(RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TIP, gitOutputIn(flow.directory, ['rev-parse', 'HEAD']));
  flow.values.set(RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
  gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('setup applied', 'constitution worktree made').gitArguments));
  commitInTheTicketWorktree(flow, 'constitution tree changed');
  return { flow, worktree: placeFolderOf(flow, RECORDED_FLOW_PLACES.TICKET_WORKTREE) };
}

/** Commits `path` holding `text` in `directory` and names the new commit and its tree by the placeholders given. */
function commitAs(flow: FlowRepository, directory: string, { path, message, text = 'changed\n' }: CommittedFile, tipPlaceholder: string, treePlaceholder: string): void {
  writeFileSync(join(directory, path), text);
  gitOutputIn(directory, ['add', path]);
  gitOutputIn(directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', message]);
  flow.values.set(tipPlaceholder, gitOutputIn(directory, ['rev-parse', 'HEAD']));
  flow.values.set(treePlaceholder, gitOutputIn(directory, ['rev-parse', 'HEAD^{tree}']));
}

/** The closing walk's later cases on the landed constitution: a reviewer's own fix, a bring-up, and a constitution changed before a resume. */
describeWhenGitIsPresent('the closing walk\'s later cases on the landed constitution', () => {
  const {
    MOVED_MAIN_TIP, MOVED_MAIN_TREE, REVIEWER_FIX_TIP, REVIEWER_FIX_TREE
  } = RECORDED_FLOW_PLACEHOLDERS;
  /** Another ticket's landing, which moves the main line past the ticket's branch. */
  const MAIN_LINE_MOVE = { path: RECORDED_FLOW_MOVED_MAIN_FILE.path, message: 'Move the main line' };

  test('a review that does not hold: forge\'s empty round commit, the reviewer\'s fix on it, its reads and the landing of the fix', () => {
    const { flow, worktree } = landedConstitutionBuilt();
    gitOutputIn(worktree, fillIn(flow, requireTransitionTo('constitution tree changed', 'constitution review round committed').gitArguments));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    commitAs(flow, worktree, RECORDED_FLOW_COMMITS['constitution reviewer fix committed'], REVIEWER_FIX_TIP, REVIEWER_FIX_TREE);
    recordFlowStage('constitution reviewer fix committed', flow);
    recordFlowCall('constitution reviewer fix committed', flow, requireTransitionTo('constitution reviewer fix committed', 'constitution reviewer fix landed'));
    recordFlowStage('constitution reviewer fix landed', flow);
  });

  /** The main line moves during the review, forge's round commit follows, and the bring-up's agent merges the moved main line in. */
  function mainLineMergedByTheBringUp(flow: FlowRepository, worktree: string, record: 'records' | 'walks'): void {
    commitAs(flow, flow.directory, MAIN_LINE_MOVE, MOVED_MAIN_TIP, MOVED_MAIN_TREE);
    if (record === 'records') recordFlowStage('constitution main moved during the review', flow);
    const roundCommit = requireTransitionTo('constitution main moved during the review', 'constitution main moved after the review');
    if (record === 'records') recordFlowCall('constitution main moved during the review', flow, roundCommit);
    else gitOutputIn(worktree, fillIn(flow, roundCommit.gitArguments));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    if (record === 'records') recordFlowStage('constitution main moved after the review', flow);
    gitOutputIn(worktree, ['merge', '--no-ff', '--no-edit', '--quiet', RECORDED_FLOW_MAIN_LINE]);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MERGED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
  }

  test('a bring-up before the approval: the main line moved during the review, the round commit, the agent\'s merge, its reads and its landing', () => {
    const { flow, worktree } = landedConstitutionBuilt();
    mainLineMergedByTheBringUp(flow, worktree, 'records');
    recordFlowStage('constitution main brought up', flow);
    recordFlowCall('constitution main brought up', flow, requireTransitionTo('constitution main brought up', 'constitution brought-up branch landed'));
    recordFlowStage('constitution brought-up branch landed', flow);
  });

  test('an abandoned bring-up: its merge taken off the branch, which stands at the reviewed commit behind the moved main line again', () => {
    const { flow, worktree } = landedConstitutionBuilt();
    mainLineMergedByTheBringUp(flow, worktree, 'walks');
    recordFlowCall('constitution main brought up', flow, requireTransitionTo('constitution main brought up', 'constitution bring-up abandoned'));
    recordFlowStage('constitution bring-up abandoned', flow);
  });

  test('a constitution changed on the main line once the builder committed: the reads of the ticket\'s flow with the changed text at the main tip', () => {
    const { flow } = landedConstitutionBuilt();
    const change = { ...RECORDED_FLOW_CHANGED_CONSTITUTION, message: 'Change the constitution' };
    commitAs(flow, flow.directory, change, MOVED_MAIN_TIP, MOVED_MAIN_TREE);
    recordFlowStage('constitution changed after the build', flow);
  });

  test('a fix over the re-review threshold: the reviewer\'s fix in the code, a fresh reviewer\'s empty round on it, its reads and its landing', () => {
    const { flow, worktree } = landedConstitutionBuilt();
    gitOutputIn(worktree, fillIn(flow, requireTransitionTo('constitution tree changed', 'constitution review round committed').gitArguments));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    const fixInTheCode = { ...RECORDED_FLOW_COMMITS['constitution reviewer fix over the threshold committed'], text: RECORDED_FLOW_REVIEWER_FIX_IN_THE_CODE_TEXT };
    commitAs(flow, worktree, fixInTheCode, REVIEWER_FIX_TIP, REVIEWER_FIX_TREE);
    recordFlowStage('constitution reviewer fix over the threshold committed', flow);
    const secondRound = requireTransitionTo('constitution reviewer fix over the threshold committed', 'constitution reviewer fix re-reviewed');
    recordFlowCall('constitution reviewer fix over the threshold committed', flow, secondRound);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.RE_REVIEWED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    recordFlowStage('constitution reviewer fix re-reviewed', flow);
    recordFlowCall('constitution reviewer fix re-reviewed', flow, requireTransitionTo('constitution reviewer fix re-reviewed', 'constitution re-reviewed fix landed'));
    recordFlowStage('constitution re-reviewed fix landed', flow);
  });
});

/** The commits an abandoned bring-up takes off: its merge of a main line moved by several commits, and its merge that fixed a conflict. */
describeWhenGitIsPresent('the commits an abandoned bring-up takes off', () => {
  const {
    MOVED_MAIN_TIP, MOVED_MAIN_TREE, MERGED_TIP, MERGED_TREE, REVIEWED_TIP
  } = RECORDED_FLOW_PLACEHOLDERS;
  /** Other tickets' landings before the last one, which moves the main line to its moved tip. */
  const EARLIER_MAIN_LINE_MOVES = [
    { path: 'moved-first.txt', message: 'Move the main line a first time' },
    { path: 'moved-second.txt', message: 'Move the main line a second time' },
  ];
  const LAST_MAIN_LINE_MOVE = { path: RECORDED_FLOW_MOVED_MAIN_FILE.path, message: 'Move the main line a third time' };
  const CONFLICTING_MAIN_LINE_MOVE = { path: RECORDED_FLOW_BRING_UP_CONFLICT.path, message: 'Main line builds the example', text: RECORDED_FLOW_BRING_UP_CONFLICT.mainLineText };

  function mainLineMovedBy(flow: FlowRepository, earlierMoves: readonly CommittedFile[], lastMove: CommittedFile): void {
    for (const { path, message } of earlierMoves) commitFileOnTheMainLine(flow.directory, path, message);
    commitAs(flow, flow.directory, lastMove, MOVED_MAIN_TIP, MOVED_MAIN_TREE);
  }

  function commitFileOnTheMainLine(directory: string, path: string, message: string): void {
    writeFileSync(join(directory, path), 'changed\n');
    gitOutputIn(directory, ['add', path]);
    gitOutputIn(directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', message]);
  }

  /** The stage the main line moved in during the review, forge's round commit, and the stage that commit leaves. */
  function recordTheReviewRound(
    flow: FlowRepository, worktree: string, movedDuringTheReview: RecordedFlowStageName, movedAfterTheReview: RecordedFlowStageName
  ): void {
    recordFlowStage(movedDuringTheReview, flow);
    recordFlowCall(movedDuringTheReview, flow, requireTransitionTo(movedDuringTheReview, movedAfterTheReview));
    flow.values.set(REVIEWED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    recordFlowStage(movedAfterTheReview, flow);
  }

  /** The agent's merge as it stands, the reset an abandon makes, and the stage the reset leaves. */
  function recordTheAbandon(flow: FlowRepository, worktree: string, broughtUp: RecordedFlowStageName, abandoned: RecordedFlowStageName): void {
    flow.values.set(MERGED_TIP, gitOutputIn(worktree, ['rev-parse', 'HEAD']));
    flow.values.set(MERGED_TREE, gitOutputIn(worktree, ['rev-parse', 'HEAD^{tree}']));
    recordFlowStage(broughtUp, flow);
    recordFlowCall(broughtUp, flow, requireTransitionTo(broughtUp, abandoned));
    recordFlowStage(abandoned, flow);
  }

  function commitsOfTheMergeIn(flow: FlowRepository, worktree: string): { inTheRange: string; notOnTheMainLine: string } {
    const range = fillIn(flow, [`${REVIEWED_TIP}..${MERGED_TIP}`]).join('');
    return {
      inTheRange:       gitOutputIn(worktree, ['rev-list', '--count', range]),
      notOnTheMainLine: gitOutputIn(worktree, ['rev-list', '--count', range, `^refs/heads/${RECORDED_FLOW_MAIN_LINE}`]),
    };
  }

  test('a merge of a main line moved by three commits: four commits in its range, its one merge commit not on the main line', () => {
    const { flow, worktree } = landedConstitutionBuilt();
    mainLineMovedBy(flow, EARLIER_MAIN_LINE_MOVES, LAST_MAIN_LINE_MOVE);
    recordTheReviewRound(flow, worktree, 'several main commits moved during the review', 'several main commits moved after the review');
    gitOutputIn(worktree, ['merge', '--no-ff', '--no-edit', '--quiet', RECORDED_FLOW_MAIN_LINE]);
    recordTheAbandon(flow, worktree, 'several main commits brought up', 'several main commits bring-up abandoned');
    expect(commitsOfTheMergeIn(flow, worktree)).toEqual({ inTheRange: '4', notOnTheMainLine: '1' });
  });

  test('a merge whose conflict with the main line\'s two commits the agent fixed: three commits in its range, its one merge commit not on the main line', () => {
    const { flow, worktree } = landedConstitutionBuilt();
    mainLineMovedBy(flow, EARLIER_MAIN_LINE_MOVES.slice(0, 1), CONFLICTING_MAIN_LINE_MOVE);
    recordTheReviewRound(flow, worktree, 'conflicting main moved during the review', 'conflicting main moved after the review');
    expect(GitProcess.run(worktree, ['merge', '--no-ff', '--no-edit', '--quiet', RECORDED_FLOW_MAIN_LINE])?.exitCode).not.toBe(0);
    writeFileSync(join(worktree, RECORDED_FLOW_BRING_UP_CONFLICT.path), RECORDED_FLOW_BRING_UP_CONFLICT.resolvedText);
    gitOutputIn(worktree, ['add', RECORDED_FLOW_BRING_UP_CONFLICT.path]);
    gitOutputIn(worktree, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '--no-edit']);
    recordTheAbandon(flow, worktree, 'conflicting main brought up', 'conflicting main bring-up abandoned');
    expect(commitsOfTheMergeIn(flow, worktree)).toEqual({ inTheRange: '3', notOnTheMainLine: '1' });
  });
});

describeWhenGitIsPresent('a main line that moved under a setup\'s Apply', () => {
  const { MOVED_MAIN_TIP, MOVED_MAIN_TREE } = RECORDED_FLOW_PLACEHOLDERS;
  const MAIN_LINE_MOVE_MESSAGE = 'Move the main line';

  /** A repository whose setup took its snapshot: the pipeline agent's worktree detached at the main line's tip. */
  function snapshotTaken(): FlowRepository {
    const flow = flowRepository();
    gitOutputIn(flow.directory, fillIn(flow, requireTransitionTo('tracker ready', 'pipeline agent worktree made').gitArguments));
    return flow;
  }

  function moveTheMainLine(flow: FlowRepository): void {
    writeFileSync(join(flow.directory, RECORDED_FLOW_MOVED_MAIN_FILE.path), RECORDED_FLOW_MOVED_MAIN_FILE.text);
    gitOutputIn(flow.directory, ['add', RECORDED_FLOW_MOVED_MAIN_FILE.path]);
    gitOutputIn(flow.directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', MAIN_LINE_MOVE_MESSAGE]);
    flow.values.set(MOVED_MAIN_TIP, gitOutputIn(flow.directory, ['rev-parse', 'HEAD']));
    flow.values.set(MOVED_MAIN_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
  }

  /** The Apply's job writes the constitution in its worktree, then stages and commits it, as `commitStage`'s calls name. */
  function commitTheConstitutionIn(flow: FlowRepository, place: RecordedFlowPlace, commitStage: RecordedFlowStageName, nextStage: RecordedFlowStageName): string {
    const commitWorktree = placeFolderOf(flow, place);
    mkdirSync(dirname(join(commitWorktree, RECORDED_FLOW_SETUP_CONSTITUTION.path)), { recursive: true });
    writeFileSync(join(commitWorktree, RECORDED_FLOW_SETUP_CONSTITUTION.path), RECORDED_FLOW_SETUP_CONSTITUTION.text);
    recordFlowStage(commitStage, flow);
    recordFlowCall(commitStage, flow, requireTransitionTo(commitStage, nextStage));
    return gitOutputIn(commitWorktree, ['rev-parse', 'HEAD']);
  }

  test('moved after the snapshot: the Apply\'s commit on the new tip, its landing, both worktrees removed, and the main line after it', () => {
    const flow = snapshotTaken();
    moveTheMainLine(flow);
    recordFlowStage('setup main moved', flow);
    recordFlowCall('setup main moved', flow, requireTransitionTo('setup main moved', 'moved setup commit worktree made'));
    const committed = commitTheConstitutionIn(flow, RECORDED_FLOW_PLACES.CONSTITUTION_COMMIT, 'moved setup commit worktree made', 'moved setup constitution committed');
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_APPLY_TIP, committed);
    recordFlowStage('moved setup constitution committed', flow);
    recordFlowCall('moved setup constitution committed', flow, requireTransitionTo('moved setup constitution committed', 'moved setup constitution landed'));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_APPLY_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
    recordFlowStage('moved setup constitution landed', flow);
    recordFlowCall('moved setup constitution landed', flow, requireTransitionTo('moved setup constitution landed', 'moved setup applied'));
    recordFlowStage('moved setup applied', flow);
  });

  test('moved once the Apply committed on the old tip: that commit\'s reads, its worktree removed, a fresh commit on the new tip and its landing', () => {
    const flow = snapshotTaken();
    recordFlowStage('setup apply before a main line move', flow);
    recordFlowCall('setup apply before a main line move', flow, requireTransitionTo('setup apply before a main line move', 'setup commit worktree made before the move'));
    const committed = commitTheConstitutionIn(
      flow, RECORDED_FLOW_PLACES.CONSTITUTION_COMMIT, 'setup commit worktree made before the move', 'setup main moved during the commit'
    );
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TIP, committed);
    moveTheMainLine(flow);
    recordFlowStage('setup main moved during the commit', flow);
    recordFlowCall('setup main moved during the commit', flow, requireTransitionTo('setup main moved during the commit', 'setup recommit worktree made'));
    const recommitted = commitTheConstitutionIn(flow, RECORDED_FLOW_PLACES.CONSTITUTION_RECOMMIT, 'setup recommit worktree made', 'setup constitution recommitted');
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_APPLY_TIP, recommitted);
    recordFlowStage('setup constitution recommitted', flow);
    recordFlowCall('setup constitution recommitted', flow, requireTransitionTo('setup constitution recommitted', 'setup constitution relanded'));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.MOVED_APPLY_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
    recordFlowStage('setup constitution relanded', flow);
    recordFlowCall('setup constitution relanded', flow, requireTransitionTo('setup constitution relanded', 'moved setup applied'));
  });
});

describeWhenGitIsPresent('the pipeline agent beside a board document once version 1 is applied', () => {
  /** The main line holds the constitution, as a setup's Apply leaves it. */
  function constitutionLanded(): FlowRepository {
    const flow = flowRepository();
    mkdirSync(join(flow.directory, dirname(RECORDED_FLOW_SETUP_CONSTITUTION.path)), { recursive: true });
    writeFileSync(join(flow.directory, RECORDED_FLOW_SETUP_CONSTITUTION.path), RECORDED_FLOW_SETUP_CONSTITUTION.text);
    gitOutputIn(flow.directory, ['add', RECORDED_FLOW_SETUP_CONSTITUTION.path]);
    gitOutputIn(flow.directory, [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', 'Add the repository constitution']);
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TIP, gitOutputIn(flow.directory, ['rev-parse', 'HEAD']));
    flow.values.set(RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TREE, gitOutputIn(flow.directory, ['rev-parse', 'HEAD^{tree}']));
    return flow;
  }

  test('the main line holding the constitution, the agent\'s own snapshot detached on it, read at its launch and turn end, and removed', () => {
    const flow = constitutionLanded();
    recordFlowStage('document pipeline agent ready', flow);
    recordFlowCall('document pipeline agent ready', flow, requireTransitionTo('document pipeline agent ready', 'document pipeline agent snapshot made'));
    recordFlowStage('document pipeline agent snapshot made', flow);
    recordFlowCall('document pipeline agent snapshot made', flow, requireTransitionTo('document pipeline agent snapshot made', 'document pipeline agent ready'));
  });
});
