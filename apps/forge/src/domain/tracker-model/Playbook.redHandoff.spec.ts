/**
 * A red handoff's ladder, read from the log: a job interrupted `handoff-red` resumes its own session while its cycle has resumes left, a
 * builder and a reviewer alike, and the red after the last resume parks its ticket; a fresh build after an unresumable session keeps the
 * count. The resumes are those the red handoff allows, its gate step's count, and none where the step halts for User.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }       from './@types/Job.ts';
import type { LogRecord } from './@types/LogRecord.ts';
import { Playbook }       from './Playbook.ts';
import {
  endedRecord,
  factsWith,
  FIXTURE_AT,
  FIXTURE_LIMITS,
  FIXTURE_OBSERVATIONS,
  interruptedRecord,
  jobFixture,
  launchedRecord,
  LIVE_ASSISTANT,
  stepKindsOf,
  ticketOf
} from './testing/LifecycleFixtures.ts';

function redResumedRecord(jobId: string, childInstance: number): LogRecord {
  return {
    kind: 'job-resumed', jobId, fields: { childInstance, cause: 'handoff-red' }, at: FIXTURE_AT,
  };
}

function redInterruptedJob(kind: 'build' | 'review', resumesSoFar: number): { job: Job; logRecords: LogRecord[] } {
  const job = jobFixture({
    id: 'J1', kind, role: kind === 'build' ? 'builder' : 'reviewer', ticketIds: ['001'], state: 'interrupted', interruption: 'handoff-red', childInstance: resumesSoFar + 1,
  });
  const logRecords: LogRecord[] = [launchedRecord('J1', kind, ['001'])];
  for (let resume = 1; resume <= resumesSoFar; resume += 1) logRecords.push(interruptedRecord('J1', 'handoff-red'), redResumedRecord('J1', resume + 1));
  logRecords.push(interruptedRecord('J1', 'handoff-red'));
  return { job, logRecords };
}

function stepsFor(kind: 'build' | 'review', resumesSoFar: number): ReturnType<typeof Playbook.nextStepsOf> {
  const { job, logRecords } = redInterruptedJob(kind, resumesSoFar);
  const status = kind === 'build' ? 'in-progress' : 'in-review';
  return Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', status)], jobs: [LIVE_ASSISTANT, job], logRecords }), FIXTURE_LIMITS);
}

describe('a red handoff', () => {
  test('resumes the same job\'s session on the first and second red, launching no new job', () => {
    for (const resumesSoFar of [0, 1]) {
      expect(stepsFor('build', resumesSoFar)).toEqual([{ kind: 'resume-job', jobId: 'J1', instructed: false }]);
    }
  });

  test('parks the ticket on the third red, ending the job, and opens no launch', () => {
    expect(stepsFor('build', FIXTURE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING)).toEqual([{
      kind: 'park', ticketId: '001', cause: 'red-resumes-spent', jobId: 'J1'
    }]);
  });

  test('takes a reviewer whose fixes turned a gate red through the same ladder', () => {
    expect(stepsFor('review', 1)).toEqual([{ kind: 'resume-job', jobId: 'J1', instructed: false }]);
    expect(stepKindsOf(stepsFor('review', 2))).toEqual(['park']);
  });

  test('never counts toward the crash bound, so it resumes whatever its crash resumes', () => {
    const { job, logRecords } = redInterruptedJob('build', 0);
    const crashed = { ...job, crashResumes: FIXTURE_LIMITS.CRASH_RESUMES_BEFORE_WAITING };
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-progress')], jobs: [LIVE_ASSISTANT, crashed], logRecords }), FIXTURE_LIMITS);

    expect(steps).toEqual([{ kind: 'resume-job', jobId: 'J1', instructed: false }]);
  });
});

function stepsAllowing(resumesAllowed: number, resumesSoFar: number): ReturnType<typeof Playbook.nextStepsOf> {
  const { job, logRecords } = redInterruptedJob('build', resumesSoFar);
  const observations = { ...FIXTURE_OBSERVATIONS, redResumesAllowedByJobId: new Map([['J1', resumesAllowed]]) };
  return Playbook.nextStepsOf(factsWith({
    tickets: [ticketOf('001', 'in-progress')], jobs: [LIVE_ASSISTANT, job], logRecords, observations
  }), FIXTURE_LIMITS);
}

describe('a red handoff of a gate step with its own count', () => {
  test('returns the work once with a count of 1, and parks the ticket at the second red', () => {
    expect(stepsAllowing(1, 0)).toEqual([{ kind: 'resume-job', jobId: 'J1', instructed: false }]);
    expect(stepsAllowing(1, 1)).toEqual([{
      kind: 'park', ticketId: '001', cause: 'red-resumes-spent', jobId: 'J1'
    }]);
  });

  test('returns the work three times with a count of 3, past the lifecycle\'s own count', () => {
    expect(stepsAllowing(3, FIXTURE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING)).toEqual([{ kind: 'resume-job', jobId: 'J1', instructed: false }]);
    expect(stepKindsOf(stepsAllowing(3, 3))).toEqual(['park']);
  });

  test('parks the ticket at the first red of a step that halts for User, returning no work', () => {
    expect(stepsAllowing(0, 0)).toEqual([{
      kind: 'park', ticketId: '001', cause: 'gate-halts-for-you', jobId: 'J1'
    }]);
  });
});

describe('a red handoff whose session could not be resumed', () => {
  const replacedAfterRed: LogRecord[] = [
    launchedRecord('J1', 'build', ['001']),
    interruptedRecord('J1', 'handoff-red'),
    redResumedRecord('J1', 2),
    endedRecord('J1', 'replaced'),
  ];

  test('launches a fresh build on the same attempt, which carries on the same resume count', () => {
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-progress')], logRecords: replacedAfterRed }), FIXTURE_LIMITS);

    expect(steps).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 1, base: 'main', target: 'main'
    }]);
  });

  test('parks its successor on the red after the cycle\'s last resume', () => {
    const successor = jobFixture({
      id: 'J2', kind: 'build', role: 'builder', ticketIds: ['001'], state: 'interrupted', interruption: 'handoff-red', childInstance: 2,
    });
    const logRecords = [
      ...replacedAfterRed,
      launchedRecord('J2', 'build', ['001']),
      interruptedRecord('J2', 'handoff-red'),
      redResumedRecord('J2', 2),
      interruptedRecord('J2', 'handoff-red'),
    ];
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-progress')], jobs: [LIVE_ASSISTANT, successor], logRecords }), FIXTURE_LIMITS);

    expect(stepKindsOf(steps)).toEqual(['park']);
  });

  test('keeps the attempt only after a red handoff: a session replaced after a crash takes the next attempt', () => {
    const replacedAfterCrash = [launchedRecord('J1', 'build', ['001']), interruptedRecord('J1', 'talos-lost'), endedRecord('J1', 'replaced')];
    const steps = Playbook.nextStepsOf(factsWith({ tickets: [ticketOf('001', 'in-progress')], logRecords: replacedAfterCrash }), FIXTURE_LIMITS);

    expect(steps).toEqual([{
      kind: 'launch-build', ticketId: '001', attempt: 2, base: 'main', target: 'main'
    }]);
  });
});
