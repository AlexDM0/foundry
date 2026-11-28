/**
 * A track's Airlock in its own worktree and its Merge to main: a track ticket lands on the track's branch by `merge --ff-only` and awaits
 * its merge with main; the merge-to-main ticket lands on main, delivers the track, takes the mark off its epic and removes the track's
 * worktree and branch; nothing lands on a track while it merges to main. Git answers from recorded answer sets.
 */
import { existsSync } from 'node:fs';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import {
  ancestryAsked,
  commitResolved,
  linkedWorktreeRead,
  stepIn,
  treeRead
} from '../../testing/RecordedAirlockGit.ts';
import {
  GIT_CALL_SHAPES,
  useRecordedGit,
  type RecordedGitStage,
  type RecordedGitStep
} from '../../testing/RecordedGit.ts';
import { MOVED_AIRLOCK_IDS } from './testing/AirlockAnswerSets.ts';
import {
  HARNESS_AT,
  RECORDED_AIRLOCK_IDS,
  type AirlocksHarness,
  type HarnessTicket
} from './testing/AirlocksHarness.ts';
import {
  candidateReads,
  createRecordedTrackHarness,
  fastForwardIn,
  mergeToMainAnswersOf,
  TRACK,
  TRACK_KEY,
  trackWorktreeOf
} from './testing/TrackAirlockAnswers.ts';

const recordedGit = useRecordedGit();

const {
  MAIN_TIP, TICKET_TIP, TRACK_TIP, MERGED_TIP, MERGED_TREE, TICKET_TREE
} = RECORDED_AIRLOCK_IDS;
const { MOVED_BRANCH_TIP } = MOVED_AIRLOCK_IDS;

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

function kindsLogged(current: AirlocksHarness, kind: string): Record<string, unknown>[] {
  return current.board.logRecordsSoFar().filter((record) => record.kind === kind).map((record) => record as unknown as Record<string, unknown>);
}

function outcomesEnded(current: AirlocksHarness): string[] {
  return kindsLogged(current, 'job-ended').map((record) => (record['fields'] as { outcome: string }).outcome);
}

function asked(gitArguments: readonly string[]): boolean {
  return recordedGit.flowCalls().some((call) => JSON.stringify(call) === JSON.stringify(gitArguments));
}

/**
 * The track ticket `010`'s slot on the track, from its candidate reads to the fast-forward of the track's branch to its tip; `besideIt` is
 * what the other targets' sweeps ask before and after the landing.
 */
function trackLandingAnswersOf(current: AirlocksHarness, besideIt: readonly RecordedGitStep[] = []): RecordedGitStage {
  const trackWorktree = trackWorktreeOf(current);
  const beforeTheLanding: RecordedGitStep[] = [
    commitResolved(`refs/heads/${TRACK}`, TRACK_TIP), ...candidateReads(current, '010', TRACK_TIP, true), ...linkedWorktreeRead(trackWorktree, current.repository), ...besideIt,
  ];
  const landed: RecordedGitStage = [commitResolved(`refs/heads/${TRACK}`, TICKET_TIP), stepIn(trackWorktree, commitResolved('HEAD', TICKET_TIP)), ...beforeTheLanding];
  return [...beforeTheLanding, ...fastForwardIn(trackWorktree, TRACK, TRACK_TIP, TICKET_TIP, landed)];
}

describe('a track\'s slot in its own worktree', () => {
  test('a track ticket lands by merge --ff-only in the track worktree after the compare-and-swap, awaits its merge with main, and main stays put', async () => {
    harness = createRecordedTrackHarness([{ id: '010', track: TRACK_KEY }]);
    recordedGit.answerFrom(trackLandingAnswersOf(harness));

    await harness.slots.sweep();

    const [landing] = kindsLogged(harness, 'merge-landed').map((record) => record['fields'] as { commit: string; kind: string; target: string });
    expect(landing).toMatchObject({ target: TRACK, kind: 'integrated', commit: TICKET_TIP });
    expect(kindsLogged(harness, 'merge-started')[0]?.['fields']).toMatchObject({ target: TRACK, targetTip: TRACK_TIP });
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('reviewed');
    expect(outcomesEnded(harness)).toEqual(['integrated']);
    expect(asked(['merge', '--ff-only', '--quiet', MAIN_TIP])).toBe(false);
  });

  test('the track Airlock lands nothing while Merge to main runs: its queued ticket is not claimed', async () => {
    harness = createRecordedTrackHarness([
      { id: '010', track: TRACK_KEY },
      { id: '009', track: TRACK_KEY, status: 'reviewed' },
      {
        id: '012', track: TRACK_KEY, trackMerge: 'merge-to-main', status: 'committed'
      },
    ]);
    recordedGit.answerFrom(trackLandingAnswersOf(harness));

    await harness.slots.sweep();

    expect(harness.board.trackIsFrozen(TRACK_KEY)).toBe(true);
    expect(kindsLogged(harness, 'merge-started')).toEqual([]);
    expect(harness.board.tickets().find((ticket) => ticket.frontmatter.id === '010')?.frontmatter.status).toBe('in-review');
  });
});

describe('merge approval on a track', () => {
  test('a track ticket lands on its track without User\'s accept, and a merge-to-main ticket waits for it on main', async () => {
    harness = createRecordedTrackHarness([{ id: '010', track: TRACK_KEY }, { id: '012', track: 'other', trackMerge: 'merge-to-main' }]);
    harness.board.setApproval('merge', true, HARNESS_AT);
    recordedGit.answerFrom(trackLandingAnswersOf(harness, [treeRead('refs/heads/ticket-012', TICKET_TREE)]));

    await harness.slots.sweep();

    expect(kindsLogged(harness, 'merge-started').map((record) => (record['fields'] as { target: string }).target)).toEqual([TRACK]);
    expect(harness.board.tickets().map((ticket) => ticket.frontmatter.status)).toEqual(['reviewed', 'in-review']);
  });
});

describe('a track\'s Merge to main', () => {
  const landedTicket: HarnessTicket = { id: '010', track: TRACK_KEY, status: 'reviewed' };
  const mergeTicket: HarnessTicket = { id: '012', track: TRACK_KEY, trackMerge: 'merge-to-main' };

  function mergeToMainAnswers(current: AirlocksHarness, holdsMain: boolean, branchDeleted: boolean, trackTipAtTheEnd = TRACK_TIP): RecordedGitStage {
    return mergeToMainAnswersOf(current, holdsMain, branchDeleted, trackTipAtTheEnd).beforeTheMergeIn;
  }

  test('merges main once, gates, fast-forwards main, delivers the track, takes its mark off and removes its worktree and branch', async () => {
    harness = createRecordedTrackHarness([landedTicket, { id: '011', track: TRACK_KEY, status: 'reviewed' }, mergeTicket]);
    recordedGit.answerFrom(mergeToMainAnswers(harness, false, true));

    await harness.slots.sweep();

    expect(kindsLogged(harness, 'job-launched').map((record) => (record['fields'] as { kind: string }).kind)).toEqual(['merge']);
    expect(kindsLogged(harness, 'merge-started')[0]?.['fields']).toMatchObject({ target: 'main', targetTip: MAIN_TIP, branchTip: TICKET_TIP });
    const [landing] = kindsLogged(harness, 'merge-landed').map((record) => record['fields'] as { commit: string; kind: string });
    expect(landing).toMatchObject({ kind: 'landed', commit: MERGED_TIP });
    expect(recordedGit.flowCalls().filter((call) => call[0] === 'merge' && call[1] === '--no-ff')).toEqual([['merge', '--no-ff', '--no-edit', '--quiet', MAIN_TIP]]);
    expect(harness.gatedTrees).toEqual([MERGED_TREE]);
    expect(harness.gatedProtoTrackKeys).toEqual([null]);
    expect(harness.board.tickets().map((ticket) => ticket.frontmatter.status)).toEqual(['delivered', 'delivered', 'delivered']);
    const epic = harness.board.epicByKey(TRACK_KEY)?.frontmatter;
    expect(epic?.track).toBeUndefined();
    expect(epic?.mergedToMainAt).toBeDefined();
    expect(existsSync(trackWorktreeOf(harness))).toBe(false);
    expect(asked(['branch', '-d', TRACK])).toBe(true);
  });

  test('a track branch given a commit main lacks before the merge lands is kept, and git\'s branch -d refusal is reported', async () => {
    harness = createRecordedTrackHarness([landedTicket, mergeTicket]);
    recordedGit.answerFrom(mergeToMainAnswers(harness, true, false, MOVED_BRANCH_TIP));

    await harness.slots.sweep();

    expect(kindsLogged(harness, 'merge-landed').map((record) => (record['fields'] as { kind: string }).kind)).toEqual(['landed']);
    const branchDeletion = expect.objectContaining({ code: 'git-exited', gitArguments: ['branch', '-d', TRACK] });
    expect(harness.declinedCleanups).toEqual([{ cleanup: 'track-merged', trackBranch: TRACK, problem: branchDeletion }]);
  });

  test('a merge-to-main ticket whose branch lacks the track\'s tip is refused merge-behind-track before its merge-in, and main stays put', async () => {
    harness = createRecordedTrackHarness([landedTicket, mergeTicket]);
    recordedGit.answerFrom([
      ancestryAsked(TRACK_TIP, TICKET_TIP, false),
      ...mergeToMainAnswers(harness, true, true),
      { gitArguments: ['reset', '--hard', '--quiet', TICKET_TIP], answeredAs: GIT_CALL_SHAPES.HARD_RESET_TO_A_COMMIT },
    ]);

    await harness.slots.sweep();

    expect(kindsLogged(harness, 'merge-landed')).toEqual([]);
    expect(recordedGit.flowCalls().filter((call) => call[1] === '--ff-only')).toEqual([]);
    expect(kindsLogged(harness, 'job-ended').map((record) => (record['fields'] as { cause?: string }).cause)).toEqual(['merge-behind-track']);
    expect(harness.board.decisions().filter((decision) => decision.kind === 'merge-refused').map((decision) => decision.ticketIds)).toEqual([['012']]);
    expect(harness.board.tickets().map((ticket) => ticket.frontmatter.status)).toEqual(['reviewed', 'in-review']);
  });
});
