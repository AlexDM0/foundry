/**
 * A review job brings its branch up to the target's tip before its reviewer starts: a merge under Talos with every hook off, gated by the
 * build phase's gates, and a red gate or conflict sent back to the builder, or the ticket parked at a red where Build gates halt for User.
 * Git answers from recorded answer sets, one for each state of the worktree, and the launcher is fake.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect } from 'bun:test';


import type { Job }                                      from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                from '../../domain/tracker-model/@types/LogRecord.ts';
import type { GateFailureAction, PipelineDefinition }    from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit }                                from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { Board }                                         from '../../domain/tracker-model/Board.ts';
import { createLogger }                                  from '../../domain/tracker-model/Logger.ts';
import { Playbook }                                      from '../../domain/tracker-model/Playbook.ts';
import { branchNamesOf }                                 from '../../shared/BranchNames.ts';
import { PRODUCT_NAMES }                                 from '../../shared/constants/ProductNames.ts';
import { boardFixture, ticketFixture }                   from '../../testing/BoardFixtures.ts';
import { type FrameRecordingTalos, frameRecordingTalos } from '../../testing/FrameRecordingTalos.ts';
import { nativePlatformPorts }                           from '../../testing/NativePlatformPorts.ts';
import {
  appliedPipelineOf,
  definitionWithGates,
  definitionWithGatesInEveryPhase,
  exampleGateOf,
  pipelineRecordsOf,
  switchedDefinitionOf
} from '../../testing/PipelineRecordsOfDefinition.ts';
import { PlantedChild } from '../../testing/PlantedChild.ts';
import {
  ancestryAsked,
  commitResolved,
  linkedWorktreeRead,
  revisionMissing,
  unmergedFilesRead
} from '../../testing/RecordedAirlockGit.ts';
import { GIT_CALL_SHAPES, type RecordedGitStep, useRecordedGit } from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory }        from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                 from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                                 from '../tracker/BoardTransaction.ts';
import type { JobLaunchContext }                                 from './@types/JobLaunchContext.ts';
import { BuildJobPass }                                          from './BuildJobPass.ts';
import type { GateRunSlots }                                     from './GateRunSlots.ts';
import { jobFolderIn }                                           from './HephaestusFiles.ts';
import { TargetCatchUps }                                        from './TargetCatchUps.ts';
import { BUILD_JOB_CAUSES }                                      from './constants/BuildJobCauses.ts';
import { keptRedHandoffOf }                                      from './testing/KeptRedHandoff.ts';

/** The version a scene's edit of a gate step applies; the ticket is filed under it, so its gates and their counts read the edit. */
const EDITED_VERSION_NUMBER = 2;

const AT = '2026-11-02T10:00:00+01:00';
const PIPELINE: PipelineDefinition = switchedDefinitionOf({ reviewPhaseIsOn: true }, definitionWithGatesInEveryPhase([exampleGateOf('gate-1', 'tests', 'bun test')]));
const TARGET = 'master';
const TARGET_TIP = '1'.repeat(40);
const BRANCH_TIP = '3'.repeat(40);
const MERGED_TIP = '7'.repeat(40);
const CLEAN_EXIT_CODE = 0;
const CONFLICT_EXIT_CODE = 1;

const recordedGit = useRecordedGit();

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) removeScratchDirectory(folder);
});

interface CatchUpScene {
  board:          Board;
  context:        JobLaunchContext;
  repository:     string;
  worktree:       string;
  reviewJobId:    string;
  spawnedFolders: () => readonly string[];
  talos:          FrameRecordingTalos;
  pass:           () => Promise<void>;
  reviewJob:      () => Readonly<Job> | undefined;
  jobFolder:      () => string;
}

/** Build gates saved with their placed gates kept and `whenAGateFails` as given, applied as the next version. */
function setBuildGatesFailing(board: Board, whenAGateFails: GateFailureAction): void {
  const buildGates = board.appliedPipeline()?.definition.buildPhase.buildGates;
  if (buildGates === undefined) throw new Error('No version is applied to edit.');
  const edit: DraftEdit = {
    kind: 'save-gate-step', stepKey: 'build-gates', name: buildGates.name, placedGateIds: [...buildGates.placedGateIds], whenAGateFails
  };
  board.editPipelineDraft({
    by: 'user', through: 'api', revision: null, edits: [edit]
  }, () => null, AT);
  board.updatePipeline({ through: 'api', appliesUnchangedFirstDraft: false }, AT);
}

/**
 * The builder of #001 built on `ticket-001`, ended `built`, and its review job stands installed in `preparing`, its reviewer not started.
 * Build gates fail as `whenBuildGatesFail` says where given.
 */
function catchUpScene(pipeline: PipelineDefinition = PIPELINE, whenBuildGatesFail?: GateFailureAction): CatchUpScene {
  const repository = realpathSync(createScratchDirectory('catch-up'));
  const monitorFolder = createScratchDirectory('m');
  folders.push(repository, monitorFolder);
  // A worktree reading keeps only printed paths that exist, so the common folder git names is there.
  mkdirSync(join(repository, '.git'));
  const worktree = join(repository, PRODUCT_NAMES.WORKTREES_FOLDER, 'ticket-001');
  mkdirSync(worktree, { recursive: true });
  const trackerDirectory = join(repository, '.example-tracker');
  const { progress, tickets } = boardFixture({
    tickets: [ticketFixture({
      id: '001', status: 'in-review', task: 1, pipelineVersion: EDITED_VERSION_NUMBER
    })]
  });
  const logRecords: LogRecord[] = [];
  const board = new Board({
    progress, tickets, epics: [], logger: createLogger((record) => logRecords.push(record)), pipelineRecords: pipelineRecordsOf(pipeline)
  });
  if (whenBuildGatesFail !== undefined) setBuildGatesFailing(board, whenBuildGatesFail);
  const build = board.launchJob({
    kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: TARGET
  }, AT);
  for (const state of ['preparing', 'running', 'in-customs', 'gating'] as const) board.moveJob(build.job.id, state, AT);
  board.endJob(build.job.id, { outcome: 'built' }, AT);
  const review = board.launchJob({
    kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: TARGET
  }, AT);
  board.startReviewBar('001', { round: 1, owner: review.job.id }, AT);
  board.moveJob(review.job.id, 'preparing', AT);
  const talos = frameRecordingTalos(trackerDirectory, nativePlatformPorts());
  const gateSlots = { tryAcquire: () => false, release: () => undefined, recordSpawnedProcess: () => undefined } as unknown as GateRunSlots;
  const context = {
    platformPorts:        nativePlatformPorts(),
    workspace:            { rootDirectory: repository, trackerDirectory },
    agentAdapter:         { eventsOf: () => [] },
    monitorFolder,
    homeDirectory:        monitorFolder,
    inheritedEnvironment: {},
    mainLine:             TARGET,
    branchNames:          branchNamesOf(null),
    boardChildren:        talos.boardChildren,
    codeVersion:          'example-version',
    gateSlots,
    log:                  () => undefined,
    decisionWordingOf:    () => ({
      questions: [{
        question: 'Example?', header: 'Example', multiSelect: false, options: []
      }],
      context: '',
    }),
  } as unknown as JobLaunchContext;
  const change = { board, at: AT } as unknown as BoardTransaction;
  const pass = async (): Promise<void> => {
    const observations = BuildJobPass.observeBuildJobs(context, board.jobs(), () => board.appliedPipeline());
    BuildJobPass.applyBuildJobObservations(change, context, observations);
    await BuildJobPass.runBuildJobEffects(context, board, observations);
  };
  return {
    board,
    context,
    repository,
    worktree,
    reviewJobId:    review.job.id,
    spawnedFolders: talos.launchedFolders,
    talos,
    pass,
    reviewJob:      () => board.jobs().find((job) => job.id === review.job.id),
    jobFolder:      () => jobFolderIn(trackerDirectory, review.job.id),
  };
}

/** The branch at its tip and the target at `targetTip`, which the branch holds or lacks. */
function branchBeforeTheMerge(scene: CatchUpScene, holdsTheTarget: boolean): RecordedGitStep[] {
  return [
    commitResolved(`refs/heads/${TARGET}`, TARGET_TIP),
    commitResolved('HEAD', BRANCH_TIP),
    ancestryAsked(TARGET_TIP, BRANCH_TIP, holdsTheTarget),
    ...linkedWorktreeRead(scene.worktree, scene.repository),
  ];
}

function cleanlyMerged(scene: CatchUpScene): RecordedGitStep[] {
  return [
    commitResolved(`refs/heads/${TARGET}`, TARGET_TIP),
    commitResolved('HEAD', MERGED_TIP),
    revisionMissing('MERGE_HEAD'),
    ancestryAsked(TARGET_TIP, MERGED_TIP, true),
    ancestryAsked(BRANCH_TIP, MERGED_TIP, true),
    { gitArguments: ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}'], answeredAs: GIT_CALL_SHAPES.TREE_OF_A_COMMIT_WITH_A_FILE },
    { gitArguments: ['diff', '--no-ext-diff', 'HEAD', '--'], answeredAs: GIT_CALL_SHAPES.DIFF_OF_AN_UNCHANGED_TREE },
    ...linkedWorktreeRead(scene.worktree, scene.repository),
  ];
}

function stoppedOnAConflict(scene: CatchUpScene, conflictedFile = 'shared.txt'): RecordedGitStep[] {
  return [
    commitResolved(`refs/heads/${TARGET}`, TARGET_TIP),
    commitResolved('HEAD', BRANCH_TIP),
    commitResolved('MERGE_HEAD', TARGET_TIP),
    commitResolved(BRANCH_TIP, BRANCH_TIP),
    unmergedFilesRead(conflictedFile),
    { gitArguments: ['merge', '--abort'], answeredAs: GIT_CALL_SHAPES.MERGE_ABORT_OF_A_CONFLICT },
    { gitArguments: ['reset', '--hard', '--quiet', BRANCH_TIP], answeredAs: GIT_CALL_SHAPES.HARD_RESET_TO_A_COMMIT },
    ...linkedWorktreeRead(scene.worktree, scene.repository),
  ];
}

/** The first instance of a line folder's child, ended with the given exit code, as Talos records it. */
function endLine(lineFolder: string, exitCode: number): void {
  PlantedChild.plantEndedChildAt(lineFolder, 1, { exitCode });
}

/** Ends the merge line the pass launched with `exitCode`, as git's merge would have ended it, and hands back the command it was given. */
function endMergeLine(scene: CatchUpScene, exitCode: number): readonly string[] {
  const lineFolder = join(scene.jobFolder(), 'target-merge');
  const launch = scene.talos.launchOf(lineFolder, 1);
  expect(launch?.workingDirectory).toBe(scene.worktree);
  expect(launch?.timeBoundMilliseconds).toBeNull();
  endLine(lineFolder, exitCode);
  return launch?.argv ?? [];
}

function handoffCycleResumes(scene: CatchUpScene): number {
  return Playbook.handoffCycleResumesOf({ kind: 'build', ticketIds: ['001'], attempt: 1 }, scene.board.logRecordsSoFar());
}

/** The branch behind the target, its merge launched and ended clean, and the passes that follow up to the gate. */
async function cleanlyMergedScene(pipeline: PipelineDefinition = PIPELINE, whenBuildGatesFail?: GateFailureAction): Promise<CatchUpScene> {
  const scene = catchUpScene(pipeline, whenBuildGatesFail);
  recordedGit.answerFrom(branchBeforeTheMerge(scene, false));
  await scene.pass();
  endMergeLine(scene, CLEAN_EXIT_CODE);
  recordedGit.answerFrom(cleanlyMerged(scene));
  await scene.pass();
  await scene.pass();
  return scene;
}

testWhenGitIsRecorded('a branch that already holds the target tip starts its reviewer with no merge and no gate run', async () => {
  const scene = catchUpScene();
  recordedGit.answerFrom(branchBeforeTheMerge(scene, true));

  await scene.pass();

  expect(scene.reviewJob()?.state).toBe('running');
  expect(scene.spawnedFolders()).toEqual([]);
});

testWhenGitIsRecorded('a branch behind the target gets the tip merged in by a line under Talos with every hook off, before any reviewer', async () => {
  const scene = catchUpScene();
  recordedGit.answerFrom(branchBeforeTheMerge(scene, false));

  await scene.pass();

  expect(scene.reviewJob()?.state).toBe('preparing');
  expect(scene.spawnedFolders()).toEqual([join(scene.jobFolder(), 'target-merge')]);
  const argv = endMergeLine(scene, CLEAN_EXIT_CODE);
  expect(argv).toContain(`core.hooksPath=${join(argv[0] ?? '', 'hooks-off')}`);
  expect(argv.slice(-5)).toEqual(['merge', '--no-ff', '--no-edit', '--quiet', TARGET_TIP]);
});

testWhenGitIsRecorded('after a clean merge the reviewer starts only once the gates on the merged tree are green', async () => {
  const scene = await cleanlyMergedScene();
  expect(scene.reviewJob()?.state).toBe('preparing');
  expect(BuildJobPass.observeBuildJobs(scene.context, scene.board.jobs(), () => appliedPipelineOf(PIPELINE))[0]?.targetCatchUp).toEqual({ verdict: 'gating', stepIndex: 0 });
  expect(JSON.parse(readFileSync(join(scene.jobFolder(), 'target-gate-run.json'), 'utf8'))).toMatchObject({ phase: 'build' });

  endLine(join(scene.jobFolder(), 'target-gate-1'), 0);
  await scene.pass();
  expect(scene.reviewJob()?.state).toBe('running');
});

testWhenGitIsRecorded('a red gate on the merged tree sends the builder the red handoff, counted in its handoff cycle', async () => {
  const scene = await cleanlyMergedScene();

  endLine(join(scene.jobFolder(), 'target-gate-1'), 1);
  await scene.pass();

  expect(scene.reviewJob()).toBeUndefined();
  expect(scene.board.tickets()[0]?.frontmatter.status).toBe('in-progress');
  expect(handoffCycleResumes(scene)).toBe(1);
  expect(keptRedHandoffOf(scene.jobFolder())).toMatchObject({
    kind: 'gate', name: 'tests', command: 'bun test', exitCode: 1
  });
  expect(TargetCatchUps.targetCatchUpHandoverOf(scene.context.workspace.trackerDirectory, scene.board.logRecordsSoFar(), '001')).toMatchObject({ kind: 'gate-red' });

  writeFileSync(join(scene.jobFolder(), 'red-handoff.json'), '{"kind": ');
  const handover = TargetCatchUps.targetCatchUpHandoverOf(scene.context.workspace.trackerDirectory, scene.board.logRecordsSoFar(), '001');
  expect(handover).toMatchObject({ verdict: 'unreadable-file', file: `jobs/${scene.reviewJobId}/red-handoff.json` });
});

testWhenGitIsRecorded('a red gate on the merged tree parks the ticket at once where Build gates halt for User, returning no work', async () => {
  const scene = await cleanlyMergedScene(PIPELINE, { kind: 'halts-for-you' });

  endLine(join(scene.jobFolder(), 'target-gate-1'), 1);
  await scene.pass();

  const [ticket] = scene.board.tickets();
  expect(scene.reviewJob()).toBeUndefined();
  expect(ticket?.frontmatter.status).toBe('in-review');
  expect(ticket?.frontmatter.hold).toBe('parked:gate-halts-for-you');
  expect(scene.board.decisions().map((decision) => decision.kind)).toEqual(['parked']);
  expect(handoffCycleResumes(scene)).toBe(0);
  expect(existsSync(join(scene.jobFolder(), 'red-handoff.json'))).toBe(false);
  expect(readFileSync(join(scene.jobFolder(), 'gate.log'), 'utf8')).toStartWith('tests\n');
  expect(TargetCatchUps.targetCatchUpHandoverOf(scene.context.workspace.trackerDirectory, scene.board.logRecordsSoFar(), '001')).toBeNull();
});

testWhenGitIsRecorded('a conflict aborts the merge, resets the worktree to the branch tip and sends the builder the conflicted files', async () => {
  const scene = catchUpScene();
  recordedGit.answerFrom(branchBeforeTheMerge(scene, false));
  await scene.pass();
  endMergeLine(scene, CONFLICT_EXIT_CODE);
  recordedGit.answerFrom(stoppedOnAConflict(scene));

  await scene.pass();
  await scene.pass();

  const askedAfterTheMerge = recordedGit.flowCalls().map((gitArguments) => gitArguments.join(' '));
  const abortAt = askedAfterTheMerge.indexOf('merge --abort');
  expect(abortAt).toBeGreaterThanOrEqual(0);
  expect(askedAfterTheMerge.indexOf(`reset --hard --quiet ${BRANCH_TIP}`)).toBeGreaterThan(abortAt);
  expect(scene.reviewJob()).toBeUndefined();
  const reviewEnding = scene.board.logRecordsSoFar().findLast((record) => record.kind === 'job-ended' && record.jobId === scene.reviewJobId);
  expect(reviewEnding).toMatchObject({ fields: { outcome: 'does-not-hold', cause: BUILD_JOB_CAUSES.targetConflict } });
  expect(scene.board.tickets()[0]?.frontmatter.status).toBe('in-progress');
  expect(handoffCycleResumes(scene)).toBe(1);
  const handover = TargetCatchUps.targetCatchUpHandoverOf(scene.context.workspace.trackerDirectory, scene.board.logRecordsSoFar(), '001');
  expect(handover).toEqual({ kind: 'conflict', targetTip: TARGET_TIP, conflictedFiles: ['shared.txt'] });

  writeFileSync(join(scene.jobFolder(), 'target-conflict.json'), `${JSON.stringify({ targetTip: TARGET_TIP, conflictedFiles: ['shared.txt'] })}\n`);
  const versionDiffers = { code: 'version-differs', field: 'version', expectedVersion: 1 } as const;
  const unreadable = { verdict: 'unreadable-file', file: `jobs/${scene.reviewJobId}/target-conflict.json`, problem: versionDiffers } as const;
  expect(TargetCatchUps.targetCatchUpHandoverOf(scene.context.workspace.trackerDirectory, scene.board.logRecordsSoFar(), '001')).toEqual(unreadable);
});

testWhenGitIsRecorded('a merge record that cannot be read is never settled or merged again: the review waits on the record\'s incident', async () => {
  const scene = catchUpScene();
  recordedGit.answerFrom(branchBeforeTheMerge(scene, false));
  await scene.pass();
  endMergeLine(scene, CLEAN_EXIT_CODE);
  writeFileSync(join(scene.jobFolder(), 'target-merge.json'), '{"startTip": ');
  recordedGit.answerFrom(linkedWorktreeRead(scene.worktree, scene.repository));

  await scene.pass();
  await scene.pass();

  expect(scene.reviewJob()?.state).toBe('preparing');
  expect(existsSync(join(scene.jobFolder(), 'target-merge-settlement.json'))).toBe(false);
  expect(scene.board.incidents().map((incident) => [incident.kind, incident.jobId, incident.facts['file']])).toEqual([
    ['system-file-unreadable', scene.reviewJobId, `jobs/${scene.reviewJobId}/target-merge.json`],
  ]);
});

testWhenGitIsRecorded('a merge settlement that cannot be read is never settled over or merged again: the review waits on its incident', async () => {
  const scene = catchUpScene();
  recordedGit.answerFrom(branchBeforeTheMerge(scene, false));
  await scene.pass();
  endMergeLine(scene, CLEAN_EXIT_CODE);
  writeFileSync(join(scene.jobFolder(), 'target-merge-settlement.json'), `${JSON.stringify({ version: 1, verdict: 'merged' })}\n`);
  recordedGit.answerFrom(linkedWorktreeRead(scene.worktree, scene.repository));

  await scene.pass();
  await scene.pass();

  expect(scene.reviewJob()?.state).toBe('preparing');
  expect(readFileSync(join(scene.jobFolder(), 'target-merge-settlement.json'), 'utf8')).toBe(`${JSON.stringify({ version: 1, verdict: 'merged' })}\n`);
  expect(scene.spawnedFolders()).toEqual([join(scene.jobFolder(), 'target-merge')]);
  expect(existsSync(join(scene.jobFolder(), 'target-gate-run.json'))).toBe(false);
  expect(scene.board.incidents().map((incident) => [incident.kind, incident.jobId, incident.facts['file']])).toEqual([
    ['system-file-unreadable', scene.reviewJobId, `jobs/${scene.reviewJobId}/target-merge-settlement.json`],
  ]);
});

/** The review phase's gate comes first in the gate list, so a catch-up that ran it would name it. */
const BUILD_AND_REVIEW_GATES_APART: PipelineDefinition = switchedDefinitionOf({ reviewPhaseIsOn: true }, definitionWithGates(
  [exampleGateOf('gate-1', 'lint', 'bun run lint'), exampleGateOf('gate-2', 'tests', 'bun test')],
  { build: ['gate-2'], review: ['gate-1'], merge: ['gate-1'] },
));

testWhenGitIsRecorded('the merged tree is gated with the build phase\'s gates, whose red one goes back to the builder', async () => {
  const scene = await cleanlyMergedScene(BUILD_AND_REVIEW_GATES_APART);

  endLine(join(scene.jobFolder(), 'target-gate-1'), 1);
  await scene.pass();

  expect(scene.reviewJob()).toBeUndefined();
  expect(keptRedHandoffOf(scene.jobFolder())).toMatchObject({ kind: 'gate', name: 'tests', command: 'bun test' });
});

testWhenGitIsRecorded('with no build gates the reviewer starts once the merge is clean, with no gate run', async () => {
  const noBuildGates = definitionWithGates(BUILD_AND_REVIEW_GATES_APART.gates, { review: ['gate-1'], merge: ['gate-1'] }, (definition) => {
    definition.reviewPhase.enabled = true;
  });
  const scene = await cleanlyMergedScene(noBuildGates);

  expect(scene.reviewJob()?.state).toBe('running');
  expect(scene.spawnedFolders()).toEqual([join(scene.jobFolder(), 'target-merge')]);
});
