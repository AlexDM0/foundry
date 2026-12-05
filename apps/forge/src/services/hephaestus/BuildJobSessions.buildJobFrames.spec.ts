/**
 * A build job's wind-down, quit and stop frames to the board's Talos, a recording one answering for it: a frame Talos did not take is sent on
 * a later pass, a frame whose marker was written never again, a child no longer live gets nothing, a session resumed after a red handoff
 * gets its own wind-down counted from the resume, and a session winds down at the bound in turns its job's first launch recorded, else at
 * the default bound of the step its role stands for.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join }                      from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { RedHandoffFacts }                                            from '../../adapters/red-handoff/RedHandoffIngestion.ts';
import type { Job }                                                        from '../../domain/tracker-model/@types/Job.ts';
import { DEFAULT_BOUND_TURNS_OF_STEP }                                     from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { DISPATCH_PROTOCOL }                                               from '../../shared/constants/DispatchProtocol.ts';
import { RED_HANDOFF_RESUME_CALL_BUDGET, SESSION_STOP_GRACE_MILLISECONDS } from '../../shared/constants/HephaestusLimits.ts';
import { type FrameRecordingTalos, frameRecordingTalos }                   from '../../testing/FrameRecordingTalos.ts';
import { nativePlatformPorts }                                             from '../../testing/NativePlatformPorts.ts';
import { PlantedChild }                                                    from '../../testing/PlantedChild.ts';
import { createScratchDirectory, removeScratchDirectory }                  from '../../testing/ScratchWorkspace.ts';
import { sentActLinesOf }                                                  from '../../testing/SentActLines.ts';
import { type BuildJobFrameRequest, BuildJobSessions }                     from './BuildJobSessions.ts';
import { jobFolderIn }                                                     from './HephaestusFiles.ts';
import { RedHandoff }                                                      from './RedHandoff.ts';
import { SessionBounds }                                                   from './SessionBounds.ts';

function buildJob(overrides: Partial<Job> = {}): Job {
  return {
    id:                 'J2',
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
    ...overrides,
  };
}

function redHandoffFactsIn(jobFolder: string): RedHandoffFacts {
  return {
    kind:                'gate',
    name:                'tests',
    command:             'bun test',
    fixCommand:          null,
    commit:              'example-commit',
    exitCode:            1,
    gateFailureNotePath: RedHandoff.gateFailureNotePathOf(jobFolder),
    fullLogPath:         join(jobFolder, 'gate.log'),
    resume:              1,
    resumesAllowed:      2,
    callBudget:          RED_HANDOFF_RESUME_CALL_BUDGET,
    interruptedInstance: 1,
  };
}


describe('a build job\'s frames to its session', () => {
  let trackerDirectory = '';
  let talos: FrameRecordingTalos;
  let request: BuildJobFrameRequest;

  beforeEach(() => {
    trackerDirectory = createScratchDirectory('build-frames');
    talos            = frameRecordingTalos(trackerDirectory, nativePlatformPorts());
    request = {
      boardChildren:   talos.boardChildren,
      trackerDirectory,
      agentAdapter:    { chatLineOf: (message) => `chat:${message}` },
      windDownMessage: 'Example wind-down',
    };
  });

  afterEach(() => {
    removeScratchDirectory(trackerDirectory);
  });

  /** The job's session at `instance`, live under the board's Talos. */
  function plantLiveSession(job: Job, instance = 1): void {
    talos.plantLiveChild(jobFolderIn(trackerDirectory, job.id), instance);
  }

  /** The client entries of the frames Talos took while `during` ran. */
  async function framesSentWhile(during: () => Promise<void>): Promise<readonly string[]> {
    const framesBefore = talos.frames().length;
    await during();
    return sentActLinesOf(talos.frames().slice(framesBefore));
  }

  /** A pass Talos answers nothing of, then two it answers: the frames it took and the marker after each phase. */
  async function passesAcrossARefusal(job: Job, marker: string): Promise<{ markedWhileRefusing: boolean; frames: readonly string[]; marked: boolean }> {
    plantLiveSession(job);
    const markerPath = join(jobFolderIn(trackerDirectory, job.id), marker);
    talos.answers(false);
    await BuildJobSessions.deliverBuildJobFrames(request, job, 0);
    talos.answers(true);
    const markedWhileRefusing = existsSync(markerPath);
    const frames = await framesSentWhile(async () => {
      await BuildJobSessions.deliverBuildJobFrames(request, job, 0);
      await BuildJobSessions.deliverBuildJobFrames(request, job, 0);
    });
    return { markedWhileRefusing, frames, marked: existsSync(markerPath) };
  }

  test('a stopping job\'s stop frame reaches Talos on the pass after one it answered nothing of, marked only then and sent once', async () => {
    const outcome = await passesAcrossARefusal(buildJob({ state: 'stopping' }), 'stop-sent');
    expect(outcome).toEqual({ markedWhileRefusing: false, frames: [JSON.stringify({ act: 'stop', graceMilliseconds: SESSION_STOP_GRACE_MILLISECONDS })], marked: true });
  });

  test('an in-customs job\'s quit at its turn end, never a close, reaches Talos on the pass after one it answered nothing of, marked only then and sent once', async () => {
    const outcome = await passesAcrossARefusal(buildJob({ state: 'in-customs' }), 'input-closed');
    expect(outcome).toEqual({ markedWhileRefusing: false, frames: [JSON.stringify({ act: 'quit-at-turn-end' })], marked: true });
  });

  test('a job over its call budget is sent its wind-down turn on the pass after a refused one', async () => {
    const job = buildJob();
    plantLiveSession(job);
    const calls = DISPATCH_PROTOCOL.BUILDER_API_CALL_BUDGET;
    talos.answers(false);
    await BuildJobSessions.deliverBuildJobFrames(request, job, calls);
    talos.answers(true);
    const frames = await framesSentWhile(async () => {
      await BuildJobSessions.deliverBuildJobFrames(request, job, calls);
    });
    expect(frames).toEqual([JSON.stringify({ act: 'write-line', line: 'chat:Example wind-down' })]);
  });

  test('a session winds down at the bound in turns its job\'s first launch recorded, not the default', async () => {
    const job = buildJob();
    SessionBounds.recordSessionBound(jobFolderIn(trackerDirectory, job.id), 40);
    plantLiveSession(job);
    const frames = await framesSentWhile(async () => {
      await BuildJobSessions.deliverBuildJobFrames(request, job, 39);
      await BuildJobSessions.deliverBuildJobFrames(request, job, 40);
    });
    expect(frames).toEqual([JSON.stringify({ act: 'write-line', line: 'chat:Example wind-down' })]);
  });

  test.each([
    ['build', 'builder', DEFAULT_BOUND_TURNS_OF_STEP.builder],
    ['review', 'reviewer', DEFAULT_BOUND_TURNS_OF_STEP.reviewer],
    ['bring-up', 'reviewer', DEFAULT_BOUND_TURNS_OF_STEP.reviewer],
    ['merge-agent', 'builder', DEFAULT_BOUND_TURNS_OF_STEP.builder],
    ['merge-agent', 'reviewer', DEFAULT_BOUND_TURNS_OF_STEP.reviewer],
    ['merge-agent', 'conflict-re-reviewer', DEFAULT_BOUND_TURNS_OF_STEP.reviewer],
  ] as const)('a %s job as %s with no recorded bound has the default bound of the step it stands for, %d turns', (kind, role, boundTurns) => {
    expect(BuildJobSessions.attemptCallBudgetOf(trackerDirectory, buildJob({ kind, role }))).toBe(boundTurns);
  });

  test('a session resumed after a red handoff is sent its own wind-down at the resume budget, counted from the resume', async () => {
    const job = buildJob({ childInstance: 2 });
    const jobFolder = jobFolderIn(trackerDirectory, job.id);
    RedHandoff.writeRedHandoff(jobFolder, redHandoffFactsIn(jobFolder), 'expected 2, received 3');
    writeFileSync(join(jobFolder, 'wind-down-sent'), '');
    plantLiveSession(job, 2);
    const frames = await framesSentWhile(async () => {
      await BuildJobSessions.deliverBuildJobFrames(request, job, RED_HANDOFF_RESUME_CALL_BUDGET - 1);
      await BuildJobSessions.deliverBuildJobFrames(request, job, RED_HANDOFF_RESUME_CALL_BUDGET);
    });
    expect(frames).toEqual([JSON.stringify({ act: 'write-line', line: 'chat:Example wind-down' })]);
    expect(existsSync(join(jobFolder, 'wind-down-sent-2'))).toBe(true);
  });

  test('a frame taken before a Hephaestus restart is not sent again by the restarted one', async () => {
    const job = buildJob({ state: 'stopping' });
    plantLiveSession(job);
    const beforeRestart = await framesSentWhile(async () => {
      await BuildJobSessions.deliverBuildJobFrames(request, job, 0);
    });
    const restartedRequest: BuildJobFrameRequest = { ...request };
    const afterRestart = await framesSentWhile(async () => {
      await BuildJobSessions.deliverBuildJobFrames(restartedRequest, buildJob({ state: 'stopping' }), 0);
    });
    expect([beforeRestart.length, afterRestart]).toEqual([1, []]);
  });

  test('a child no longer live is sent nothing and leaves no marker', async () => {
    const job = buildJob({ state: 'stopping' });
    // A record that reads ended with no end is a child whose Talos was lost.
    PlantedChild.plantChildRecord({ boardFolder: trackerDirectory, childFolder: `jobs/${job.id}`, instance: 1 }, { state: 'ended', end: null });
    const frames = await framesSentWhile(async () => {
      await BuildJobSessions.deliverBuildJobFrames(request, job, 0);
    });
    expect([frames, existsSync(join(jobFolderIn(trackerDirectory, job.id), 'stop-sent'))]).toEqual([[], false]);
  });
});
