/**
 * Which gate steps a gating job runs and how each line is judged: a build only the build phase's gates, each prepare step a process of its
 * own, once per worktree and again after a merge of the main line, a line past the run's own stop could not run, a paused or lost line
 * never judged, and a run fixed by its manifest. Git answers from the recordings of `src/testing/RecordedGit.ts`.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs';
import { basename, dirname, join } from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { GATE_RUN_MANIFEST_FORMAT_VERSION, type GateRunManifest } from '../../adapters/gate-manifest/GateRunManifestIngestion.ts';
import { createJobStartWriter }                                   from '../../adapters/job-start/JobStartWriter.ts';
import { createMergeSettlementWriter }                            from '../../adapters/merge-settlement/MergeSettlementWriter.ts';
import { createMergeSidesWriter }                                 from '../../adapters/merge-sides/MergeSidesWriter.ts';
import { STEP_VERDICT_FORMAT_VERSION }                            from '../../adapters/step-verdict/StepVerdictIngestion.ts';
import type { ChildEnd }                                          from '../../domain/talos/ChildRecord.ts';
import type { InterruptionCause, Job }                            from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                         from '../../domain/tracker-model/@types/LogRecord.ts';
import type { PipelineDefinition }                                from '../../domain/tracker-model/@types/Pipeline.ts';
import type { GateFields }                                        from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { AppliedPipelineUtil }                                    from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { FailedPassUtil }                                         from '../../domain/tracker-model/utils/FailedPassUtil.ts';
import { branchNamesOf }                                          from '../../shared/BranchNames.ts';
import { LINE_TIME_BOUND_MILLISECONDS }                           from '../../shared/constants/HephaestusLimits.ts';
import { PRODUCT_NAMES }                                          from '../../shared/constants/ProductNames.ts';
import { boardFixture, refusalDetailOf, ticketFixture }           from '../../testing/BoardFixtures.ts';
import { nativePlatformPorts }                                    from '../../testing/NativePlatformPorts.ts';
import {
  appliedPipelineOf,
  definitionWithGates,
  definitionWithGatesInEveryPhase,
  exampleGateOf,
  examplePrepareStepOf,
  runShapeOf
} from '../../testing/PipelineRecordsOfDefinition.ts';
import { PlantedChild }   from '../../testing/PlantedChild.ts';
import { commitResolved } from '../../testing/RecordedAirlockGit.ts';
import {
  GIT_CALL_SHAPES,
  type GitCallShape,
  type RecordedGitStage,
  type RecordedGitStep,
  useRecordedGit
} from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { pipelineVersionOf }                              from '../../testing/StoredPipelineRecords.ts';
import { EVERY_TALOS_IS_LIVE, talosChildReadingsWith }    from '../../testing/TalosChildReadings.ts';
import { testWhenGitIsRecorded }                          from '../../testing/ToolGuard.ts';
import { GateRun }                                        from '../lifecycle/GateRun.ts';
import type { BoardTransaction }                          from '../tracker/BoardTransaction.ts';
import type { BuildJobObservation }                       from './@types/BuildJobObservation.ts';
import type { GateRunPlace }                              from './@types/JobGateRun.ts';
import type { JobLaunchContext }                          from './@types/JobLaunchContext.ts';
import { BringUps }                                       from './BringUps.ts';
import { BuildJobPass }                                   from './BuildJobPass.ts';
import { jobFolderIn }                                    from './HephaestusFiles.ts';
import { JobGateRuns }                                    from './JobGateRuns.ts';
import { JobPreparation }                                 from './JobPreparation.ts';
import { TARGET_GATE_RUN }                                from './TargetCatchUps.ts';
import { TicketGatePipelines }                            from './TicketGatePipelines.ts';

const PIPELINE: PipelineDefinition = definitionWithGatesInEveryPhase([exampleGateOf('gate-1', 'tests', 'true'), exampleGateOf('gate-2', 'lint', 'true')]);
const START_COMMIT = 'example-start-commit';
const SETTLED_AT = '2026-10-30T10:00:00+01:00';
const EXAMPLE_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
/** A POSIX shell's exit when the line's command is not found, which the gating scene's native shell reads as could not run. */
const COMMAND_NOT_FOUND_EXIT_CODE = 127;

const recordedGit = useRecordedGit();
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) removeScratchDirectory(folder);
});

function treeOf(revision: string, answeredAs: GitCallShape): RecordedGitStep {
  return { gitArguments: ['rev-parse', '--verify', '--quiet', `${revision}^{tree}`], answeredAs };
}

const HEAD_ON_THE_START_TREE = treeOf('HEAD', GIT_CALL_SHAPES.TREE_OF_AN_EMPTY_COMMIT);
const START_TREE = treeOf(START_COMMIT, GIT_CALL_SHAPES.TREE_OF_AN_EMPTY_COMMIT);
const TRACKED_TREE_UNCHANGED: RecordedGitStep = { gitArguments: ['diff', '--no-ext-diff', 'HEAD', '--'], answeredAs: GIT_CALL_SHAPES.DIFF_OF_AN_UNCHANGED_TREE };

interface GatingScene {
  context: JobLaunchContext;
  jobOf:   (kind: 'build' | 'review') => Job;
}

/** A ticket worktree folder whose job started on `START_COMMIT`, as `recordJobStart` writes it. */
function gatingScene(): GatingScene {
  const rootDirectory = createScratchDirectory('job-gating');
  folders.push(rootDirectory);
  mkdirSync(join(rootDirectory, PRODUCT_NAMES.WORKTREES_FOLDER, 'ticket-001'), { recursive: true });
  const trackerDirectory = join(rootDirectory, '.example-tracker');
  const jobFolder = jobFolderIn(trackerDirectory, 'J2');
  mkdirSync(jobFolder, { recursive: true });
  createJobStartWriter(join(jobFolder, 'start.json')).write({ startCommit: START_COMMIT, launchSnapshot: { refs: {}, hooksFolderDigest: null } });
  const platformPorts = nativePlatformPorts();
  const context = {
    platformPorts,
    boardChildren: talosChildReadingsWith(platformPorts, trackerDirectory, EVERY_TALOS_IS_LIVE),
    workspace:     { rootDirectory, trackerDirectory },
    agentAdapter:  { eventsOf: () => [] },
    branchNames:   branchNamesOf(null),
  } as unknown as JobLaunchContext;
  const jobOf = (kind: 'build' | 'review'): Job => ({
    id: 'J2', kind, state: 'gating', ticketIds: ['001'], childInstance: 1
  }) as unknown as Job;
  return { context, jobOf };
}

function gateOf(scene: GatingScene, kind: 'build' | 'review', stage: RecordedGitStage, pipeline: PipelineDefinition = PIPELINE): Promise<unknown> {
  return recordedGit.playStage(stage, () => Promise.resolve(BuildJobPass.observeBuildJobs(scene.context, [scene.jobOf(kind)], () => appliedPipelineOf(pipeline))[0]?.gate));
}

testWhenGitIsRecorded('a review that left the tree it was given runs no gate and is judged passed', async () => {
  expect(await gateOf(gatingScene(), 'review', [HEAD_ON_THE_START_TREE, START_TREE])).toMatchObject({
    verdict: 'judged', outcome: 'passed', step: null, ran: false
  });
});

testWhenGitIsRecorded('a review that left the tree it was given waits on the first gate once its hold marked the green not current', async () => {
  const scene = gatingScene();
  writeFileSync(join(jobFolderIn(scene.context.workspace.trackerDirectory, 'J2'), 'regate-required'), 'example-tree\n');

  expect(await gateOf(scene, 'review', [HEAD_ON_THE_START_TREE])).toMatchObject({ verdict: 'running', stepIndex: 0 });
});

testWhenGitIsRecorded('a review that changed the tree waits on the first gate', async () => {
  const headOnAChangedTree = treeOf('HEAD', GIT_CALL_SHAPES.TREE_OF_A_COMMIT_WITH_A_FILE);

  expect(await gateOf(gatingScene(), 'review', [headOnAChangedTree, START_TREE])).toMatchObject({ verdict: 'running', stepIndex: 0 });
});

testWhenGitIsRecorded('a review whose start cannot be read is judged by no gate: its gate reads as the unreadable start', async () => {
  const scene = gatingScene();
  writeFileSync(join(jobFolderIn(scene.context.workspace.trackerDirectory, 'J2'), 'start.json'), '{"startCommit": ');

  const problem = { code: 'not-json', parserError: expect.any(String) };
  expect(await gateOf(scene, 'review', [HEAD_ON_THE_START_TREE])).toEqual({ verdict: 'unreadable-file', file: 'jobs/J2/start.json', problem });
});

testWhenGitIsRecorded('a build always waits on the first gate, even on the tree it started from', async () => {
  expect(await gateOf(gatingScene(), 'build', [HEAD_ON_THE_START_TREE])).toMatchObject({ verdict: 'running', stepIndex: 0 });
});

const TWO_PREPARE_STEPS: PipelineDefinition = {
  ...PIPELINE,
  prepareSteps: [
    examplePrepareStepOf('prepare-1', 'install', 'bun install'),
    examplePrepareStepOf('prepare-2', 'generate', 'bun run generate'),
  ],
};

/** One instance of a step's line, ended as Talos records the end. */
function endStepLine(scene: GatingScene, folderName: string, end: Partial<ChildEnd>, instance = 1): void {
  PlantedChild.plantChildRecord({ boardFolder: scene.context.workspace.trackerDirectory, childFolder: `jobs/J2/${folderName}`, instance }, {
    kind:                  'line',
    state:                 'ended',
    timeBoundMilliseconds: LINE_TIME_BOUND_MILLISECONDS,
    end:                   {
      reason: 'exited', exitCode: 0, signal: null, detail: null, runMilliseconds: 0, ...end
    },
  });
}

/** One instance of a step's line, exited with the given exit code. */
function endStepExited(scene: GatingScene, folderName: string, exitCode: number): void {
  endStepLine(scene, folderName, { exitCode });
}

function setupOf(scene: GatingScene): Promise<unknown> {
  const job = { ...scene.jobOf('build'), state: 'preparing' } as Job;
  return recordedGit.playStage([], () => Promise.resolve(BuildJobPass.observeBuildJobs(scene.context, [job], () => appliedPipelineOf(TWO_PREPARE_STEPS))[0]?.setup));
}

testWhenGitIsRecorded('each prepare step installs as a line of its own: installed only once every step exited 0', async () => {
  const scene = gatingScene();
  expect(await setupOf(scene)).toBe('installing');

  endStepExited(scene, 'install', 0);
  expect(await setupOf(scene)).toBe('installing');

  endStepExited(scene, 'install2', 0);
  expect(await setupOf(scene)).toBe('installed');
});

testWhenGitIsRecorded('a failed first prepare step fails the install without waiting on the second', async () => {
  const scene = gatingScene();
  endStepExited(scene, 'install', 1);

  expect(await setupOf(scene)).toBe('install-failed');
});

testWhenGitIsRecorded('an install step Talos stopped at the run\'s own stop could not run, which is no failed install', async () => {
  const scene = gatingScene();
  endStepLine(scene, 'install', { reason: 'time-bound', exitCode: null, signal: 'SIGTERM' });

  expect(await setupOf(scene)).toBe('install-cannot-run');
});

/** The scene's worktree made a linked worktree: its `.git` file points at a git folder of its own. */
function linkWorktree(scene: GatingScene): void {
  const { rootDirectory } = scene.context.workspace;
  const gitFolder = join(rootDirectory, 'repository-git', 'worktrees', 'ticket-001');
  mkdirSync(gitFolder, { recursive: true });
  writeFileSync(join(rootDirectory, PRODUCT_NAMES.WORKTREES_FOLDER, 'ticket-001', '.git'), `gitdir: ${gitFolder}\n`);
}

/** The setup a later job of the same ticket, `J3`, reads, which has run nothing of its own. */
function laterJobSetupOf(scene: GatingScene, pipeline: PipelineDefinition = TWO_PREPARE_STEPS): unknown {
  const laterJob = { ...scene.jobOf('build'), id: 'J3', state: 'preparing' } as Job;
  return BuildJobPass.observeBuildJobs(scene.context, [laterJob], () => appliedPipelineOf(pipeline))[0]?.setup;
}

describe('a worktree\'s install', () => {
  function installOfJ2Passed(scene: GatingScene): void {
    endStepExited(scene, 'install', 0);
    endStepExited(scene, 'install2', 0);
    JobPreparation.markWorktreePrepared(scene.context, scene.jobOf('build'), appliedPipelineOf(TWO_PREPARE_STEPS));
  }

  test('runs once per worktree: a later job on it installs nothing again', () => {
    const scene = gatingScene();
    linkWorktree(scene);
    expect(laterJobSetupOf(scene)).toBe('installing');

    installOfJ2Passed(scene);

    expect(laterJobSetupOf(scene)).toBe('installed');
  });

  test('runs again for a later job once the pipeline\'s prepare steps changed', () => {
    const scene = gatingScene();
    linkWorktree(scene);
    installOfJ2Passed(scene);

    const codegen = examplePrepareStepOf('prepare-3', 'codegen', 'bun run codegen');
    const anotherStep: PipelineDefinition = { ...TWO_PREPARE_STEPS, prepareSteps: [...TWO_PREPARE_STEPS.prepareSteps, codegen] };

    expect(laterJobSetupOf(scene, anotherStep)).toBe('installing');
  });

  test('runs again in a job that merged the main line into the worktree first', () => {
    const scene = gatingScene();
    linkWorktree(scene);
    installOfJ2Passed(scene);
    const laterJobFolder = jobFolderIn(scene.context.workspace.trackerDirectory, 'J3');
    mkdirSync(laterJobFolder, { recursive: true });
    createMergeSidesWriter(join(laterJobFolder, 'line-merge.json')).write({ startTip: START_COMMIT, mergedTip: 'example-main-tip' });

    expect(laterJobSetupOf(scene)).toBe('installing');
  });

  test('runs none again in a job whose line merge found the main tip already held, so merged nothing', () => {
    const scene = gatingScene();
    linkWorktree(scene);
    installOfJ2Passed(scene);
    const laterJobFolder = jobFolderIn(scene.context.workspace.trackerDirectory, 'J3');
    mkdirSync(laterJobFolder, { recursive: true });
    createMergeSidesWriter(join(laterJobFolder, 'line-merge.json')).write({ startTip: START_COMMIT, mergedTip: 'example-main-tip' });
    createMergeSettlementWriter(join(laterJobFolder, 'line-merge-settlement.json')).write({ verdict: 'merged', mergeCommit: START_COMMIT });

    expect(laterJobSetupOf(scene)).toBe('installed');
  });

  test('runs none again in a job whose line merge conflicted, since the merge was undone and its gate run prepares after the builder\'s', () => {
    const scene = gatingScene();
    linkWorktree(scene);
    installOfJ2Passed(scene);
    const laterJobFolder = jobFolderIn(scene.context.workspace.trackerDirectory, 'J3');
    mkdirSync(laterJobFolder, { recursive: true });
    createMergeSidesWriter(join(laterJobFolder, 'line-merge.json')).write({ startTip: START_COMMIT, mergedTip: 'example-main-tip' });
    createMergeSettlementWriter(join(laterJobFolder, 'line-merge-settlement.json')).write({ verdict: 'conflicted', conflictedFiles: ['shared.txt'] });

    expect(laterJobSetupOf(scene)).toBe('installed');
  });

  test('is left to the gate run after a review\'s merge of the target, never kept by that review\'s own install', () => {
    const scene = gatingScene();
    linkWorktree(scene);
    const targetMerge = { startTip: START_COMMIT, mergedTip: 'example-target-tip' };
    createMergeSidesWriter(join(jobFolderIn(scene.context.workspace.trackerDirectory, 'J2'), 'target-merge.json')).write(targetMerge);
    installOfJ2Passed(scene);

    expect(laterJobSetupOf(scene)).toBe('installing');
  });

  test('is left to the gate run after a conflicted line merge, which the builder merges in after the install', () => {
    const scene = gatingScene();
    linkWorktree(scene);
    const jobFolder = jobFolderIn(scene.context.workspace.trackerDirectory, 'J2');
    createMergeSidesWriter(join(jobFolder, 'line-merge.json')).write({ startTip: START_COMMIT, mergedTip: 'example-main-tip' });
    createMergeSettlementWriter(join(jobFolder, 'line-merge-settlement.json')).write({ verdict: 'conflicted', conflictedFiles: ['shared.txt'] });
    installOfJ2Passed(scene);

    expect(laterJobSetupOf(scene)).toBe('installing');
  });

  test('is never kept for a folder that is no linked worktree, or after an install that did not pass', () => {
    const unlinked = gatingScene();
    installOfJ2Passed(unlinked);
    const failed = gatingScene();
    linkWorktree(failed);
    endStepExited(failed, 'install', 1);
    JobPreparation.markWorktreePrepared(failed.context, failed.jobOf('build'), appliedPipelineOf(TWO_PREPARE_STEPS));

    expect([laterJobSetupOf(unlinked), laterJobSetupOf(failed)]).toEqual(['installing', 'installing']);
  });
});

testWhenGitIsRecorded('an install step a clean quit paused installs again as its next instance, its first end never read', async () => {
  const scene = gatingScene();
  endStepLine(scene, 'install', { reason: 'paused', exitCode: null, signal: 'SIGTERM' });
  expect(await setupOf(scene)).toBe('installing');

  endStepExited(scene, 'install', 0);
  endStepLine(scene, 'install', { exitCode: 0 }, 2);
  endStepExited(scene, 'install2', 0);
  expect(await setupOf(scene)).toBe('installed');
});

testWhenGitIsRecorded('an install step gone with no end of its own is never judged: the install waits on it as a lost install line', async () => {
  const scene = gatingScene();
  endStepExited(scene, 'install', 0);
  PlantedChild.plantChildRecord({ boardFolder: scene.context.workspace.trackerDirectory, childFolder: 'jobs/J2/install2', instance: 1 }, {
    kind: 'line', state: 'ended', timeBoundMilliseconds: LINE_TIME_BOUND_MILLISECONDS, end: null,
  });
  const job = { ...scene.jobOf('build'), state: 'preparing' } as Job;

  const [observation] = await recordedGit.playStage([], () => Promise.resolve(BuildJobPass.observeBuildJobs(scene.context, [job], () => appliedPipelineOf(TWO_PREPARE_STEPS))));

  expect(observation).toMatchObject({ setup: 'installing', lostLine: 'install' });
});

testWhenGitIsRecorded('a gate a clean quit paused is never judged: the run waits on that step again until its next instance ends', async () => {
  const scene = gatingScene();
  endStepLine(scene, 'gate-1', { reason: 'paused', exitCode: null, signal: 'SIGTERM' });

  expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE], ONE_GATE_PER_PHASE)).toMatchObject({ verdict: 'running', stepIndex: 0 });
  expect(existsSync(join(jobFolderIn(scene.context.workspace.trackerDirectory, 'J2'), 'gate-1-verdict.json'))).toBe(false);

  endStepLine(scene, 'gate-1', { exitCode: 1 }, 2);
  expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE)).toMatchObject({
    verdict: 'judged', outcome: 'failed', step: 'lint', ran: true
  });
});

testWhenGitIsRecorded('a gate Talos stopped at its time bound judges cannot-run, its output naming the bound', async () => {
  const scene = gatingScene();
  endStepLine(scene, 'gate-1', { reason: 'time-bound', exitCode: null, signal: 'SIGTERM' });

  const gate = await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE);
  expect(gate).toMatchObject({
    verdict: 'judged', outcome: 'cannot-run', step: 'lint', ran: true
  });
  expect(JSON.stringify(gate)).toContain(GateRun.timeBoundLineOf(LINE_TIME_BOUND_MILLISECONDS));
});

/** A gate run that follows a merge of the main line into the worktree, as a bring-up's or a review's catch-up's does. */
const RUN_AFTER_A_MERGE: GateRunPlace = {
  phase: 'build', childInstance: 1, folderPrefix: '', preparesFirst: true
};

function gateAfterAMergeOf(scene: GatingScene, stage: RecordedGitStage, pipeline: PipelineDefinition = TWO_PREPARE_STEPS): Promise<unknown> {
  return recordedGit.playStage(stage, () => Promise.resolve(
    JobGateRuns.gateRunProgressOf(scene.context, scene.jobOf('build'), EXAMPLE_TREE, RUN_AFTER_A_MERGE, appliedPipelineOf(pipeline))
  ));
}

describe('the prepare steps of a gate run', () => {
  const stamp = AppliedPipelineUtil.gateRunStampOf(appliedPipelineOf(TWO_PREPARE_STEPS), 'build');
  const gates = AppliedPipelineUtil.identifiedGatesOfPhase(appliedPipelineOf(TWO_PREPARE_STEPS), 'build');
  const manifest: GateRunManifest = { ...stamp, prepare: runShapeOf(TWO_PREPARE_STEPS).prepare, gates };
  const stepKindsOf = (place: GateRunPlace): string[] => JobGateRuns.gateStepsOf(manifest, place).map((step) => `${step.kind}:${step.stepName}`);
  const bringUp = {
    id: 'J2', kind: 'bring-up', role: 'builder', state: 'gating', ticketIds: ['001'], childInstance: 1
  } as unknown as Job;

  test('run before the first gate after each kind of merge of the main line: the review\'s catch-up and a bring-up\'s', () => {
    expect([stepKindsOf(TARGET_GATE_RUN), stepKindsOf(BringUps.gateRunOf(bringUp, appliedPipelineOf(TWO_PREPARE_STEPS)))]).toEqual([
      ['prepare:install', 'prepare:generate', 'gate:tests', 'gate:lint'],
      ['prepare:install', 'prepare:generate', 'gate:tests', 'gate:lint'],
    ]);
  });

  test('run before the first gate of a track build in every round once its line merge conflicted, since its builder merges the main line in', () => {
    const scene = gatingScene();
    const jobFolder = jobFolderIn(scene.context.workspace.trackerDirectory, 'J2');
    createMergeSidesWriter(join(jobFolder, 'line-merge.json')).write({ startTip: START_COMMIT, mergedTip: 'example-main-tip' });
    createMergeSettlementWriter(join(jobFolder, 'line-merge-settlement.json')).write({ verdict: 'conflicted', conflictedFiles: ['shared.txt'] });
    const resumed = { ...scene.jobOf('build'), childInstance: 2 } as Job;

    expect([scene.jobOf('build'), resumed].map((job) => stepKindsOf(JobGateRuns.ownGateRunOfJob(scene.context, job)))).toEqual([
      ['prepare:install', 'prepare:generate', 'gate:tests', 'gate:lint'],
      ['prepare:install', 'prepare:generate', 'gate:tests', 'gate:lint'],
    ]);
  });

  test('run before the first gate of a track build whose line merge cannot be read, and never of one whose line merge went clean', () => {
    const lineMergeSettledAs = (settle: (settlementPath: string) => void): string[] => {
      const scene = gatingScene();
      const jobFolder = jobFolderIn(scene.context.workspace.trackerDirectory, 'J2');
      createMergeSidesWriter(join(jobFolder, 'line-merge.json')).write({ startTip: START_COMMIT, mergedTip: 'example-main-tip' });
      settle(join(jobFolder, 'line-merge-settlement.json'));
      return stepKindsOf(JobGateRuns.ownGateRunOfJob(scene.context, scene.jobOf('build')));
    };

    expect([
      lineMergeSettledAs((settlementPath) => writeFileSync(settlementPath, 'not json')),
      lineMergeSettledAs((settlementPath) => createMergeSettlementWriter(settlementPath).write({ verdict: 'merged', mergeCommit: 'example-merge-commit' })),
    ]).toEqual([
      ['prepare:install', 'prepare:generate', 'gate:tests', 'gate:lint'],
      ['gate:tests', 'gate:lint'],
    ]);
  });

  test('run none again in a job\'s own gate run, with no merge since its worktree was prepared', () => {
    const builds = ['build', 'review'].map((kind) => stepKindsOf(JobGateRuns.ownGateRunOf({ ...bringUp, kind } as Job)));

    expect(builds).toEqual([['gate:tests', 'gate:lint'], ['gate:tests', 'gate:lint']]);
  });

  testWhenGitIsRecorded('run each as a step of its own before the first gate', async () => {
    const scene = gatingScene();
    expect(await gateAfterAMergeOf(scene, [])).toMatchObject({ verdict: 'running', stepIndex: 0 });

    endStepExited(scene, 'gate-prepare', 0);
    expect(await gateAfterAMergeOf(scene, [TRACKED_TREE_UNCHANGED])).toMatchObject({ verdict: 'running', stepIndex: 1 });

    endStepExited(scene, 'gate-prepare2', 0);
    expect(await gateAfterAMergeOf(scene, [TRACKED_TREE_UNCHANGED])).toMatchObject({ verdict: 'running', stepIndex: 2 });
  });

  testWhenGitIsRecorded('end in a setup failure with the diff of one that exits 0 but changes a tracked file, before the first gate runs', async () => {
    const scene = gatingScene();
    endStepExited(scene, 'gate-prepare', 0);
    const trackedTreeChanged: RecordedGitStep = { gitArguments: ['diff', '--no-ext-diff', 'HEAD', '--'], answeredAs: GIT_CALL_SHAPES.DIFF_OF_A_REFORMATTED_FILE };

    const gate = await gateAfterAMergeOf(scene, [trackedTreeChanged]);

    expect(gate).toMatchObject({
      verdict: 'judged', outcome: 'setup-failed', step: 'prepare', ran: true
    });
    expect(JSON.stringify(gate)).toContain('source.txt');
  });

  testWhenGitIsRecorded('leave the worktree prepared once they all passed, and unprepared after one that could not run', async () => {
    const prepared = gatingScene();
    linkWorktree(prepared);
    endStepExited(prepared, 'gate-prepare', 0);
    endStepExited(prepared, 'gate-prepare2', 0);
    await gateAfterAMergeOf(prepared, [TRACKED_TREE_UNCHANGED, TRACKED_TREE_UNCHANGED]);
    const stopped = gatingScene();
    linkWorktree(stopped);
    endStepExited(stopped, 'install', 0);
    endStepExited(stopped, 'install2', 0);
    JobPreparation.markWorktreePrepared(stopped.context, stopped.jobOf('build'), appliedPipelineOf(TWO_PREPARE_STEPS));
    endStepLine(stopped, 'gate-prepare', { reason: 'time-bound', exitCode: null, signal: 'SIGTERM' });
    await gateAfterAMergeOf(stopped, []);

    expect([laterJobSetupOf(prepared), laterJobSetupOf(stopped)]).toEqual(['installed', 'installing']);
  });

  testWhenGitIsRecorded('leave a bring-up\'s worktree unprepared after one could not run, though the bring-up\'s own install passed', async () => {
    const scene = gatingScene();
    linkWorktree(scene);
    endStepExited(scene, 'install', 0);
    endStepExited(scene, 'install2', 0);
    endStepLine(scene, 'gate-prepare', { reason: 'time-bound', exitCode: null, signal: 'SIGTERM' });
    await gateAfterAMergeOf(scene, []);
    const bringUp = { ...scene.jobOf('build'), kind: 'bring-up', state: 'gating' } as Job;
    JobPreparation.markWorktreePrepared(scene.context, bringUp, appliedPipelineOf(TWO_PREPARE_STEPS));

    expect(laterJobSetupOf(scene)).toBe('installing');
  });

  testWhenGitIsRecorded('end as could not run, named by the step, at one Talos stopped at the run\'s own stop', async () => {
    const scene = gatingScene();
    endStepExited(scene, 'gate-prepare', 0);
    endStepLine(scene, 'gate-prepare2', { reason: 'time-bound', exitCode: null, signal: 'SIGTERM' });

    expect(await gateAfterAMergeOf(scene, [TRACKED_TREE_UNCHANGED])).toMatchObject({
      verdict: 'judged', outcome: 'cannot-run', step: 'generate', ran: true
    });
  });
});

/** Each phase runs a gate of its own, none of them first in the gate list, so the gate a job's first gate folder runs names its phase. */
const ONE_GATE_PER_PHASE: PipelineDefinition = definitionWithGates([
  exampleGateOf('gate-1', 'audit', 'bun run audit'),
  exampleGateOf('gate-2', 'tests', 'bun test'),
  exampleGateOf('gate-3', 'lint', 'bun run lint'),
], { build: ['gate-3'], review: ['gate-2'], merge: ['gate-1'] }, (definition) => { definition.prepareSteps = [examplePrepareStepOf('prepare-1', 'install', 'bun install')]; });

testWhenGitIsRecorded('a build job runs only the build phase\'s gates, on the worktree its install prepared', async () => {
  const scene = gatingScene();
  endStepExited(scene, 'gate-1', 1);

  expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE)).toMatchObject({
    verdict: 'judged', outcome: 'failed', step: 'lint', ran: true
  });
});

testWhenGitIsRecorded('a review job runs only the review phase\'s gates, on the worktree already prepared', async () => {
  const scene = gatingScene();
  const headOnAChangedTree = treeOf('HEAD', GIT_CALL_SHAPES.TREE_OF_A_COMMIT_WITH_A_FILE);
  endStepExited(scene, 'gate-1', 1);

  expect(await gateOf(scene, 'review', [headOnAChangedTree, START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE)).toMatchObject({
    verdict: 'judged', outcome: 'failed', step: 'tests', ran: true
  });
});

testWhenGitIsRecorded('a phase with no gates passes at once and runs no prepare step, though the pipeline has one', async () => {
  const noBuildGates = structuredClone(ONE_GATE_PER_PHASE);
  noBuildGates.buildPhase.buildGates.placedGateIds = [];

  expect(await gateOf(gatingScene(), 'build', [HEAD_ON_THE_START_TREE], noBuildGates)).toMatchObject({
    verdict: 'judged', outcome: 'passed', step: null, ran: true
  });
});

function jobFileOf(scene: GatingScene, fileName: string): string {
  return join(jobFolderIn(scene.context.workspace.trackerDirectory, 'J2'), fileName);
}

function gateNamesOf(progress: unknown): string[] | undefined {
  return (progress as { manifest?: GateRunManifest | null }).manifest?.gates.map((gate) => gate.name);
}

/** `audit` added in front of the build gates, as a `gate add --phases build` and a `gate order` while a run is under way leave it. */
const AUDIT_ADDED_IN_FRONT: PipelineDefinition = definitionWithGates(
  [exampleGateOf('gate-1', 'audit', 'bun run audit'), exampleGateOf('gate-2', 'tests', 'true'), exampleGateOf('gate-3', 'lint', 'true')],
  { build: ['gate-1', 'gate-2', 'gate-3'], review: ['gate-2', 'gate-3'], merge: ['gate-2', 'gate-3'] },
);

/** The gates of `PIPELINE` as a run executes them. */
const PIPELINE_RUN_GATES = AppliedPipelineUtil.identifiedGatesOfPhase(appliedPipelineOf(PIPELINE), 'build');

describe('the gate-run manifest', () => {
  testWhenGitIsRecorded('is written at the run\'s start with its phase, its phase hash and its steps, and never rewritten', async () => {
    const scene = gatingScene();
    await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE]);
    const writtenAtTheStart = readFileSync(jobFileOf(scene, 'gate-run.json'), 'utf8');

    expect(JSON.parse(writtenAtTheStart)).toEqual({
      version:   GATE_RUN_MANIFEST_FORMAT_VERSION,
      phase:     'build',
      phaseHash: AppliedPipelineUtil.phaseHashOf(appliedPipelineOf(PIPELINE), 'build'),
      prepare:   [],
      gates:     PIPELINE_RUN_GATES,
    });
    expect(PIPELINE_RUN_GATES.map((gate) => gate.gateId)).toEqual(['gate-1', 'gate-2']);

    await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE], AUDIT_ADDED_IN_FRONT);
    expect(readFileSync(jobFileOf(scene, 'gate-run.json'), 'utf8')).toBe(writtenAtTheStart);
  });

  testWhenGitIsRecorded('is written from the version the job\'s ticket was filed under, not a later one the store applied', async () => {
    const scene = gatingScene();
    const reads = {
      readPipelineVersions: () => ({ verdict: 'readable' as const, versions: [pipelineVersionOf(PIPELINE, 1), pipelineVersionOf(AUDIT_ADDED_IN_FRONT, 2)] }),
      listTickets:          () => ({ tickets: [ticketFixture({ id: '001', pipelineVersion: 1 })], unreadable: [] }),
    };
    const pipelineOf = TicketGatePipelines.storedPipelineOfJobOf(reads, appliedPipelineOf(AUDIT_ADDED_IN_FRONT));

    const observe = (): Promise<unknown> => Promise.resolve(BuildJobPass.observeBuildJobs(scene.context, [scene.jobOf('build')], pipelineOf));
    await recordedGit.playStage([HEAD_ON_THE_START_TREE], observe);

    const phaseHash = AppliedPipelineUtil.phaseHashOf(appliedPipelineOf(PIPELINE), 'build');
    expect(JSON.parse(readFileSync(jobFileOf(scene, 'gate-run.json'), 'utf8'))).toMatchObject({ phaseHash, gates: PIPELINE_RUN_GATES });
  });

  testWhenGitIsRecorded('a gate added in front mid-run never passes unrun: the run keeps its manifest\'s gates and its hash', async () => {
    const scene = gatingScene();
    expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE])).toMatchObject({ verdict: 'running', stepIndex: 0 });

    endStepExited(scene, 'gate-1', 0);
    expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], AUDIT_ADDED_IN_FRONT)).toMatchObject({ verdict: 'running', stepIndex: 1 });

    endStepExited(scene, 'gate-2', 0);
    const judged = await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], AUDIT_ADDED_IN_FRONT);
    expect(judged).toMatchObject({
      verdict: 'judged', outcome: 'passed', ran: true, manifest: { phase: 'build', phaseHash: AppliedPipelineUtil.phaseHashOf(appliedPipelineOf(PIPELINE), 'build') }
    });
    expect(gateNamesOf(judged)).toEqual(['tests', 'lint']);
  });

  testWhenGitIsRecorded('a reorder mid-run names the red gate the run ran, not the gate the pipeline now puts in its folder', async () => {
    const scene = gatingScene();
    await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE]);
    endStepExited(scene, 'gate-1', 0);
    endStepExited(scene, 'gate-2', 1);
    const reordered = definitionWithGates(PIPELINE.gates, { build: ['gate-2', 'gate-1'], review: ['gate-1', 'gate-2'], merge: ['gate-1', 'gate-2'] });

    const judged = await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED, TRACKED_TREE_UNCHANGED], reordered);

    expect(judged).toMatchObject({ verdict: 'judged', outcome: 'failed', step: 'lint' });
  });

  testWhenGitIsRecorded('a kept verdict is reused only under an equal manifest', async () => {
    const scene = gatingScene();
    const running = await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE]) as { treeId: string };
    const keptVerdictOf = (phaseHash: string): string => `${JSON.stringify({
      version: STEP_VERDICT_FORMAT_VERSION, treeId: running.treeId, phase: 'build', phaseHash, outcome: 'passed', output: '', exitCode: 0
    })}\n`;

    writeFileSync(jobFileOf(scene, 'gate-1-verdict.json'), keptVerdictOf('another-manifest'));
    expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE])).toMatchObject({ verdict: 'running', stepIndex: 0 });

    writeFileSync(jobFileOf(scene, 'gate-1-verdict.json'), keptVerdictOf(AppliedPipelineUtil.phaseHashOf(appliedPipelineOf(PIPELINE), 'build')));
    expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE])).toMatchObject({ verdict: 'running', stepIndex: 1 });
  });

  testWhenGitIsRecorded('a manifest that cannot be read, one of the earlier format too, is never replaced, and the run waits on the file\'s incident', async () => {
    const gateWithANetworkText = {
      name: 'tests', run: 'bun test', network: 'example.com', gateId: 'gate-1'
    };
    const phaseHash = AppliedPipelineUtil.phaseHashOf(appliedPipelineOf(PIPELINE), 'build');
    const unreadableManifests = [
      '{ "phase": "build" }\n',
      `${JSON.stringify({
        version: GATE_RUN_MANIFEST_FORMAT_VERSION, phase: 'build', phaseHash, prepare: [], gates: [gateWithANetworkText]
      })}\n`,
      `${JSON.stringify({
        version: 1, phase: 'build', phaseHash, prepare: [], gates: [{ name: 'tests', run: 'bun test' }]
      })}\n`,
    ];
    for (const unreadable of unreadableManifests) {
      const scene = gatingScene();
      writeFileSync(jobFileOf(scene, 'gate-run.json'), unreadable);

      expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE])).toMatchObject({ verdict: 'unreadable-file', file: 'jobs/J2/gate-run.json' });
      expect(readFileSync(jobFileOf(scene, 'gate-run.json'), 'utf8')).toBe(unreadable);
    }
  });

  testWhenGitIsRecorded('a session resumed after a red handoff starts a run of its own, with a manifest of its own', async () => {
    const scene = gatingScene();
    const resumed = { ...scene.jobOf('build'), childInstance: 2 } as Job;
    await recordedGit.playStage([HEAD_ON_THE_START_TREE], () => Promise.resolve(BuildJobPass.observeBuildJobs(scene.context, [resumed], () => appliedPipelineOf(PIPELINE))));

    expect(existsSync(jobFileOf(scene, 'gate-run-2.json'))).toBe(true);
    expect(existsSync(jobFileOf(scene, 'gate-run.json'))).toBe(false);
  });
});

describe('the gate run\'s settlement', () => {
  test('stamps the manifest\'s phase and hash, not the pipeline\'s now, and queues no green the pipeline changed under', () => {
    const { board, progress } = boardFixture({ definition: AUDIT_ADDED_IN_FRONT, tickets: [ticketFixture({ id: '001', status: 'in-progress', task: 1 })] });
    const { job } = board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, SETTLED_AT);
    for (const state of ['preparing', 'running', 'in-customs', 'gating'] as const) board.moveJob(job.id, state, SETTLED_AT);
    const manifest: GateRunManifest = { ...AppliedPipelineUtil.gateRunStampOf(appliedPipelineOf(PIPELINE), 'build'), prepare: [], gates: PIPELINE_RUN_GATES };
    const scene = gatingScene();
    const change = { board, at: SETTLED_AT } as unknown as BoardTransaction;

    BuildJobPass.applyBuildJobObservations(change, { ...scene.context, mainLine: 'main', log: () => undefined }, [{
      jobId:           job.id,
      setup:           'installed',
      installStepRuns: [],
      calls:           0,
      report:          { headCommit: 'example-head-commit' },
      agentEnd:        null,
      gate:            {
        verdict: 'judged', treeId: EXAMPLE_TREE, outcome: 'passed', step: null, output: '', ran: true, manifest, cacheReports: [], stepRuns: []
      },
      sandboxRefusal: null,
      targetCatchUp:  { verdict: 'not-checked' },
      lineMerge:      { verdict: 'not-started' },
    }]);

    expect(progress.tasks[0]).toMatchObject({ greenPhase: 'build', pipelineHash: manifest.phaseHash, greenTree: EXAMPLE_TREE });
    expect(board.greenIsCurrent('001', EXAMPLE_TREE, 'build')).toBe(false);
    expect(board.tickets()[0]?.frontmatter.status).toBe('in-review');
    expect(board.ticketIsMergeQueued('001')).toBe(false);
  });
});

describe('a gate\'s cache report', () => {
  const BOTH_GATES_ENDED = [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED, TRACKED_TREE_UNCHANGED];

  function writeReport(scene: GatingScene, folderName: string, report: unknown): string {
    const reportFile = GateRun.gateReportFileFor(jobFileOf(scene, folderName));
    writeFileSync(reportFile, JSON.stringify(report));
    return reportFile;
  }

  testWhenGitIsRecorded('is kept with each gate\'s verdict, read once and removed, and a gate that reported nothing has none', async () => {
    const scene = gatingScene();
    const reportFile = writeReport(scene, 'gate-1', { version: 1, cache: 'hit' });
    endStepExited(scene, 'gate-1', 0);
    endStepExited(scene, 'gate-2', 0);
    const cacheReports = [{ gateName: 'tests', cacheReport: 'hit' }, { gateName: 'lint', cacheReport: null }];
    const judged = { verdict: 'judged', outcome: 'passed', cacheReports };

    expect(await gateOf(scene, 'build', BOTH_GATES_ENDED)).toMatchObject(judged);
    const keptVerdict = JSON.parse(readFileSync(jobFileOf(scene, 'gate-1-verdict.json'), 'utf8')) as { cacheReport?: string };
    expect([existsSync(reportFile), keptVerdict.cacheReport]).toEqual([false, 'hit']);
    expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE])).toMatchObject(judged);
  });

  testWhenGitIsRecorded('reads as none from a report of another version or outside the cache words, which is removed all the same', async () => {
    const scene = gatingScene();
    const reportFiles = [writeReport(scene, 'gate-1', { version: 2, cache: 'hit' }), writeReport(scene, 'gate-2', { version: 1, cache: 'warm' })];
    endStepExited(scene, 'gate-1', 0);
    endStepExited(scene, 'gate-2', 0);

    const cacheReports = [{ gateName: 'tests', cacheReport: null }, { gateName: 'lint', cacheReport: null }];

    expect(await gateOf(scene, 'build', BOTH_GATES_ENDED)).toMatchObject({ cacheReports });
    expect(reportFiles.map(existsSync)).toEqual([false, false]);
  });

  testWhenGitIsRecorded('kept in a verdict changed by hand to a word outside the cache words, makes the verdict unreadable, never judged again', async () => {
    const scene = gatingScene();
    const running = await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE]) as { treeId: string };
    writeFileSync(jobFileOf(scene, 'gate-1-verdict.json'), `${JSON.stringify({
      version:     STEP_VERDICT_FORMAT_VERSION,
      treeId:      running.treeId,
      phase:       'build',
      phaseHash:   AppliedPipelineUtil.phaseHashOf(appliedPipelineOf(PIPELINE), 'build'),
      outcome:     'failed',
      output:      '',
      exitCode:    1,
      cacheReport: 'warm',
    })}\n`);

    const unreadable = { verdict: 'unreadable-file', file: 'jobs/J2/gate-1-verdict.json', problem: { code: 'field-is-not', field: 'cacheReport', expected: 'a-cache-report' } };

    expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE])).toEqual(unreadable);
  });

  testWhenGitIsRecorded('a kept verdict that is not JSON stops the run on it, and its ended line is not judged again over it', async () => {
    const scene = gatingScene();
    endStepExited(scene, 'gate-1', 1);
    writeFileSync(jobFileOf(scene, 'gate-1-verdict.json'), '{"treeId": ');

    expect(await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE])).toMatchObject({ verdict: 'unreadable-file', file: 'jobs/J2/gate-1-verdict.json' });
    expect(readFileSync(jobFileOf(scene, 'gate-1-verdict.json'), 'utf8')).toBe('{"treeId": ');
  });

  test('is logged at the settlement with the phase of the manifest the run judged by', () => {
    const { board, records } = boardFixture({ definition: PIPELINE, tickets: [ticketFixture({ id: '001', status: 'in-progress', task: 1 })] });
    const { job } = board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, SETTLED_AT);
    for (const state of ['preparing', 'running', 'in-customs', 'gating'] as const) board.moveJob(job.id, state, SETTLED_AT);
    const manifest: GateRunManifest = { ...AppliedPipelineUtil.gateRunStampOf(appliedPipelineOf(PIPELINE), 'build'), prepare: [], gates: PIPELINE_RUN_GATES };
    const cacheReports = [{ gateName: 'tests', cacheReport: 'partial' as const }, { gateName: 'lint', cacheReport: null }];
    const change = { board, at: SETTLED_AT } as unknown as BoardTransaction;

    BuildJobPass.applyBuildJobObservations(change, { ...gatingScene().context, mainLine: 'main', log: () => undefined }, [{
      jobId:           job.id,
      setup:           'installed',
      installStepRuns: [],
      calls:           0,
      report:          { headCommit: 'example-head-commit' },
      agentEnd:        null,
      gate:            {
        verdict: 'judged', treeId: EXAMPLE_TREE, outcome: 'passed', step: null, output: '', ran: true, manifest, cacheReports, stepRuns: []
      },
      sandboxRefusal: null,
      targetCatchUp:  { verdict: 'not-checked' },
      lineMerge:      { verdict: 'not-started' },
    }]);

    expect(records.find((record) => record.kind === 'gate-ran')?.fields).toEqual({
      tree: EXAMPLE_TREE, outcome: 'passed', cached: false, cacheReports: { phase: 'build', gates: cacheReports }
    });
  });
});

describe('the step run times', () => {
  /** A job of the fixture board in `state`, which the observation of the scene's job `J2` is applied to as its own. */
  function boardJobIn(definition: PipelineDefinition, state: 'preparing' | 'gating'): { board: ReturnType<typeof boardFixture>['board']; records: LogRecord[]; jobId: string } {
    const { board, records } = boardFixture({ definition, tickets: [ticketFixture({ id: '001', status: 'in-progress', task: 1 })] });
    const { job } = board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, SETTLED_AT);
    const states = state === 'preparing' ? (['preparing'] as const) : (['preparing', 'running', 'in-customs', 'gating'] as const);
    for (const next of states) board.moveJob(job.id, next, SETTLED_AT);
    return { board, records, jobId: job.id };
  }

  function stepRunFieldsOf(records: readonly LogRecord[]): unknown[] {
    return records.filter((record) => record.kind === 'pipeline-step-ran').map((record) => record.fields);
  }

  function applyTo(scene: GatingScene, board: ReturnType<typeof boardFixture>['board'], observation: BuildJobObservation): void {
    const change = { board, at: SETTLED_AT } as unknown as BoardTransaction;
    BuildJobPass.applyBuildJobObservations(change, { ...scene.context, mainLine: 'main', log: () => undefined }, [observation]);
  }

  async function observationOf(scene: GatingScene, job: Job, stage: RecordedGitStage, pipeline: PipelineDefinition): Promise<BuildJobObservation> {
    const [observation] = await recordedGit.playStage(stage, () => Promise.resolve(BuildJobPass.observeBuildJobs(scene.context, [job], () => appliedPipelineOf(pipeline))));
    if (observation === undefined) throw new Error('The scene observed no job.');
    return observation;
  }

  testWhenGitIsRecorded('an install that ran two steps records two step runs with no phase, once, though the hold sees it again', async () => {
    const scene = gatingScene();
    endStepLine(scene, 'install', { runMilliseconds: 61_000 });
    endStepLine(scene, 'install2', { runMilliseconds: 2000 });
    const { board, records, jobId } = boardJobIn(TWO_PREPARE_STEPS, 'preparing');
    const observation = await observationOf(scene, { ...scene.jobOf('build'), state: 'preparing' } as Job, [], TWO_PREPARE_STEPS);

    applyTo(scene, board, { ...observation, jobId });
    applyTo(scene, board, { ...observation, jobId });

    expect(board.jobById(jobId)?.state).toBe('running');
    expect(stepRunFieldsOf(records)).toEqual([
      {
        stepKind: 'prepare', stepName: 'install', runMilliseconds: 61_000, ending: 'passed'
      },
      {
        stepKind: 'prepare', stepName: 'generate', runMilliseconds: 2000, ending: 'passed'
      },
    ]);
  });

  testWhenGitIsRecorded('an install still running records nothing, and one stopped at its bound records its step time-bound', async () => {
    const scene = gatingScene();
    const preparing = { ...scene.jobOf('build'), state: 'preparing' } as Job;
    const { board, records, jobId } = boardJobIn(TWO_PREPARE_STEPS, 'preparing');
    endStepLine(scene, 'install', { runMilliseconds: 61_000 });

    applyTo(scene, board, { ...await observationOf(scene, preparing, [], TWO_PREPARE_STEPS), jobId });
    expect(stepRunFieldsOf(records)).toEqual([]);

    endStepLine(scene, 'install2', {
      reason: 'time-bound', exitCode: null, signal: 'SIGTERM', runMilliseconds: LINE_TIME_BOUND_MILLISECONDS
    });
    applyTo(scene, board, { ...await observationOf(scene, preparing, [], TWO_PREPARE_STEPS), jobId });
    expect(stepRunFieldsOf(records)).toMatchObject([{ stepName: 'install' }, { stepName: 'generate', runMilliseconds: LINE_TIME_BOUND_MILLISECONDS, ending: 'time-bound' }]);
  });

  testWhenGitIsRecorded('an install step past the run\'s own stop opens a gate-cannot-run on it, waits for gate-retry and counts no failed pass', async () => {
    const scene = gatingScene();
    const preparing = { ...scene.jobOf('build'), state: 'preparing' } as Job;
    const { board, records, jobId } = boardJobIn(TWO_PREPARE_STEPS, 'preparing');
    endStepLine(scene, 'install', { runMilliseconds: 61_000 });
    endStepLine(scene, 'install2', {
      reason: 'time-bound', exitCode: null, signal: 'SIGTERM', runMilliseconds: LINE_TIME_BOUND_MILLISECONDS
    });

    applyTo(scene, board, { ...await observationOf(scene, preparing, [], TWO_PREPARE_STEPS), jobId });

    expect(board.incidents().map((incident) => [incident.kind, incident.facts, incident.defaultMove])).toEqual([
      ['gate-cannot-run', { step: 'install', gate: 'generate' }, 'gate-retry'],
    ]);
    expect(records.find((record) => record.kind === 'job-ended')?.fields).toMatchObject({ outcome: 'stopped' });
    expect(FailedPassUtil.failedPassesOf('001', board.logRecordsSoFar())).toBe(0);

    board.handleIncident('I1', 'gate-retry', SETTLED_AT);
    expect([board.incidents(), FailedPassUtil.failedPassesOf('001', board.logRecordsSoFar())]).toEqual([[], 0]);
  });

  testWhenGitIsRecorded('a gate run records one step run for each of its steps at its settlement, in the manifest\'s phase', async () => {
    const scene = gatingScene();
    endStepLine(scene, 'gate-1', { runMilliseconds: 7000 });
    const { board, records, jobId } = boardJobIn(ONE_GATE_PER_PHASE, 'gating');
    const observation = await observationOf(scene, scene.jobOf('build'), [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE);

    applyTo(scene, board, { ...observation, jobId, report: { headCommit: 'example-head-commit' } });

    expect(stepRunFieldsOf(records)).toEqual([{
      stepKind: 'gate', stepName: 'lint', gateId: 'gate-3', phase: 'build', runMilliseconds: 7000, ending: 'passed'
    }]);
  });

  testWhenGitIsRecorded('a gate run\'s step run names the gate its manifest fixed, though a later version gave its run name to another gate', async () => {
    const scene = gatingScene();
    endStepLine(scene, 'gate-1', { runMilliseconds: 7000 });
    const { board, records } = boardFixture({
      definition: ONE_GATE_PER_PHASE,
      tickets:    [ticketFixture({
        id: '001', status: 'in-progress', task: 1, pipelineVersion: 1
      })]
    });
    const gateFieldsOf = (name: string, command: string): GateFields => ({
      name, folder: null, command, fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
    });
    board.editPipelineDraft({
      by:       'user',
      through:  'api',
      revision: null,
      edits:    [
        { kind: 'save-gate', gateId: 'gate-3', gate: gateFieldsOf('style', 'bun run lint') },
        { kind: 'save-gate', gateId: 'gate-2', gate: gateFieldsOf('lint', 'bun test') },
      ],
    }, () => null, SETTLED_AT);
    board.updatePipeline({ through: 'api', appliesUnchangedFirstDraft: false }, SETTLED_AT);
    const { job } = board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, SETTLED_AT);
    for (const state of ['preparing', 'running', 'in-customs', 'gating'] as const) board.moveJob(job.id, state, SETTLED_AT);
    const observation = await observationOf(scene, scene.jobOf('build'), [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE);

    applyTo(scene, board, { ...observation, jobId: job.id, report: { headCommit: 'example-head-commit' } });

    expect(stepRunFieldsOf(records)).toEqual([{
      stepKind: 'gate', stepName: 'lint', gateId: 'gate-3', phase: 'build', runMilliseconds: 7000, ending: 'passed'
    }]);
  });

  testWhenGitIsRecorded('a gate Talos stopped at its bound records its run time-bound', async () => {
    const scene = gatingScene();
    endStepLine(scene, 'gate-1', {
      reason: 'time-bound', exitCode: null, signal: 'SIGTERM', runMilliseconds: LINE_TIME_BOUND_MILLISECONDS
    });
    const { board, records, jobId } = boardJobIn(ONE_GATE_PER_PHASE, 'gating');
    const observation = await observationOf(scene, scene.jobOf('build'), [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE);

    applyTo(scene, board, { ...observation, jobId });

    expect(stepRunFieldsOf(records).at(-1)).toEqual({
      stepKind: 'gate', stepName: 'lint', gateId: 'gate-3', phase: 'build', runMilliseconds: LINE_TIME_BOUND_MILLISECONDS, ending: 'time-bound'
    });
  });

  testWhenGitIsRecorded('a gate a clean quit paused records only the run of the instance that was judged', async () => {
    const scene = gatingScene();
    endStepLine(scene, 'gate-1', {
      reason: 'paused', exitCode: null, signal: 'SIGTERM', runMilliseconds: 3000
    });
    endStepLine(scene, 'gate-1', { exitCode: 1, runMilliseconds: 8000 }, 2);

    const gate = await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE);

    expect(gate).toMatchObject({ verdict: 'judged', stepRuns: [{ stepName: 'lint', runMilliseconds: 8000, ending: 'failed' }] });
  });

  testWhenGitIsRecorded('an install step and a gate whose command was not found record their runs as could not run, never failed', async () => {
    const scene = gatingScene();
    endStepLine(scene, 'install', { exitCode: COMMAND_NOT_FOUND_EXIT_CODE, runMilliseconds: 40 });
    const installing = await observationOf(scene, { ...scene.jobOf('build'), state: 'preparing' } as Job, [], TWO_PREPARE_STEPS);
    endStepLine(scene, 'gate-1', { exitCode: COMMAND_NOT_FOUND_EXIT_CODE, runMilliseconds: 50 });
    const gate = await gateOf(scene, 'build', [HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED], ONE_GATE_PER_PHASE);

    expect(installing.installStepRuns).toEqual([{
      stepKind: 'prepare', stepName: 'install', runMilliseconds: 40, ending: 'cannot-run'
    }]);
    expect(gate).toMatchObject({ verdict: 'judged', stepRuns: [{ stepName: 'lint', runMilliseconds: 50, ending: 'cannot-run' }] });
  });

  testWhenGitIsRecorded('a review that left the tree its build\'s gates passed ran no line and has no step run', async () => {
    expect(await gateOf(gatingScene(), 'review', [HEAD_ON_THE_START_TREE, START_TREE])).toMatchObject({ verdict: 'judged', ran: false, stepRuns: [] });
  });
});

describe('a gate line a start found lost', () => {
  const HEAD_COMMIT = '5'.repeat(40);
  const ONE_GATE: PipelineDefinition = definitionWithGatesInEveryPhase([exampleGateOf('gate-1', 'tests', 'bun test')]);

  interface LostGateScene {
    board:         ReturnType<typeof boardFixture>['board'];
    records:       LogRecord[];
    jobId:         string;
    gateFolder:    string;
    acquiredSlots: string[];
    /** The cause the start reconciles with, `null` once its forced first pass ran or for a start that leaves no work waiting. */
    startCause:    { current: InterruptionCause | null };
    pass:          (stage: RecordedGitStage) => Promise<void>;
  }

  /** A build job of #001 in `gating` whose gate `tests` is the step its run is on; every gate slot is busy, so a spawn stops at the slot. */
  function lostGateScene(): LostGateScene {
    const scene = gatingScene();
    const { board, records } = boardFixture({ definition: ONE_GATE, tickets: [ticketFixture({ id: '001', status: 'in-progress', task: 1 })] });
    const { job } = board.launchJob({
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, SETTLED_AT);
    for (const next of ['preparing', 'running', 'in-customs', 'gating'] as const) board.moveJob(job.id, next, SETTLED_AT);
    const acquiredSlots: string[] = [];
    const startCause: LostGateScene['startCause'] = { current: 'forge-crashed' };
    const context: JobLaunchContext = {
      ...scene.context,
      mainLine:  'main',
      log:       () => undefined,
      gateSlots: {
        tryAcquire: (holder: string) => {
          acquiredSlots.push(holder);
          return false;
        },
      } as unknown as JobLaunchContext['gateSlots'],
      lostLineCause: () => startCause.current,
    };
    const change = { board, at: SETTLED_AT } as unknown as BoardTransaction;
    const pass = (stage: RecordedGitStage): Promise<void> => recordedGit.playStage(stage, async () => {
      const observations = BuildJobPass.observeBuildJobs(context, board.jobs(), () => appliedPipelineOf(ONE_GATE));
      BuildJobPass.applyBuildJobObservations(change, context, observations);
      await BuildJobPass.runBuildJobEffects(context, board, observations);
    });
    const gateFolder = join(jobFolderIn(scene.context.workspace.trackerDirectory, job.id), 'gate-1');
    return {
      board, records, jobId: job.id, gateFolder, acquiredSlots, startCause, pass
    };
  }

  /** The gate's first instance as Talos's sweep leaves a child gone with its Talos: ended, with no end of its own. */
  function loseTheGate(scene: LostGateScene): void {
    PlantedChild.plantChildRecord({ boardFolder: dirname(scene.gateFolder), childFolder: basename(scene.gateFolder), instance: 1 }, {
      kind: 'line', state: 'ended', timeBoundMilliseconds: LINE_TIME_BOUND_MILLISECONDS, end: null,
    });
  }

  function kindsOf(records: readonly LogRecord[]): string[] {
    return records.map((record) => record.kind);
  }

  testWhenGitIsRecorded('at a crash start logs job-line-lost, opens no red handoff, spawns nothing, and waits on later passes too', async () => {
    const scene = lostGateScene();
    loseTheGate(scene);

    await scene.pass([HEAD_ON_THE_START_TREE]);
    scene.startCause.current = null;
    await scene.pass([HEAD_ON_THE_START_TREE]);

    expect(scene.records.filter((record) => record.kind === 'job-line-lost')).toMatchObject([
      { jobId: scene.jobId, fields: { line: 'gate', cause: 'forge-crashed' } },
    ]);
    expect(kindsOf(scene.records)).not.toContain('job-interrupted');
    expect(scene.board.jobById(scene.jobId)?.state).toBe('gating');
    expect(scene.acquiredSlots).toEqual([]);
  });

  testWhenGitIsRecorded('after User\'s resume the same step spawns again', async () => {
    const scene = lostGateScene();
    loseTheGate(scene);
    await scene.pass([HEAD_ON_THE_START_TREE]);
    scene.startCause.current = null;

    scene.board.instructResume(scene.jobId, SETTLED_AT);
    await scene.pass([HEAD_ON_THE_START_TREE, HEAD_ON_THE_START_TREE]);

    expect(scene.acquiredSlots).toEqual([scene.gateFolder]);
    expect(kindsOf(scene.records).filter((kind) => kind === 'job-line-lost')).toHaveLength(1);
  });

  testWhenGitIsRecorded('resumed, then interrupted by a cause that resumes by itself, spawns the next gate once back in gating', async () => {
    const scene = lostGateScene();
    loseTheGate(scene);
    await scene.pass([HEAD_ON_THE_START_TREE]);
    scene.startCause.current = null;
    scene.board.instructResume(scene.jobId, SETTLED_AT);
    scene.board.interruptJob(scene.jobId, 'handoff-red', SETTLED_AT);
    for (const next of ['running', 'in-customs', 'gating'] as const) scene.board.moveJob(scene.jobId, next, SETTLED_AT);

    await scene.pass([HEAD_ON_THE_START_TREE, HEAD_ON_THE_START_TREE]);

    expect(scene.acquiredSlots).toHaveLength(1);
    expect(refusalDetailOf(() => scene.board.instructResume(scene.jobId, SETTLED_AT))).toEqual({ reason: 'job-not-interrupted', jobId: scene.jobId });
  });

  testWhenGitIsRecorded('found lost on a handover, or once the start reconciled, runs again by itself and logs no lost line', async () => {
    const scene = lostGateScene();
    scene.startCause.current = null;
    loseTheGate(scene);

    await scene.pass([HEAD_ON_THE_START_TREE, HEAD_ON_THE_START_TREE]);

    expect(scene.acquiredSlots).toEqual([scene.gateFolder]);
    expect(kindsOf(scene.records)).not.toContain('job-line-lost');
  });

  testWhenGitIsRecorded('a gate that exited red still opens the red handoff', async () => {
    const scene = lostGateScene();
    PlantedChild.plantEndedChildAt(scene.gateFolder, 1, { exitCode: 1 });

    await scene.pass([HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED, commitResolved('HEAD', HEAD_COMMIT)]);

    expect(scene.board.jobById(scene.jobId)).toMatchObject({ state: 'interrupted', interruption: 'handoff-red' });
    expect(kindsOf(scene.records)).not.toContain('job-line-lost');
  });

  testWhenGitIsRecorded('a gate ended time-bound reads cannot-run and logs no lost line', async () => {
    const scene = lostGateScene();
    PlantedChild.plantEndedChildAt(scene.gateFolder, 1, { reason: 'time-bound', exitCode: null, signal: 'SIGTERM' });

    await scene.pass([HEAD_ON_THE_START_TREE, TRACKED_TREE_UNCHANGED]);

    expect(scene.records.find((record) => record.kind === 'gate-ran')).toMatchObject({ fields: { outcome: 'cannot-run' } });
    expect(kindsOf(scene.records)).not.toContain('job-line-lost');
  });
});
