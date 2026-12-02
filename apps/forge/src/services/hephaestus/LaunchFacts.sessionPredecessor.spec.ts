/**
 * The job whose session a resumed reviewer or builder carries on, whose job folder its new folder takes the files of: the newest job of its
 * kind and ticket that ended with the outcome that carries the session on, and none for a job that starts a session of its own.
 */
import { expect, test } from 'bun:test';

import type { Job, JobOutcome } from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }       from '../../domain/tracker-model/@types/LogRecord.ts';
import { LaunchFacts }          from './LaunchFacts.ts';

const AT = '2026-12-02T10:00:00+01:00';

function launched(jobId: string): LogRecord {
  return {
    at:     AT,
    kind:   'job-launched',
    jobId,
    fields: {
      kind: 'review', role: 'reviewer', ticketIds: ['001'], attempt: 1, target: 'main', parentJobId: null
    }
  };
}

function ended(jobId: string, outcome: JobOutcome): LogRecord {
  return {
    at: AT, kind: 'job-ended', jobId, fields: { outcome, deniedPermissions: [] }
  };
}

function reviewJob(jobId: string): Job {
  return {
    id:                 jobId,
    kind:               'review',
    role:               'reviewer',
    ticketIds:          ['001'],
    parentJobId:        null,
    attempt:            1,
    target:             'main',
    state:              'launching',
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
  };
}

test('a reviewer resumed twice to fix its own review carries on the session of the job before it', () => {
  const records = [launched('J1'), ended('J1', 'does-not-hold'), launched('J2'), ended('J2', 'does-not-hold'), launched('J3')];

  expect(LaunchFacts.sessionPredecessorJobIdOf(records, reviewJob('J2'))).toBe('J1');
  expect(LaunchFacts.sessionPredecessorJobIdOf(records, reviewJob('J3'))).toBe('J2');
});

test('a reviewer after a review that held carries on no session', () => {
  expect(LaunchFacts.sessionPredecessorJobIdOf([launched('J1'), ended('J1', 'reviewed'), launched('J2')], reviewJob('J2'))).toBeNull();
  expect(LaunchFacts.sessionPredecessorJobIdOf([launched('J1')], reviewJob('J1'))).toBeNull();
});

test('a fresh reviewer that resumes a stale-green session carries on the session of the job before it', () => {
  const records = [launched('J1'), ended('J1', 'reviewed'), launched('J2')];

  expect(LaunchFacts.sessionPredecessorJobIdOf(records, reviewJob('J2'), 'J1')).toBe('J1');
});
