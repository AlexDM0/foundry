/**
 * A kind switch on a track whose two gate sets differ makes the greens of the track's queued tickets stale, judged by phase hash: the sweep
 * gates each again beside the pass under the set the track runs now, before its Airlock lands it. A main-line ticket's green is not
 * touched, and a switch between identical sets keeps the greens, which ran the same gates. Git answers from recorded answer sets.
 */
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { PipelineTrackGates }                                     from '../../domain/tracker-model/@types/Pipeline.ts';
import { commitResolved, linkedWorktreeRead, stepIn }                  from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit, type RecordedGitStage, type RecordedGitStep } from '../../testing/RecordedGit.ts';
import {
  createRecordedAirlocksHarness,
  HARNESS_AT,
  RECORDED_AIRLOCK_IDS,
  type AirlocksHarness,
  type HarnessTicket
} from './testing/AirlocksHarness.ts';
import {
  candidateReads,
  fastForwardIn,
  TRACK,
  TRACK_KEY,
  trackWorktreeOf
} from './testing/TrackAirlockAnswers.ts';

const recordedGit = useRecordedGit();

const { TICKET_TIP, TICKET_TREE, TRACK_TIP } = RECORDED_AIRLOCK_IDS;

/** A set of the track's own whose review phase runs a gate the board's lacks: its review phase hash is another. */
const TRACK_GATES_UNLIKE_THE_BOARDS: PipelineTrackGates = {
  gates:  [{ name: 'track-tests', run: 'bun test' }],
  phases: { build: [], review: ['track-tests'], merge: [] },
};

/** The harness board's own set, copied as a fresh proto-track holds it. */
const TRACK_GATES_LIKE_THE_BOARDS: PipelineTrackGates = { gates: [], phases: { build: [], review: [], merge: [] } };

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

function protoTrackHarness(tickets: readonly HarnessTicket[], trackGates: PipelineTrackGates): AirlocksHarness {
  harness = createRecordedAirlocksHarness(tickets, {}, true, null, false, null, null, { [TRACK_KEY]: trackGates });
  return harness;
}

/** Ticket `010` read on the track and fast-forwarded onto it, each read answering as often as asked. */
function trackLandingAnswersOf(current: AirlocksHarness): RecordedGitStage {
  const trackWorktree = trackWorktreeOf(current);
  const beforeTheLanding: RecordedGitStep[] = [
    commitResolved(`refs/heads/${TRACK}`, TRACK_TIP), ...candidateReads(current, '010', TRACK_TIP, true), ...linkedWorktreeRead(trackWorktree, current.repository),
  ];
  const landed: RecordedGitStage = [commitResolved(`refs/heads/${TRACK}`, TICKET_TIP), stepIn(trackWorktree, commitResolved('HEAD', TICKET_TIP)), ...beforeTheLanding];
  return [...beforeTheLanding, ...fastForwardIn(trackWorktree, TRACK, TRACK_TIP, TICKET_TIP, landed)];
}

describe('a kind switch', () => {
  test('makes the green of a queued ticket on the track stale, and leaves a main-line ticket\'s current', () => {
    const current = protoTrackHarness([{ id: '001' }, { id: '010', track: TRACK_KEY }], TRACK_GATES_UNLIKE_THE_BOARDS);
    expect(current.board.greenIsCurrent('010', TICKET_TREE, 'review')).toBe(true);

    current.board.setTrackKind(TRACK_KEY, 'normal', null, HARNESS_AT);

    expect(current.board.greenIsCurrent('010', TICKET_TREE, 'review')).toBe(false);
    expect(current.board.greenIsCurrent('001', TICKET_TREE, 'review')).toBe(true);
  });

  test('regates the track\'s queued greens under the set the track runs now, and the track\'s Airlock lands the new green', async () => {
    const current = protoTrackHarness([{ id: '010', track: TRACK_KEY }], TRACK_GATES_UNLIKE_THE_BOARDS);
    recordedGit.answerFrom(trackLandingAnswersOf(current));
    current.board.setTrackKind(TRACK_KEY, 'normal', null, HARNESS_AT);

    await current.slots.sweep();

    // The merged tree is the tree the regate passed, so the Airlock lands it on that pass without gating it again.
    expect(current.gatedPhases).toEqual(['review']);
    expect(current.gatedProtoTrackKeys).toEqual([null]);
    const kinds = current.board.logRecordsSoFar().map((record) => record.kind);
    expect(kinds.indexOf('gate-ran')).toBeLessThan(kinds.indexOf('merge-started'));
    expect(current.board.tickets()[0]?.frontmatter.status).toBe('reviewed');
  });

  test('between identical sets keeps the track\'s greens current: they ran the same gates', () => {
    const current = protoTrackHarness([{ id: '010', track: TRACK_KEY }], TRACK_GATES_LIKE_THE_BOARDS);

    current.board.setTrackKind(TRACK_KEY, 'normal', null, HARNESS_AT);

    expect(current.board.greenIsCurrent('010', TICKET_TREE, 'review')).toBe(true);
  });
});
