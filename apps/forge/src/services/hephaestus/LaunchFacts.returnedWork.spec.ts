/**
 * The agent a blocking hook's no returns the work to is resumed in its own session and told the hook and its findings: the builder before
 * the review, the reviewer after it, its review that held carried on though it did not end with a review that does not hold. Only the first
 * builder or reviewer after a return that gave the code back answers it; every later launch, and one after a no on the plan, answers none.
 */
import { describe, expect, test } from 'bun:test';

import type { Job }       from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord } from '../../domain/tracker-model/@types/LogRecord.ts';
import {
  agentHookOf,
  BUILT_ONCE,
  HANDED_OVER_COMMIT,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  versionWithHooks,
  type HookRunWorld
} from '../../domain/tracker-model/testing/HookRunWorld.ts';
import { JobResumption } from './JobResumption.ts';
import { LaunchFacts }   from './LaunchFacts.ts';

const RETURNS_TWICE = { kind: 'returns-the-work', atMostTimes: 2 } as const;

/** The ticket's first review of round 1 held. */
const REVIEWED_ONCE: readonly LogRecord[] = [
  ...BUILT_ONCE,
  {
    at:     HOOK_RUN_AT,
    kind:   'job-launched',
    jobId:  'J101',
    fields: {
      kind: 'review', role: 'reviewer', ticketIds: ['001'], attempt: 1, target: 'main', parentJobId: null
    },
  },
  {
    at: HOOK_RUN_AT, kind: 'job-ended', jobId: 'J101', fields: { outcome: 'reviewed', deniedPermissions: [] }
  },
];

/** A blocking hook said no at the hook point and returned the work, and the Playbook launched the agent it went back to. */
function returnedAt(hookPoint: 'after-the-build' | 'after-the-review'): HookRunWorld {
  const atTheReview = hookPoint === 'after-the-review';
  const world = hookRunWorldOf({
    version:          versionWithHooks({ [hookPoint]: [agentHookOf('hook-1', { whenItSaysNo: RETURNS_TWICE })] }, atTheReview),
    ticket:           { status: atTheReview ? 'in-review' : 'in-progress', branch: 'forge/001' },
    storedLogRecords: [...atTheReview ? REVIEWED_ONCE : BUILT_ONCE],
  });
  world.board.enterHookPoint('001', { hookPoint, entry: atTheReview ? 'reviewed' : 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, HOOK_RUN_AT);
  world.follow();
  world.endRun({ outcome: 'said-no', findings: ['Example Basket reads the clock.'] });
  world.follow();
  world.follow();
  return world;
}

describe('work a blocking hook returned', () => {
  test.each([
    ['after-the-build', 'build', 'J100'],
    ['after-the-review', 'review', 'J101'],
  ] as const)('%s goes to the %s job\'s own session, told the hook and its findings', (hookPoint, kind, sessionOwner) => {
    const world = returnedAt(hookPoint);
    const job = world.board.jobs().find((candidate) => candidate.kind === kind);
    if (job === undefined) throw new Error(`no ${kind} job was launched`);
    expect(LaunchFacts.returnedWorkOf(world.board, job)).toEqual({ hookName: 'Example agent hook-1', hookPoint, findings: ['Example Basket reads the clock.'] });
    expect(JobResumption.sessionOwnerJobIdOf(world.board.logRecordsSoFar(), job)).toBe(sessionOwner);
  });

  test('is no return for a builder launched again with no hook\'s no since its last build ended', () => {
    const world = hookRunWorldOf({ version: versionWithHooks({}), ticket: { status: 'in-progress' }, storedLogRecords: [...BUILT_ONCE] });
    expect(LaunchFacts.returnedWorkOf(world.board, unlaunchedJobOf('build'))).toBeNull();
  });

  test('is no return for the first reviewer after a return the builder already answered', () => {
    const world = returnedAt('after-the-build');
    expect(world.board.jobs().some((candidate) => candidate.kind === 'build')).toBe(true);
    expect(LaunchFacts.returnedWorkOf(world.board, unlaunchedJobOf('review'))).toBeNull();
  });

  test('is no return for the first builder after a no that returned the plan, which gave no code back', () => {
    const planReturned: LogRecord = {
      at: HOOK_RUN_AT, kind: 'hook-point-left', ticketId: '001', fields: { hookPoint: 'after-the-plan', how: 'returned', hookId: 'hook-1' }
    };
    const world = hookRunWorldOf({ version: versionWithHooks({}), ticket: { status: 'in-progress' }, storedLogRecords: [planReturned] });
    expect(LaunchFacts.returnedWorkOf(world.board, unlaunchedJobOf('build'))).toBeNull();
  });
});

function unlaunchedJobOf(kind: 'build' | 'review'): Job {
  return {
    id:                 'J200',
    kind,
    role:               kind === 'build' ? 'builder' : 'reviewer',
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
