/**
 * A track's own worktree: made with the branch from the main line's tip once, then reused as it stands; the branch is removed only through
 * `branch -d`; and a leftover folder git does not read as a worktree is never reused, so git never runs in the checkout above it. Git plays
 * recorded answers, so a call the stage does not name fails the case.
 */
import { mkdirSync, realpathSync } from 'node:fs';
import { join }                    from 'node:path';

import { afterEach, expect, test } from 'bun:test';

import {
  GIT_CALL_SHAPES,
  RECORDED_PLACEHOLDERS,
  type RecordedGitStep,
  useRecordedGit
} from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                      from '../../testing/ToolGuard.ts';
import { TrackWorktrees }                                 from './TrackWorktrees.ts';

const recordedGit = useRecordedGit();

const TRACK_BRANCH = 'track-example';
const MAIN_TIP = '1'.repeat(40);

let repository: string | null = null;

afterEach(() => {
  if (repository === null) return;
  removeScratchDirectory(`${repository}-worktrees`);
  removeScratchDirectory(repository);
  repository = null;
});

interface Scene {
  root:          string;
  worktreesRoot: string;
  trackWorktree: string;
}

function scene(): Scene {
  const root = realpathSync(createScratchDirectory('track-worktrees'));
  repository = root;
  // A worktree reading keeps only printed paths that exist, so the common folder git names is there.
  mkdirSync(join(root, '.git'));
  const worktreesRoot = `${root}-worktrees`;
  return { root, worktreesRoot, trackWorktree: join(worktreesRoot, TRACK_BRANCH) };
}

function resolvedArguments(revision: string): string[] {
  return ['rev-parse', '--verify', '--quiet', '--end-of-options', `${revision}^{commit}`];
}

function unresolved(revision: string): RecordedGitStep {
  return { gitArguments: resolvedArguments(revision), answeredAs: GIT_CALL_SHAPES.RESOLVED_MISSING_REVISION };
}

function resolvedTo(revision: string, commit: string): RecordedGitStep {
  return { gitArguments: resolvedArguments(revision), answeredAs: GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED, filledIn: { [RECORDED_PLACEHOLDERS.COMMIT]: commit } };
}

function trackWorktreeMadeFromMain({ trackWorktree }: Scene, start = 'main'): RecordedGitStep[] {
  return [
    unresolved(`refs/heads/${TRACK_BRANCH}`),
    { gitArguments: ['worktree', 'add', '--quiet', '-b', TRACK_BRANCH, trackWorktree, start], answeredAs: GIT_CALL_SHAPES.QUIET_WORKTREE_ADD_ON_A_NEW_BRANCH },
  ];
}

const TOP_LEVEL_ARGUMENTS = ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'];

function commonFolderOf(root: string): RecordedGitStep {
  return {
    gitArguments: ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    answeredAs:   GIT_CALL_SHAPES.ABSOLUTE_COMMON_FOLDER_AT_THE_ROOT,
    filledIn:     { [RECORDED_PLACEHOLDERS.REPOSITORY]: root },
  };
}

/** `GitWorktrees.worktreeStateOf` on a folder that is a linked worktree of the repository. */
function readAsACheckout(root: string, folder: string): RecordedGitStep[] {
  return [
    {
      gitArguments: TOP_LEVEL_ARGUMENTS,
      answeredAs:   GIT_CALL_SHAPES.WORKTREE_TOP_AND_COMMON_FOLDER,
      filledIn:     { [RECORDED_PLACEHOLDERS.PATH]: folder, [RECORDED_PLACEHOLDERS.REPOSITORY]: root },
    },
    commonFolderOf(root),
  ];
}

function readAsNoCheckout(root: string): RecordedGitStep[] {
  return [{ gitArguments: TOP_LEVEL_ARGUMENTS, answeredAs: GIT_CALL_SHAPES.TOP_LEVEL_IN_NO_REPOSITORY }, commonFolderOf(root)];
}

function removed(folder: string): RecordedGitStep {
  return { gitArguments: ['worktree', 'remove', folder], answeredAs: GIT_CALL_SHAPES.WORKTREE_REMOVE_OF_A_CLEAN_WORKTREE, removesFolder: folder };
}

describeWhenGitIsRecorded('a track worktree', () => {
  test('is made on track-<key> from the main line\'s tip when the track has no branch yet', async () => {
    const worktrees = scene();
    const prepared = await recordedGit.playStage(trackWorktreeMadeFromMain(worktrees), () => Promise.resolve(
      TrackWorktrees.prepareTrackWorktree(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH, 'main')
    ));
    expect(prepared).toEqual({ verdict: 'ready', path: worktrees.trackWorktree });
  });

  test('reuses an existing track branch as it stands, never moving it to main', async () => {
    const worktrees = scene();
    const stage = [
      resolvedTo(`refs/heads/${TRACK_BRANCH}`, MAIN_TIP),
      { gitArguments: ['worktree', 'add', '--quiet', worktrees.trackWorktree, TRACK_BRANCH], answeredAs: GIT_CALL_SHAPES.WORKTREE_ADD_ON_AN_EXISTING_BRANCH },
    ];
    const prepared = await recordedGit.playStage(stage, () => Promise.resolve(
      TrackWorktrees.prepareTrackWorktree(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH, 'main')
    ));
    expect(prepared).toEqual({ verdict: 'ready', path: worktrees.trackWorktree });
  });

  test('its branch is made at the main line\'s resolved tip, which the verdict names, and a branch already there is left as it is', async () => {
    const worktrees = scene();
    const madeStage = [
      unresolved(`refs/heads/${TRACK_BRANCH}`),
      resolvedTo('refs/heads/main', MAIN_TIP),
      ...trackWorktreeMadeFromMain(worktrees, MAIN_TIP).slice(1),
    ];
    const made = await recordedGit.playStage(madeStage, () => Promise.resolve(
      TrackWorktrees.makeTrackBranch(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH, 'main')
    ));
    expect(made).toEqual({ verdict: 'made', commit: MAIN_TIP });

    const present = await recordedGit.playStage([resolvedTo(`refs/heads/${TRACK_BRANCH}`, MAIN_TIP)], () => Promise.resolve(
      TrackWorktrees.makeTrackBranch(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH, 'main')
    ));
    expect(present).toEqual({ verdict: 'present' });
  });

  test('after its Merge to main the track is removed: its worktree, then its merged branch with branch -d', async () => {
    const worktrees = scene();
    const stage = [
      ...trackWorktreeMadeFromMain(worktrees),
      removed(worktrees.trackWorktree),
      { gitArguments: ['branch', '-d', TRACK_BRANCH], answeredAs: GIT_CALL_SHAPES.BRANCH_DELETE_OF_A_MERGED_BRANCH, filledIn: { [RECORDED_PLACEHOLDERS.BRANCH]: TRACK_BRANCH } },
    ];
    await recordedGit.playStage(stage, () => {
      TrackWorktrees.prepareTrackWorktree(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH, 'main');
      mkdirSync(worktrees.trackWorktree, { recursive: true });
      expect(TrackWorktrees.removeTrack(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH)).toBeNull();
      return Promise.resolve();
    });
  });

  test('a track branch holding work main lacks is kept: branch -d refuses it and the reason comes back', async () => {
    const worktrees = scene();
    const stage = [
      ...trackWorktreeMadeFromMain(worktrees),
      removed(worktrees.trackWorktree),
      { gitArguments: ['branch', '-d', TRACK_BRANCH], answeredAs: GIT_CALL_SHAPES.BRANCH_DELETE_OF_AN_UNMERGED_BRANCH, filledIn: { [RECORDED_PLACEHOLDERS.BRANCH]: TRACK_BRANCH } },
    ];
    const problem = await recordedGit.playStage(stage, () => {
      TrackWorktrees.prepareTrackWorktree(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH, 'main');
      mkdirSync(worktrees.trackWorktree, { recursive: true });
      return Promise.resolve(TrackWorktrees.removeTrack(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH));
    });
    expect(problem).toMatchObject({ code: 'git-exited', gitArguments: ['branch', '-d', TRACK_BRANCH] });
    expect(problem?.code === 'git-exited' ? problem.gitMessage : '').toContain(`'${TRACK_BRANCH}' is not fully merged`);
  });

  test('a leftover folder inside the checkout that is no worktree is refused, never reused, and git never runs in the checkout above it', async () => {
    const { root } = scene();
    const worktreesRoot = join(root, '.claude', 'worktrees');
    mkdirSync(join(worktreesRoot, TRACK_BRANCH), { recursive: true });
    const stage = [unresolved(`refs/heads/${TRACK_BRANCH}`), ...readAsNoCheckout(root), ...readAsNoCheckout(root)];

    await recordedGit.playStage(stage, () => {
      expect(TrackWorktrees.prepareTrackWorktree(root, worktreesRoot, TRACK_BRANCH, 'main'))
        .toEqual({ verdict: 'git-failed', problem: { code: 'leftover-not-a-checkout', path: join(worktreesRoot, TRACK_BRANCH) } });
      expect(TrackWorktrees.cleanupIsStillDeclined(root, worktreesRoot, TRACK_BRANCH)).toBe(true);
      return Promise.resolve();
    });
  });

  // A case-insensitive file system gives `track-Example` and `track-example` one folder; planted here as another branch in the folder, on every OS.
  test('a folder that is a checkout of another track\'s branch never answers ready, and its branch stays where it is', async () => {
    const worktrees = scene();
    mkdirSync(worktrees.trackWorktree, { recursive: true });
    const stage = [
      unresolved(`refs/heads/${TRACK_BRANCH}`),
      ...readAsACheckout(worktrees.root, worktrees.trackWorktree),
      { gitArguments: ['symbolic-ref', '--quiet', 'HEAD'], answeredAs: GIT_CALL_SHAPES.BRANCH_OF_A_WORKTREE, filledIn: { [RECORDED_PLACEHOLDERS.BRANCH]: 'track-Example' } },
    ];
    const prepared = await recordedGit.playStage(stage, () => Promise.resolve(
      TrackWorktrees.prepareTrackWorktree(worktrees.root, worktrees.worktreesRoot, TRACK_BRANCH, 'main')
    ));
    expect(prepared).toEqual({ verdict: 'git-failed', problem: { code: 'checkout-of-another-branch', path: worktrees.trackWorktree, expectedBranch: TRACK_BRANCH } });
  });
});
