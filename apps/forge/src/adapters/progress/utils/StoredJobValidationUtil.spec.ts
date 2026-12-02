/**
 * A stored job the format does not hold makes the whole progress file unreadable, so each field's check is planted once and its reason must
 * name the field; a well-formed job, and a file with neither key, pass. A live job of the retired kind and role `onboarder` is refused with
 * the advice to stop it with an earlier release, since nothing migrates it.
 */
import { expect, test } from 'bun:test';

import { OLDER_FORMAT_ADVICE }     from '../../constants/OlderFormatAdvice.ts';
import { sentenceOfProblem }       from '../testing/WordedProgressProblem.ts';
import { StoredJobValidationUtil } from './StoredJobValidationUtil.ts';

const jobProblem = (value: unknown, index: number): string | null => sentenceOfProblem(StoredJobValidationUtil.jobProblem(value, index));

const jobsProblemOf = (document: Record<string, unknown>): string | null => sentenceOfProblem(StoredJobValidationUtil.jobsProblemOf(document));

const WELL_FORMED_JOB = {
  id:                 'J1',
  kind:               'build',
  role:               'builder',
  ticketIds:          ['001'],
  parentJobId:        null,
  attempt:            1,
  target:             'main',
  state:              'running',
  childInstance:      1,
  eventCursor:        { instance: 1, sequence: 0 },
  answeredRequestIds: [],
  crashResumes:       0,
};

test('a well-formed job, with or without its optional fields, has no problem', () => {
  expect(jobProblem(WELL_FORMED_JOB, 0)).toBeNull();
  expect(jobProblem({ ...WELL_FORMED_JOB, pendingOptionNotes: [{ question: 'Which basket?', options: [{ label: 'Wicker', touches: ['src/a.ts'] }] }] }, 0)).toBeNull();
  expect(jobProblem({
    ...WELL_FORMED_JOB,
    role:         null,
    interruption: 'reboot',
    airlock:      {
      target: 'main', targetTip: 'a1b2c3d', branchTip: 'b2c3d4e', phase: 'gating',
    },
    outcome: 'landed',
  }, 0)).toBeNull();
  expect(jobProblem({
    ...WELL_FORMED_JOB, kind: 'product-owner', role: 'product-owner', intake: { text: 'Alex Example asks for a basket.', title: 'Example basket' },
  }, 0)).toBeNull();
});

test('a file with neither jobs nor a job counter has no problem', () => {
  expect(jobsProblemOf({})).toBeNull();
});

test.each<[string, Record<string, unknown>, string]>([
  ['an id without its J', { id: '1' }, 'jobs[0].id'],
  ['an unknown kind', { kind: 'deploy' }, 'jobs[0].kind'],
  ['an unknown role', { role: 'tester' }, 'jobs[0].role'],
  ['ticket ids that are not text', { ticketIds: [1] }, 'jobs[0].ticketIds'],
  ['a parent that is not a job id', { parentJobId: 2 }, 'jobs[0].parentJobId'],
  ['an attempt below 1', { attempt: 0 }, 'jobs[0].attempt'],
  ['a target that is not a branch', { target: 3 }, 'jobs[0].target'],
  ['an unknown state', { state: 'ended' }, 'jobs[0].state'],
  ['a child instance below 1', { childInstance: 0 }, 'jobs[0].childInstance'],
  ['a cursor without its sequence', { eventCursor: { instance: 1 } }, 'jobs[0].eventCursor.sequence'],
  ['answered ids that are not a list', { answeredRequestIds: 'request-1' }, 'jobs[0].answeredRequestIds'],
  ['a negative crash count', { crashResumes: -1 }, 'jobs[0].crashResumes'],
  ['an unknown interruption', { interruption: 'power-cut' }, 'jobs[0].interruption'],
  ['a slot in an unknown phase', {
    airlock: {
      target: 'main', targetTip: 'a', branchTip: 'b', phase: 'waiting'
    }
  }, 'jobs[0].airlock.phase'],
  ['an unknown outcome', { outcome: 'shipped' }, 'jobs[0].outcome'],
  ['an intake title that is not text', { intake: { text: 'Alex Example asks for a basket.', title: 7 } }, 'jobs[0].intake.title'],
  ['option notes that are not a list', { pendingOptionNotes: {} }, 'jobs[0].pendingOptionNotes is present but not a list'],
  [
    'an option note the verb could not have written',
    { pendingOptionNotes: [{ question: 'Which basket?', options: [{ label: 'Wicker', tradeOff: '' }] }] },
    'jobs[0].pendingOptionNotes[0] is not a well-formed option note (options[0].tradeOff: not-text)',
  ],
])('%s is a problem naming the field', (_case, change, field) => {
  expect(jobsProblemOf({ jobs: [{ ...WELL_FORMED_JOB, ...change }] })).toStartWith(field);
});

test.each<[string, Record<string, unknown>, string]>([
  ['the retired kind', { kind: 'onboarder', role: 'pipeline-agent' }, 'jobs[0].kind'],
  ['the retired role', { kind: 'pipeline-agent', role: 'onboarder' }, 'jobs[0].role'],
])('a job of %s is refused with the older-format advice', (_case, change, field) => {
  const problem = jobsProblemOf({ jobs: [{ ...WELL_FORMED_JOB, ...change }] });
  expect(problem).toStartWith(`${field} is "onboarder"`);
  expect(problem).toEndWith(OLDER_FORMAT_ADVICE);
});

test('a job outcome a forge with entities wrote is refused with the older-format advice', () => {
  const problem = jobsProblemOf({ jobs: [{ ...WELL_FORMED_JOB, outcome: 'needs-declared' }] });
  expect(problem).toStartWith('jobs[0].outcome is "needs-declared"');
  expect(problem).toEndWith(OLDER_FORMAT_ADVICE);
});

test('a job counter below 1 and jobs that are not a list are problems', () => {
  expect(jobsProblemOf({ nextJobId: 0 })).toStartWith('nextJobId');
  expect(jobsProblemOf({ jobs: {} })).toBe('jobs is present but not an array');
});
