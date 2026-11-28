/**
 * The merged-tree gates of a proto-track: a ticket on it is gated with the merge phase of the track's own set; a pass under a set the track
 * no longer runs, after a kind switch mid-run, ends requeued `gate-set-changed` and is judged again; a red gate the track's set alone
 * defines reaches the merge agent with its command. Git answers from recorded answer sets, one for each state of the repository.
 */
import { join } from 'node:path';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';


import type { PipelineTrackGates }                    from '../../domain/tracker-model/@types/Pipeline.ts';
import { commitResolved, linkedWorktreeRead, stepIn } from '../../testing/RecordedAirlockGit.ts';
import {
  GIT_CALL_SHAPES,
  useRecordedGit,
  type RecordedGitStage,
  type RecordedGitStep
} from '../../testing/RecordedGit.ts';
import {
  createRecordedAirlocksHarness,
  HARNESS_AT,
  RECORDED_AIRLOCK_IDS,
  type AirlocksHarness
} from './testing/AirlocksHarness.ts';
import { keptRedHandoffOf } from './testing/KeptRedHandoff.ts';
import {
  candidateReads,
  fastForwardIn,
  TRACK,
  TRACK_KEY,
  trackWorktreeOf
} from './testing/TrackAirlockAnswers.ts';

const recordedGit = useRecordedGit();

const { TICKET_TIP, TRACK_TIP } = RECORDED_AIRLOCK_IDS;

/** A set of the track's own that differs from the board's, whose merge phase is empty: its phase hash is another. */
const TRACK_GATES: PipelineTrackGates = {
  gates:  [{ name: 'track-tests', run: 'bun test' }],
  phases: { build: [], review: [], merge: ['track-tests'] },
};

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

function protoTrackHarness(): AirlocksHarness {
  return createRecordedAirlocksHarness([{ id: '010', track: TRACK_KEY }], {}, true, null, false, null, null, { [TRACK_KEY]: TRACK_GATES });
}

function trackLandingAnswersOf(current: AirlocksHarness): RecordedGitStage {
  const trackWorktree = trackWorktreeOf(current);
  const beforeTheLanding: RecordedGitStep[] = [
    commitResolved(`refs/heads/${TRACK}`, TRACK_TIP), ...candidateReads(current, '010', TRACK_TIP, true), ...linkedWorktreeRead(trackWorktree, current.repository),
  ];
  const landed: RecordedGitStage = [commitResolved(`refs/heads/${TRACK}`, TICKET_TIP), stepIn(trackWorktree, commitResolved('HEAD', TICKET_TIP)), ...beforeTheLanding];
  return [...beforeTheLanding, ...fastForwardIn(trackWorktree, TRACK, TRACK_TIP, TICKET_TIP, landed)];
}

function endedCausesOf(current: AirlocksHarness): (string | undefined)[] {
  return current.board.logRecordsSoFar().flatMap((record) => (record.kind === 'job-ended' ? [record.fields.cause] : []));
}

describe('a proto-track\'s merged tree', () => {
  test('is gated with the track\'s own merge phase on the track, and lands on its pass', async () => {
    harness = protoTrackHarness();
    recordedGit.answerFrom(trackLandingAnswersOf(harness));

    await harness.slots.sweep();

    expect(harness.gatedProtoTrackKeys).toEqual([TRACK_KEY]);
    expect(harness.board.tickets()[0]?.frontmatter.status).toBe('reviewed');
  });

  test('a pass under a set that changed while it ran requeues gate-set-changed, and the sweep judges it again under the current set', async () => {
    harness = protoTrackHarness();
    const current = harness;
    let switched = false;
    current.settings.beforeGate = () => {
      if (switched) return;
      switched = true;
      current.board.setTrackKind(TRACK_KEY, 'normal', null, HARNESS_AT);
    };
    // Freeing the slot puts the worktree back at the branch tip it started from.
    const freedTheSlot = stepIn(current.worktreeOf('010'), { gitArguments: ['reset', '--hard', '--quiet', TICKET_TIP], answeredAs: GIT_CALL_SHAPES.HARD_RESET_TO_A_COMMIT });
    recordedGit.answerFrom([...trackLandingAnswersOf(current), freedTheSlot]);

    await current.slots.sweep();

    // The board's set runs no merge gate, so the next merge job lands the tree the track's set passed under the board's set it runs now.
    expect(endedCausesOf(current)).toEqual(['gate-set-changed', undefined]);
    expect(current.gatedProtoTrackKeys).toEqual([TRACK_KEY]);
    expect(current.board.protoTrackKeyOf('010')).toBeNull();
    expect(current.board.tickets()[0]?.frontmatter.status).toBe('reviewed');
  });

  test('a red gate only the track\'s set defines hands the merge agent that gate\'s command', async () => {
    harness = protoTrackHarness();
    const current = harness;
    current.settings.gateOutcome = 'failed';
    current.settings.gateStep = 'track-tests';
    recordedGit.answerFrom(trackLandingAnswersOf(current));

    await current.slots.sweep();

    const mergeJob = current.board.airlockHolderOf(TRACK);
    expect(mergeJob?.airlock?.phase).toBe('fixing');
    const mergeJobFolder = join(current.repository, '.example-tracker', 'jobs', mergeJob?.id ?? '');
    expect(keptRedHandoffOf(mergeJobFolder)).toMatchObject({ kind: 'gate', name: 'track-tests', command: 'bun test' });
  });
});
