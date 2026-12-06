/**
 * The rework threshold of a review is the pipeline's own review's: a pipeline whose review has no re-review grants no round, so no ticket
 * of it is shown as not converging.
 */
import { describe, expect, test } from 'bun:test';

import type { LogRecord }                                          from '../../domain/tracker-model/@types/LogRecord.ts';
import type { PipelineDefinition }                                 from '../../domain/tracker-model/@types/Pipeline.ts';
import { RoundVerdictUtil }                                        from '../../domain/tracker-model/utils/RoundVerdictUtil.ts';
import { LIFECYCLE_LIMITS }                                        from '../../shared/constants/LifecycleLimits.ts';
import { appliedPipelineOf, definitionWith, switchedDefinitionOf } from '../../testing/PipelineRecordsOfDefinition.ts';
import { ReviewOutcome }                                           from './ReviewOutcome.ts';

const AT = '2026-11-18T10:00:00+01:00';
const THRESHOLD_LINES = 800;

const PIPELINE_WITH_RE_REVIEW: PipelineDefinition = switchedDefinitionOf({ reviewPhaseIsOn: true }, definitionWith((definition) => {
  definition.reviewPhase.reReview.thresholdLines = THRESHOLD_LINES;
}));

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
    expect(RoundVerdictUtil.roundLimitsOf(appliedPipelineOf(PIPELINE_WITH_RE_REVIEW), LIFECYCLE_LIMITS).REWORK_ROUND_THRESHOLD_LINES).toBe(THRESHOLD_LINES);
  });
});

describe('the tickets shown as not converging', () => {
  const RECORDS = [reviewRecordedOf('001', THRESHOLD_LINES + 1), reviewRecordedOf('002', THRESHOLD_LINES), reviewRecordedOf('003', 5000)];

  test('measure every ticket against the pipeline\'s threshold', () => {
    expect(ReviewOutcome.nonConvergingTicketIdsOf(RECORDS, appliedPipelineOf(PIPELINE_WITH_RE_REVIEW), LIFECYCLE_LIMITS)).toEqual(['001', '003']);
  });
});
