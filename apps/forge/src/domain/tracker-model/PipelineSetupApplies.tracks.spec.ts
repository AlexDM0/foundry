/**
 * Apply over proto-tracks: the applied pipeline takes the draft's set only for a track the draft edited and keeps every other stored set,
 * but none beside entities. Stage 1 refuses an edited track whose stored set moved, an edited track that runs the board's gates now, a
 * track landing a ticket, and a draft that adds entities beside a proto-track.
 */
import { describe, expect, test } from 'bun:test';

import {
  boardFixture,
  epicFixture,
  refusalDetailOf,
  ticketFixture
} from '../../testing/BoardFixtures.ts';
import { EXAMPLE_PIPELINE_AGENT }            from '../../testing/ExamplePipelineAgent.ts';
import type { Epic }                         from './@types/Epic.ts';
import type { Pipeline, PipelineTrackGates } from './@types/Pipeline.ts';
import type {
  ApplyRequesting,
  MainConstitution,
  PipelineSetup,
  PipelineSetupOpening,
  SummarisedDraftEdit
} from './@types/PipelineSetup.ts';
import type { TrackKind } from './@types/Track.ts';
import type { Board }     from './Board.ts';
import { jobFixture }     from './testing/LifecycleFixtures.ts';
import { PipelineUtil }   from './utils/PipelineUtil.ts';

const AT = '2026-11-28T10:00:00+01:00';

const MAIN_CONSTITUTION: MainConstitution = { path: 'CONSTITUTION.md', markdown: '# Example Agency\n', blob: 'c'.repeat(40) };

const UPDATE: PipelineSetupOpening = {
  mode:                       'update',
  billing:                    { mode: 'subscription' },
  agent:                      EXAMPLE_PIPELINE_AGENT,
  replacesUnreadablePipeline: false,
  mainConstitution:           MAIN_CONSTITUTION,
  storedAnnotations:          [],
};

const REQUESTING: Omit<ApplyRequesting, 'draftRevision'> = { resumesBoard: false, mainConstitution: MAIN_CONSTITUTION };

const CHECKOUT_SET: PipelineTrackGates = {
  gates:  [{ name: 'test', run: 'bun test' }],
  phases: { build: ['test'], review: ['test'], merge: ['test'] },
};

const SEARCH_SET: PipelineTrackGates = {
  gates:  [{ name: 'lint', run: 'bun run lint' }],
  phases: { build: ['lint'], review: [], merge: ['lint'] },
};

const STORED_PIPELINE: Pipeline = {
  version:      5,
  prepare:      [],
  gates:        [{ name: 'test', run: 'bun test' }],
  phases:       { build: ['test'], review: ['test'], merge: ['test'] },
  constitution: { path: 'CONSTITUTION.md' },
  tracks:       { 'checkout-flow': CHECKOUT_SET, 'search-page': SEARCH_SET },
};

const TYPES_ON_CHECKOUT: SummarisedDraftEdit = {
  edit:    { target: 'within-track', epicKey: 'checkout-flow', edit: { target: 'gate', name: 'types', value: { name: 'types', run: 'bun run typecheck' } } },
  summary: 'Check the types on the checkout track.',
};

const TYPES_FIRST_ON_CHECKOUT: SummarisedDraftEdit = {
  edit:    { target: 'within-track', epicKey: 'checkout-flow', edit: { target: 'phase-order', phase: 'build', names: ['types', 'test'] } },
  summary: 'Check the types first.',
};

function trackEpic(key: string, kind: TrackKind): Epic {
  return epicFixture({ key, title: `Example ${key}`, track: { kind } });
}

const PROTO_EPICS: readonly Epic[] = [trackEpic('checkout-flow', 'proto'), trackEpic('search-page', 'proto')];

interface TrackWorld {
  board:   Board;
  setupId: string;
  setup:   PipelineSetup;
}

/** An update that edited the checkout track's set, and the record as the hold stored it, to read again under another stored state. */
function updateThatEditedTheCheckoutTrack(): TrackWorld {
  const { board } = boardFixture({ pipeline: STORED_PIPELINE, epics: PROTO_EPICS.map((epic) => structuredClone(epic)) });
  const { setupId } = board.openSetup(UPDATE, AT).setup;
  board.editDraft(setupId, { by: 'user', revision: 0, edits: [TYPES_ON_CHECKOUT, TYPES_FIRST_ON_CHECKOUT] }, AT);
  const setup = board.pipelineSetup();
  if (setup === null) throw new Error('no setup is open');
  return { board, setupId, setup: structuredClone(setup) as PipelineSetup };
}

/** The same record, read by a board whose stored state changed since the draft first edited the track. */
function boardOverTheRecord(
  setup: PipelineSetup, contents: { pipeline: Pipeline; epics: readonly Epic[]; ticketStatus?: 'reviewed' | 'delivered' }
): ReturnType<typeof boardFixture> {
  return boardFixture({
    pipeline:      contents.pipeline,
    epics:         contents.epics.map((epic) => structuredClone(epic)),
    pipelineSetup: { verdict: 'readable', setup: structuredClone(setup) },
    tickets:       [ticketFixture({ id: '001', status: contents.ticketStatus ?? 'reviewed', epics: ['checkout-flow'] })],
  });
}

describe('the applied pipeline', () => {
  test('takes the draft\'s set for the edited track and keeps the stored set of every other', () => {
    const { board, setupId, setup } = updateThatEditedTheCheckoutTrack();

    expect(board.requestApply(setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT).outcome).toBe('applied');

    expect(board.pipeline()?.tracks).toEqual({
      'checkout-flow': {
        gates:  [...CHECKOUT_SET.gates, { name: 'types', run: 'bun run typecheck' }],
        phases: { build: ['types', 'test'], review: ['test'], merge: ['test'] },
      },
      'search-page': SEARCH_SET,
    });
  });

  test('drops a stale stored set beside the entities a draft adds, so the stored pipeline stays readable', () => {
    const { setup } = updateThatEditedTheCheckoutTrack();
    const withEntities: PipelineSetup = {
      ...setup,
      trackBaseContentHashes: {},
      draft:                  {
        ...PipelineUtil.minimalPipelineOf(),
        entities: {
          shop: {
            kind: 'root', home: ['/'], prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
          }
        },
      },
    };
    const plainEpics = [epicFixture({ key: 'checkout-flow', title: 'Example checkout' }), epicFixture({ key: 'search-page', title: 'Example search' })];
    const { board } = boardOverTheRecord(withEntities, { pipeline: STORED_PIPELINE, epics: plainEpics, ticketStatus: 'delivered' });

    expect(board.requestApply(setup.setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT).outcome).toBe('applied');
    expect(board.pipeline()?.entities).toBeDefined();
    expect(board.pipeline()?.tracks).toBeUndefined();
  });

  test('names the track\'s fields in the Apply\'s log record', () => {
    const { board, setupId, setup } = updateThatEditedTheCheckoutTrack();
    const { logged } = board.requestApply(setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT);

    expect(logged.find((record) => record.kind === 'pipeline-applied')?.fields).toMatchObject({
      changedFields: ['track:checkout-flow/phase-order:build'],
      newFields:     ['track:checkout-flow/gate:types'],
      removedFields: [],
    });
  });

  test('keeps a set another track\'s kind switch stored while the draft was open, so that switch leaves Apply free', () => {
    const { setup } = updateThatEditedTheCheckoutTrack();
    const switchedSearch: Pipeline = { ...STORED_PIPELINE, tracks: { 'checkout-flow': CHECKOUT_SET } };
    const { board } = boardOverTheRecord(setup, { pipeline: switchedSearch, epics: [trackEpic('checkout-flow', 'proto'), trackEpic('search-page', 'normal')] });

    expect(board.requestApply(setup.setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT).outcome).toBe('applied');

    expect(Object.keys(board.pipeline()?.tracks ?? {})).toEqual(['checkout-flow']);
  });
});

describe('stage 1 refuses', () => {
  test('`track-gates-moved` when the edited track\'s stored set changed since the draft first edited it', () => {
    const { setup } = updateThatEditedTheCheckoutTrack();
    const movedCheckout: Pipeline = { ...STORED_PIPELINE, tracks: { ...STORED_PIPELINE.tracks, 'checkout-flow': SEARCH_SET } };
    const { board } = boardOverTheRecord(setup, { pipeline: movedCheckout, epics: PROTO_EPICS });

    expect(refusalDetailOf(() => board.requestApply(setup.setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT)))
      .toEqual({ reason: 'track-gates-moved', epicKey: 'checkout-flow' });
  });

  test('`track-edits-of-a-normal-track` when an edited track runs the board\'s gates now', () => {
    const { setup } = updateThatEditedTheCheckoutTrack();
    const normalCheckout: Pipeline = { ...STORED_PIPELINE, tracks: { 'search-page': SEARCH_SET } };
    const { board } = boardOverTheRecord(setup, { pipeline: normalCheckout, epics: [trackEpic('checkout-flow', 'normal'), trackEpic('search-page', 'proto')] });

    expect(refusalDetailOf(() => board.requestApply(setup.setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT)))
      .toEqual({ reason: 'track-edits-of-a-normal-track', epicKeys: ['checkout-flow'] });
  });

  test('`track-is-landing` while the edited track\'s Airlock lands a ticket, and lets the Apply through once it landed', () => {
    const { setup } = updateThatEditedTheCheckoutTrack();
    const { board, progress } = boardOverTheRecord(setup, { pipeline: STORED_PIPELINE, epics: PROTO_EPICS });
    progress.jobs = [jobFixture({
      id:        'J7',
      kind:      'merge',
      role:      null,
      ticketIds: ['001'],
      target:    'track-checkout-flow',
      state:     'merging',
      airlock:   {
        target: 'track-checkout-flow', targetTip: 'a'.repeat(40), branchTip: 'b'.repeat(40), phase: 'landing'
      },
    })];

    expect(refusalDetailOf(() => board.requestApply(setup.setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT)))
      .toEqual({ reason: 'track-is-landing', epicKey: 'checkout-flow', ticketId: '001' });

    progress.jobs = [];
    expect(board.requestApply(setup.setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT).outcome).toBe('applied');
  });

  test('`entities-beside-proto-tracks` for a draft that holds entities while a track runs or will run its own set', () => {
    const { setup } = updateThatEditedTheCheckoutTrack();
    const withEntities: PipelineSetup = {
      ...setup,
      trackBaseContentHashes: {},
      draft:                  {
        ...PipelineUtil.minimalPipelineOf(),
        entities: {
          shop: {
            kind: 'root', home: ['/'], prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
          }
        },
      },
    };
    const pendingProto = epicFixture({ key: 'search-page', title: 'Example search', track: { kind: 'normal', pendingKindSwitch: { kind: 'proto', afterTicketId: '001' } } });
    const checkoutOnly: Pipeline = { ...STORED_PIPELINE, tracks: { 'checkout-flow': CHECKOUT_SET } };
    const epics = [trackEpic('checkout-flow', 'proto'), pendingProto];
    const { board } = boardOverTheRecord(withEntities, { pipeline: checkoutOnly, epics, ticketStatus: 'delivered' });

    expect(refusalDetailOf(() => board.requestApply(setup.setupId, { ...REQUESTING, draftRevision: setup.draftRevision }, AT)))
      .toEqual({ reason: 'entities-beside-proto-tracks', epicKeys: ['checkout-flow', 'search-page'] });
  });
});

describe('the track refusal stage 2 stores on its request', () => {
  test('is the refusal stage 1 gives, and none once nothing refuses', () => {
    const { setup } = updateThatEditedTheCheckoutTrack();
    const movedCheckout: Pipeline = { ...STORED_PIPELINE, tracks: { ...STORED_PIPELINE.tracks, 'checkout-flow': SEARCH_SET } };

    expect(boardOverTheRecord(setup, { pipeline: movedCheckout, epics: PROTO_EPICS }).board.trackChangeRefusalOf(setup.setupId)).toBe('track-gates-moved');
    expect(boardOverTheRecord(setup, { pipeline: STORED_PIPELINE, epics: PROTO_EPICS }).board.trackChangeRefusalOf(setup.setupId)).toBeNull();
  });
});
