/** `track show` without `--json` names each ticket's gate set, as `docs/cli.md` says, so a switch's stale greens show. */
import { expect, test } from 'bun:test';

import type { TrackFacts } from '../../src/domain/tracker-model/@types/Track.ts';
import { trackSummaryOf }  from './TrackOutput.ts';

const FACTS: TrackFacts = {
  epicKey:             'checkout-redesign',
  kind:                'proto',
  pendingKindSwitch:   null,
  state:               'open',
  ticketIds:           ['012', '013', '014'],
  unsettledTicketIds:  ['014'],
  mergeTicketId:       null,
  bringMainInTicketId: null,
  mainLastInAt:        '2026-11-28T09:15:00Z',
  ticketGateSets:      [
    { ticketId: '012', gateSet: 'current' },
    { ticketId: '013', gateSet: 'an-earlier-set' },
    { ticketId: '014', gateSet: 'none-yet' },
  ],
  dependenciesNotBroughtIn: [],
};

const SHOWN = { title: 'Example checkout redesign', branch: 'track-checkout-redesign' };

test('the summary names the gate set each ticket\'s newest green ran under', () => {
  expect(trackSummaryOf({ ...SHOWN, facts: FACTS }).split('\n')).toContain('  gate sets: #012 current, #013 an-earlier-set, #014 none-yet');
});

test('a track with no ticket shows no gate set', () => {
  expect(trackSummaryOf({
    ...SHOWN,
    facts: {
      ...FACTS, ticketIds: [], unsettledTicketIds: [], ticketGateSets: []
    }
  }).split('\n'))
    .toContain('  gate sets: -');
});
