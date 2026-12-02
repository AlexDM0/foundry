/** A filing draft reads and writes back byte for byte, and keeps a key it does not own, as one an older build wrote, in place. */

import { describe, expect, test } from 'bun:test';
import type { Draft }             from '../../../domain/tracker-model/@types/Draft.ts';
import { DraftDocumentUtil }      from './DraftDocumentUtil.ts';

const DRAFT_TEXT = `${JSON.stringify({
  version:            1,
  id:                 'D1',
  title:              'Tidy the checkout seed data',
  request:            'Alex Example asks for tidier seed data.\r\n',
  openedAt:           '2026-11-17T09:00:00+01:00',
  claim:              { owner: 'product-owner', claimedAt: '2026-11-17T09:00:00+01:00' },
  notes:              [],
  questions:          [],
  nextNoteNumber:     1,
  nextQuestionNumber: 1,
  pairedWith:         'Alex Example',
}, null, 2)}\n`;

const DRAFT_OF_AN_OLDER_BUILD = DRAFT_TEXT.replace(
  '"nextQuestionNumber": 1,\n',
  '"nextQuestionNumber": 1,\n  "entity": "checkout-app",\n  "crosses": [\n    "design-system"\n  ],\n',
);

function parsedDraft(text: string): Draft {
  const parsing = DraftDocumentUtil.parsedDraftDocumentOf(text);
  if (parsing.verdict !== 'parsed') throw new Error(`expected a parsed draft, got "${parsing.problem.code}"`);
  return parsing.draft;
}

describe('a filing draft\'s keys', () => {
  test('a draft reads and writes back byte for byte, a key it does not own kept in extra', () => {
    const draft = parsedDraft(DRAFT_TEXT);

    expect(draft.extra).toEqual([['pairedWith', 'Alex Example']]);
    expect(DraftDocumentUtil.draftDocumentTextOf(draft)).toBe(DRAFT_TEXT);
  });

  test('a draft an older build stored with an entity keeps those keys in extra, in their stored order, and writes back byte for byte', () => {
    const draft = parsedDraft(DRAFT_OF_AN_OLDER_BUILD);

    expect(draft.extra).toEqual([['entity', 'checkout-app'], ['crosses', ['design-system']], ['pairedWith', 'Alex Example']]);
    expect(DraftDocumentUtil.draftDocumentTextOf(draft)).toBe(DRAFT_OF_AN_OLDER_BUILD);
  });
});
