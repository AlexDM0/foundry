/**
 * The state words. The cases that matter are the repeat review, the one label carrying a number, a stored word that is no display state,
 * also one named like an object property, the words of an interrupted job's wait, and a track's ticket landed on its track, which awaits
 * the merge with main where a main-line ticket awaits its merge.
 */
import { expect, test } from 'bun:test';

import { DisplayStateWordingUtil } from './DisplayStateWordingUtil.ts';

test('a state reads as its badge words it', () => {
  expect(['draft', 'committed', 'in-review', 'reviewed', 'delivered'].map((state) => DisplayStateWordingUtil.labelOf(state as 'draft'))).toEqual([
    'Draft', 'To do', 'Awaiting review', 'Awaiting merge', 'Done',
  ]);
});

test('only a repeat review names its round', () => {
  expect(DisplayStateWordingUtil.stateLabelOf('re-review', 3)).toBe('Reviewing (round 3)');
  expect(DisplayStateWordingUtil.stateLabelOf('reviewing', 3)).toBe('Reviewing');
});

test('only a display state reads as one, never a job\'s interruption wait', () => {
  expect(['draft', 'in-review', 'running', 'constructor', 'network-outage'].map(DisplayStateWordingUtil.isDisplayState)).toEqual([true, true, false, false, false]);
});

test('a job interrupted by a network outage or a lost supervision reads as its wait', () => {
  expect([DisplayStateWordingUtil.labelOf('network-outage'), DisplayStateWordingUtil.labelOf('not-supervised')]).toEqual(['Network outage', 'Not supervised']);
});

test('a track\'s ticket landed on its track awaits the merge with main, a main-line one its own merge', () => {
  expect(DisplayStateWordingUtil.ticketStateLabelOf('reviewed', 2, { track: 'example-checkout' })).toBe('Awaiting merge with main');
  expect(DisplayStateWordingUtil.ticketStateLabelOf('reviewed', 2, { track: null })).toBe('Awaiting merge');
  expect(DisplayStateWordingUtil.ticketStateLabelOf('re-review', 2, { track: 'example-checkout' })).toBe('Reviewing (round 2)');
  expect(DisplayStateWordingUtil.awaitsMergeWithMain('in-review', { track: 'example-checkout' })).toBe(false);
});
