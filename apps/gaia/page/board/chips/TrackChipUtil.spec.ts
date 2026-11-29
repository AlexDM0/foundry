/**
 * The track chips' model. What matters: a proposal is drawn dashed and a track solid, a plain epic never gets a track chip, and a chip's
 * title names its kind, so a proposed proto-track reads as one.
 */
import { describe, expect, test } from 'bun:test';

import { OPEN_EPIC, exampleTicket }       from '../testing/BoardStateFixture.ts';
import { exampleTrack, exampleTrackEpic } from '../testing/TrackBoardFixture.ts';
import { TrackChipUtil }                  from './TrackChipUtil.ts';

const TRACK_EPIC = exampleTrackEpic();

const EPICS = [OPEN_EPIC, TRACK_EPIC];

describe('the track chip of a ticket', () => {
  test('a ticket on a track gets the solid chip of its track, with the epic\'s slot', () => {
    const ticket = exampleTicket({
      id: '226', title: 'Example', epics: ['example-checkout', 'checkout'], track: 'example-checkout'
    });
    expect(TrackChipUtil.trackChipOf(ticket, EPICS)).toEqual({
      form: 'track', epicKey: 'example-checkout', title: 'Example checkout track', kind: 'normal', slot: 3
    });
  });

  test('a proposed track is drawn dashed, without a slot while its epic does not exist', () => {
    const ticket = exampleTicket({
      id:            '227',
      title:         'Example',
      trackProposal: {
        epicKey: 'example-search', title: 'Example search', kind: 'proto', reason: null
      }
    });
    expect(TrackChipUtil.trackChipOf(ticket, EPICS)).toEqual({
      form: 'proposed', epicKey: 'example-search', title: 'Example search', kind: 'proto', slot: null
    });
  });

  test('a ticket that names only a plain epic gets no track chip', () => {
    expect(TrackChipUtil.trackChipOf(exampleTicket({ id: '228', title: 'Example', epics: ['checkout'] }), EPICS)).toBeNull();
  });

  test('a plain epic gets no track chip, a track epic its solid one', () => {
    expect(TrackChipUtil.trackChipOfEpic(OPEN_EPIC)).toBeNull();
    expect(TrackChipUtil.trackChipOfEpic(exampleTrackEpic({ track: exampleTrack({ kind: 'proto' }) }))?.kind).toBe('proto');
  });
});

describe('the track chip\'s title', () => {
  test('names the track by its kind, and a proposal as proposed', () => {
    expect(TrackChipUtil.chipTitleOf({ form: 'track', kind: 'normal', title: 'Example checkout' })).toBe('Track: Example checkout');
    expect(TrackChipUtil.chipTitleOf({ form: 'track', kind: 'proto', title: 'Example checkout' })).toBe('Proto-track: Example checkout');
    expect(TrackChipUtil.chipTitleOf({ form: 'proposed', kind: 'proto', title: 'Example search' })).toBe('Proposed proto-track: Example search');
  });
});
