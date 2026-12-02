/**
 * A track's page: no page for a key that names no track; the switch names the other kind, and a switch after a ticket lands stays offered
 * while the track lands one; each ticket's gate set worded; a delivered dependency the track lacks named.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardDocument }                        from '../../../@types/board/BoardDocument.ts';
import { exampleTicketsBoard, exampleTicketsTicket } from '../../testing/TicketsBoardFixture.ts';
import { EXAMPLE_PAGE_LIMITS }                       from '../../testing/TimestampSlicesFixture.ts';
import { exampleTrack, exampleTrackOffers }          from '../../testing/TrackBoardFixture.ts';
import { TrackPageModelUtil }                        from './TrackPageModel.ts';

const MOMENT = { nowEpochMilliseconds: new Date('2026-10-28T12:00:00').getTime(), slices: EXAMPLE_PAGE_LIMITS };

const TICKETS = [
  exampleTicketsTicket('226', { status: 'in-progress', epics: ['example-checkout'], track: 'example-checkout' }),
  exampleTicketsTicket('227', { status: 'reviewed', epics: ['example-checkout'], track: 'example-checkout' }),
  exampleTicketsTicket('228', {
    status: 'committed', epics: ['example-checkout'], track: 'example-checkout', dependsOn: ['219']
  }),
  exampleTicketsTicket('240', {
    status: 'in-review', epics: ['example-checkout'], track: 'example-checkout', trackMerge: 'merge-to-main'
  }),
];

function boardOf(kind: 'normal' | 'proto'): BoardDocument {
  return exampleTicketsBoard({
    tickets: TICKETS,
    epics:   [{
      key:   'example-checkout',
      title: 'Example checkout track',
      slot:  3,
      track: exampleTrack({
        kind,
        state:                    'merging-to-main',
        mergeTicketId:            '240',
        unsettledTicketIds:       ['226', '228', '240'],
        ticketGateSets:           [{ ticketId: '226', gateSet: 'current' }, { ticketId: '227', gateSet: 'an-earlier-set' }],
        dependenciesNotBroughtIn: [{ ticketId: '228', dependencyTicketId: '219' }],
      }),
    }],
  });
}

const pageOf = (kind: 'normal' | 'proto') => TrackPageModelUtil.trackPageModelOf(boardOf(kind), 'example-checkout', MOMENT);

describe('the track page', () => {
  test('a key that names no track has no page', () => {
    expect(TrackPageModelUtil.trackPageModelOf(boardOf('normal'), 'billing', MOMENT)).toBeNull();
  });

  test('each ticket says whether it ran the set the track runs now, and the merge ticket what it merges', () => {
    expect(pageOf('normal')?.tickets.map((line) => [line.ticketId, line.gateSetText, line.mergeText])).toEqual([
      ['226', 'the board\'s gates', null],
      ['227', 'an earlier gate set: regates', null],
      ['228', 'not gated yet', null],
      ['240', 'not gated yet', 'merges the track to main'],
    ]);
    expect(pageOf('proto')?.tickets[0]?.gateSetText).toBe('the board\'s gates');
  });

  test('the kind switch offers the other kind after any unsettled ticket of the track', () => {
    const normal = pageOf('normal')?.kindSwitch;
    expect([normal?.switchLabel, normal?.afterTicketIds]).toEqual(['Switch to a proto-track', ['226', '228']]);
  });

  test('while the track lands a ticket, only the switch now stays refused, and a switch after a ticket lands is offered', () => {
    const board = boardOf('normal');
    const landingSentence = 'Track example-checkout is landing #227 now.';
    const epics = board.page.facts.epics.map((epic) => (epic.track === null
      ? epic
      : { ...epic, track: { ...epic.track, offers: exampleTrackOffers({ 'track-kind-set': landingSentence }) } }));
    const landingTarget = {
      target:                 'track-example-checkout',
      holder:                 { jobId: 'J9', ticketIds: ['227'], phase: 'landing' },
      order:                  [],
      waitingForMerge:        [],
      pairwiseConflicts:      [],
      targetMovedDecisionIds: [],
    };
    const withOffers = { ...board, page: { ...board.page, facts: { ...board.page.facts, epics } } };
    const kindSwitchOf = (targets: BoardDocument['mergeQueue']['targets']) => TrackPageModelUtil
      .trackPageModelOf({ ...withOffers, mergeQueue: { ...board.mergeQueue, targets } }, 'example-checkout', MOMENT)?.kindSwitch;
    const landing = kindSwitchOf([landingTarget]);
    expect([landing?.switchOffer.refusalText, landing?.afterTicketOffer.offered]).toEqual([landingSentence, true]);
    expect(kindSwitchOf([{ ...landingTarget, holder: { ...landingTarget.holder, phase: 'gating' } }])?.afterTicketOffer.offered).toBe(false);
  });

  test('a dependency delivered to main after main last came in is named, with what brings it in', () => {
    expect(pageOf('normal')?.dependencyNotes).toEqual(['#228 waits on #219, delivered to main after main last came into this track: Bring main in to build with it.']);
  });

  test('the Merge to main steps stand where the merge ticket is', () => {
    expect(pageOf('normal')?.mergeSteps.map((step) => step.status)).toEqual(['done', 'current', 'upcoming']);
  });

});
