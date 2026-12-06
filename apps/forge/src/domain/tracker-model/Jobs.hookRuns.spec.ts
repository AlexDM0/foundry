/**
 * A hook's run as a job: an agent's or a script's run launches while its ticket waits at a hook point, which no phase job may, and carries
 * the hook it runs on the job and in its launch record. Its end logs the findings an agent reported with its verdict, and none without.
 */
import { describe, expect, test } from 'bun:test';

import { ticketFixture }                                        from '../../testing/BoardFixtures.ts';
import type { JobLaunch, JobOutcome }                           from './@types/Job.ts';
import type { LogRecord }                                       from './@types/LogRecord.ts';
import { HOOK_POINT_AT, hookPointWorldOf, type HookPointWorld } from './testing/HookPointWorld.ts';

const AT = HOOK_POINT_AT;

function waitingWorld(): HookPointWorld {
  const ticket = ticketFixture({ id: '001', status: 'in-progress', task: 1 });
  ticket.frontmatter.hookPoint = {
    hookPoint: 'after-the-build', entry: 'built', pipelineVersion: 1, enteredAt: AT, handedOver: { commit: 'a1b2c3d', tree: 'e4f5a6b', target: 'main' }
  };
  return hookPointWorldOf({ tickets: [ticket] });
}

const AGENT_HOOK_RUN: JobLaunch = {
  kind: 'agent-hook', role: 'hook-agent', ticketIds: ['001'], parentJobId: null, attempt: 1, target: null, hookId: 'hook-3'
};

const SCRIPT_HOOK_RUN: JobLaunch = {
  kind: 'script-hook', role: null, ticketIds: ['001'], parentJobId: null, attempt: 1, target: null, hookId: 'hook-4'
};

function fieldsOf(records: readonly LogRecord[], kind: 'job-launched' | 'job-ended'): Record<string, unknown> {
  const record = records.find((candidate) => candidate.kind === kind);
  return record === undefined ? {} : { ...record.fields };
}

describe('a hook\'s run', () => {
  test('launches while its ticket waits at a hook point, by an agent and by a script', () => {
    const { board } = waitingWorld();
    expect(board.launchJob(AGENT_HOOK_RUN, AT).job.kind).toBe('agent-hook');
    expect(board.launchJob(SCRIPT_HOOK_RUN, AT).job.kind).toBe('script-hook');
  });

  test('carries the hook it runs on the job and in its launch record', () => {
    const { board } = waitingWorld();
    const launched = board.launchJob(AGENT_HOOK_RUN, AT);
    expect(launched.job.hookId).toBe('hook-3');
    expect(fieldsOf(launched.logged, 'job-launched')['hookId']).toBe('hook-3');
  });

  test('is never named by a job that runs no hook', () => {
    const ticket = ticketFixture({ id: '001', status: 'committed', task: 1 });
    const { board } = hookPointWorldOf({ tickets: [ticket] });
    const launched = board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, AT);
    expect(launched.job.hookId).toBeUndefined();
    expect('hookId' in fieldsOf(launched.logged, 'job-launched')).toBe(false);
  });

  test('ends with each verdict as its outcome, the findings logged with it and none logged without', () => {
    const { board } = waitingWorld();
    const endedWith = (outcome: JobOutcome, findings?: readonly string[]): Record<string, unknown> => {
      const { job } = board.launchJob(AGENT_HOOK_RUN, AT);
      return fieldsOf(board.endJob(job.id, { outcome, ...(findings === undefined ? {} : { findings }) }, AT).logged, 'job-ended');
    };
    expect(endedWith('said-no', ['The page has no title.'])).toEqual({ outcome: 'said-no', deniedPermissions: [], findings: ['The page has no title.'] });
    expect(endedWith('said-yes')).toEqual({ outcome: 'said-yes', deniedPermissions: [] });
    expect(endedWith('could-not-run')).toEqual({ outcome: 'could-not-run', deniedPermissions: [] });
  });
});
