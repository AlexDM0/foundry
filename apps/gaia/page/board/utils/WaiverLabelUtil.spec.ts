/** A waiver's label. What matters: it is the ticket's own item label, `A` and the item's number, so a waived item is found by it. */
import { describe, expect, test } from 'bun:test';

import { WaiverLabelUtil } from './WaiverLabelUtil.ts';

describe('WaiverLabelUtil', () => {
  test('labels a waiver by its Acceptance item\'s number', () => {
    expect(WaiverLabelUtil.labelOf({ acceptanceItem: 3, reason: 'Covered by the plan.' })).toBe('A3');
  });

  test('gathers each granted waiver\'s label once', () => {
    const waivers = [{ acceptanceItem: 2, reason: 'First.' }, { acceptanceItem: 2, reason: 'Again.' }, { acceptanceItem: 5, reason: 'Other.' }];
    expect([...WaiverLabelUtil.grantedLabelsOf(waivers)]).toEqual(['A2', 'A5']);
  });
});
