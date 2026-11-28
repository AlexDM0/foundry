/**
 * A track's kind and its gate set: an immediate switch copies the board's set into a proto-track or drops it, and is refused while the
 * track is landing; a waiting switch fires only inside the landing hold of its ticket, and a switch to proto beside entities clears instead.
 * Each ticket's stamp and green are judged against the set its line runs, so a green of another set is stale.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardFixture } from '../../testing/BoardFixtures.ts';
import {
  boardFixture,
  entityPipelineFixture,
  epicFixture,
  refusalDetailOf,
  taskFixture,
  ticketFixture
}                       from '../../testing/BoardFixtures.ts';
import type { Pipeline }           from './@types/Pipeline.ts';
import type { BoardRefusalDetail } from './BoardRefusal.ts';
import { PipelineUtil }            from './utils/PipelineUtil.ts';

const CHANGED_AT = '2026-10-02T09:00:00+02:00';
const TRACK      = 'example-shop';
const GREEN_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

function pipelineWithAGate(): Pipeline {
  return { ...PipelineUtil.minimalPipelineOf(), gates: [{ name: 'verify', run: 'bun run verify' }], phases: { build: ['verify'], review: ['verify'], merge: ['verify'] } };
}

function trackFixture(pipeline: Pipeline | null = pipelineWithAGate()): BoardFixture {
  return boardFixture({
    ...(pipeline === null ? {} : { pipeline }),
    epics:   [epicFixture({ key: TRACK, title: 'Example shop', track: { kind: 'normal' } })],
    tasks:   [taskFixture({ id: 1, ticket: '001', status: 'in-review' }), taskFixture({ id: 2, ticket: '002', status: 'in-review' })],
    tickets: [
      ticketFixture({
        id: '001', status: 'in-review', epics: [TRACK], task: 1
      }),
      ticketFixture({
        id: '002', status: 'in-review', epics: [TRACK], task: 2
      }),
      ticketFixture({ id: '003', status: 'committed' }),
    ],
  });
}

describe('an immediate kind switch', () => {
  test('to proto copies the board\'s gates into the track\'s set, and back to normal drops it', () => {
    const { board, records } = trackFixture();
    board.setTrackKind(TRACK, 'proto', null, CHANGED_AT);
    expect(board.pipeline()?.tracks?.[TRACK]).toEqual({ gates: [{ name: 'verify', run: 'bun run verify' }], phases: { build: ['verify'], review: ['verify'], merge: ['verify'] } });
    expect(board.protoTrackKeyOf('001')).toBe(TRACK);
    expect(board.protoTrackKeyOf('003')).toBeNull();

    board.setTrackKind(TRACK, 'normal', null, CHANGED_AT);
    expect(board.pipeline()?.tracks).toBeUndefined();
    expect(records.map((record) => [record.kind, record.kind === 'track-kind-set' ? record.fields.trackKind : null])).toEqual([
      ['track-kind-set', 'proto'], ['track-kind-set', 'normal'],
    ]);
  });

  test('is refused for the kind it has, beside entities and without a pipeline', () => {
    expect(refusalDetailOf(() => trackFixture().board.setTrackKind(TRACK, 'normal', null, CHANGED_AT)))
      .toEqual({ reason: 'track-already-of-that-kind', epicKey: TRACK, trackKind: 'normal' });
    expect(refusalDetailOf(() => trackFixture(entityPipelineFixture()).board.setTrackKind(TRACK, 'proto', null, CHANGED_AT)))
      .toEqual({ reason: 'proto-track-beside-entities', epicKey: TRACK });
    expect(refusalDetailOf(() => trackFixture(null).board.setTrackKind(TRACK, 'proto', null, CHANGED_AT))).toEqual({ reason: 'proto-track-without-a-pipeline', epicKey: TRACK });
  });

  test('is refused while the track is landing a ticket, and so is the offer read for the page', () => {
    const { board } = trackFixture();
    const launched = board.launchJob({
      kind: 'merge', role: null, ticketIds: ['001'], parentJobId: null, attempt: 1, target: `track-${TRACK}`
    }, CHANGED_AT);
    board.setJobSlot(launched.job.id, {
      target: `track-${TRACK}`, targetTip: 'a'.repeat(40), branchTip: 'b'.repeat(40), phase: 'landing'
    });

    const refusal: BoardRefusalDetail = { reason: 'track-is-landing', epicKey: TRACK, ticketId: '001' };
    expect(refusalDetailOf(() => board.setTrackKind(TRACK, 'proto', null, CHANGED_AT))).toEqual(refusal);
    expect(board.trackCommandRefusalOf(TRACK, 'track-kind-set')).toEqual(refusal);
    board.setTrackKind(TRACK, 'proto', '002', CHANGED_AT);
    expect(board.trackFactsOf(TRACK)?.pendingKindSwitch).toEqual({ kind: 'proto', afterTicketId: '002' });
  });
});

describe('a waiting kind switch', () => {
  test('names an unsettled ticket of the track, and a later one replaces it', () => {
    const { board } = trackFixture();
    expect(refusalDetailOf(() => board.setTrackKind(TRACK, 'proto', '003', CHANGED_AT)))
      .toEqual({ reason: 'switch-after-a-ticket-off-the-track', epicKey: TRACK, ticketId: '003' });
    board.setTrackKind(TRACK, 'proto', '001', CHANGED_AT);
    board.setTrackKind(TRACK, 'proto', '002', CHANGED_AT);
    expect(board.trackFactsOf(TRACK)?.pendingKindSwitch).toEqual({ kind: 'proto', afterTicketId: '002' });
    board.landTicketOnTrack('001', CHANGED_AT);
    expect(refusalDetailOf(() => board.setTrackKind(TRACK, 'proto', '001', CHANGED_AT))).toEqual({
      reason: 'switch-after-a-settled-ticket', epicKey: TRACK, ticketId: '001', status: 'reviewed',
    });
  });

  test('fires inside the landing hold of its ticket, after that ticket\'s green was judged, and logs the ticket', () => {
    const { board, records } = trackFixture();
    board.setTrackKind(TRACK, 'proto', '001', CHANGED_AT);
    board.landTicketOnTrack('002', CHANGED_AT);
    expect(board.trackFactsOf(TRACK)?.kind).toBe('normal');

    records.length = 0;
    board.landTicketOnTrack('001', CHANGED_AT);
    expect(board.trackFactsOf(TRACK)).toMatchObject({ kind: 'proto', pendingKindSwitch: null });
    expect(board.pipeline()?.tracks?.[TRACK]).toBeDefined();
    expect(records.map((record) => record.kind)).toEqual(['ticket-approved', 'track-kind-set']);
    expect(records.at(-1)).toMatchObject({ fields: { trackKind: 'proto', afterTicketId: '001' } });
  });

  test('to proto on a pipeline that has entities by its landing is cleared instead, and the ticket lands', () => {
    const fixture = trackFixture();
    fixture.board.setTrackKind(TRACK, 'proto', '001', CHANGED_AT);
    const stored = fixture.board.pipeline();
    if (stored !== null) Object.assign(stored, { entities: entityPipelineFixture().entities });
    fixture.records.length = 0;
    fixture.board.landTicketOnTrack('001', CHANGED_AT);

    expect(fixture.tickets[0]?.frontmatter.status).toBe('reviewed');
    expect(fixture.board.trackFactsOf(TRACK)).toMatchObject({ kind: 'normal', pendingKindSwitch: null });
    expect(fixture.records.at(-1)).toMatchObject({ kind: 'track-kind-pending-cleared', fields: { cause: 'proto-track-beside-entities' } });
  });

  test('is cancelled by User, and a cancel with none waiting is refused', () => {
    const { board, records } = trackFixture();
    expect(refusalDetailOf(() => board.cancelPendingTrackKindSwitch(TRACK, CHANGED_AT))).toEqual({ reason: 'no-pending-track-kind-switch', epicKey: TRACK });
    board.setTrackKind(TRACK, 'proto', '001', CHANGED_AT);
    board.cancelPendingTrackKindSwitch(TRACK, CHANGED_AT);
    expect(board.trackFactsOf(TRACK)?.pendingKindSwitch).toBeNull();
    expect(records.at(-1)).toMatchObject({ kind: 'track-kind-pending-cleared', fields: { cause: 'user' } });
  });
});

describe('the gate set a ticket is judged by', () => {
  test('the stamp and the green follow the ticket\'s line: a proto-track\'s own set, the board\'s for any other ticket', () => {
    const { board } = trackFixture();
    board.setTrackKind(TRACK, 'proto', null, CHANGED_AT);
    const boardStamp = board.gateRunStampOf('review', null);
    expect(board.gateRunStampOf('review', '001')).toEqual(boardStamp);

    board.recordPipelineJudgedBy('001', GREEN_TREE, board.gateRunStampOf('review', '001'), CHANGED_AT);
    expect(board.greenIsCurrent('001', GREEN_TREE, 'review')).toBe(true);
    expect(board.trackFactsOf(TRACK)?.ticketGateSets).toEqual([{ ticketId: '001', gateSet: 'current' }, { ticketId: '002', gateSet: 'none-yet' }]);

    const trackGates = board.pipeline()?.tracks?.[TRACK];
    if (trackGates !== undefined) trackGates.phases.review = [];
    expect(board.gateRunStampOf('review', '001')).not.toEqual(boardStamp);
    expect(board.gateRunStampOf('review', '003')).toEqual(boardStamp);
    expect(board.greenIsCurrent('001', GREEN_TREE, 'review')).toBe(false);
    expect(board.trackFactsOf(TRACK)?.ticketGateSets[0]).toEqual({ ticketId: '001', gateSet: 'an-earlier-set' });
  });

  test('the line\'s pipeline holds the proto-track\'s gates and phases and the board\'s everything else', () => {
    const { board } = trackFixture();
    board.setTrackKind(TRACK, 'proto', null, CHANGED_AT);
    const trackGates = board.pipeline()?.tracks?.[TRACK];
    if (trackGates !== undefined) trackGates.gates = [{ name: 'track-check', run: 'bun run check' }];
    expect(board.lineGatePipelineOf('001')?.gates).toEqual([{ name: 'track-check', run: 'bun run check' }]);
    expect(board.lineGatePipelineOf('003')?.gates).toEqual([{ name: 'verify', run: 'bun run verify' }]);
    expect(board.ticketPipelineOf('001')?.gates).toEqual([{ name: 'track-check', run: 'bun run check' }]);
  });
});
