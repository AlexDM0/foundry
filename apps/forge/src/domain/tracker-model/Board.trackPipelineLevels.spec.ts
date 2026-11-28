/**
 * The pipeline's proto-track level through the Board: an update opens at a proto-track only, a track's first edit seeds the draft's set
 * from the stored one and records the base hash Apply checks, Undo and a discard restore it, the agent proposes only its level's fields,
 * and a profile reads the track's set. A ticket's gate stamp and gate pipeline are its track's.
 */
import { describe, expect, test } from 'bun:test';

import {
  boardFixture,
  epicFixture,
  refusalDetailOf,
  ticketFixture
} from '../../testing/BoardFixtures.ts';
import { EXAMPLE_PIPELINE_AGENT }                         from '../../testing/ExamplePipelineAgent.ts';
import type { Epic }                                      from './@types/Epic.ts';
import type { Pipeline }                                  from './@types/Pipeline.ts';
import type { PipelineSetupOpening, SummarisedDraftEdit } from './@types/PipelineSetup.ts';
import type { Board }                                     from './Board.ts';
import { PipelineUtil }                                   from './utils/PipelineUtil.ts';

const AT = '2026-11-28T10:00:00+01:00';

const UPDATE: PipelineSetupOpening = {
  mode:                       'update',
  billing:                    { mode: 'subscription' },
  agent:                      EXAMPLE_PIPELINE_AGENT,
  replacesUnreadablePipeline: false,
  mainConstitution:           null,
  storedAnnotations:          [],
};

const CHECKOUT_SET = {
  gates:  [{ name: 'test', run: 'bun test' }, { name: 'smoke', run: 'bun run smoke' }],
  phases: { build: ['test'], review: [], merge: ['test', 'smoke'] },
};

const STORED_PIPELINE: Pipeline = {
  version: 5,
  prepare: [],
  gates:   [{ name: 'verify', run: 'bun run verify' }],
  phases:  { build: ['verify'], review: ['verify'], merge: ['verify'] },
  tracks:  { 'checkout-flow': CHECKOUT_SET },
};

const EPICS: readonly Epic[] = [
  epicFixture({ key: 'checkout-flow', title: 'Example checkout', track: { kind: 'proto' } }),
  epicFixture({ key: 'search-page', title: 'Example search', track: { kind: 'proto' } }),
  epicFixture({ key: 'basket', title: 'Example basket', track: { kind: 'normal' } }),
  epicFixture({ key: 'plain', title: 'Example plain epic' }),
];

function removeSmokeOn(epicKey: string): SummarisedDraftEdit {
  return { edit: { target: 'within-track', epicKey, edit: { target: 'gate', name: 'smoke', value: null } }, summary: 'No smoke test here.' };
}

function openUpdate(): { board: Board; setupId: string } {
  const { board } = boardFixture({
    pipeline: STORED_PIPELINE,
    epics:    EPICS.map((epic) => structuredClone(epic)),
    tickets:  [ticketFixture({ id: '001', epics: ['checkout-flow'] }), ticketFixture({ id: '002', epics: ['basket'] })],
  });
  return { board, setupId: board.openSetup(UPDATE, AT).setup.setupId };
}

describe('an update at a track level', () => {
  test('opens at a proto-track and names it, the entity level gone', () => {
    const { board, setupId } = openUpdate();

    board.openSetupAtLevel(setupId, { kind: 'track', epicKey: 'checkout-flow' });

    expect(board.pipelineSetup()?.openedAtTrack).toBe('checkout-flow');
    expect(board.pipelineSetup()?.openedAtEntity).toBeUndefined();
  });

  test('is refused at a normal track and at an epic that is no track', () => {
    const { board, setupId } = openUpdate();

    expect(refusalDetailOf(() => board.openSetupAtLevel(setupId, { kind: 'track', epicKey: 'basket' })))
      .toEqual({ reason: 'track-level-of-a-normal-track', epicKey: 'basket' });
    expect(refusalDetailOf(() => board.openSetupAtLevel(setupId, { kind: 'track', epicKey: 'plain' }))).toEqual({ reason: 'not-a-track', epicKey: 'plain' });
    expect(refusalDetailOf(() => board.refuseASetupLevelThePipelineLacks(STORED_PIPELINE, { kind: 'track', epicKey: 'basket' })))
      .toEqual({ reason: 'track-level-of-a-normal-track', epicKey: 'basket' });
  });
});

describe('an edit inside a track', () => {
  test('writes into the track\'s set only and records the stored set\'s hash as its base', () => {
    const { board, setupId } = openUpdate();

    board.editDraft(setupId, { by: 'user', revision: 0, edits: [removeSmokeOn('checkout-flow')] }, AT);

    const setup = board.pipelineSetup();
    expect(setup?.draft?.tracks?.['checkout-flow']).toEqual({ gates: [{ name: 'test', run: 'bun test' }], phases: { build: ['test'], review: [], merge: ['test'] } });
    expect(setup?.draft?.gates).toEqual(STORED_PIPELINE.gates);
    expect(setup?.trackBaseContentHashes).toEqual({ 'checkout-flow': PipelineUtil.trackContentHashOf(STORED_PIPELINE, 'checkout-flow') });
    expect(setup?.edits.map((edit) => edit.field)).toEqual(['track:checkout-flow/gate:smoke']);
  });

  test('seeds a proto-track with no stored set from the board\'s gates', () => {
    const { board, setupId } = openUpdate();
    const addTypes: SummarisedDraftEdit = {
      edit:    { target: 'within-track', epicKey: 'search-page', edit: { target: 'gate', name: 'types', value: { name: 'types', run: 'bun run typecheck' } } },
      summary: 'Check the types.',
    };

    board.editDraft(setupId, { by: 'user', revision: 0, edits: [addTypes] }, AT);

    const seededGates = [...STORED_PIPELINE.gates, { name: 'types', run: 'bun run typecheck' }];
    expect(board.pipelineSetup()?.draft?.tracks?.['search-page']).toEqual({ gates: seededGates, phases: STORED_PIPELINE.phases });
  });

  test('is refused inside a normal track, and an entity is refused beside a proto-track', () => {
    const { board, setupId } = openUpdate();
    const addEntity: SummarisedDraftEdit = { edit: { target: 'entity', entityKey: 'shop', value: { kind: 'root', home: ['/'] } }, summary: 'Split into entities.' };

    expect(refusalDetailOf(() => board.editDraft(setupId, { by: 'user', revision: 0, edits: [removeSmokeOn('basket')] }, AT)))
      .toEqual({ reason: 'track-level-of-a-normal-track', epicKey: 'basket' });
    expect(refusalDetailOf(() => board.editDraft(setupId, { by: 'user', revision: 0, edits: [addEntity] }, AT)))
      .toEqual({ reason: 'entities-beside-proto-tracks', epicKeys: ['checkout-flow', 'search-page'] });
  });

  test('is undone to the stored set\'s value, the gate back in its phases', () => {
    const { board, setupId } = openUpdate();
    const { setup } = board.editDraft(setupId, { by: 'user', revision: 0, edits: [removeSmokeOn('checkout-flow')] }, AT);

    board.undoDraftEdit(setupId, setup.edits[0]?.editId ?? '', AT);

    expect(board.pipelineSetup()?.draft?.tracks?.['checkout-flow']).toEqual(CHECKOUT_SET);
  });

  test('is forgotten by a discard, so Apply checks no track the draft no longer edits', () => {
    const { board, setupId } = openUpdate();
    board.editDraft(setupId, { by: 'user', revision: 0, edits: [removeSmokeOn('checkout-flow')] }, AT);

    board.discardDraft(setupId, AT);

    expect(board.pipelineSetup()?.trackBaseContentHashes).toBeUndefined();
    expect(board.pipelineSetup()?.draft?.tracks).toEqual(STORED_PIPELINE.tracks);
  });
});

describe('the pipeline agent\'s proposal', () => {
  const verifyOnTheBoard: SummarisedDraftEdit = { edit: { target: 'gate', name: 'verify', value: null }, summary: 'No verify gate.' };

  function agentProposal(edits: readonly SummarisedDraftEdit[]): { by: 'agent'; revision: null; edits: readonly SummarisedDraftEdit[] } {
    return { by: 'agent', revision: null, edits };
  }

  test('at a track level edits that track\'s fields only', () => {
    const { board, setupId } = openUpdate();
    board.openSetupAtLevel(setupId, { kind: 'track', epicKey: 'checkout-flow' });

    board.editDraft(setupId, agentProposal([removeSmokeOn('checkout-flow')]), AT);

    expect(board.pipelineSetup()?.edits.map((edit) => edit.field)).toEqual(['track:checkout-flow/gate:smoke']);
    expect(refusalDetailOf(() => board.editDraft(setupId, agentProposal([removeSmokeOn('search-page')]), AT))).toEqual({
      reason: 'agent-draft-edit-outside-its-level', setupId, field: 'track:search-page/gate:smoke', openedAtTrack: 'checkout-flow'
    });
    expect(refusalDetailOf(() => board.draftAfterEdits(setupId, agentProposal([verifyOnTheBoard])))).toEqual({
      reason: 'agent-draft-edit-outside-its-level', setupId, field: 'gate:verify', openedAtTrack: 'checkout-flow'
    });
  });

  test('at the board level edits no track\'s field, and leaves the draft as it was', () => {
    const { board, setupId } = openUpdate();

    expect(refusalDetailOf(() => board.editDraft(setupId, agentProposal([verifyOnTheBoard, removeSmokeOn('checkout-flow')]), AT))).toEqual({
      reason: 'agent-draft-edit-outside-its-level', setupId, field: 'track:checkout-flow/gate:smoke', openedAtTrack: null
    });
    expect(board.pipelineSetup()?.edits).toEqual([]);
    expect(board.pipelineSetup()?.trackBaseContentHashes).toBeUndefined();
  });
});

describe('a gate profile at a track level', () => {
  test('reads the track\'s stored set, and the draft\'s once the draft edited it', () => {
    const { board, setupId } = openUpdate();
    const level = { kind: 'track', epicKey: 'checkout-flow' } as const;

    expect(board.gateToProfileOf(null, level, 'smoke').gate).toEqual({ name: 'smoke', run: 'bun run smoke' });
    board.editDraft(setupId, { by: 'user', revision: 0, edits: [removeSmokeOn('checkout-flow')] }, AT);
    expect(refusalDetailOf(() => board.gateToProfileOf(setupId, level, 'smoke'))).toMatchObject({ reason: 'unknown-gate', gateName: 'smoke' });
  });
});

describe('a ticket\'s gates', () => {
  test('are its proto-track\'s set, and the board\'s for a ticket of a normal track or of no ticket', () => {
    const { board } = openUpdate();

    expect(board.lineGatePipelineOf('001')?.gates).toEqual(CHECKOUT_SET.gates);
    expect(board.lineGatePipelineOf('002')?.gates).toEqual(STORED_PIPELINE.gates);
    expect(board.gateRunStampOf('merge', '001')).toEqual(PipelineUtil.gateRunStampOf(PipelineUtil.trackPipelineOf(STORED_PIPELINE, 'checkout-flow'), 'merge'));
    expect(board.gateRunStampOf('merge', null)).toEqual(PipelineUtil.gateRunStampOf(STORED_PIPELINE, 'merge'));
  });
});
