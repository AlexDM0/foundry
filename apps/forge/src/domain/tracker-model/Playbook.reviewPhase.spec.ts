/**
 * Review as an optional phase: without a pipeline `review` no reviewer launches and review work queues to merge; a review that does not
 * hold resumes its own reviewer, and one whose branch could not be brought up to the target resumes the builder, each within the
 * red-handoff bound.
 */
import { describe, expect, test } from 'bun:test';

import type { Decision }  from './@types/Decision.ts';
import type { LogRecord } from './@types/LogRecord.ts';
import { Playbook }       from './Playbook.ts';
import {
  factsWith,
  FIXTURE_AT,
  FIXTURE_LIMITS,
  finishedJobRecords,
  interruptedRecord,
  launchedRecord,
  ticketRecord,
  endedRecord,
  ticketOf
} from './testing/LifecycleFixtures.ts';

function redResumedRecord(jobId: string): LogRecord {
  return {
    kind: 'job-resumed', jobId, fields: { childInstance: 2, cause: 'handoff-red' }, at: FIXTURE_AT,
  };
}

/**
 * The builder `J1` built, then a review per entry that ended `does-not-hold` before its reviewer, its branch not brought up to the target,
 * so the ticket went back in progress; each followed by the resumed builder that built again.
 */
function returnedToTheBuilderRecords(returns: number): LogRecord[] {
  const records: LogRecord[] = [...finishedJobRecords('J1', 'build', '001', 'built')];
  for (let review = 1; review <= returns; review += 1) {
    records.push(...finishedJobRecords(`R${review}`, 'review', '001', 'does-not-hold'), ticketRecord('ticket-started', '001'));
    if (review < returns) records.push(...finishedJobRecords(`B${review}`, 'build', '001', 'built'));
  }
  return records;
}

/** The builder `J1` built, then reviews of round 1 that did not hold, each carried on by the next review job while the ticket stays in review. */
function reviewsThatDidNotHoldRecords(reviews: number): LogRecord[] {
  const records: LogRecord[] = [...finishedJobRecords('J1', 'build', '001', 'built')];
  for (let review = 1; review <= reviews; review += 1) records.push(...finishedJobRecords(`R${review}`, 'review', '001', 'does-not-hold'));
  return records;
}

describe('a pipeline without a review phase', () => {
  test('launches no reviewer for a ticket waiting in review', () => {
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-review', { reviewPhaseIsOn: false })] }), FIXTURE_LIMITS);
    expect(steps.filter((step) => step.kind === 'launch-review')).toEqual([]);
  });

  test('takes no step for a ticket left in review and not merge-queued: only the Airlocks queue it, once its green is current', () => {
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-review', { reviewPhaseIsOn: false })] }), FIXTURE_LIMITS);
    expect(steps).toEqual([]);
  });

  test('queues no ticket already merge-queued again', () => {
    const queued = { ...ticketOf('001', 'in-review', { reviewPhaseIsOn: false }), mergeQueued: true };
    const steps  = Playbook.nextStepsOf(factsWith({ tickets: [queued] }), FIXTURE_LIMITS);
    expect(steps).toEqual([]);
  });

  test('queues no ticket whose refused merge waits on User, so a refusal does not loop back into the queue', () => {
    const mergeRefused: Decision = {
      id: 'E1', kind: 'merge-refused', ticketIds: ['001'], jobId: null, askedBy: 'hephaestus', requestId: null, questions: [], context: '', openedAt: FIXTURE_AT,
    };
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-review', { reviewPhaseIsOn: false })], decisions: [mergeRefused] }), FIXTURE_LIMITS);
    expect(steps).toEqual([]);
  });

  test('still launches the reviewer once the review phase is set', () => {
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-review', { reviewPhaseIsOn: true })] }), FIXTURE_LIMITS);
    expect(steps).toEqual([{
      kind: 'launch-review', ticketId: '001', round: 1, target: 'main'
    }]);
  });
});

describe('a review that does not hold', () => {
  test('relaunches the reviewer in the same round, so its own session fixes its findings, and launches no builder', () => {
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-review')], logRecords: reviewsThatDidNotHoldRecords(1) }), FIXTURE_LIMITS);
    expect(steps).toEqual([{
      kind: 'launch-review', ticketId: '001', round: 1, target: 'main'
    }]);
  });

  test('counts against the resumes of the review cycle, never the build cycle', () => {
    const records = reviewsThatDidNotHoldRecords(1);
    expect(Playbook.handoffCycleResumesOf({ kind: 'review', ticketIds: ['001'], attempt: 1 }, records)).toBe(1);
    expect(Playbook.handoffCycleResumesOf({ kind: 'build', ticketIds: ['001'], attempt: 1 }, records)).toBe(0);
    const withRed = [...records, launchedRecord('R2', 'review', ['001']), interruptedRecord('R2', 'handoff-red'), redResumedRecord('R2')];
    expect(Playbook.handoffCycleResumesOf({ kind: 'review', ticketIds: ['001'], attempt: 1 }, withRed)).toBe(2);
  });

  test('with the real limits each of two reviews resumes the reviewer, the third parks the ticket red-resumes-spent, and an unhold relaunches it', () => {
    const stepsAfter = (records: readonly LogRecord[]): unknown => Playbook.nextStepsOf(
      factsWith({ tickets: [ticketOf('001', 'in-review')], logRecords: [...records] }),
      FIXTURE_LIMITS
    );
    const resumedReview = [{
      kind: 'launch-review', ticketId: '001', round: 1, target: 'main'
    }];
    expect(stepsAfter(reviewsThatDidNotHoldRecords(2))).toEqual(resumedReview);
    expect(stepsAfter(reviewsThatDidNotHoldRecords(3))).toEqual([{ kind: 'park', ticketId: '001', cause: 'red-resumes-spent' }]);
    expect(stepsAfter([...reviewsThatDidNotHoldRecords(3), ticketRecord('ticket-unheld', '001')])).toEqual(resumedReview);
    expect(Playbook.handoffCycleResumesOf({ kind: 'review', ticketIds: ['001'], attempt: 1 }, [...reviewsThatDidNotHoldRecords(3), ticketRecord('ticket-unheld', '001')])).toBe(0);
  });

  test('after an unhold counts neither the earlier returns nor the earlier red-handoff resumes of the round', () => {
    const redResumed = [launchedRecord('R2', 'review', ['001']), interruptedRecord('R2', 'handoff-red'), redResumedRecord('R2')];
    const parked = [...reviewsThatDidNotHoldRecords(1), ...redResumed, ...redResumed];
    const cycle = { kind: 'review', ticketIds: ['001'], attempt: 1 } as const;
    expect(Playbook.handoffCycleResumesOf(cycle, parked)).toBe(3);
    const unheld = [...parked, ticketRecord('ticket-unheld', '001')];
    expect(Playbook.handoffCycleResumesOf(cycle, unheld)).toBe(0);
    expect(Playbook.handoffCycleResumesOf(cycle, [...unheld, launchedRecord('R3', 'review', ['001']), interruptedRecord('R3', 'handoff-red'), redResumedRecord('R3')])).toBe(1);
  });
});

describe('a review that ended before its reviewer', () => {
  test('on a target conflict or a red merged gate relaunches the builder in the same attempt, so its session is resumed', () => {
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-progress')], logRecords: returnedToTheBuilderRecords(1) }), FIXTURE_LIMITS);
    expect(steps).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 1, base: 'main', target: 'main'
    }]);
  });

  test('counts against the red-handoff resumes of the build cycle', () => {
    const records = returnedToTheBuilderRecords(1);
    expect(Playbook.handoffCycleResumesOf({ kind: 'build', ticketIds: ['001'], attempt: 1 }, records)).toBe(1);
    const withRed = [...records, launchedRecord('B1', 'build', ['001']), interruptedRecord('B1', 'handoff-red'), redResumedRecord('B1')];
    expect(Playbook.handoffCycleResumesOf({ kind: 'build', ticketIds: ['001'], attempt: 1 }, withRed)).toBe(2);
  });

  test('parks the ticket once the return goes one past the resumes left, and an unhold starts a fresh attempt', () => {
    const records = [
      ...finishedJobRecords('J1', 'build', '001', 'built'),
      ...finishedJobRecords('R1', 'review', '001', 'does-not-hold'),
      ticketRecord('ticket-started', '001'),
      launchedRecord('B1', 'build', ['001']),
      interruptedRecord('B1', 'handoff-red'),
      redResumedRecord('B1'),
      endedRecord('B1', 'built'),
      ...finishedJobRecords('R2', 'review', '001', 'does-not-hold', 2),
      ticketRecord('ticket-started', '001'),
    ];
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-progress')], logRecords: records }), FIXTURE_LIMITS);
    expect(steps).toEqual([{ kind: 'park', ticketId: '001', cause: 'red-resumes-spent' }]);
    const unheld = [...records, ticketRecord('ticket-unheld', '001')];
    expect(Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-progress')], logRecords: unheld }), FIXTURE_LIMITS)).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 2, base: 'main', target: 'main'
    }]);
  });

  test('with the real limits each of two returns resumes the builder, and the third parks the ticket red-resumes-spent', () => {
    const stepsAfter = (returns: number): unknown => Playbook.nextStepsOf(
      factsWith({ tickets: [ticketOf('001', 'in-progress')], logRecords: returnedToTheBuilderRecords(returns) }),
      FIXTURE_LIMITS
    );
    const resumedBuild = [{
      kind: 'launch-build', ticketId: '001', attempt: 1, base: 'main', target: 'main'
    }];
    expect(stepsAfter(1)).toEqual(resumedBuild);
    expect(stepsAfter(2)).toEqual(resumedBuild);
    expect(stepsAfter(3)).toEqual([{ kind: 'park', ticketId: '001', cause: 'red-resumes-spent' }]);
  });
});
