/**
 * The gate set a ticket job runs by its line: a job landing on a proto-track writes the manifest of the track's own set and is stamped with
 * it, and a review that ran nothing keeps the track set's stamp, or its green would read stale every round; a job on a normal track or on
 * the main line runs the board's. Git answers the tree reads from the recordings of `src/testing/RecordedGit.ts`.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join }                    from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { createJobStartWriter }                                  from '../../adapters/job-start/JobStartWriter.ts';
import type { Job }                                              from '../../domain/tracker-model/@types/Job.ts';
import type { Pipeline }                                         from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                                            from '../../domain/tracker-model/Board.ts';
import { PipelineUtil }                                          from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { branchNamesOf }                                         from '../../shared/BranchNames.ts';
import { PRODUCT_NAMES }                                         from '../../shared/constants/ProductNames.ts';
import { boardFixture, epicFixture, ticketFixture }              from '../../testing/BoardFixtures.ts';
import { nativePlatformPorts }                                   from '../../testing/NativePlatformPorts.ts';
import { GIT_CALL_SHAPES, useRecordedGit, type RecordedGitStep } from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }        from '../../testing/ScratchWorkspace.ts';
import { EVERY_TALOS_IS_LIVE, talosChildReadingsWith }           from '../../testing/TalosChildReadings.ts';
import { testWhenGitIsRecorded }                                 from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                                 from '../tracker/BoardTransaction.ts';
import type { BuildJobObservation }                              from './@types/BuildJobObservation.ts';
import type { JobLaunchContext }                                 from './@types/JobLaunchContext.ts';
import { BuildJobPass }                                          from './BuildJobPass.ts';
import { jobFolderIn }                                           from './HephaestusFiles.ts';

const PROTO_TRACK_KEY = 'example-proto';
const NORMAL_TRACK_KEY = 'example-normal';
const TRACK_BRANCH_PREFIX = branchNamesOf(null).trackBranchPrefix;
const START_COMMIT = 'example-start-commit';
const SETTLED_AT = '2026-11-28T10:00:00+01:00';
const EXAMPLE_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

/** The board's set, and a proto-track's own set that differs from it in every phase. */
const PIPELINE: Pipeline = {
  version: 5,
  prepare: [],
  gates:   [{ name: 'tests', run: 'bun test' }, { name: 'lint', run: 'bun run lint' }],
  phases:  { build: ['tests', 'lint'], review: ['tests', 'lint'], merge: ['tests', 'lint'] },
  review:  { name: 'Review' },
  tracks:  {
    [PROTO_TRACK_KEY]: {
      gates:  [{ name: 'track-audit', run: 'bun run audit' }],
      phases: { build: ['track-audit'], review: ['track-audit'], merge: [] },
    },
  },
};
const PROTO_TRACK_PIPELINE = PipelineUtil.trackPipelineOf(PIPELINE, PROTO_TRACK_KEY);

const recordedGit = useRecordedGit();
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) removeScratchDirectory(folder);
});

const HEAD_ON_THE_START_TREE: RecordedGitStep = { gitArguments: ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}'], answeredAs: GIT_CALL_SHAPES.TREE_OF_AN_EMPTY_COMMIT };

interface GatingScene {
  context:     JobLaunchContext;
  gateRunFile: string;
}

/** A ticket worktree folder whose job `J2` started on `START_COMMIT`, as `recordJobStart` writes it. */
function gatingScene(): GatingScene {
  const rootDirectory = createScratchDirectory('proto-track-gating');
  folders.push(rootDirectory);
  mkdirSync(join(rootDirectory, PRODUCT_NAMES.WORKTREES_FOLDER, 'ticket-001'), { recursive: true });
  const trackerDirectory = join(rootDirectory, '.example-tracker');
  const jobFolder = jobFolderIn(trackerDirectory, 'J2');
  mkdirSync(jobFolder, { recursive: true });
  createJobStartWriter(join(jobFolder, 'start.json')).write({ startCommit: START_COMMIT, contentHashAtLaunch: '', launchSnapshot: { refs: {}, hooksFolderDigest: null } });
  const platformPorts = nativePlatformPorts();
  const context = {
    platformPorts,
    boardChildren: talosChildReadingsWith(platformPorts, trackerDirectory, EVERY_TALOS_IS_LIVE),
    workspace:     { rootDirectory, trackerDirectory },
    agentAdapter:  { eventsOf: () => [] },
    branchNames:   branchNamesOf(null),
    mainLine:      'main',
    log:           () => undefined,
  } as unknown as JobLaunchContext;
  return { context, gateRunFile: join(jobFolder, 'gate-run.json') };
}

/** The manifest a build job of ticket `001` landing on `target` writes at its run's start. */
async function buildManifestOf(target: string): Promise<unknown> {
  const scene = gatingScene();
  const job = {
    id: 'J2', kind: 'build', state: 'gating', ticketIds: ['001'], childInstance: 1, target
  } as unknown as Job;
  const gate = await recordedGit.playStage([HEAD_ON_THE_START_TREE], () => Promise.resolve(BuildJobPass.observeBuildJobs(scene.context, [job], PIPELINE)[0]?.gate));
  expect(gate).toMatchObject({ verdict: 'running', stepIndex: 0 });
  return JSON.parse(readFileSync(scene.gateRunFile, 'utf8'));
}

describe('a build job\'s gate run', () => {
  testWhenGitIsRecorded('on a proto-track runs the track\'s own build gates, under the track set\'s phase hash', async () => {
    expect(await buildManifestOf(`${TRACK_BRANCH_PREFIX}${PROTO_TRACK_KEY}`)).toEqual({
      version:   1,
      phase:     'build',
      phaseHash: PipelineUtil.phaseHashOf(PROTO_TRACK_PIPELINE, 'build'),
      prepare:   [],
      gates:     [{ name: 'track-audit', run: 'bun run audit' }],
    });
  });

  testWhenGitIsRecorded('on a normal track runs the board\'s build gates', async () => {
    expect(await buildManifestOf(`${TRACK_BRANCH_PREFIX}${NORMAL_TRACK_KEY}`)).toEqual({
      version: 1, phase: 'build', phaseHash: PipelineUtil.phaseHashOf(PIPELINE, 'build'), prepare: [], gates: PIPELINE.gates
    });
  });

  testWhenGitIsRecorded('on the main line runs the board\'s build gates', async () => {
    expect(await buildManifestOf('main')).toEqual({
      version: 1, phase: 'build', phaseHash: PipelineUtil.phaseHashOf(PIPELINE, 'build'), prepare: [], gates: PIPELINE.gates
    });
  });
});

interface ReviewScene {
  board: Board;
  jobId: string;
}

/**
 * Ticket `001` on `epicKey` (none: the main line) green under the set its line runs, and its reviewer, whose review is recorded, gating
 * again after a resume: its settlement moves it on to `merging-main` without the git the review's own settlement asks.
 */
function reviewSceneOn(epicKey: string | null, target: string): ReviewScene {
  const { board } = boardFixture({
    pipeline: PIPELINE,
    epics:    [
      epicFixture({ key: PROTO_TRACK_KEY, slot: 1, track: { kind: 'proto' } }),
      epicFixture({ key: NORMAL_TRACK_KEY, slot: 2, track: { kind: 'normal' } }),
    ],
    tickets: [ticketFixture({ id: '001', status: 'in-review', ...(epicKey === null ? {} : { epics: [epicKey] }) })],
  });
  board.recordPipelineJudgedBy('001', EXAMPLE_TREE, board.gateRunStampOf('review', '001'), SETTLED_AT);
  const { job } = board.launchJob({
    kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target
  }, SETTLED_AT);
  board.startReviewBar('001', { round: 1, owner: job.id }, SETTLED_AT);
  for (const state of ['preparing', 'running', 'in-customs', 'gating'] as const) board.moveJob(job.id, state, SETTLED_AT);
  board.recordReview('001', {
    verdict:                 'released',
    reviewStartCommit:       START_COMMIT,
    fixReworkedCodeLines:    0,
    rebaseReworkedCodeLines: 0,
    totalReworkedCodeLines:  0,
    builderChangedFiles:     1,
    builderInsertions:       1,
    builderDeletions:        0,
    claims:                  [],
    findings:                [],
  }, SETTLED_AT);
  return { board, jobId: job.id };
}

type JudgedGate = Extract<BuildJobObservation['gate'], { verdict: 'judged' }>;

const RAN_NOTHING: JudgedGate = {
  verdict: 'judged', treeId: EXAMPLE_TREE, outcome: 'passed', step: null, output: '', ran: false, manifest: null, cacheReports: [], stepRuns: []
};

/** The scene's reviewer settled on a judged run, by default one that ran no gate: it left the tree the build's gates passed. */
function settleAReviewThatRanNothing(scene: ReviewScene, gate: JudgedGate = RAN_NOTHING): void {
  const change = { board: scene.board, at: SETTLED_AT } as unknown as BoardTransaction;
  BuildJobPass.applyBuildJobObservations(change, gatingScene().context, [{
    jobId:            scene.jobId,
    setup:            'installed',
    installStepRuns:  [],
    calls:            1,
    report:           { headCommit: START_COMMIT },
    agentEnd:         null,
    gate,
    sandboxRefusal:   null,
    targetCatchUp:    { verdict: 'not-checked' },
    lineMerge:        { verdict: 'not-started' },
    mainMerge:        null,
    conflictReReview: null,
  }]);
}

describe('a review that ran no gate', () => {
  test('on a proto-track keeps the track set\'s review stamp, so its green stays current', () => {
    const scene = reviewSceneOn(PROTO_TRACK_KEY, `${TRACK_BRANCH_PREFIX}${PROTO_TRACK_KEY}`);

    settleAReviewThatRanNothing(scene);

    expect(scene.board.gateRunStampOf('review', '001')?.phaseHash).toBe(PipelineUtil.phaseHashOf(PROTO_TRACK_PIPELINE, 'review'));
    expect(scene.board.greenIsCurrent('001', EXAMPLE_TREE, 'review')).toBe(true);
    expect(scene.board.jobById(scene.jobId)?.state).toBe('merging-main');
  });

  test('on a normal track keeps the board\'s review stamp', () => {
    const scene = reviewSceneOn(NORMAL_TRACK_KEY, `${TRACK_BRANCH_PREFIX}${NORMAL_TRACK_KEY}`);

    settleAReviewThatRanNothing(scene);

    expect(scene.board.gateRunStampOf('review', '001')?.phaseHash).toBe(PipelineUtil.phaseHashOf(PIPELINE, 'review'));
    expect(scene.board.greenIsCurrent('001', EXAMPLE_TREE, 'review')).toBe(true);
  });

  test('on the main line keeps the board\'s review stamp', () => {
    const scene = reviewSceneOn(null, 'main');

    settleAReviewThatRanNothing(scene);

    expect(scene.board.gateRunStampOf('review', '001')?.phaseHash).toBe(PipelineUtil.phaseHashOf(PIPELINE, 'review'));
    expect(scene.board.greenIsCurrent('001', EXAMPLE_TREE, 'review')).toBe(true);
  });
});

describe('a review whose gates ran and reported their cache', () => {
  const ranAndReported = (pipeline: Readonly<Pipeline>): JudgedGate => ({
    ...RAN_NOTHING,
    ran:          true,
    manifest:     { ...PipelineUtil.gateRunStampOf(pipeline, 'review'), prepare: [], gates: [] },
    cacheReports: [{ gateName: 'tests', cacheReport: 'hit' }],
  });
  const gateRanFieldsOf = (board: Board): unknown[] => board.logRecordsSoFar().flatMap((record) => (record.kind === 'gate-ran' ? [record.fields] : []));

  test('on a proto-track logs the track whose set ran, so its cache mark stays off the board\'s gate', () => {
    const scene = reviewSceneOn(PROTO_TRACK_KEY, `${TRACK_BRANCH_PREFIX}${PROTO_TRACK_KEY}`);

    settleAReviewThatRanNothing(scene, ranAndReported(PROTO_TRACK_PIPELINE));

    expect(gateRanFieldsOf(scene.board)).toEqual([{
      tree: EXAMPLE_TREE, outcome: 'passed', cached: false, cacheReports: { phase: 'review', gates: [{ gateName: 'tests', cacheReport: 'hit' }] }, track: PROTO_TRACK_KEY
    }]);
  });

  test('on the main line logs no track', () => {
    const scene = reviewSceneOn(null, 'main');

    settleAReviewThatRanNothing(scene, ranAndReported(PIPELINE));

    expect(gateRanFieldsOf(scene.board)).toEqual([{
      tree: EXAMPLE_TREE, outcome: 'passed', cached: false, cacheReports: { phase: 'review', gates: [{ gateName: 'tests', cacheReport: 'hit' }] }
    }]);
  });
});
