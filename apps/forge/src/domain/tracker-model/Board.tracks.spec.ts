/**
 * Which line a ticket is on and how it changes: filings, epic lists and `ticket track` keep a ticket on one track at most, its line fixed
 * once a build launched for it; a proposal is realised at the move to committed, sweeping its siblings along; a frozen track refuses
 * filing, readying onto it, by-hand moves of its tickets and an Airlock claim; and dependencies settle by the line of each side.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardFixture } from '../../testing/BoardFixtures.ts';
import {
  boardFixture,
  epicFixture,
  refusalDetailOf,
  taskFixture,
  ticketFixture
}                                  from '../../testing/BoardFixtures.ts';
import { appliedPipelineShapeOf }  from '../../testing/PipelineRecordsOfPipeline.ts';
import type { LogRecord }          from './@types/LogRecord.ts';
import type { TrackProposal }      from './@types/Track.ts';
import type { BoardRefusalDetail } from './BoardRefusal.ts';
import { TicketLineUtil }          from './utils/TicketLineUtil.ts';

const CHANGED_AT = '2026-09-28T15:00:00+02:00';
const TRACK      = 'example-shop';
const OTHER      = 'example-search';

const PROPOSAL: TrackProposal = {
  epicKey: 'example-basket', title: 'Example basket', kind: 'normal', reason: 'The basket lands at once'
};

function trackEpics(): ReturnType<typeof epicFixture>[] {
  return [
    epicFixture({ key: TRACK, title: 'Example shop', track: { kind: 'normal' } }),
    epicFixture({
      key: OTHER, title: 'Example search', slot: 2, track: { kind: 'normal' }
    }),
    epicFixture({ key: 'example-plain', title: 'Example plain', slot: 3 }),
  ];
}

function expectRefusedWithNothingChanged(fixture: BoardFixture, change: () => unknown, detail: BoardRefusalDetail): void {
  const ticketsBefore = structuredClone(fixture.tickets);
  expect(refusalDetailOf(change)).toEqual(detail);
  expect(fixture.tickets).toEqual(ticketsBefore);
  expect(fixture.records).toEqual([]);
}

function kindsOf(records: readonly LogRecord[]): string[] {
  return records.map((record) => record.kind);
}

function freezeTrack(fixture: BoardFixture): void {
  fixture.board.fileTrackMergeTicket(TRACK, 'merge-to-main', ticketFixture({ id: '009', title: 'Merge track-example-shop into main', status: 'draft' }), CHANGED_AT);
  fixture.records.length = 0;
}

describe('filing a ticket on a line', () => {
  test('a requested track goes first in the epics, and the ticket is on it', () => {
    const fixture = boardFixture({ epics: trackEpics() });
    fixture.board.fileTicket(ticketFixture({ id: '001', status: 'draft', epics: ['example-plain'] }), CHANGED_AT, TRACK);
    expect(fixture.board.ticketByReference('001')?.frontmatter.epics).toEqual([TRACK, 'example-plain']);
    expect(fixture.board.trackOfTicket('001')).toBe(TRACK);
  });

  test('a requested track that is a plain epic is refused not-a-track', () => {
    const fixture = boardFixture({ epics: trackEpics() });
    const change = (): unknown => fixture.board.fileTicket(ticketFixture({ id: '001', status: 'draft' }), CHANGED_AT, 'example-plain');
    expectRefusedWithNothingChanged(fixture, change, { reason: 'not-a-track', epicKey: 'example-plain' });
  });

  test('two track epics are refused ticket-on-two-tracks', () => {
    const fixture = boardFixture({ epics: trackEpics() });
    const change = (): unknown => fixture.board.fileTicket(ticketFixture({ id: '001', status: 'draft', epics: [TRACK, OTHER] }), CHANGED_AT);
    expectRefusedWithNothingChanged(fixture, change, { reason: 'ticket-on-two-tracks', ticketId: '001', epicKeys: [TRACK, OTHER] });
  });

  test('a proposal of a malformed key, of an existing track and beside a track epic is refused', () => {
    const fixture = boardFixture({ epics: trackEpics() });
    const filingWith = (proposal: TrackProposal, epics: string[] = []): (() => unknown) => () => fixture.board.fileTicket(
      ticketFixture({
        id: '001', status: 'draft', trackProposal: proposal, ...(epics.length === 0 ? {} : { epics })
      }), CHANGED_AT
    );
    expect(refusalDetailOf(filingWith({ ...PROPOSAL, epicKey: 'Not A Key' }))).toEqual({ reason: 'malformed-epic-key', epicKey: 'Not A Key' });
    expect(refusalDetailOf(filingWith({ ...PROPOSAL, epicKey: TRACK }))).toEqual({ reason: 'track-proposal-names-a-track', ticketId: '001', epicKey: TRACK });
    expect(refusalDetailOf(filingWith(PROPOSAL, [OTHER]))).toEqual({ reason: 'ticket-on-two-tracks', ticketId: '001', epicKeys: [OTHER, PROPOSAL.epicKey] });
  });

  test('a proposal of a former track is refused with the time it merged', () => {
    const fixture = boardFixture({ epics: [epicFixture({ key: PROPOSAL.epicKey, mergedToMainAt: CHANGED_AT })] });
    expect(refusalDetailOf(() => fixture.board.fileTicket(ticketFixture({ id: '001', status: 'draft', trackProposal: PROPOSAL }), CHANGED_AT)))
      .toEqual({ reason: 'track-proposal-of-a-former-track', epicKey: PROPOSAL.epicKey, mergedToMainAt: CHANGED_AT });
  });
});

describe('changing a ticket\'s epics', () => {
  test('adding a second track epic is refused ticket-on-two-tracks', () => {
    const fixture = boardFixture({ epics: trackEpics(), tickets: [ticketFixture({ id: '001', status: 'draft', epics: [TRACK] })] });
    const change = (): unknown => fixture.board.addTicketEpics('001', [OTHER], CHANGED_AT);
    expectRefusedWithNothingChanged(fixture, change, { reason: 'ticket-on-two-tracks', ticketId: '001', epicKeys: [TRACK, OTHER] });
  });

  test('the track of a started ticket stays, though a plain epic may still be added', () => {
    const fixture = boardFixture({ epics: trackEpics(), tickets: [ticketFixture({ id: '001', status: 'in-progress', epics: [TRACK] })] });
    const change = (): unknown => fixture.board.removeTicketEpics('001', [TRACK], CHANGED_AT);
    expectRefusedWithNothingChanged(fixture, change, { reason: 'track-of-a-started-ticket', ticketId: '001', status: 'in-progress' });
    fixture.board.addTicketEpics('001', ['example-plain'], CHANGED_AT);
    expect(fixture.board.ticketByReference('001')?.frontmatter.epics).toEqual([TRACK, 'example-plain']);
  });

  test('a track-merge ticket\'s line is fixed', () => {
    const fixture = boardFixture({
      epics:   trackEpics(),
      tickets: [ticketFixture({
        id: '001', status: 'committed', epics: [TRACK], trackMerge: 'bring-main-in'
      })]
    });
    expectRefusedWithNothingChanged(fixture, () => fixture.board.setTicketEpics('001', [OTHER], CHANGED_AT), { reason: 'track-merge-ticket-line-fixed', ticketId: '001', });
  });

  test('a track epic is never removed', () => {
    const fixture = boardFixture({ epics: trackEpics() });
    expectRefusedWithNothingChanged(fixture, () => fixture.board.removeEpic(TRACK, CHANGED_AT), { reason: 'epic-is-a-track', epicKey: TRACK });
  });
});

describe('ticket track', () => {
  test('puts tickets no agent has picked up on a track, first in their epics, and back on the main line', () => {
    const fixture = boardFixture({
      epics:   trackEpics(),
      tickets: [ticketFixture({ id: '001', status: 'draft', epics: ['example-plain'] }), ticketFixture({ id: '002', status: 'committed', epics: [OTHER] })],
    });
    fixture.board.setTicketLine(['001', '002'], { kind: 'track', epicKey: TRACK }, CHANGED_AT);
    expect(fixture.tickets.map((ticket) => ticket.frontmatter.epics)).toEqual([[TRACK, 'example-plain'], [TRACK]]);

    fixture.board.setTicketLine(['001', '002'], { kind: 'main-line' }, CHANGED_AT);
    expect(fixture.tickets.map((ticket) => ticket.frontmatter.epics)).toEqual([['example-plain'], undefined]);
    expect(fixture.board.ticketLineOf('002')).toEqual({ kind: 'main-line' });
  });

  test('a new track stores the proposal and takes the ticket off its track; a started ticket is refused', () => {
    const fixture = boardFixture({
      epics:   trackEpics(),
      tickets: [ticketFixture({ id: '001', status: 'draft', epics: [TRACK] }), ticketFixture({ id: '002', status: 'in-review', epics: [TRACK] })],
    });
    const change = (): unknown => fixture.board.setTicketLine(['001', '002'], { kind: 'new-track', proposal: PROPOSAL }, CHANGED_AT);
    expectRefusedWithNothingChanged(fixture, change, { reason: 'track-of-a-started-ticket', ticketId: '002', status: 'in-review' });
    fixture.board.setTicketLine(['001'], { kind: 'new-track', proposal: PROPOSAL }, CHANGED_AT);
    expect(fixture.tickets[0]?.frontmatter.trackProposal).toEqual(PROPOSAL);
    expect(fixture.tickets[0]?.frontmatter.epics).toBeUndefined();
    expect(kindsOf(fixture.records)).toEqual(['ticket-epics-set', 'ticket-track-proposal-set']);
  });

  test('a committed ticket a build was launched for keeps its line while the build launches and after its job ended', () => {
    const fixture = boardFixture({ epics: trackEpics(), tickets: [ticketFixture({ id: '001', status: 'committed', epics: [TRACK] })] });
    fixture.board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: `track-${TRACK}`,
    }, CHANGED_AT);
    fixture.records.length = 0;
    const refusal = { reason: 'track-of-a-started-ticket', ticketId: '001', status: 'committed' } as const;
    const toTheMainLine = (): unknown => fixture.board.setTicketLine(['001'], { kind: 'main-line' }, CHANGED_AT);
    expectRefusedWithNothingChanged(fixture, toTheMainLine, refusal);
    expectRefusedWithNothingChanged(fixture, () => fixture.board.removeTicketEpics('001', [TRACK], CHANGED_AT), refusal);

    fixture.progress.jobs = [];
    expectRefusedWithNothingChanged(fixture, toTheMainLine, refusal);
  });

  test('a waiting kind switch named after a ticket that leaves the track is cleared', () => {
    const fixture = boardFixture({ epics: trackEpics(), tickets: [ticketFixture({ id: '001', status: 'committed', epics: [TRACK] })] });
    fixture.board.setNoGates(CHANGED_AT);
    fixture.board.setTrackKind(TRACK, 'proto', '001', CHANGED_AT);
    fixture.records.length = 0;
    fixture.board.setTicketLine(['001'], { kind: 'main-line' }, CHANGED_AT);
    expect(fixture.board.trackFactsOf(TRACK)?.pendingKindSwitch).toBeNull();
    expect(fixture.records.at(-1)).toMatchObject({ kind: 'track-kind-pending-cleared', epicKey: TRACK, fields: { cause: 'ticket-left-the-track' } });
  });
});

describe('a proposal realised at the move to committed', () => {
  test('makes the epic, marks it and turns the ticket and every sibling draft carrying the proposal into members', () => {
    const fixture = boardFixture({
      tickets: [
        ticketFixture({ id: '001', status: 'draft', trackProposal: PROPOSAL }),
        ticketFixture({ id: '002', status: 'ready-for-review', trackProposal: PROPOSAL }),
        ticketFixture({ id: '003', status: 'draft' }),
      ],
    });
    fixture.board.readyDraftTickets(['001'], () => [], CHANGED_AT);

    expect(fixture.board.epicByKey(PROPOSAL.epicKey)?.frontmatter).toMatchObject({ title: PROPOSAL.title, track: { kind: 'normal' } });
    expect(fixture.tickets.map((ticket) => [ticket.frontmatter.epics, ticket.frontmatter.trackProposal])).toEqual([
      [[PROPOSAL.epicKey], undefined], [[PROPOSAL.epicKey], undefined], [undefined, undefined],
    ]);
    expect(kindsOf(fixture.records)).toEqual([
      'epic-added', 'epic-track-marked', 'ticket-epics-set', 'ticket-track-proposal-set', 'ticket-epics-set', 'ticket-track-proposal-set', 'ticket-committed',
    ]);
  });

  test('marks a plain epic of that key and sweeps its drafts along onto the track', () => {
    const fixture = boardFixture({
      epics:   [epicFixture({ key: PROPOSAL.epicKey })],
      tickets: [ticketFixture({ id: '001', status: 'draft', trackProposal: PROPOSAL }), ticketFixture({ id: '002', status: 'draft', epics: [PROPOSAL.epicKey] })],
    });
    fixture.board.readyDraftTickets(['001'], () => [], CHANGED_AT);
    expect(fixture.board.trackOfTicket('002')).toBe(PROPOSAL.epicKey);
  });

  test('is refused over a started ticket of the epic, and over a swept ticket that names another track', () => {
    const started = boardFixture({
      epics:   [epicFixture({ key: PROPOSAL.epicKey })],
      tickets: [ticketFixture({ id: '001', status: 'draft', trackProposal: PROPOSAL }), ticketFixture({ id: '002', status: 'in-progress', epics: [PROPOSAL.epicKey] })],
    });
    const change = (): unknown => started.board.readyDraftTickets(['001'], () => [], CHANGED_AT);
    expectRefusedWithNothingChanged(started, change, { reason: 'track-mark-over-open-tickets', epicKey: PROPOSAL.epicKey, ticketIds: ['002'] });

    const twoTracks = boardFixture({
      epics:   [epicFixture({ key: PROPOSAL.epicKey }), ...trackEpics()],
      tickets: [ticketFixture({ id: '001', status: 'draft', trackProposal: PROPOSAL }), ticketFixture({ id: '002', status: 'draft', epics: [PROPOSAL.epicKey, TRACK] })],
    });
    expect(refusalDetailOf(() => twoTracks.board.readyDraftTickets(['001'], () => [], CHANGED_AT)))
      .toEqual({ reason: 'ticket-on-two-tracks', ticketId: '002', epicKeys: [PROPOSAL.epicKey, TRACK] });
  });

  test('a proto proposal makes a proto-track running the board\'s gates, and is refused without a pipeline', () => {
    const proto = { ...PROPOSAL, kind: 'proto' as const };
    const withoutPipeline = boardFixture({ tickets: [ticketFixture({ id: '001', status: 'draft', trackProposal: proto })] });
    expect(refusalDetailOf(() => withoutPipeline.board.readyDraftTickets(['001'], () => [], CHANGED_AT)))
      .toEqual({ reason: 'proto-track-without-a-pipeline', epicKey: PROPOSAL.epicKey });

    const withPipeline = boardFixture({ tickets: [ticketFixture({ id: '001', status: 'draft', trackProposal: proto })] });
    withPipeline.board.setNoGates(CHANGED_AT);
    withPipeline.board.readyDraftTickets(['001'], () => [], CHANGED_AT);
    expect(withPipeline.board.trackFactsOf(PROPOSAL.epicKey)?.kind).toBe('proto');
    expect(appliedPipelineShapeOf(withPipeline.board)).toMatchObject({ prepare: [], gates: [], phases: { build: [], review: [], merge: [] } });
  });
});

describe('a frozen track', () => {
  function frozenFixture(): BoardFixture {
    const fixture = boardFixture({
      epics:   trackEpics(),
      tickets: [
        ticketFixture({ id: '001', status: 'reviewed', epics: [TRACK] }),
        ticketFixture({
          id: '002', status: 'abandoned', epics: [TRACK], reason: 'superseded'
        }),
        ticketFixture({ id: '003', status: 'draft' }),
      ],
    });
    freezeTrack(fixture);
    return fixture;
  }

  test('refuses filing onto it and putting a ticket on it', () => {
    const fixture = frozenFixture();
    const refusal = { reason: 'track-is-merging-to-main', epicKey: TRACK, mergeTicketId: '009' } as const;
    expectRefusedWithNothingChanged(fixture, () => fixture.board.fileTicket(ticketFixture({ id: '004', status: 'draft' }), CHANGED_AT, TRACK), refusal);
    expectRefusedWithNothingChanged(fixture, () => fixture.board.addTicketEpics('003', [TRACK], CHANGED_AT), refusal);
    expectRefusedWithNothingChanged(fixture, () => fixture.board.setTicketLine(['003'], { kind: 'track', epicKey: TRACK }, CHANGED_AT), refusal);
  });

  test('refuses reopening a ticket of it, or any other move of it by hand, but its own merge ticket', () => {
    const fixture = frozenFixture();
    const refusal = { reason: 'track-is-merging-to-main', epicKey: TRACK, mergeTicketId: '009' } as const;
    expectRefusedWithNothingChanged(fixture, () => fixture.board.moveTicket('002', 'committed', { checksLegality: false }, CHANGED_AT), refusal);
    expectRefusedWithNothingChanged(fixture, () => fixture.board.moveTicket('002', 'in-progress', { checksLegality: false }, CHANGED_AT), refusal);
    fixture.board.moveTicket('009', 'abandoned', { checksLegality: true, reason: 'merge later' }, CHANGED_AT);
    expect(fixture.board.trackIsFrozen(TRACK)).toBe(false);
  });

  test('refuses a draft of it moving to committed', () => {
    const fixture = frozenFixture();
    // Only a hand edit leaves a draft on a frozen track: every move onto it is refused.
    const draft = fixture.tickets.find((ticket) => ticket.frontmatter.id === '003');
    if (draft !== undefined) draft.frontmatter.epics = [TRACK];
    expect(refusalDetailOf(() => fixture.board.readyDraftTickets(['003'], () => [], CHANGED_AT)))
      .toEqual({ reason: 'track-is-merging-to-main', epicKey: TRACK, mergeTicketId: '009' });
  });

  test('refuses an Airlock claim of another ticket of it', () => {
    const fixture = boardFixture({
      epics: [epicFixture({ key: TRACK, track: { kind: 'normal' } })],
      tasks: [taskFixture({
        id: 1, ticket: '002', status: 'in-review', mergeQueued: true
      })],
      // Frozen as stored: the press checks keep a ticket of the track out of review, so the claim's refusal is the defence.
      tickets: [
        ticketFixture({
          id: '002', status: 'in-review', epics: [TRACK], task: 1
        }),
        ticketFixture({
          id: '009', status: 'committed', epics: [TRACK], trackMerge: 'merge-to-main'
        }),
      ],
    });
    const targetOf = (line: Parameters<typeof TicketLineUtil.targetBranchOf>[0]): string => TicketLineUtil.targetBranchOf(line, { mainLine: 'main', trackBranchPrefix: 'track-' });
    expect(refusalDetailOf(() => fixture.board.claimAirlock({
      ticketId: '002', target: `track-${TRACK}`, targetTip: 'a'.repeat(40), branchTip: 'b'.repeat(40), predictedConflictFiles: [],
    }, targetOf, () => null, () => null, CHANGED_AT))).toEqual({ reason: 'track-is-merging-to-main', epicKey: TRACK, mergeTicketId: '009' });
  });
});

describe('dependencies across lines', () => {
  test('a dependency landed on the same track settles; one landed on another track waits for its delivery to main', () => {
    const fixture = boardFixture({
      epics:   trackEpics(),
      tickets: [
        ticketFixture({ id: '001', status: 'reviewed', epics: [TRACK] }),
        ticketFixture({
          id: '002', status: 'committed', epics: [TRACK], dependsOn: ['001']
        }),
        ticketFixture({
          id: '003', status: 'committed', epics: [OTHER], dependsOn: ['001']
        }),
        ticketFixture({ id: '004', status: 'committed', dependsOn: ['001'] }),
      ],
    });
    expect(['002', '003', '004'].map((ticketId) => fixture.board.unsettledDependenciesOf(ticketId))).toEqual([[], ['001'], ['001']]);
    expect(fixture.board.readyTicketEntries().map((entry) => [entry.id, entry.track])).toEqual([['002', TRACK]]);
  });

  test('a delivered dependency of another line delivered after main last came into the track is named not brought in', () => {
    const fixture = boardFixture({
      tickets: [
        ticketFixture({ id: '001', status: 'draft', trackProposal: { ...PROPOSAL, epicKey: TRACK } }),
        ticketFixture({ id: '002', status: 'in-review' }),
      ],
    });
    fixture.board.readyDraftTickets(['001'], () => [], CHANGED_AT);
    fixture.board.setTicketDependencies('001', ['002'], CHANGED_AT);
    fixture.board.moveTicket('002', 'delivered', { checksLegality: false }, CHANGED_AT);
    expect(fixture.board.trackFactsOf(TRACK)?.dependenciesNotBroughtIn).toEqual([{ ticketId: '001', dependencyTicketId: '002' }]);
  });

  test('a pipelined claim is refused unless both tickets are on one track', () => {
    const fixture = boardFixture({
      epics:   trackEpics(),
      tickets: [
        ticketFixture({ id: '001', status: 'in-review' }),
        ticketFixture({ id: '002', status: 'committed', dependsOn: ['001'] }),
      ],
    });
    expect(refusalDetailOf(() => fixture.board.claimTickets(['002'], { afterTicketId: '001' }, CHANGED_AT)))
      .toEqual({ reason: 'claim-after-a-ticket-off-its-track', ticketId: '002', afterTicketId: '001' });
  });
});
