/**
 * A change to the board's gates makes the greens of queued tickets stale, judged by phase hash: the sweep gates each again beside the pass
 * under the gates the board runs now, before its Airlock lands it. A kind switch keeps the greens, since a proto-track runs the board's gates
 * too. Git answers from recorded answer sets.
 */
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { FailedPassUtil }                                              from '../../domain/tracker-model/utils/FailedPassUtil.ts';
import { commitResolved, linkedWorktreeRead, stepIn }                  from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit, type RecordedGitStage, type RecordedGitStep } from '../../testing/RecordedGit.ts';
import {
  createRecordedAirlocksHarness,
  HARNESS_AT,
  RECORDED_AIRLOCK_IDS,
  type AirlocksHarness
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

let harness: AirlocksHarness | null = null;

afterEach(() => {
  harness?.remove();
  harness = null;
});

/** Ticket `010` read on the track and fast-forwarded onto it, each read answering as often as asked. */
function trackLandingAnswersOf(current: AirlocksHarness): RecordedGitStage {
  const trackWorktree = trackWorktreeOf(current);
  const beforeTheLanding: RecordedGitStep[] = [
    commitResolved(`refs/heads/${TRACK}`, TRACK_TIP), ...candidateReads(current, '010', TRACK_TIP, true), ...linkedWorktreeRead(trackWorktree, current.repository),
  ];
  const landed: RecordedGitStage = [commitResolved(`refs/heads/${TRACK}`, TICKET_TIP), stepIn(trackWorktree, commitResolved('HEAD', TICKET_TIP)), ...beforeTheLanding];
  return [...beforeTheLanding, ...fastForwardIn(trackWorktree, TRACK, TRACK_TIP, TICKET_TIP, landed)];
}

describe('a change to the board\'s gates', () => {
  test('makes the green of a queued ticket stale, on a track and on the main line alike', () => {
    harness = createRecordedAirlocksHarness([{ id: '001' }, { id: '010', track: TRACK_KEY }]);
    expect(harness.board.greenIsCurrent('010', TICKET_TREE, 'review')).toBe(true);

    harness.board.addGate({ name: 'smoke', run: 'bun run smoke' }, HARNESS_AT, ['review']);

    expect(harness.board.greenIsCurrent('010', TICKET_TREE, 'review')).toBe(false);
    expect(harness.board.greenIsCurrent('001', TICKET_TREE, 'review')).toBe(false);
  });

  test('regates the track\'s queued green under the board\'s gates, and the track\'s Airlock lands the new green', async () => {
    const current = createRecordedAirlocksHarness([{ id: '010', track: TRACK_KEY }]);
    harness = current;
    recordedGit.answerFrom(trackLandingAnswersOf(current));
    current.board.addGate({ name: 'smoke', run: 'bun run smoke' }, HARNESS_AT, ['review', 'merge']);

    await current.slots.sweep();

    // The merged tree is the tree the regate passed, so the Airlock lands it on that pass without gating it again.
    expect(current.gatedPhases).toEqual(['review']);
    const kinds = current.board.logRecordsSoFar().map((record) => record.kind);
    expect(kinds.indexOf('gate-ran')).toBeLessThan(kinds.indexOf('merge-started'));
    expect(current.board.tickets()[0]?.frontmatter.status).toBe('reviewed');
  });
});

describe('a stale green\'s regate stopped at the run\'s own stop', () => {
  test('could not run: it opens gate-cannot-run with gate-retry, returns no work and spends no failed pass', async () => {
    const current = createRecordedAirlocksHarness([{ id: '010', track: TRACK_KEY }]);
    harness = current;
    recordedGit.answerFrom(trackLandingAnswersOf(current));
    current.board.addGate({ name: 'smoke', run: 'bun run smoke' }, HARNESS_AT, ['review', 'merge']);
    current.settings.gateOutcome = 'cannot-run';
    current.settings.gateStep = 'smoke';

    await current.slots.sweep();

    expect(current.board.incidents().map((incident) => [incident.kind, incident.ticketIds, incident.defaultMove])).toEqual([['gate-cannot-run', ['010'], 'gate-retry']]);
    expect(current.board.tickets()[0]?.frontmatter.status).toBe('in-review');
    expect(FailedPassUtil.failedPassesOf('010', current.board.logRecordsSoFar())).toBe(0);
  });
});

describe('a ticket that enters a hook point while its stale green is gated again', () => {
  test('waits there, neither queued again nor refused, and its gate run is not settled on it', async () => {
    const current = createRecordedAirlocksHarness([{ id: '010', track: TRACK_KEY }]);
    harness = current;
    recordedGit.answerFrom(trackLandingAnswersOf(current));
    current.board.addGate({ name: 'smoke', run: 'bun run smoke' }, HARNESS_AT, ['review', 'merge']);
    current.settings.beforeGate = () => {
      current.hookPointLists.set('after-the-review', ['hook-1']);
      current.board.enterHookPoint('010', { hookPoint: 'after-the-review', entry: 'reviewed', handedOver: null }, HARNESS_AT);
    };

    await current.slots.sweep();

    expect(current.board.hookPointOfTicket('010')).toMatchObject({ hookPoint: 'after-the-review', entry: 'reviewed' });
    expect(current.board.ticketIsMergeQueued('010')).toBe(false);
    expect(current.board.logRecordsSoFar().map((record) => record.kind)).not.toContain('gate-ran');
  });
});

describe('a kind switch', () => {
  test('keeps the track\'s greens current: a proto-track runs the board\'s gates', () => {
    harness = createRecordedAirlocksHarness([{ id: '010', track: TRACK_KEY }]);

    harness.board.setTrackKind(TRACK_KEY, 'proto', null, HARNESS_AT);

    expect(harness.board.greenIsCurrent('010', TICKET_TREE, 'review')).toBe(true);
  });
});
