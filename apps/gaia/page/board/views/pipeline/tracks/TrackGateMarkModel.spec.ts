/**
 * A proto-track's phase tables. What matters: each gate is marked against the board's own, the same gate, a changed one, one only the
 * track runs and one the board runs that the track turned off; a draft's change wins as drafted; the track's order leads and the gates it
 * turned off follow.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardPipelineTrackGatesDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { exampleGate }                          from '../../../testing/PipelineFixture.ts';
import { TrackGateMarkModel }                   from './TrackGateMarkModel.ts';

const BOARD: BoardPipelineTrackGatesDocument = {
  gates:  [exampleGate('typecheck', 'bun run typecheck'), exampleGate('lint', 'bun run lint'), exampleGate('browser-tests', 'bun run test:browser')],
  phases: { build: ['typecheck', 'lint'], review: [], merge: ['typecheck', 'browser-tests'] },
};

const STORED: BoardPipelineTrackGatesDocument = {
  gates:  [exampleGate('typecheck', 'bun run typecheck --incremental'), exampleGate('lint', 'bun run lint'), exampleGate('a11y', 'bun run a11y')],
  phases: { build: ['typecheck', 'lint'], review: [], merge: ['typecheck', 'a11y'] },
};

const marksOf = (draft: BoardPipelineTrackGatesDocument | null, phase: 'build' | 'merge') => TrackGateMarkModel
  .phaseTablesOf(BOARD, STORED, draft)
  .find((table) => table.phase === phase)?.rows.map((row) => [row.name, row.mark]);

describe('the phase tables of a proto-track', () => {
  test('mark each gate against the board\'s: the same, changed, only on this track, and off on this track', () => {
    expect(marksOf(null, 'build')).toEqual([['typecheck', 'changed-from-the-board'], ['lint', 'same-as-the-board']]);
    expect(marksOf(null, 'merge')).toEqual([['typecheck', 'changed-from-the-board'], ['a11y', 'only-on-this-track'], ['browser-tests', 'off-on-this-track']]);
  });

  test('a gate the draft changes is drafted, a gate it turned off follows the track\'s order', () => {
    const draft: BoardPipelineTrackGatesDocument = { ...STORED, phases: { ...STORED.phases, build: ['typecheck'] } };
    expect(marksOf(draft, 'build')).toEqual([['typecheck', 'changed-from-the-board'], ['lint', 'drafted']]);
  });

  test('an off gate shows the board\'s command; a gate the track runs, its own', () => {
    const merge = TrackGateMarkModel.phaseTablesOf(BOARD, STORED, null).find((table) => table.phase === 'merge');
    expect(merge?.rows.map((row) => [row.run, row.runsOnTrack, row.markText])).toEqual([
      ['bun run typecheck --incremental', true, 'changed'], ['bun run a11y', true, 'this track'], ['bun run test:browser', false, 'off'],
    ]);
  });
});
