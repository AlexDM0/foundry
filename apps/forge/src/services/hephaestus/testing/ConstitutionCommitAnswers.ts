/**
 * The recorded git answers of a constitution commit job's walk through the main line's Airlock, one set for each state the repository is in,
 * and an update record on a harness board whose Apply waits for that commit. Test-only.
 */
import { join } from 'node:path';

import type { MainConstitution }   from '../../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }              from '../../../domain/tracker-model/Board.ts';
import { BOARD_CONSTITUTION_PATH } from '../../../shared/constants/BoardDocuments.ts';
import {
  ancestryAsked,
  commitResolved,
  currentBranchRead,
  stepIn
} from '../../../testing/RecordedAirlockGit.ts';
import {
  GIT_CALL_SHAPES,
  RECORDED_PLACEHOLDERS,
  type RecordedGitStage,
  type RecordedGitStep
} from '../../../testing/RecordedGit.ts';
import { CONSTITUTION_COMMITS_FOLDER } from '../ConstitutionCommits.ts';
import { HARNESS_AT }                  from './AirlocksHarness.ts';

const MAIN_LINE = 'main';

const { BLOB, COMMIT, PATH } = RECORDED_PLACEHOLDERS;

/** More planted ids: the commits a constitution commit job makes, and the blobs of `forge/constitution.md`. */
export const CONSTITUTION_COMMIT_IDS = {
  COMMITTED_TIP:        '9'.repeat(40),
  SECOND_COMMITTED_TIP: `${'9'.repeat(39)}0`,
  MAIN_BLOB:            'e'.repeat(40),
  COMMITTED_BLOB:       'f'.repeat(40),
  OTHER_BLOB:           `${'e'.repeat(39)}0`,
} as const;

/** What main's `forge/constitution.md` holds when the update record opens. */
export const MAIN_CONSTITUTION: MainConstitution = {
  path:     BOARD_CONSTITUTION_PATH,
  markdown: '# Example Agency\n\n- Keep the basket page fast.\n',
  blob:     CONSTITUTION_COMMIT_IDS.MAIN_BLOB,
};

/** The text User's edit gives the draft, which the commit writes. */
export const DRAFT_CONSTITUTION_TEXT = `${MAIN_CONSTITUTION.markdown}- Name things in full.\n`;

/** The merge gate the stored pipeline holds, which a constitution commit never runs. */
export const PLANTED_MERGE_GATE = 'merge-tests';

export const UPDATE_SUBJECT = 'Update the repository constitution';

export const SEVERAL_FILES_SUBJECT = 'Update the board documents';

/** `worktreesRoot` is the Airlocks harness's unless given, such as a DrivePass's worktrees folder inside the repository. */
export function commitWorktreeOf(repository: string, jobId: string, worktreesRoot = `${repository}-worktrees`): string {
  return join(worktreesRoot, CONSTITUTION_COMMITS_FOLDER, jobId);
}

/**
 * A setup opened, a merge gate put in its draft, User's change of main's constitution in the draft, and Apply requested: the request waits
 * for its commit. Returns the record's id.
 */
export function requestConstitutionApply(board: Board, resumesBoard = false): string {
  const { setupId } = board.openSetup({
    agent: null, agentNotFound: null, billing: null, offeredBillingModesOf: () => [], replacesUnreadablePipeline: false
  }, HARNESS_AT).setup;
  board.addGate({ name: PLANTED_MERGE_GATE, run: 'bun test' }, HARNESS_AT, ['merge']);
  const { draft } = board.editPipelineDraft({
    by:                          'user',
    through:                     'command-line',
    revision:                    null,
    edits:                       [{ kind: 'write-board-document', document: { kind: 'constitution' }, markdown: DRAFT_CONSTITUTION_TEXT }],
    boardDocumentsOnTheMainLine: [{ document: { kind: 'constitution' }, onMainLine: { markdown: MAIN_CONSTITUTION.markdown, blob: MAIN_CONSTITUTION.blob } }],
  }, () => null, HARNESS_AT);
  board.requestApply(setupId, {
    draftRevision: draft?.revision ?? 0, resumesBoard, through: 'command-line', mainConstitution: MAIN_CONSTITUTION
  }, () => null, HARNESS_AT);
  return setupId;
}

export interface ConstitutionCommitWalk {
  repository:         string;
  /** The Airlocks harness's worktrees folder unless set. */
  worktreesRoot?:     string;
  jobId:              string;
  /** The main line's tip the job claims on. */
  mainTip:            string;
  /** The constitution's path from the repository's root: `forge/constitution.md` unless set, as for a tracker below the root. */
  constitutionPath?:  string;
  /** Every path the commit writes, from the repository's root: `constitutionPath` alone unless set; a list commits under the subject a list shares. */
  constitutionPaths?: readonly string[];
  committedTip:       string;
  /** Main's blob of `forge/constitution.md` at `mainTip`; `MAIN_BLOB` unless set, `null` for no file. */
  mainBlob?:          string | null;
  /** The listed paths the commit removes: main holds each at `MAIN_BLOB`, and the commit holds none of them. */
  removedPaths?:      readonly string[];
  /** The listed paths main holds no file at and the commit removes: neither staged nor changed. */
  pathsMainLacks?:    readonly string[];
  /** git refuses the commit for a signer that fails, or commits. */
  commit?:            'committed' | 'unsigned';
  /** The commit changes the listed paths alone, or `base.ts` beside them. */
  paths?:             'constitution-only' | 'constitution-and-base';
  /** The main checkout is clean, or holds a change to `forge/constitution.md` that stops the fast-forward. */
  mainCheckout?:      'clean' | 'constitution-modified';
  /** The main line's tip at the landing; `mainTip` unless set, as when someone moved main by hand. */
  tipAtLanding?:      string;
  /** What else answers once the commit landed. */
  afterLanding?:      RecordedGitStage;
}

function blobRead(commit: string, blob: string | null, constitutionPath: string): RecordedGitStep {
  const gitArguments = ['rev-parse', '--verify', '--quiet', '--end-of-options', `${commit}:${constitutionPath}`];
  return blob === null
    ? { gitArguments, answeredAs: GIT_CALL_SHAPES.BLOB_OF_A_MISSING_PATH }
    : { gitArguments, answeredAs: GIT_CALL_SHAPES.BLOB_OF_A_PATH, filledIn: { [BLOB]: blob } };
}

function forcedRemoval(repository: string, worktree: string): RecordedGitStep {
  return stepIn(repository, { gitArguments: ['worktree', 'remove', '--force', worktree], answeredAs: GIT_CALL_SHAPES.FORCED_REMOVE_OF_A_CLEAN_WORKTREE, removesFolder: worktree });
}

/** The landing reads in the main checkout, and its fast-forward, which hands on to `landed` once git moved main. */
type SettledWalk = Required<Omit<ConstitutionCommitWalk, 'afterLanding' | 'worktreesRoot' | 'constitutionPaths' | 'removedPaths' | 'pathsMainLacks'>>;

function landingSteps(walk: SettledWalk, landed: RecordedGitStage): RecordedGitStep[] {
  const {
    repository, committedTip, tipAtLanding, constitutionPath
  } = walk;
  const modified = walk.mainCheckout === 'constitution-modified';
  const fastForward = ['merge', '--ff-only', '--quiet', committedTip];
  return [
    stepIn(repository, currentBranchRead(MAIN_LINE)),
    commitResolved(`refs/heads/${MAIN_LINE}`, tipAtLanding),
    ancestryAsked(committedTip, tipAtLanding, committedTip === tipAtLanding),
    stepIn(repository, {
      gitArguments: ['status', '--porcelain=v1', '-z', '--untracked-files=all'],
      ...modified
        ? { answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_MODIFIED_PATH, filledIn: { [PATH]: constitutionPath } }
        : { answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_CLEAN_CHECKOUT },
    }),
    stepIn(repository, {
      gitArguments: ['status', '--porcelain=v1', '--untracked-files=no'],
      ...modified
        ? { answeredAs: GIT_CALL_SHAPES.TRACKED_STATUS_OF_A_MODIFIED_PATH, filledIn: { [PATH]: constitutionPath } }
        : { answeredAs: GIT_CALL_SHAPES.STATUS_OF_TRACKED_FILES_CLEAN },
    }),
    stepIn(repository, {
      gitArguments: ['diff', '--name-only', '--no-renames', '-z', 'HEAD', committedTip, '--'],
      answeredAs:   GIT_CALL_SHAPES.FILES_CHANGED_UP_TO_A_COMMIT,
      filledIn:     { [PATH]: constitutionPath },
    }),
    stepIn(repository, modified
      ? { gitArguments: fastForward, answeredAs: GIT_CALL_SHAPES.FAST_FORWARD_BLOCKED_BY_A_PATH, filledIn: { [PATH]: constitutionPath, [COMMIT]: committedTip } }
      : { gitArguments: fastForward, answeredAs: GIT_CALL_SHAPES.FAST_FORWARD_TO_A_COMMIT, movesTo: landed }),
  ];
}

/**
 * The answers of one constitution commit job, from its claim to its landing: main's tip and blob, the worktree added, the text staged and
 * committed, the commit's paths and blob read, the fast-forward landing and the worktree removed. The fast-forward hands on to a set where
 * main stands at the commit.
 */
function constitutionCommitAnswersOf(walk: ConstitutionCommitWalk): RecordedGitStage {
  const settled = {
    mainBlob:         CONSTITUTION_COMMIT_IDS.MAIN_BLOB,
    commit:           'committed',
    paths:            'constitution-only',
    mainCheckout:     'clean',
    tipAtLanding:     walk.mainTip,
    constitutionPath: BOARD_CONSTITUTION_PATH,
    ...walk,
  } as const;
  const {
    repository, jobId, mainTip, committedTip, mainBlob, constitutionPath
  } = settled;
  const constitutionPaths = walk.constitutionPaths ?? [constitutionPath];
  const removedPaths = walk.removedPaths ?? [];
  const pathsMainLacks = walk.pathsMainLacks ?? [];
  const changedPaths = constitutionPaths.filter((path) => !pathsMainLacks.includes(path));
  const mainBlobOf = (path: string): string | null => {
    if (pathsMainLacks.includes(path)) return null;
    return removedPaths.includes(path) ? CONSTITUTION_COMMIT_IDS.MAIN_BLOB : mainBlob;
  };
  const committedBlobOf = (path: string): string | null => (removedPaths.includes(path) || pathsMainLacks.includes(path) ? null : CONSTITUTION_COMMIT_IDS.COMMITTED_BLOB);
  const worktree = commitWorktreeOf(repository, jobId, walk.worktreesRoot);
  const singleSubject = mainBlob === null ? 'Add the repository constitution' : UPDATE_SUBJECT;
  const keepsTheRepositorySubject = constitutionPaths.length === 1 && walk.constitutionPaths === undefined;
  const commitArguments = ['commit', '--no-verify', '-q', '-m', keepsTheRepositorySubject ? singleSubject : SEVERAL_FILES_SUBJECT];
  const committedBlobReadOf = (path: string): RecordedGitStep => (removedPaths.includes(path)
    ? { gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${committedTip}:${path}`], answeredAs: GIT_CALL_SHAPES.BLOB_OF_A_REMOVED_PATH }
    : blobRead(committedTip, committedBlobOf(path), path));
  const stagesOnlyRemovals = changedPaths.length > 0 && changedPaths.every((path) => removedPaths.includes(path));
  const sharedSteps: RecordedGitStep[] = [
    ...constitutionPaths.map((path) => blobRead(mainTip, mainBlobOf(path), path)),
    ...constitutionPaths.map(committedBlobReadOf),
    stepIn(repository, { gitArguments: ['worktree', 'add', '--quiet', '--detach', worktree, mainTip], answeredAs: GIT_CALL_SHAPES.WORKTREE_ADD_DETACHED, leavesFolder: worktree }),
    stepIn(worktree, {
      gitArguments: ['add', '--', ...changedPaths],
      answeredAs:   stagesOnlyRemovals ? GIT_CALL_SHAPES.STAGE_OF_A_REMOVED_PATH : GIT_CALL_SHAPES.STAGE_OF_A_CHANGED_PATH,
    }),
    stepIn(worktree, settled.commit === 'unsigned'
      ? { gitArguments: commitArguments, answeredAs: GIT_CALL_SHAPES.COMMIT_UNSIGNED_BY_A_FAILING_SIGNER }
      : { gitArguments: commitArguments, answeredAs: GIT_CALL_SHAPES.COMMIT_OF_A_STAGED_PATH }),
    stepIn(worktree, commitResolved('HEAD', settled.commit === 'unsigned' ? mainTip : committedTip)),
    stepIn(worktree, {
      gitArguments: ['diff', '--name-only', '--no-renames', '-z', mainTip, committedTip, '--'],
      answeredAs:   settled.paths === 'constitution-only' ? GIT_CALL_SHAPES.PATHS_BETWEEN_TWO_COMMITS : GIT_CALL_SHAPES.TWO_PATHS_BETWEEN_TWO_COMMITS,
      // git ends each path with a NUL, so the recorded one-path answer holds the whole list.
      filledIn:     { [PATH]: changedPaths.join('\0') },
    }),
    forcedRemoval(repository, worktree),
  ];
  const landed: RecordedGitStep[] = [
    commitResolved(`refs/heads/${MAIN_LINE}`, committedTip),
    stepIn(repository, commitResolved('HEAD', committedTip)),
    ...sharedSteps,
    ...walk.afterLanding ?? [],
  ];
  return [...sharedSteps, ...landingSteps(settled, landed), ...walk.afterLanding ?? []];
}

export const ConstitutionCommitAnswers = Object.freeze({ constitutionCommitAnswersOf });
