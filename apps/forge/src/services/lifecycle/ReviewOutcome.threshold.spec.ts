/**
 * The rework threshold of a review is the pipeline's own review's: a pipeline whose review has no re-review grants no round, so no ticket
 * of it is shown as not converging.
 */
import { describe, expect, test } from 'bun:test';

import type { LogRecord }   from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Pipeline }    from '../../domain/tracker-model/@types/Pipeline.ts';
import { RoundVerdictUtil } from '../../domain/tracker-model/utils/RoundVerdictUtil.ts';
import { LIFECYCLE_LIMITS } from '../../shared/constants/LifecycleLimits.ts';
import { ReviewOutcome }    from './ReviewOutcome.ts';

const AT = '2026-11-18T10:00:00+01:00';
const THRESHOLD_LINES = 800;

const PIPELINE_WITH_RE_REVIEW: Pipeline = {
  version: 5,
  prepare: [],
  gates:   [],
  phases:  { build: [], review: [], merge: [] },
  review:  { name: 'Review', reReview: { thresholdLines: THRESHOLD_LINES } },
};

const PIPELINE_WITHOUT_RE_REVIEW: Pipeline = { ...PIPELINE_WITH_RE_REVIEW, review: { name: 'Review' } };

function reviewRecordedOf(ticketId: string, totalReworkedCodeLines: number): LogRecord {
  return {
    at:     AT,
    kind:   'review-recorded',
    taskId: 1,
    ticketId,
    fields: {
      round:                   1,
      verdict:                 'released',
      reviewStartCommit:       'def5678',
      fixReworkedCodeLines:    totalReworkedCodeLines,
      rebaseReworkedCodeLines: 0,
      totalReworkedCodeLines,
      builderChangedFiles:     1,
      builderInsertions:       10,
      builderDeletions:        0,
      claims:                  [],
      findings:                [],
    },
  };
}

describe('the rework threshold of a review', () => {
  test('is the re-review threshold of the pipeline\'s review', () => {
    expect(RoundVerdictUtil.roundLimitsOf(PIPELINE_WITH_RE_REVIEW, LIFECYCLE_LIMITS).REWORK_ROUND_THRESHOLD_LINES).toBe(THRESHOLD_LINES);
  });

  test('is none for a review with no re-review, so no round is granted', () => {
    expect(RoundVerdictUtil.roundLimitsOf(PIPELINE_WITHOUT_RE_REVIEW, LIFECYCLE_LIMITS).REWORK_ROUND_THRESHOLD_LINES).toBeNull();
  });
});

describe('the tickets shown as not converging', () => {
  const RECORDS = [reviewRecordedOf('001', THRESHOLD_LINES + 1), reviewRecordedOf('002', THRESHOLD_LINES), reviewRecordedOf('003', 5000)];

  test('measure every ticket against the pipeline\'s threshold', () => {
    expect(ReviewOutcome.nonConvergingTicketIdsOf(RECORDS, PIPELINE_WITH_RE_REVIEW, LIFECYCLE_LIMITS)).toEqual(['001', '003']);
  });

  test('name none on a pipeline whose review has no re-review', () => {
    expect(ReviewOutcome.nonConvergingTicketIdsOf(RECORDS, PIPELINE_WITHOUT_RE_REVIEW, LIFECYCLE_LIMITS)).toEqual([]);
  });
});
