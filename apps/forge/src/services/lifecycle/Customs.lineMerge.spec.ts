/**
 * The line merge's Customs check on recorded git scenarios: a track-merge ticket's build must hold the main tip its line merge recorded, or
 * it is refused `main-not-merged-in` and its builder resumed; every other build passes without a git call. The main tip's commits never
 * count as the branch's own.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { fakeAgentAdapter }                               from '../../testing/FakeAgentAdapter.ts';
import { useRecordedGit }                                 from '../../testing/RecordedGit.ts';
import { GIT_SCENARIOS }                                  from '../../testing/RecordedGitScenarios.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                      from '../../testing/ToolGuard.ts';
import type { CustomsSubject }                            from './@types/CustomsSubject.ts';
import { CHECKS_OF_ROLE, CUSTOMS_CHECKS }                 from './Customs.ts';
import { CustomsReadings }                                from './CustomsReadings.ts';

const START_COMMIT = '1'.repeat(40);
const HEAD_COMMIT = '2'.repeat(40);
const REWRITTEN_COMMIT = '5'.repeat(40);

const { enterScenario } = useRecordedGit();

let repositoryDirectory = '';

function enter(scenario: string): void {
  enterScenario(scenario, { repositoryDirectory, commits: { '<start>': START_COMMIT, '<head>': HEAD_COMMIT, '<rewritten>': REWRITTEN_COMMIT } });
}

function builderSubject(overrides: Partial<CustomsSubject> = {}): CustomsSubject {
  return {
    role:                'builder',
    worktreePath:        repositoryDirectory,
    startCommit:         START_COMMIT,
    report:              null,
    ticketBody:          '',
    contentHashAtLaunch: '',
    ticketContentHash:   '',
    agentNaming:         fakeAgentAdapter(),
    ...overrides,
  };
}

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('customs-line-merge');
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

test('the check runs in the builder\'s column right after the scope check, and in no other role\'s', () => {
  const builderChecks = CHECKS_OF_ROLE.builder;
  expect(builderChecks.indexOf('V19')).toBe(builderChecks.indexOf('V17') + 1);
  expect([CHECKS_OF_ROLE.reviewer, CHECKS_OF_ROLE['airlock-agent'], CHECKS_OF_ROLE['pipeline-agent']].some((checks) => checks.includes('V19'))).toBe(false);
});

test('a build of no track-merge ticket passes without asking git', () => {
  expect(CUSTOMS_CHECKS.V19(builderSubject({ worktreePath: '/no-repository-is-read-by-this-check' }))).toEqual({ verdict: 'passed' });
});

test('the main tip a line merge took is left out of the branch\'s own commits, beside an Airlock agent\'s target tip', () => {
  expect(CustomsReadings.rangeArgumentsOf({ worktreePath: '', startCommit: START_COMMIT, mergedLineTip: HEAD_COMMIT })).toEqual([`${START_COMMIT}..HEAD`, `^${HEAD_COMMIT}`]);
  expect(CustomsReadings.rangeArgumentsOf({
    worktreePath: '', startCommit: START_COMMIT, merge: { branchTip: START_COMMIT, targetTip: REWRITTEN_COMMIT, conflictedFiles: [] }, mergedLineTip: HEAD_COMMIT
  })).toEqual([`${START_COMMIT}..HEAD`, `^${REWRITTEN_COMMIT}`, `^${HEAD_COMMIT}`]);
});

describeWhenGitIsRecorded('a track-merge ticket\'s build', () => {
  test('passes when its HEAD holds the main tip its line merge recorded', () => {
    enter(GIT_SCENARIOS.BUILT);
    expect(CUSTOMS_CHECKS.V19(builderSubject({ mergedLineTip: START_COMMIT }))).toEqual({ verdict: 'passed' });
  });

  test('is refused main-not-merged-in, naming the main tip, when its HEAD does not hold it', () => {
    enter(GIT_SCENARIOS.BUILT_THEN_RESET);
    expect(CUSTOMS_CHECKS.V19(builderSubject({ mergedLineTip: REWRITTEN_COMMIT }))).toEqual({ verdict: 'refused', reason: 'main-not-merged-in', facts: [REWRITTEN_COMMIT] });
  });
});
