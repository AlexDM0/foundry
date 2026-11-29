/**
 * The Tracks section's cards. What matters: only a track gets a card, Merge to main and Bring main in carry the forge's offer or its
 * sentence verbatim, a branch git has not made reads so, a waiting switch names its ticket, only a proto-track links its gates, and a
 * former track's epic says when it merged.
 */
import { describe, expect, test } from 'bun:test';

import { OPEN_EPIC, ticketCountByStatusOf }                   from '../../testing/BoardStateFixture.ts';
import { EXAMPLE_PAGE_LIMITS }                                from '../../testing/TimestampSlicesFixture.ts';
import { exampleTrack, exampleTrackEpic, exampleTrackOffers } from '../../testing/TrackBoardFixture.ts';
import { TrackCardModelUtil, type TrackCardMoment }           from './TrackCardModel.ts';

const MOMENT: TrackCardMoment = { nowEpochMilliseconds: new Date('2026-10-28T12:00:00').getTime(), slices: EXAMPLE_PAGE_LIMITS };

const OPEN_TRACK = exampleTrackEpic({
  ticketIds:           ['226', '227', '233'],
  ticketCountByStatus: ticketCountByStatusOf({ 'reviewed': 1, 'in-progress': 1, 'committed': 1 }),
  track:               exampleTrack({
    unsettledTicketIds: ['227', '233'],
    offers:             exampleTrackOffers({ 'track-merge-to-main': 'Waits on #227 and #233.' }),
  }),
});

describe('the track cards', () => {
  const [card] = TrackCardModelUtil.trackCardsOf([OPEN_EPIC, OPEN_TRACK], MOMENT);

  test('only a track gets a card, with its branch, its landed count and how far it stands from main', () => {
    expect(TrackCardModelUtil.trackCardsOf([OPEN_EPIC, OPEN_TRACK], MOMENT).map((track) => track.key)).toEqual(['example-checkout']);
    expect([card?.kindWord, card?.branch, card?.landedText, card?.distanceText, card?.mainLastInText]).toEqual([
      'Track', 'track-example-checkout', '1 of 3 landed', '3 ahead of main · 1 behind', 'main last in 09:00',
    ]);
  });

  test('Merge to main is refused with the forge\'s own sentence while tickets are unsettled; Bring main in stays offered', () => {
    expect(card?.mergeToMain).toEqual({ kind: 'track-merge-to-main', offered: false, refusalText: 'Waits on #227 and #233.' });
    expect(card?.bringMainIn).toEqual({ kind: 'track-bring-main-in', offered: true, refusalText: null });
  });

  test('an offer the forge does not serve reads as refused, with no sentence', () => {
    expect(TrackCardModelUtil.offerOf({ offers: [] }, 'track-bring-main-in')).toEqual({ kind: 'track-bring-main-in', offered: false, refusalText: null });
  });

  test('a normal track links no gates of its own; a proto-track links its level of the pipeline', () => {
    expect(card?.gatesRoute).toBeNull();
    const [proto] = TrackCardModelUtil.trackCardsOf([exampleTrackEpic({ track: exampleTrack({ kind: 'proto' }) })], MOMENT);
    expect([proto?.kindWord, proto?.gatesRoute]).toEqual(['Proto-track', { tab: 'pipeline', item: 'track/example-checkout' }]);
  });

  test('a merging track names its merge ticket, a waiting switch its ticket, and a branch not made yet says so', () => {
    const [merging] = TrackCardModelUtil.trackCardsOf([exampleTrackEpic({
      track: exampleTrack({
        state: 'merging-to-main', mergeTicketId: '240', pendingKindSwitch: { kind: 'proto', afterTicketId: '226' }, aheadOfMain: null, behindMain: null
      }),
    })], MOMENT);
    expect([merging?.mergingText, merging?.pendingSwitchText, merging?.distanceText]).toEqual([
      'Merging to main with #240', 'Becomes a proto-track after #226 lands', 'branch not made yet',
    ]);
  });
});

describe('a former track', () => {
  test('says when it merged to main; an epic that never was a track says nothing', () => {
    expect(TrackCardModelUtil.formerTrackTextOf({ mergedToMainAt: '2026-10-28T10:05:00' }, MOMENT)).toBe('Was a track; merged to main 10:05');
    expect(TrackCardModelUtil.formerTrackTextOf({ mergedToMainAt: null }, MOMENT)).toBeNull();
  });
});
