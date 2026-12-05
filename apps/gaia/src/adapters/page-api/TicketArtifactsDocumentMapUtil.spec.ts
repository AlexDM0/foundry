/**
 * A comment's anchor mapped out to the page on its own, as a decision on a file carries it. What matters: an anchor with no columns, quote or
 * diagram reaches the page with nulls, not missing keys. A whole ticket's artifacts reach the page key for key in `TicketArtifactsMapUtil.spec.ts`.
 */
import { describe, expect, test } from 'bun:test';

import { TicketArtifactsDocumentMapUtil } from './TicketArtifactsDocumentMapUtil.ts';

describe('commentAnchorOut', () => {
  test('maps an anchor with no columns, quote or diagram to nulls', () => {
    const anchor = {
      view: 'code', versionNumber: 2, lines: { from: 17, to: 23 }, columns: null, sectionPath: ['Behaviour'], quote: null, surroundingLines: { from: 14, to: 26 }, diagram: null,
    } as const;
    expect(TicketArtifactsDocumentMapUtil.commentAnchorOut(anchor)).toEqual(anchor);
  });
});
