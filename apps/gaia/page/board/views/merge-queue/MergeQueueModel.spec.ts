/**
 * The Merge queue detail's model: the forge's order kept as it arrives, the Airlock holder, each candidate's prediction and conflicts,
 * why a target's landings wait in the forge's own sentence, a track's branch a target like any, the track's merge to main marked on its
 * line, and the order worded as five keys or as User's press order.
 */
import { describe, expect, test } from 'bun:test';

import { DIRTY_CHECKOUT_NOTICE, QUEUED_TARGET }     from '../../testing/BoardStateFixture.ts';
import { EXAMPLE_BOARD_LIMITS }                     from '../../testing/PageLimitsFixture.ts';
import { pipelineBoardStateOf }                     from '../../testing/PipelineFixture.ts';
import { exampleTrack, exampleTrackEpic }           from '../../testing/TrackBoardFixture.ts';
import { MergeQueueModel, type MergeTicketSources } from './MergeQueueModel.ts';

const NO_TARGETS = { targets: [] } as const;

const NO_MERGE_TICKETS: MergeTicketSources = { tickets: [], epics: [] };

describe('a queued target', () => {
  const [target] = MergeQueueModel.mergeQueueModelOf({ targets: [QUEUED_TARGET] }, [DIRTY_CHECKOUT_NOTICE], NO_MERGE_TICKETS);

  test('keeps the forge\'s five-key order and words each prediction', () => {
    expect(target?.lines).toEqual([
      {
        position:            1,
        ticketId:            '8',
        priority:            'high',
        forecast:            'clean',
        forecastLabel:       'clean',
        forecastState:       'reviewed',
        conflictedFilesText: null,
        causesText:          'would conflict with 1 clean candidate',
        mergesTrackText:     null,
      },
      {
        position:            2,
        ticketId:            '9',
        priority:            'normal',
        forecast:            'conflicting',
        forecastLabel:       'conflicting',
        forecastState:       'draft',
        conflictedFilesText: 'src/Example.ts',
        causesText:          null,
        mergesTrackText:     null,
      },
    ]);
  });

  test('names the Airlock holder and its phase, the pairwise conflicts, and what its landings wait on', () => {
    expect([target?.holderText, target?.phase]).toEqual(['J12 for #7 holds the Airlock: gating', 'gating']);
    expect(target?.pairwiseTexts).toEqual(['#8 and #10 conflict with each other']);
    expect(target?.waitingReasons).toEqual([
      'landings wait on the target-moved decision E4',
      DIRTY_CHECKOUT_NOTICE.text,
    ]);
  });
});

describe('a track\'s merge to main', () => {
  test('is marked on its line in main\'s queue with the track\'s branch; any other candidate is not', () => {
    const sources: MergeTicketSources = {
      tickets: [{ id: '8', track: 'example-checkout', trackMerge: 'merge-to-main' }, { id: '9', track: 'example-checkout', trackMerge: 'bring-main-in' }],
      epics:   [exampleTrackEpic({ track: exampleTrack({ branch: 'example/track-example-checkout' }) })],
    };
    const [target] = MergeQueueModel.mergeQueueModelOf({ targets: [QUEUED_TARGET] }, [], sources);
    expect(target?.lines.map((line) => line.mergesTrackText)).toEqual(['merges example/track-example-checkout', null]);
  });
});

describe('a target only a notice names', () => {
  test('shows with a free Airlock and the forge\'s sentence for why its landings wait', () => {
    const notice = { ...DIRTY_CHECKOUT_NOTICE, facts: { target: 'track-example', branch: 'main', blockingFiles: [] }, text: 'Example sentence of the forge' };
    expect(MergeQueueModel.mergeQueueModelOf(NO_TARGETS, [notice], NO_MERGE_TICKETS)).toEqual([{
      target:         'track-example',
      holderText:     'Airlock free',
      phase:          null,
      lines:          [],
      pairwiseTexts:  [],
      waitingReasons: ['Example sentence of the forge'],
    }]);
  });

  test('a file held open by another process names its target too, and a notice naming no target holds none', () => {
    const held = {
      kind: 'target-file-held', facts: { target: 'main', heldFiles: ['README.md'] }, text: 'Example held-file sentence', causeText: null
    };
    const targetless = { ...held, facts: { heldFiles: ['README.md'] }, text: 'Example targetless sentence' };
    const targets = MergeQueueModel.mergeQueueModelOf(NO_TARGETS, [held, targetless], NO_MERGE_TICKETS);
    expect(targets.map((target) => [target.target, target.waitingReasons])).toEqual([['main', ['Example held-file sentence']]]);
  });

  test('a failed prediction reads as failed, on the idle row, with no files', () => {
    expect(MergeQueueModel.forecastFactsOf({
      ticketId: '1', priority: 'low', againstTarget: 'prediction-failed', conflictedFiles: null
    })).toEqual({
      forecast: 'prediction-failed', forecastLabel: 'prediction failed', forecastState: 'paused', conflictedFilesText: null
    });
  });
});

describe('the order text', () => {
  test('names the five keys, and User\'s press order only while User approves the code of the applied version', () => {
    const applied = pipelineBoardStateOf('view-mode').pipeline.record.appliedVersion;
    if (applied.readingVerdict !== 'readable') throw new Error('the fixture has no readable version');
    const { definition } = applied.version;
    const approvedBy = (codeApprover: 'you-approve-the-code' | 'airlock-only') => {
      const mergePhase = { ...definition.mergePhase, codeApprover };
      return { ...applied, version: { ...applied.version, definition: { ...definition, mergePhase } } };
    };
    expect([
      MergeQueueModel.orderTextOf(approvedBy('you-approve-the-code'), EXAMPLE_BOARD_LIMITS),
      MergeQueueModel.orderTextOf(approvedBy('airlock-only'), EXAMPLE_BOARD_LIMITS),
      MergeQueueModel.orderTextOf({ readingVerdict: 'absent' }, EXAMPLE_BOARD_LIMITS),
      MergeQueueModel.orderTextOf({ readingVerdict: 'absent' }, { defaultApprovals: { ...EXAMPLE_BOARD_LIMITS.defaultApprovals, merge: true } }),
    ]).toEqual([
      'Ordered by User\'s Merge presses, earliest first, then ticket id.',
      'Ordered by priority, clean before conflicting, fewest conflicts caused, readiness, then ticket id.',
      'Ordered by priority, clean before conflicting, fewest conflicts caused, readiness, then ticket id.',
      'Ordered by User\'s Merge presses, earliest first, then ticket id.',
    ]);
  });
});
