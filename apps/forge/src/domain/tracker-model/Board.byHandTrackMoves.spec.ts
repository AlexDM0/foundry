/**
 * The by-hand moves the track rules hold, `ticket status` among them: a closed track-merge ticket never reopens, only its Airlock lands a
 * track-merge ticket, a ticket landed on its track moves by hand to no status, since only the track's merge delivers it, and a move of the
 * ticket a waiting switch names to a settled status clears the switch. The Board's own landing passes them by.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardFixture } from '../../testing/BoardFixtures.ts';
import {
  boardFixture,
  epicFixture,
  refusalDetailOf,
  ticketFixture
}                            from '../../testing/BoardFixtures.ts';
import { definitionWith }    from '../../testing/PipelineRecordsOfDefinition.ts';
import type { TicketStatus } from './@types/Ticket.ts';

const MOVED_AT = '2026-10-03T11:00:00+02:00';
const TRACK    = 'example-shop';

function trackFixture(tickets: ReturnType<typeof ticketFixture>[]): BoardFixture {
  return boardFixture({
    definition: definitionWith(),
    epics:      [epicFixture({ key: TRACK, title: 'Example shop', track: { kind: 'normal' } })],
    tickets,
  });
}

describe('a track-merge ticket moved by hand', () => {
  const closedStatuses: TicketStatus[] = ['abandoned', 'delivered'];
  for (const status of closedStatuses) {
    test(`is never reopened once ${status}`, () => {
      const { board } = trackFixture([ticketFixture({
        id: '009', status, epics: [TRACK], trackMerge: 'merge-to-main', reason: 'given up'
      })]);
      expect(refusalDetailOf(() => board.moveTicket('009', 'committed', { checksLegality: false }, MOVED_AT)))
        .toEqual({ reason: 'track-merge-ticket-closed', ticketId: '009', status });
    });
  }

  const landingStatuses: TicketStatus[] = ['reviewed', 'delivered'];
  for (const targetStatus of landingStatuses) {
    test(`never reaches ${targetStatus}: only its Airlock lands it`, () => {
      const { board } = trackFixture([ticketFixture({
        id: '009', status: 'in-review', epics: [TRACK], trackMerge: 'bring-main-in'
      })]);
      expect(refusalDetailOf(() => board.moveTicket('009', targetStatus, { checksLegality: false, byHand: true }, MOVED_AT)))
        .toEqual({ reason: 'track-merge-ticket-by-hand', ticketId: '009' });
    });
  }

  test('may still be abandoned, which lifts the freeze', () => {
    const { board } = trackFixture([ticketFixture({
      id: '009', status: 'in-review', epics: [TRACK], trackMerge: 'merge-to-main'
    })]);
    expect(board.trackIsFrozen(TRACK)).toBe(true);
    board.moveTicket('009', 'abandoned', { checksLegality: true, reason: 'merge later' }, MOVED_AT);
    expect(board.trackIsFrozen(TRACK)).toBe(false);
  });
});

describe('a ticket landed on its track', () => {
  const statusesOutOfReviewed: TicketStatus[] = ['delivered', 'abandoned', 'committed', 'in-progress', 'in-review'];
  for (const targetStatus of statusesOutOfReviewed) {
    test(`is never moved to ${targetStatus} by hand: it is delivered when the track merges to main`, () => {
      const { board } = trackFixture([ticketFixture({ id: '001', status: 'reviewed', epics: [TRACK] })]);
      expect(refusalDetailOf(() => board.moveTicket('001', targetStatus, { checksLegality: false, byHand: true, reason: 'by hand' }, MOVED_AT)))
        .toEqual({ reason: 'track-ticket-awaits-its-merge', ticketId: '001', epicKey: TRACK });
    });
  }

  test('a reviewed ticket of the main line is still delivered by hand', () => {
    const { board, tickets } = trackFixture([ticketFixture({ id: '001', status: 'reviewed' })]);
    board.moveTicket('001', 'delivered', { checksLegality: false, byHand: true }, MOVED_AT);
    expect(tickets[0]?.frontmatter.status).toBe('delivered');
  });
});

describe('the ticket a waiting switch names, moved by hand to a settled status', () => {
  test('clears the switch, cause ticket-abandoned for an abandon', () => {
    const { board, records } = trackFixture([ticketFixture({ id: '001', status: 'in-progress', epics: [TRACK] })]);
    board.setTrackKind(TRACK, 'proto', '001', MOVED_AT);
    board.moveTicket('001', 'abandoned', { checksLegality: true, reason: 'superseded' }, MOVED_AT);
    expect(board.trackFactsOf(TRACK)?.pendingKindSwitch).toBeNull();
    expect(records.find((record) => record.kind === 'track-kind-pending-cleared')).toMatchObject({ fields: { cause: 'ticket-abandoned' } });
  });

  test('clears the switch, cause ticket-settled-by-hand for any other settled status', () => {
    const { board, records } = trackFixture([ticketFixture({ id: '001', status: 'in-review', epics: [TRACK] })]);
    board.setTrackKind(TRACK, 'proto', '001', MOVED_AT);
    board.moveTicket('001', 'reviewed', { checksLegality: false }, MOVED_AT);
    expect(board.trackFactsOf(TRACK)).toMatchObject({ kind: 'normal', pendingKindSwitch: null });
    expect(records.find((record) => record.kind === 'track-kind-pending-cleared')).toMatchObject({ fields: { cause: 'ticket-settled-by-hand' } });
  });

  test('the Board\'s own landing of that ticket fires the switch instead', () => {
    const { board } = trackFixture([ticketFixture({ id: '001', status: 'in-review', epics: [TRACK] })]);
    board.setTrackKind(TRACK, 'proto', '001', MOVED_AT);
    board.landTicketOnTrack('001', MOVED_AT);
    expect(board.trackFactsOf(TRACK)).toMatchObject({ kind: 'proto', pendingKindSwitch: null });
  });
});
