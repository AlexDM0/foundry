/**
 * A job whose child ended before its session started, still launching: it ends failed with the cause `session-never-started`, so no job
 * stays launching on a child that is gone. A child still alive, or one that started in the same events, leaves it to its session.
 */
import { join } from 'node:path';

import { afterEach, expect, test } from 'bun:test';

import type { EventLogEntry }                             from '../../domain/talos/EventLog.ts';
import type { Job, JobState }                             from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                 from '../../domain/tracker-model/@types/LogRecord.ts';
import { boardFixture, type BoardFixture }                from '../../testing/BoardFixtures.ts';
import { fakeAgentAdapter }                               from '../../testing/FakeAgentAdapter.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import type { BoardTransaction }                          from '../tracker/BoardTransaction.ts';
import type { BoardChildren }                             from './BoardChildren.ts';
import { ChildEvents }                                    from './ChildEvents.ts';
import type { ChildObservation }                          from './PassObservation.ts';

const AT = '2026-12-15T13:00:00+01:00';

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

function pipelineAgentJob(state: JobState): Job {
  return {
    id:                 'J1',
    kind:               'pipeline-agent',
    role:               'pipeline-agent',
    ticketIds:          [],
    parentJobId:        null,
    attempt:            1,
    target:             null,
    state,
    childInstance:      1,
    eventCursor:        { instance: 1, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
  };
}

const SPAWN_REFUSED: ChildObservation['liveness'] = {
  verdict: 'ended',
  end:     {
    reason: 'spawn-failed', exitCode: null, signal: null, detail: 'Error: ENOENT: no such file or directory, posix_spawn \'/example/bin/agent\'', runMilliseconds: 0
  },
};

function observationOf(liveness: ChildObservation['liveness'], events: readonly EventLogEntry[] = []): ChildObservation {
  return {
    jobId: 'J1', instance: 1, liveness, events, recognisedEndings: [], lostCause: null, forcedStopRefusals: { refusals: 0, treeProcessIds: [] }, sessionStarted: false
  };
}

function applied(job: Job, observation: ChildObservation): BoardFixture {
  const fixture = boardFixture();
  fixture.progress.jobs = [job];
  const trackerDirectory = createScratchDirectory('launching-child-events');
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

test('a launching job whose spawn the system refused ends failed, its session never started', () => {
  const fixture = applied(pipelineAgentJob('launching'), observationOf(SPAWN_REFUSED));

  expect(fixture.board.jobById('J1')).toBeUndefined();
  expect(endedFieldsOf(fixture)).toMatchObject({ outcome: 'failed', cause: 'session-never-started' });
});

test('a launching job whose child still runs keeps launching', () => {
  const fixture = applied(pipelineAgentJob('launching'), observationOf({ verdict: 'live', state: 'starting' }));

  expect(fixture.board.jobById('J1')?.state).toBe('launching');
  expect(endedFieldsOf(fixture)).toBeNull();
});
