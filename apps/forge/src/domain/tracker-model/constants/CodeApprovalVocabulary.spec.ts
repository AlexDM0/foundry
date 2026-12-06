/**
 * The stored check reads each value of the code approval's log records from its tuple, so a union member the tuple lacks would make a
 * well-formed log unreadable: each tuple names every member of its union, once.
 */
import { expect, test } from 'bun:test';

import type { BringUpAbandonCause, CodeAskedAgainCause, CodeReviewStart }       from '../@types/CodeApproval.ts';
import type { TupleCoversTheUnion }                                             from '../testing/TupleCoversTheUnion.ts';
import { BRING_UP_ABANDON_CAUSES, CODE_ASKED_AGAIN_CAUSES, CODE_REVIEW_STARTS } from './CodeApprovalVocabulary.ts';

const EVERY_TUPLE_COVERS_ITS_UNION: readonly true[] = [
  true satisfies TupleCoversTheUnion<CodeReviewStart, typeof CODE_REVIEW_STARTS>,
  true satisfies TupleCoversTheUnion<BringUpAbandonCause, typeof BRING_UP_ABANDON_CAUSES>,
  true satisfies TupleCoversTheUnion<CodeAskedAgainCause, typeof CODE_ASKED_AGAIN_CAUSES>,
];

test('each tuple names every member of its union, which the typecheck holds', () => {
  expect(EVERY_TUPLE_COVERS_ITS_UNION.every((covers) => covers)).toBe(true);
});

test('each tuple names a member once', () => {
  for (const tuple of [CODE_REVIEW_STARTS, BRING_UP_ABANDON_CAUSES, CODE_ASKED_AGAIN_CAUSES]) expect(new Set(tuple).size).toBe(tuple.length);
});
