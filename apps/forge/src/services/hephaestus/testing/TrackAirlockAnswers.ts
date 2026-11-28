/**
 * The recorded git answer steps of a track's Airlock and of its Merge to main, for a harness of `createRecordedAirlocksHarness`: a candidate's
 * reads and a fast-forward in a checkout. A spec joins them into one answer set for each state of the repository. Test-only.
 */
import { join }        from 'node:path';
import {
  ancestryAsked,
  commitResolved,
  currentBranchRead,
  linkedWorktreeRead,
  mergePredicted,
  revisionMissing,
  stepIn,
  treeRead,
  worktreeBranchRead
} from '../../../testing/RecordedAirlockGit.ts';
import {
  GIT_CALL_SHAPES,
  RECORDED_PLACEHOLDERS,
  type RecordedGitStage,
  type RecordedGitStep
} from '../../../testing/RecordedGit.ts';
import {
  createRecordedAirlocksHarness,
  RECORDED_AIRLOCK_IDS,
  type AirlocksHarness,
  type HarnessTicket
} from './AirlocksHarness.ts';

const {
  MAIN_TIP, TICKET_TIP, TRACK_TIP, MERGED_TIP, TICKET_TREE, MERGED_TREE
} = RECORDED_AIRLOCK_IDS;

/** The epic key of the harness's track, and its branch. */
export const TRACK_KEY = 'example';
export const TRACK = `track-${TRACK_KEY}`;

export function trackWorktreeOf(current: AirlocksHarness): string {
  return join(`${current.repository}-worktrees`, TRACK);
}

export function createRecordedTrackHarness(tickets: readonly HarnessTicket[]): AirlocksHarness {
  return createRecordedAirlocksHarness(tickets);
}

/** The ticket's branch read and merged in its worktree; `holdsTarget` is whether it already holds `targetTip`. */
export function candidateReads(current: AirlocksHarness, ticketId: string, targetTip: string, holdsTarget: boolean): RecordedGitStep[] {
  const worktree = current.worktreeOf(ticketId);
  return [
    treeRead(`refs/heads/ticket-${ticketId}`, TICKET_TREE),
    commitResolved(`refs/heads/ticket-${ticketId}`, TICKET_TIP),
    mergePredicted(TRACK, `ticket-${ticketId}`, TICKET_TREE),
    mergePredicted('main', `ticket-${ticketId}`, MERGED_TREE),
    stepIn(worktree, revisionMissing('MERGE_HEAD')),
    commitResolved(targetTip, targetTip),
    commitResolved(TICKET_TIP, TICKET_TIP),
    stepIn(worktree, commitResolved('HEAD', TICKET_TIP)),
    ancestryAsked(targetTip, TICKET_TIP, holdsTarget),
    stepIn(worktree, treeRead('HEAD', TICKET_TREE)),
    treeRead(TICKET_TIP, TICKET_TREE),
  ];
}

export interface MergeToMainAnswers {
  /** The merge-to-main ticket's slot on main from its start; its fast-forward hands on to `landed`. */
  beforeTheMergeIn: RecordedGitStage;
  /** Main fast-forwarded to the merge's commit, the board not yet told. */
  landed:           RecordedGitStage;
}

/** The merge-to-main ticket `012`'s slot on main, its branch holding the track tip read at its merge-in. */
export function mergeToMainAnswersOf(current: AirlocksHarness, holdsMain: boolean, branchDeleted: boolean, trackTipAtTheEnd: string = TRACK_TIP): MergeToMainAnswers {
  const trackWorktree = trackWorktreeOf(current);
  const landedCommit = holdsMain ? TICKET_TIP : MERGED_TIP;
  const beforeTheMergeIn: RecordedGitStep[] = [
    commitResolved(`refs/heads/${TRACK}`, TRACK_TIP),
    ...candidateReads(current, '012', MAIN_TIP, holdsMain),
    ancestryAsked(TRACK_TIP, TICKET_TIP, true),
    ...linkedWorktreeRead(trackWorktree, current.repository),
    stepIn(trackWorktree, worktreeBranchRead(TRACK)),
  ];
  const landed: RecordedGitStage = [
    commitResolved('refs/heads/main', landedCommit),
    commitResolved(`refs/heads/${TRACK}`, trackTipAtTheEnd),
    stepIn(current.repository, commitResolved('HEAD', landedCommit)),
    { gitArguments: ['worktree', 'remove', trackWorktree], answeredAs: GIT_CALL_SHAPES.WORKTREE_REMOVE_OF_A_CLEAN_WORKTREE, removesFolder: trackWorktree },
    { gitArguments: ['branch', '-d', TRACK], answeredAs: branchDeleted ? GIT_CALL_SHAPES.BRANCH_DELETE_OF_A_MERGED_BRANCH : GIT_CALL_SHAPES.BRANCH_DELETE_OF_AN_UNMERGED_BRANCH },
  ];
  const landing = fastForwardIn(current.repository, 'main', MAIN_TIP, landedCommit, landed)
    .filter((step) => step.gitArguments[0] !== 'symbolic-ref' || step.gitArguments[2] === '--short');
  const mergedIn: RecordedGitStage = [
    stepIn(current.worktreeOf('012'), commitResolved('HEAD', MERGED_TIP)),
    stepIn(current.worktreeOf('012'), treeRead('HEAD', MERGED_TREE)),
    ...beforeTheMergeIn,
    ...landing,
  ];
  const mergeInArguments = ['merge', '--no-ff', '--no-edit', '--quiet', MAIN_TIP];
  const mergeIn = stepIn(current.worktreeOf('012'), { gitArguments: mergeInArguments, answeredAs: GIT_CALL_SHAPES.MERGE_IN_CLEAN, movesTo: mergedIn });
  return { beforeTheMergeIn: [...beforeTheMergeIn, mergeIn, ...landing], landed };
}

/** The fast-forward of `branch` checked out in `directory` to `commit`, handing on to `landed`. */
export function fastForwardIn(directory: string, branch: string, branchTip: string, commit: string, landed: RecordedGitStage): RecordedGitStep[] {
  return [
    stepIn(directory, worktreeBranchRead(branch)),
    stepIn(directory, currentBranchRead(branch)),
    stepIn(directory, commitResolved(`refs/heads/${branch}`, branchTip)),
    stepIn(directory, { gitArguments: ['status', '--porcelain=v1', '-z', '--untracked-files=all'], answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_CLEAN_CHECKOUT }),
    stepIn(directory, {
      gitArguments: ['diff', '--name-only', '--no-renames', '-z', 'HEAD', commit, '--'],
      answeredAs:   GIT_CALL_SHAPES.FILES_CHANGED_UP_TO_A_COMMIT,
      filledIn:     { [RECORDED_PLACEHOLDERS.PATH]: 'cart.ts' },
    }),
    stepIn(directory, { gitArguments: ['merge', '--ff-only', '--quiet', commit], answeredAs: GIT_CALL_SHAPES.FAST_FORWARD_TO_A_COMMIT, movesTo: landed }),
  ];
}
