/**
 * A hook agent's child events in the hold: its `result` sends it to Customs with its report, a session that ends with no `result` could
 * not run, and one stopped at its bound in turns or by User could not run once its child is gone. None of these is a crash to resume.
 */
import { join } from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { EventLogEntry }                             from '../../domain/talos/EventLog.ts';
import type { Job, JobState }                             from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                 from '../../domain/tracker-model/@types/LogRecord.ts';
import { boardFixture, ticketFixture, type BoardFixture } from '../../testing/BoardFixtures.ts';
import { fakeAgentAdapter, fakeResultLine }               from '../../testing/FakeAgentAdapter.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import type { BoardTransaction }                          from '../tracker/BoardTransaction.ts';
import type { BoardChildren }                             from './BoardChildren.ts';
import { ChildEvents }                                    from './ChildEvents.ts';
import type { ChildObservation }                          from './PassObservation.ts';

const AT = '2026-12-04T10:00:00+01:00';

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

function hookJob(state: JobState, overrides: Partial<Job> = {}): Job {
  return {
    id:                 'J7',
    kind:               'agent-hook',
    role:               'hook-agent',
    ticketIds:          ['001'],
    parentJobId:        null,
    attempt:            1,
    target:             null,
    state,
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
    hookId:             'hook-1',
    ...overrides,
  };
}

function observationOf(entries: readonly EventLogEntry[], liveness: ChildObservation['liveness']): ChildObservation {
  return {
    jobId: 'J7', instance: 1, liveness, events: entries, recognisedEndings: [], lostCause: null, forcedStopRefusals: { refusals: 0, treeProcessIds: [] }, sessionStarted: true
  };
}

const EXITED_CLEANLY: ChildObservation['liveness'] = {
  verdict: 'ended',
  end:     {
    reason: 'exited', exitCode: 0, signal: null, detail: null, runMilliseconds: 1
  }
};

function applied(job: Job, observation: ChildObservation): BoardFixture {
  const fixture = boardFixture({ tickets: [ticketFixture({ id: '001', status: 'in-progress', task: 1 })] });
  fixture.progress.jobs = [job];
  const trackerDirectory = createScratchDirectory('agent-hook-child-events');
  scratchFolders.push(trackerDirectory);
  const children = { jobFolderOf: (jobId: string) => join(trackerDirectory, 'jobs', jobId) } as unknown as BoardChildren;
  const facts = { apiBilling: null, decisionWordingOf: () => ({ questions: [], context: '' }) };
  ChildEvents.applyChildEvents({ board: fixture.board, at: AT } as BoardTransaction, fakeAgentAdapter(), [observation], children, trackerDirectory, facts);
  return fixture;
}

function endedFieldsOf(fixture: BoardFixture): Record<string, unknown> | null {
  const ended = fixture.records.find((record): record is Extract<LogRecord, { kind: 'job-ended' }> => record.kind === 'job-ended');
  return ended === undefined ? null : { ...ended.fields };
}

describe('a hook agent\'s child events', () => {
  test('its result sends it to Customs, where its report is judged', () => {
    const fixture = applied(hookJob('running'), observationOf([{ sequence: 1, origin: 'agent', line: fakeResultLine({ verdict: 'yes', findings: [] }) }], { verdict: 'lost' }));
    expect(fixture.board.jobById('J7')?.state).toBe('in-customs');
  });

  test('a session that ended with no result could not run, and is no crash to resume', () => {
    const fixture = applied(hookJob('running'), observationOf([], EXITED_CLEANLY));
    expect(fixture.board.jobById('J7')).toBeUndefined();
    expect(endedFieldsOf(fixture)).toEqual({ outcome: 'could-not-run', cause: 'no-verdict', deniedPermissions: [] });
  });

  test('one stopped at its bound in turns could not run once its child is gone, and one User stopped names the stop', () => {
    expect(endedFieldsOf(applied(hookJob('stopping'), observationOf([], EXITED_CLEANLY))))
      .toEqual({ outcome: 'could-not-run', cause: 'turn-bound-reached', deniedPermissions: [] });
    expect(endedFieldsOf(applied(hookJob('stopping', { stopRequest: 'stop' }), observationOf([], EXITED_CLEANLY))))
      .toEqual({ outcome: 'could-not-run', cause: 'stopped', deniedPermissions: [] });
  });
});
