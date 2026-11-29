/**
 * The one rule for where a ticket lands and where its fresh worktree forks off: only a merge-to-main ticket forks off its track and lands
 * on main. A ticket's line is the first track epic in its epics, whatever its place.
 */
import { describe, expect, test } from 'bun:test';

import type { TicketLine } from '../@types/Track.ts';
import { TicketLineUtil }  from './TicketLineUtil.ts';

const BRANCHES      = { mainLine: 'main', trackBranchPrefix: 'forge/web/track-' } as const;
const TRACK_EPICS   = new Set(['example-shop', 'example-search']);
const TRACK_BRANCH  = 'forge/web/track-example-shop';

describe('the fork point and landing target of each line', () => {
  const rows: { claim: string; line: TicketLine; base: string; target: string }[] = [
    {
      claim: 'a ticket of no track forks off main and lands on main', line: { kind: 'main-line' }, base: 'main', target: 'main'
    },
    {
      claim: 'a track ticket forks off and lands on its track', line: { kind: 'track', epicKey: 'example-shop' }, base: TRACK_BRANCH, target: TRACK_BRANCH
    },
    {
      claim:  'a bring-main-in ticket forks off and lands on its track',
      line:   { kind: 'track', epicKey: 'example-shop', merge: 'bring-main-in' },
      base:   TRACK_BRANCH,
      target: TRACK_BRANCH,
    },
    {
      claim:  'a merge-to-main ticket forks off its track and lands on main',
      line:   { kind: 'track', epicKey: 'example-shop', merge: 'merge-to-main' },
      base:   TRACK_BRANCH,
      target: 'main',
    },
  ];
  for (const {
    claim, line, base, target
  } of rows) {
    test(claim, () => {
      expect(TicketLineUtil.baseBranchOf(line, BRANCHES)).toBe(base);
      expect(TicketLineUtil.targetBranchOf(line, BRANCHES)).toBe(target);
    });
  }
});

describe('the line of a ticket', () => {
  test('is the main line with no track epic among its epics', () => {
    expect(TicketLineUtil.lineOfTicket({ epics: ['example-plain'] }, TRACK_EPICS)).toEqual({ kind: 'main-line' });
    expect(TicketLineUtil.lineOfTicket({}, TRACK_EPICS)).toEqual({ kind: 'main-line' });
  });

  test('is the first track epic, whatever its place, carrying the merge kind of a track-merge ticket', () => {
    expect(TicketLineUtil.lineOfTicket({ epics: ['example-plain', 'example-shop'] }, TRACK_EPICS)).toEqual({ kind: 'track', epicKey: 'example-shop' });
    expect(TicketLineUtil.lineOfTicket({ epics: ['example-shop'], trackMerge: 'merge-to-main' }, TRACK_EPICS))
      .toEqual({ kind: 'track', epicKey: 'example-shop', merge: 'merge-to-main' });
  });

  test('is total for a ticket of history naming two track epics: the first one', () => {
    expect(TicketLineUtil.lineOfTicket({ epics: ['example-search', 'example-shop'] }, TRACK_EPICS)).toEqual({ kind: 'track', epicKey: 'example-search' });
    expect(TicketLineUtil.trackEpicKeysAmong(['example-search', 'example-plain', 'example-shop'], TRACK_EPICS)).toEqual(['example-search', 'example-shop']);
  });

  test('two lines are one when they name one track, whatever their merge kind, or are both the main line', () => {
    expect(TicketLineUtil.linesAreTheSame({ kind: 'track', epicKey: 'example-shop' }, { kind: 'track', epicKey: 'example-shop', merge: 'bring-main-in' })).toBe(true);
    expect(TicketLineUtil.linesAreTheSame({ kind: 'track', epicKey: 'example-shop' }, { kind: 'track', epicKey: 'example-search' })).toBe(false);
    expect(TicketLineUtil.linesAreTheSame({ kind: 'main-line' }, { kind: 'track', epicKey: 'example-shop' })).toBe(false);
    expect(TicketLineUtil.linesAreTheSame({ kind: 'main-line' }, { kind: 'main-line' })).toBe(true);
  });
});
