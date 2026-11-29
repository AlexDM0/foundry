/**
 * A proto-track's gate set as the pipeline helpers read it: the set takes the place of the board's gates and phases only, both fallbacks
 * (no key, no stored set) run the board's set, the content hash ignores `tracks` so a kind switch never moves an open setup's base, and a
 * track-merge ticket always runs a review.
 */
import { describe, expect, test } from 'bun:test';

import type { Pipeline }      from '../@types/Pipeline.ts';
import { TRACK_MERGE_REVIEW } from '../constants/TrackFields.ts';
import { PipelineUtil }       from './PipelineUtil.ts';

const BOARD_PIPELINE: Pipeline = {
  version: 5,
  prepare: [{ name: 'install', run: 'bun install' }],
  gates:   [{ name: 'verify', run: 'bun run verify' }, { name: 'smoke', run: 'bun run smoke' }],
  phases:  { build: ['verify'], review: ['verify'], merge: ['verify', 'smoke'] },
  review:  { name: 'review' },
  agents:  { builder: { model: 'opus' } },
};

const PROTO_TRACK_GATES = {
  gates:  [{ name: 'types', run: 'bun run typecheck' }],
  phases: { build: ['types'], review: [], merge: ['types'] },
};

const PIPELINE_WITH_A_PROTO_TRACK: Pipeline = { ...BOARD_PIPELINE, tracks: { 'checkout-flow': PROTO_TRACK_GATES } };

describe('the pipeline of a proto-track', () => {
  test('takes the track\'s gates and phases in place of the board\'s and keeps every other part', () => {
    const trackPipeline = PipelineUtil.trackPipelineOf(PIPELINE_WITH_A_PROTO_TRACK, 'checkout-flow');
    expect(trackPipeline.gates).toEqual(PROTO_TRACK_GATES.gates);
    expect(trackPipeline.phases).toEqual(PROTO_TRACK_GATES.phases);
    expect(trackPipeline.prepare).toEqual(BOARD_PIPELINE.prepare);
    expect(trackPipeline.review).toEqual({ name: 'review' });
    expect(trackPipeline.agents).toEqual({ builder: { model: 'opus' } });
  });

  test('is the board\'s for a null key, a key with no stored set and an inherited name', () => {
    expect(PipelineUtil.trackPipelineOf(PIPELINE_WITH_A_PROTO_TRACK, null)).toBe(PIPELINE_WITH_A_PROTO_TRACK);
    expect(PipelineUtil.trackPipelineOf(PIPELINE_WITH_A_PROTO_TRACK, 'other-track')).toBe(PIPELINE_WITH_A_PROTO_TRACK);
    expect(PipelineUtil.trackPipelineOf(PIPELINE_WITH_A_PROTO_TRACK, 'toString')).toBe(PIPELINE_WITH_A_PROTO_TRACK);
    expect(PipelineUtil.trackPipelineOf(BOARD_PIPELINE, 'checkout-flow')).toBe(BOARD_PIPELINE);
  });

  test('moves the phase hash of the track only, and of the board\'s pipeline not at all', () => {
    const trackPipeline = PipelineUtil.trackPipelineOf(PIPELINE_WITH_A_PROTO_TRACK, 'checkout-flow');
    expect(PipelineUtil.phaseHashOf(trackPipeline, 'merge')).not.toBe(PipelineUtil.phaseHashOf(BOARD_PIPELINE, 'merge'));
    expect(PipelineUtil.phaseHashOf(PIPELINE_WITH_A_PROTO_TRACK, 'merge')).toBe(PipelineUtil.phaseHashOf(BOARD_PIPELINE, 'merge'));
  });

  test('runs the same gates as the board\'s, by phase hash, while it is a fresh copy of them', () => {
    const freshCopy: Pipeline = { ...BOARD_PIPELINE, tracks: { 'checkout-flow': PipelineUtil.trackGatesCopiedFromTheBoard(BOARD_PIPELINE) } };
    const trackPipeline       = PipelineUtil.trackPipelineOf(freshCopy, 'checkout-flow');
    expect(PipelineUtil.phaseHashOf(trackPipeline, 'build')).toBe(PipelineUtil.phaseHashOf(BOARD_PIPELINE, 'build'));
  });
});

describe('a copy of the board\'s gates', () => {
  test('holds the board\'s gates and phases and shares no object with them', () => {
    const copy = PipelineUtil.trackGatesCopiedFromTheBoard(BOARD_PIPELINE);
    expect(copy).toEqual({ gates: BOARD_PIPELINE.gates, phases: BOARD_PIPELINE.phases });
    expect(copy.gates).not.toBe(BOARD_PIPELINE.gates);
    expect(copy.phases.merge).not.toBe(BOARD_PIPELINE.phases.merge);
  });
});

describe('the content hashes', () => {
  test('of the pipeline ignore `tracks`, so a kind switch never moves an open setup\'s base', () => {
    expect(PipelineUtil.contentHashOf(PIPELINE_WITH_A_PROTO_TRACK)).toBe(PipelineUtil.contentHashOf(BOARD_PIPELINE));
  });

  test('of a track move with its own set only', () => {
    const editedTrack: Pipeline = {
      ...PIPELINE_WITH_A_PROTO_TRACK,
      tracks: { 'checkout-flow': { ...PROTO_TRACK_GATES, phases: { build: ['types'], review: ['types'], merge: ['types'] } } },
    };
    const otherBoardGates: Pipeline = { ...PIPELINE_WITH_A_PROTO_TRACK, gates: [{ name: 'verify', run: 'bun run verify:all' }] };
    const storedHash = PipelineUtil.trackContentHashOf(PIPELINE_WITH_A_PROTO_TRACK, 'checkout-flow');
    expect(PipelineUtil.trackContentHashOf(editedTrack, 'checkout-flow')).not.toBe(storedHash);
    expect(PipelineUtil.trackContentHashOf(otherBoardGates, 'checkout-flow')).toBe(storedHash);
  });

  test('of a track with no stored set is the board\'s copy\'s, so the set copied at its mark hashes the same', () => {
    const copied: Pipeline = { ...BOARD_PIPELINE, tracks: { 'checkout-flow': PipelineUtil.trackGatesCopiedFromTheBoard(BOARD_PIPELINE) } };
    expect(PipelineUtil.trackContentHashOf(BOARD_PIPELINE, 'checkout-flow')).toBe(PipelineUtil.trackContentHashOf(copied, 'checkout-flow'));
  });
});

describe('the pipeline a ticket\'s own work reads', () => {
  test('is its proto-track\'s on a pipeline without entities, and the board\'s for a null key', () => {
    expect(PipelineUtil.ticketPipelineOf(PIPELINE_WITH_A_PROTO_TRACK, undefined, 'checkout-flow').gates).toEqual(PROTO_TRACK_GATES.gates);
    expect(PipelineUtil.ticketPipelineOf(PIPELINE_WITH_A_PROTO_TRACK, undefined, null)).toBe(PIPELINE_WITH_A_PROTO_TRACK);
  });
});

describe('the review a ticket runs', () => {
  const { review: _boardReview, ...PIPELINE_WITHOUT_A_REVIEW } = BOARD_PIPELINE;

  test('is the pipeline\'s own for every ticket, a track-merge ticket included', () => {
    expect(PipelineUtil.ticketReviewOf(BOARD_PIPELINE, undefined, undefined)).toEqual({ name: 'review' });
    expect(PipelineUtil.ticketReviewOf(BOARD_PIPELINE, undefined, 'merge-to-main')).toEqual({ name: 'review' });
  });

  test('is the track merge review for a track-merge ticket whose pipeline names none, and none for any other ticket', () => {
    expect(PipelineUtil.ticketReviewOf(PIPELINE_WITHOUT_A_REVIEW, undefined, 'merge-to-main')).toBe(TRACK_MERGE_REVIEW);
    expect(PipelineUtil.ticketReviewOf(PIPELINE_WITHOUT_A_REVIEW, undefined, 'bring-main-in')).toBe(TRACK_MERGE_REVIEW);
    expect(PipelineUtil.ticketReviewOf(null, undefined, 'bring-main-in')).toBe(TRACK_MERGE_REVIEW);
    expect(PipelineUtil.ticketReviewOf(PIPELINE_WITHOUT_A_REVIEW, undefined, undefined)).toBeNull();
  });
});
