/**
 * The line merge of a track-merge ticket's build: the main tip is merged into the fresh worktree before the install and the builder, and
 * the build waits in `preparing` until the merge settles. A clean merge or a conflict starts the builder; a failed merge or a worktree that
 * could not be made opens `setup-failed`; a build of any other ticket never waits on it. Git answers from recorded answers.
 */
import { mkdirSync, realpathSync } from 'node:fs';
import { join }                    from 'node:path';

import { afterEach, expect, test } from 'bun:test';

import { createMergeSettlementWriter }                            from '../../adapters/merge-settlement/MergeSettlementWriter.ts';
import { createMergeSidesWriter }                                 from '../../adapters/merge-sides/MergeSidesWriter.ts';
import type { Job }                                               from '../../domain/tracker-model/@types/Job.ts';
import type { Pipeline }                                          from '../../domain/tracker-model/@types/Pipeline.ts';
import { Board }                                                  from '../../domain/tracker-model/Board.ts';
import { createLogger }                                           from '../../domain/tracker-model/Logger.ts';
import { pipelineRecordsOf }                                      from '../../domain/tracker-model/testing/PipelineRecordsOfPipeline.ts';
import { branchNamesOf }                                          from '../../shared/BranchNames.ts';
import { PRODUCT_NAMES }                                          from '../../shared/constants/ProductNames.ts';
import { boardFixture, ticketFixture }                            from '../../testing/BoardFixtures.ts';
import { frameRecordingTalos }                                    from '../../testing/FrameRecordingTalos.ts';
import { nativePlatformPorts }                                    from '../../testing/NativePlatformPorts.ts';
import { ancestryAsked, commitResolved, stepIn }                  from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit }                                         from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }         from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                  from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                                  from '../tracker/BoardTransaction.ts';
import type { BuildJobObservation, LineMergeStep, SetupProgress } from './@types/BuildJobObservation.ts';
import type { JobLaunchContext }                                  from './@types/JobLaunchContext.ts';
import { BuildJobPass }                                           from './BuildJobPass.ts';
import { LineMerge }                                              from './LineMerge.ts';
import { JOB_FILES, WorktreeJobs }                                from './WorktreeJobs.ts';

const AT = '2026-11-28T10:00:00+01:00';
const PIPELINE: Pipeline = {
  version: 5, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }, review: { name: 'Review' }
};
const TRACK_KEY = 'example';
const TRACK_TIP = '5'.repeat(40);
const MAIN_TIP = '1'.repeat(40);

const recordedGit = useRecordedGit();

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) removeScratchDirectory(folder);
});

interface LineMergeScene {
  board:     Board;
  context:   JobLaunchContext;
  worktree:  string;
  job:       () => Readonly<Job>;
  jobFolder: string;
  hold:      (lineMerge: LineMergeStep, setup?: SetupProgress) => void;
}

/** The scene's ticket merges track `example` to main, or with `trackMerge` false is a ticket of that track; its build stands in `preparing`. */
function lineMergeScene(trackMerge = true): LineMergeScene {
  const repository = realpathSync(createScratchDirectory('line-merge'));
  const monitorFolder = createScratchDirectory('m');
  folders.push(repository, monitorFolder);
  mkdirSync(join(repository, '.git'));
  const worktree = join(repository, PRODUCT_NAMES.WORKTREES_FOLDER, 'ticket-012');
  mkdirSync(worktree, { recursive: true });
  const trackerDirectory = join(repository, '.example-tracker');
  const { progress, tickets } = boardFixture({
    tickets: [ticketFixture({
      id: '012', status: 'in-progress', task: 1, epics: [TRACK_KEY], ...(trackMerge ? { trackMerge: 'merge-to-main' } : {})
    })],
  });
  const board = new Board({
    progress,
    tickets,
    epics: [{
      frontmatter: {
        key: TRACK_KEY, title: 'Example track', slot: 1, track: { kind: 'normal' }, extra: []
      },
      body: ''
    }],
    logger:          createLogger(() => undefined),
    pipelineRecords: pipelineRecordsOf(PIPELINE),
  });
  const { job } = board.launchJob({
    kind: 'build', role: 'builder', ticketIds: ['012'], parentJobId: null, attempt: 1, target: trackMerge ? 'main' : `track-${TRACK_KEY}`
  }, AT);
  board.moveJob(job.id, 'preparing', AT);
  const talos = frameRecordingTalos(trackerDirectory, nativePlatformPorts());
  const context = {
    platformPorts: nativePlatformPorts(),
    workspace:     { rootDirectory: repository, trackerDirectory },
    monitorFolder,
    mainLine:      'main',
    branchNames:   branchNamesOf(null),
    boardChildren: talos.boardChildren,
    log:           () => undefined,
  } as unknown as JobLaunchContext;
  const change = { board, at: AT } as unknown as BoardTransaction;
  const current = (): Readonly<Job> => board.jobById(job.id) ?? job;
  const hold = (lineMerge: LineMergeStep, setup: SetupProgress = 'installed'): void => {
    const observation: BuildJobObservation = {
      jobId:            job.id,
      setup,
      installStepRuns:  [],
      calls:            0,
      report:           undefined,
      agentEnd:         null,
      gate:             { verdict: 'pending' },
      sandboxRefusal:   null,
      targetCatchUp:    { verdict: 'not-checked' },
      lineMerge,
      mainMerge:        null,
      conflictReReview: null,
    };
    BuildJobPass.applyBuildJobObservations(change, context, [observation]);
  };
  return {
    board, context, worktree, job: current, jobFolder: WorktreeJobs.jobFolderOf(context.workspace, job), hold
  };
}

test('the step reads from the job folder: not started, then conflicted with the main tip it took, or failed', () => {
  const scene = lineMergeScene();
  expect(LineMerge.lineMergeOf(scene.context, scene.job())).toEqual({ verdict: 'not-started' });

  mkdirSync(scene.jobFolder, { recursive: true });
  createMergeSidesWriter(join(scene.jobFolder, JOB_FILES.lineMerge)).write({ startTip: TRACK_TIP, mergedTip: MAIN_TIP });
  createMergeSettlementWriter(join(scene.jobFolder, JOB_FILES.lineMergeSettlement)).write({ verdict: 'conflicted', conflictedFiles: ['cart.ts'] });
  expect(LineMerge.lineMergeOf(scene.context, scene.job())).toEqual({ verdict: 'conflicted', mainTip: MAIN_TIP, conflictedFiles: ['cart.ts'] });
  expect(LineMerge.lineMergeIsSettled(LineMerge.lineMergeOf(scene.context, scene.job()))).toBe(true);
});

test('a track-merge ticket\'s build waits in preparing until its line merge settles, then its builder starts', () => {
  const scene = lineMergeScene();
  scene.hold({ verdict: 'merging' });
  expect(scene.job().state).toBe('preparing');
  scene.hold({ verdict: 'not-started' });
  expect(scene.job().state).toBe('preparing');
  scene.hold({ verdict: 'conflicted', mainTip: MAIN_TIP, conflictedFiles: ['cart.ts'] });
  expect(scene.job().state).toBe('running');
});

test('a failed line merge opens setup-failed and ends the build, and a build of a ticket that merges no track never waits on it', () => {
  const failing = lineMergeScene();
  failing.hold({ verdict: 'failed', storedReason: 'merge-not-committed' });
  expect(failing.board.incidents().map((incident) => incident.kind)).toEqual(['setup-failed']);
  expect(failing.board.jobById(failing.job().id)).toBeUndefined();

  const trackTicket = lineMergeScene(false);
  trackTicket.hold({ verdict: 'not-started' });
  expect(trackTicket.job().state).toBe('running');
});

test('a track-merge build whose worktree could not be made opens setup-failed and ends, never waiting on a line merge that cannot start', () => {
  for (const setup of ['worktree-failed', 'worktree-unnormalised'] as const) {
    const scene = lineMergeScene();
    scene.hold({ verdict: 'not-started' }, setup);
    expect(scene.board.incidents().map((incident) => incident.kind)).toEqual(['setup-failed']);
    expect(scene.board.jobById(scene.job().id)).toBeUndefined();
  }
});

testWhenGitIsRecorded('a worktree that already holds the main tip records it and settles merged at once, merging nothing', async () => {
  const scene = lineMergeScene();
  await recordedGit.playStage([
    stepIn(scene.worktree, commitResolved('HEAD', TRACK_TIP)),
    commitResolved('refs/heads/main', MAIN_TIP),
    stepIn(scene.worktree, commitResolved('HEAD', TRACK_TIP)),
    stepIn(scene.worktree, ancestryAsked(MAIN_TIP, TRACK_TIP, true)),
  ], () => LineMerge.mergeMainIntoFreshWorktree(scene.context, scene.job()));

  expect(LineMerge.lineMergeOf(scene.context, scene.job())).toEqual({ verdict: 'merged', mainTip: MAIN_TIP });
});
