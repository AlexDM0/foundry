/**
 * A check of a draft that edited a proto-track's set: the track gets a check of its own beside the board's, of the gates the draft
 * changed or added in that set against the stored one, held in the record's part of that track; a track edit that touches no gate adds
 * no check.
 */
import { describe, expect, test } from 'bun:test';

import { boardFixture, epicFixture, refusalDetailOf }                          from '../../testing/BoardFixtures.ts';
import { EXAMPLE_PIPELINE_AGENT }                                              from '../../testing/ExamplePipelineAgent.ts';
import type { Pipeline }                                                       from './@types/Pipeline.ts';
import type { PipelineCheckResult, PipelineSetupOpening, SummarisedDraftEdit } from './@types/PipelineSetup.ts';
import type { Board }                                                          from './Board.ts';

const AT = '2026-11-28T10:00:00+01:00';

const UPDATE: PipelineSetupOpening = {
  mode:                       'update',
  billing:                    { mode: 'subscription' },
  agent:                      EXAMPLE_PIPELINE_AGENT,
  replacesUnreadablePipeline: false,
  mainConstitution:           null,
  storedAnnotations:          [],
};

const STORED_PIPELINE: Pipeline = {
  version: 5,
  prepare: [{ name: 'install', run: 'bun install' }],
  gates:   [{ name: 'test', run: 'bun test' }],
  phases:  { build: ['test'], review: ['test'], merge: ['test'] },
  tracks:  { 'checkout-flow': { gates: [{ name: 'test', run: 'bun test' }], phases: { build: ['test'], review: [], merge: ['test'] } } },
};

const TRACK_LEVEL = { kind: 'track', epicKey: 'checkout-flow' } as const;

const TYPES_ON_CHECKOUT: SummarisedDraftEdit = {
  edit:    { target: 'within-track', epicKey: 'checkout-flow', edit: { target: 'gate', name: 'types', value: { name: 'types', run: 'bun run typecheck' } } },
  summary: 'Check the types on the checkout track.',
};

const TEST_ONLY_AT_MERGE_ON_CHECKOUT: SummarisedDraftEdit = {
  edit:    { target: 'within-track', epicKey: 'checkout-flow', edit: { target: 'phase-order', phase: 'build', names: [] } },
  summary: 'Test the checkout track only at the merge.',
};

const LINT_ON_THE_BOARD: SummarisedDraftEdit = { edit: { target: 'gate', name: 'lint', value: { name: 'lint', run: 'bun run lint' } }, summary: 'Lint.' };

const CHECKED: PipelineCheckResult = {
  snapshotCommit: 'a'.repeat(40),
  prepare:        { failedSteps: [null, null], output: '' },
  gates:          [{
    name: 'types', outcomes: ['passed', 'passed'], durationsMilliseconds: [10, 12], verdict: 'green', output: ''
  }],
};

function updateWith(edits: readonly SummarisedDraftEdit[]): { board: Board; setupId: string } {
  const { board } = boardFixture({ pipeline: STORED_PIPELINE, epics: [epicFixture({ key: 'checkout-flow', track: { kind: 'proto' } })] });
  const { setupId } = board.openSetup(UPDATE, AT).setup;
  board.editDraft(setupId, { by: 'user', revision: 0, edits }, AT);
  return { board, setupId };
}

describe('a check of a draft that edited a proto-track', () => {
  test('queues the track\'s level beside the board\'s, each with only its own touched gates', () => {
    const { board, setupId } = updateWith([LINT_ON_THE_BOARD, TYPES_ON_CHECKOUT]);

    board.requestPipelineCheck(setupId, AT);

    expect(board.queuedPipelineCheckLevels()).toEqual([{ kind: 'board' }, TRACK_LEVEL]);
    expect(board.pipelineSetup()?.check?.gateNames).toEqual(['lint']);
    expect(board.pipelineSetup()?.tracks?.['checkout-flow']?.check?.gateNames).toEqual(['types']);
  });

  test('starts the track\'s check with the board\'s prepare steps and the track\'s touched gates, and ends it in the track\'s part', () => {
    const { board, setupId } = updateWith([TYPES_ON_CHECKOUT]);
    board.requestPipelineCheck(setupId, AT);

    const prepare = [{ name: 'install', run: 'bun install' }];
    expect(board.startPipelineCheck(setupId, TRACK_LEVEL)).toEqual({ draftRevision: 1, prepare, gates: [{ name: 'types', run: 'bun run typecheck' }] });
    board.endPipelineCheck(setupId, { state: 'checked', result: CHECKED }, TRACK_LEVEL);

    expect(board.pipelineSetup()?.tracks?.['checkout-flow']?.check).toMatchObject({ state: 'checked', result: CHECKED });
    expect(board.pipelineSetup()?.check).toBeUndefined();
  });

  test('adds no check for a track edit that touches no gate, and refuses when no level has one', () => {
    const { board, setupId } = updateWith([TEST_ONLY_AT_MERGE_ON_CHECKOUT]);

    expect(refusalDetailOf(() => board.requestPipelineCheck(setupId, AT))).toEqual({ reason: 'no-gate-to-check', setupId });
  });
});
