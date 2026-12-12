/**
 * `V3` on a track-merge ticket's build: the commit its builder owes is the merge of the main tip its line merge recorded, so a HEAD that holds
 * that tip owes none, whether Hephaestus committed the line merge or found the tip held already. A build whose HEAD lacks it, and every
 * ordinary build, still owes a commit of its own.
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
import { CUSTOMS_CHECKS }                                 from './Customs.ts';

const START_COMMIT = '1'.repeat(40);
const HEAD_COMMIT = '2'.repeat(40);
const REWRITTEN_COMMIT = '5'.repeat(40);

const { enterScenario } = useRecordedGit();

let repositoryDirectory = '';

function enter(scenario: string): void {
  enterScenario(scenario, { repositoryDirectory, commits: { '<start>': START_COMMIT, '<head>': HEAD_COMMIT, '<rewritten>': REWRITTEN_COMMIT } });
}

function builtSubject(overrides: Partial<CustomsSubject>): CustomsSubject {
  return {
    role:         'builder',
    worktreePath: repositoryDirectory,
    startCommit:  START_COMMIT,
    report:       { outcome: 'built' },
    ticketBody:   '',
    agentNaming:  fakeAgentAdapter(),
    ...overrides,
  };
}

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('customs-track-merge-commit');
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('V3 on a track-merge ticket\'s build', () => {
  test('passes a build with no commit since its start whose HEAD holds the main tip its line merge recorded', () => {
    enter(GIT_SCENARIOS.BUILT);
    expect(CUSTOMS_CHECKS.V3(builtSubject({ startCommit: HEAD_COMMIT, mergedLineTip: START_COMMIT }))).toEqual({ verdict: 'passed' });
  });

  test('refuses a build with no commit since its start whose HEAD lacks that tip, as a conflicted line merge its builder never merged leaves it', () => {
    enter(GIT_SCENARIOS.BUILT_THEN_RESET);
    expect(CUSTOMS_CHECKS.V3(builtSubject({ mergedLineTip: REWRITTEN_COMMIT }))).toEqual({ verdict: 'refused', reason: 'no-commit-since-start', facts: [START_COMMIT], });
  });

  test('still refuses an ordinary build with no commit since its start', () => {
    enter(GIT_SCENARIOS.BUILT);
    expect(CUSTOMS_CHECKS.V3(builtSubject({ startCommit: HEAD_COMMIT }))).toEqual({ verdict: 'refused', reason: 'no-commit-since-start', facts: [HEAD_COMMIT] });
  });
});
