/**
 * The Merge to main steps. What matters: with no merge ticket every step waits, the merge ticket's status picks exactly one current step
 * with the earlier ones done, and the first step names the merge ticket and the track's branch.
 */
import { describe, expect, test } from 'bun:test';

import { TrackMergeStepsModel } from './TrackMergeStepsModel.ts';

const statusesOf = (status: 'committed' | 'in-progress' | 'in-review' | 'reviewed' | null) => TrackMergeStepsModel
  .mergeStepsOf('track-example-checkout', status === null ? null : { id: '240', status })
  .map((step) => step.status);

describe('the Merge to main steps', () => {
  test('wait, all three, while no merge ticket runs', () => {
    expect(statusesOf(null)).toEqual(['upcoming', 'upcoming', 'upcoming']);
  });

  test('stand where the merge ticket\'s status is, the earlier ones done', () => {
    expect(statusesOf('committed')).toEqual(['current', 'upcoming', 'upcoming']);
    expect(statusesOf('in-progress')).toEqual(['current', 'upcoming', 'upcoming']);
    expect(statusesOf('in-review')).toEqual(['done', 'current', 'upcoming']);
    expect(statusesOf('reviewed')).toEqual(['done', 'done', 'current']);
  });

  test('the first step names the merge ticket and the branch', () => {
    const [first] = TrackMergeStepsModel.mergeStepsOf('track-example-checkout', { id: '240', status: 'in-progress' });
    expect(first?.text).toBe('#240 merges main into track-example-checkout; its builder resolves each conflict and runs the board\'s gates.');
  });
});
