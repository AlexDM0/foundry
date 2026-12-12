/**
 * A planted bring-up as the build job pass drives it: a clean merge holding the main line is gated and brought up to date; a check, or a red
 * within its gate step's count, goes back to the session; past that count, at a halt, `cannot-resolve` or User's stop it is abandoned, and
 * its branch goes back to its start; an agent that could not run ends `failed`; a run with no manifest settles in its ticket's version's phase.
 */
import { mkdirSync, realpathSync } from 'node:fs';
import { join }                    from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { createJobStartWriter }                                from '../../adapters/job-start/JobStartWriter.ts';
import type { Job }                                            from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                      from '../../domain/tracker-model/@types/LogRecord.ts';
import type { GateFailureAction }                              from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineDefinition }                             from '../../domain/tracker-model/@types/Pipeline.ts';
import { Board }                                               from '../../domain/tracker-model/Board.ts';
import { createLogger }                                        from '../../domain/tracker-model/Logger.ts';
import { AppliedPipelineUtil }                                 from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { branchNamesOf }                                       from '../../shared/BranchNames.ts';
import { LIFECYCLE_LIMITS }                                    from '../../shared/constants/LifecycleLimits.ts';
import { PRODUCT_NAMES }                                       from '../../shared/constants/ProductNames.ts';
import { boardWithAppliedVersions }                            from '../../testing/AppliedPipelineBoard.ts';
import { boardFixture, pipelineVersionFixture, ticketFixture } from '../../testing/BoardFixtures.ts';
import { nativePlatformPorts }                                 from '../../testing/NativePlatformPorts.ts';
import {
  appliedPipelineOf,
  definitionWithGates,
  exampleGateOf,
  pipelineRecordsOf,
  switchedDefinitionOf
} from '../../testing/PipelineRecordsOfDefinition.ts';
import { ancestryAsked, commitResolved, revisionMissing } from '../../testing/RecordedAirlockGit.ts';
import {
  GIT_CALL_SHAPES,
  RECORDED_PLACEHOLDERS,
  type RecordedGitStep,
  useRecordedGit
} from '../../testing/RecordedGit.ts';
import { GIT_SCENARIOS }                                  from '../../testing/RecordedGitScenarios.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                      from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                          from '../tracker/BoardTransaction.ts';
import type { BuildJobObservation, GateProgress }         from './@types/BuildJobObservation.ts';
import type { JobLaunchContext }                          from './@types/JobLaunchContext.ts';
import { BringUps, BRING_UP_CHECKS }                      from './BringUps.ts';
import { BuildJobPass }                                   from './BuildJobPass.ts';
import { jobFolderIn }                                    from './HephaestusFiles.ts';
import { RedHandoff }                                     from './RedHandoff.ts';
import { BUILD_JOB_CAUSES }                               from './constants/BuildJobCauses.ts';
import { keptRedHandoffOf }                               from './testing/KeptRedHandoff.ts';

/** The version a scene's edit of a gate step applies; the ticket is filed under it, so its gates and their counts read the edit. */
const EDITED_VERSION_NUMBER = 2;

const AT = '2026-12-05T10:00:00+01:00';
const TARGET = 'master';
const START_TIP = '3'.repeat(40);
const MERGED_TIP = '7'.repeat(40);
const MERGED_TREE = 'b'.repeat(40);

const REVIEW_PIPELINE: PipelineDefinition = switchedDefinitionOf({ reviewPhaseIsOn: true, codeApprover: 'you-approve-the-code' }, definitionWithGates([
  exampleGateOf('gate-1', 'lint', 'bun run lint'),
  exampleGateOf('gate-2', 'tests', 'bun test'),
], { build: ['gate-2'], review: ['gate-1'], merge: ['gate-1'] }));

const recordedGit = useRecordedGit();
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) removeScratchDirectory(folder);
});

interface BringUpScene {
  board:     Board;
  context:   JobLaunchContext;
  worktree:  string;
  jobId:     string;
  apply:     (changes: Partial<BuildJobObservation>) => void;
  job:       () => Readonly<Job> | undefined;
  jobFolder: () => string;
}

/** The ending the job left in the log, or `undefined` while it is on the board. */
function endingOf(scene: BringUpScene): Extract<LogRecord, { kind: 'job-ended' }>['fields'] | undefined {
  const ended = scene.board.logRecordsSoFar().findLast((record) => record.kind === 'job-ended' && record.jobId === scene.jobId);
  return ended?.kind === 'job-ended' ? ended.fields : undefined;
}

/**
 * Ticket `001` at Approve the code, its reviewer ended, and the bring-up launched for it in `state`, started on `START_TIP` as
 * `recordJobStart` keeps it; its tracker at the repository's root, or in `projectFolder`.
 */
function bringUpScene(state: 'in-customs' | 'gating' | 'stopping', projectFolder = ''): BringUpScene {
  const repository = realpathSync(createScratchDirectory('bring-up'));
  folders.push(repository);
  mkdirSync(join(repository, '.git'));
  const rootDirectory = join(repository, projectFolder);
  const worktree = join(rootDirectory, PRODUCT_NAMES.WORKTREES_FOLDER, 'ticket-001');
  mkdirSync(worktree, { recursive: true });
  const trackerDirectory = join(rootDirectory, '.example-tracker');
  const { progress, tickets } = boardFixture({
    tickets: [ticketFixture({
      id: '001', status: 'in-review', task: 1, pipelineVersion: EDITED_VERSION_NUMBER
    })]
  });
  const board = new Board({
    progress, tickets, epics: [], logger: createLogger(() => undefined), pipelineRecords: pipelineRecordsOf(REVIEW_PIPELINE)
  });
  const review = board.launchJob({
    kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: TARGET
  }, AT);
  board.endJob(review.job.id, { outcome: 'reviewed' }, AT);
  const { job } = board.launchJob(BringUps.bringUpLaunchOf(board, '001', TARGET), AT);
  for (const next of ['running', 'in-customs', ...(state === 'in-customs' ? [] : ['gating'] as const)] as const) board.moveJob(job.id, next, AT);
  if (state === 'stopping') board.moveJob(job.id, 'stopping', AT);
  const jobFolder = jobFolderIn(trackerDirectory, job.id);
  mkdirSync(jobFolder, { recursive: true });
  createJobStartWriter(join(jobFolder, 'start.json')).write({ startCommit: START_TIP, launchSnapshot: { refs: {}, hooksFolderDigest: null } });
  const context = {
    platformPorts: nativePlatformPorts(),
    workspace:     { rootDirectory, trackerDirectory },
    agentAdapter:  { eventsOf: () => [] },
    mainLine:      TARGET,
    branchNames:   branchNamesOf(null),
    log:           () => undefined,
  } as unknown as JobLaunchContext;
  const change = { board, at: AT } as unknown as BoardTransaction;
  const apply = (changes: Partial<BuildJobObservation>): void => {
    BuildJobPass.applyBuildJobObservations(change, context, [{
      jobId:           job.id,
      setup:           'installed',
      installStepRuns: [],
      calls:           1,
      report:          undefined,
      agentEnd:        null,
      gate:            { verdict: 'pending' },
      sandboxRefusal:  null,
      targetCatchUp:   { verdict: 'not-checked' },
      lineMerge:       { verdict: 'not-started' },
      ...changes,
    }]);
  };
  return {
    board, context, worktree, jobId: job.id, apply, job: () => board.jobById(job.id), jobFolder: () => jobFolder
  };
}

function reportOf(outcome: 'resolved' | 'cannot-resolve', resolvedFiles: readonly string[] = []): Record<string, unknown> {
  return {
    role: 'reviewer', outcome, headCommit: MERGED_TIP, resolvedFiles, notes: outcome === 'resolved' ? '' : 'Example conflict too wide', reportKind: null
  };
}

function gateJudged(outcome: 'passed' | 'failed'): Extract<GateProgress, { verdict: 'judged' }> {
  const stamp = AppliedPipelineUtil.gateRunStampOf(appliedPipelineOf(REVIEW_PIPELINE), 'review');
  return {
    verdict:      'judged',
    treeId:       MERGED_TREE,
    outcome,
    step:         outcome === 'passed' ? null : 'lint',
    output:       outcome === 'passed' ? '' : 'Example lint error',
    ran:          true,
    exitCode:     outcome === 'passed' ? 0 : 1,
    manifest:     { ...stamp, prepare: [], gates: [{ name: 'lint', run: 'bun run lint', gateId: 'gate-1' }] },
    cacheReports: [],
    stepRuns:     [],
  };
}

const HEAD_AT_THE_MERGE: RecordedGitStep = commitResolved('HEAD', MERGED_TIP);
const NUL_STATUS = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];
const CLEAN_STATUS: RecordedGitStep = { gitArguments: NUL_STATUS, answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_CLEAN_CHECKOUT };

/** The hold that abandons a bring-up looks at once whether its worktree holds changes its reset would drop. */
function modifiedStatusOf(path: string): RecordedGitStep {
  return { gitArguments: NUL_STATUS, answeredAs: GIT_CALL_SHAPES.NUL_STATUS_OF_A_MODIFIED_PATH, filledIn: { [RECORDED_PLACEHOLDERS.PATH]: path } };
}

/** The hold that abandons counts the commits its reset takes off: from where the job started to the head it left, the target's own left out. */
const COMMITS_TAKEN_OFF_ARGUMENTS = ['rev-list', '--count', `${START_TIP}..${MERGED_TIP}`, `^refs/heads/${TARGET}`];
const COMMITS_TAKEN_OFF: RecordedGitStep = { gitArguments: COMMITS_TAKEN_OFF_ARGUMENTS, answeredAs: GIT_CALL_SHAPES.COUNT_OF_AN_EMPTY_RANGE };

const ABANDONED_AT_THE_MERGE: readonly RecordedGitStep[] = [HEAD_AT_THE_MERGE, COMMITS_TAKEN_OFF, HEAD_AT_THE_MERGE, revisionMissing('MERGE_HEAD'), CLEAN_STATUS];

/** A red handoff the session already resumed from `resume` times, as `interruptOnRedHandoff` keeps it. */
function plantRedResumes(scene: BringUpScene, resume: number): void {
  RedHandoff.writeRedHandoff(scene.jobFolder(), {
    kind:                'gate',
    name:                'lint',
    command:             'bun run lint',
    fixCommand:          null,
    commit:              MERGED_TIP,
    exitCode:            1,
    gateFailureNotePath: RedHandoff.gateFailureNotePathOf(scene.jobFolder()),
    fullLogPath:         null,
    resume,
    resumesAllowed:      LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING,
    interruptedInstance: 1,
  }, 'Example lint error');
}

describeWhenGitIsRecorded('a bring-up', () => {
  test('runs in the role of the ticket\'s last worker, one attempt on for each run again', () => {
    const scene = bringUpScene('in-customs');
    expect(scene.job()).toMatchObject({
      kind: 'bring-up', role: 'reviewer', attempt: 1, target: TARGET
    });
    expect(BringUps.bringUpLaunchOf(scene.board, '001', TARGET).attempt).toBe(2);
  });

  test('gates in the review\'s phase where the pipeline runs a review, a builder\'s bring-up too, and in the build\'s where it runs none', () => {
    const job = bringUpScene('in-customs').job() as Job;
    const reviewing = appliedPipelineOf(REVIEW_PIPELINE);
    const notReviewing = appliedPipelineOf(switchedDefinitionOf({ reviewPhaseIsOn: false, codeApprover: 'airlock-only' }, structuredClone(REVIEW_PIPELINE)));
    expect(BringUps.gatePhaseOf(job, reviewing)).toBe('review');
    expect(BringUps.gatePhaseOf({ ...job, role: 'builder' }, reviewing)).toBe('review');
    expect(BringUps.gatePhaseOf({ ...job, role: 'builder' }, notReviewing)).toBe('build');
  });

  test('merged clean, holding the main line on a clean worktree, is gated, then ends brought up to date at its head', async () => {
    const scene = bringUpScene('in-customs');
    await recordedGit.playStage([HEAD_AT_THE_MERGE, ancestryAsked(`refs/heads/${TARGET}`, MERGED_TIP, true), CLEAN_STATUS], () => {
      scene.apply({ report: reportOf('resolved') });
      return Promise.resolve();
    });
    expect(scene.job()?.state).toBe('gating');
    await recordedGit.playStage([HEAD_AT_THE_MERGE], () => {
      scene.apply({ gate: gateJudged('passed') });
      return Promise.resolve();
    });
    expect(endingOf(scene)).toEqual({ outcome: 'brought-up-to-date', commit: MERGED_TIP, deniedPermissions: [] });
    expect(scene.board.greenIsCurrent('001', MERGED_TREE, 'review')).toBe(true);
  });

  test('whose head does not hold the main line goes back to the same session, naming the check', async () => {
    const scene = bringUpScene('in-customs');
    await recordedGit.playStage([HEAD_AT_THE_MERGE, ancestryAsked(`refs/heads/${TARGET}`, MERGED_TIP, false), HEAD_AT_THE_MERGE], () => {
      scene.apply({ report: reportOf('resolved') });
      return Promise.resolve();
    });
    expect(scene.job()).toMatchObject({ state: 'interrupted', interruption: 'handoff-red' });
    expect(keptRedHandoffOf(scene.jobFolder())).toMatchObject({ kind: 'customs', name: BRING_UP_CHECKS.holdsTheMainLine, resume: 1 });
  });

  test('that left uncommitted changes goes back to the same session, naming them', async () => {
    const scene = bringUpScene('in-customs');
    const modified = modifiedStatusOf('src/basket.ts');
    await recordedGit.playStage([HEAD_AT_THE_MERGE, ancestryAsked(`refs/heads/${TARGET}`, MERGED_TIP, true), modified, HEAD_AT_THE_MERGE], () => {
      scene.apply({ report: reportOf('resolved') });
      return Promise.resolve();
    });
    expect(keptRedHandoffOf(scene.jobFolder())).toMatchObject({ kind: 'customs', name: BRING_UP_CHECKS.worktreeIsClean });
  });

  test('on a tracker in a project folder, whose commits change a file outside the project, goes back to the same session, naming it', async () => {
    const scene = bringUpScene('in-customs', 'apps/example');
    recordedGit.enterScenario(GIT_SCENARIOS.CONFLICT_RESOLVED_ELSEWHERE, {
      repositoryDirectory: scene.worktree,
      commits:             {
        '<start>': '1'.repeat(40), '<head>': '2'.repeat(40), '<branch tip>': START_TIP, '<target tip>': `refs/heads/${TARGET}`
      },
    });
    await recordedGit.playStage([HEAD_AT_THE_MERGE, ancestryAsked(`refs/heads/${TARGET}`, MERGED_TIP, true), CLEAN_STATUS], () => {
      scene.apply({ report: reportOf('resolved', ['target.ts']) });
      return Promise.resolve();
    });
    expect(scene.job()).toMatchObject({ state: 'interrupted', interruption: 'handoff-red' });
    expect(keptRedHandoffOf(scene.jobFolder())).toMatchObject({ kind: 'customs', name: BRING_UP_CHECKS.inProjectScope, resume: 1 });
  });

  test('with a red gate within its count goes back to the same session', async () => {
    const scene = bringUpScene('gating');
    await recordedGit.playStage([HEAD_AT_THE_MERGE], () => {
      scene.apply({ gate: gateJudged('failed') });
      return Promise.resolve();
    });
    expect(scene.job()).toMatchObject({ state: 'interrupted', interruption: 'handoff-red' });
  });

  test('with a red gate past its count is abandoned, the red run recorded, never parked', async () => {
    const scene = bringUpScene('gating');
    plantRedResumes(scene, LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING);
    await recordedGit.playStage(ABANDONED_AT_THE_MERGE, () => {
      scene.apply({ gate: gateJudged('failed') });
      return Promise.resolve();
    });
    expect(endingOf(scene)).toEqual({
      outcome: 'bring-up-abandoned', cause: 'red-past-its-count', commit: MERGED_TIP, deniedPermissions: []
    });
    expect(scene.board.logRecordsSoFar().some((record) => record.kind === 'gate-ran' && record.fields.outcome === 'failed')).toBe(true);
    expect(scene.board.ticketByReference('001')?.frontmatter.hold).toBeUndefined();
  });

  /** Review gates, which a reviewer's bring-up runs, set to do `whenAGateFails` at a red. */
  function reviewGatesFailing(scene: BringUpScene, whenAGateFails: GateFailureAction): void {
    const placedGateIds = scene.board.appliedPipeline()?.definition.reviewPhase.reviewGates.placedGateIds ?? [];
    scene.board.editPipelineDraft({
      by:       'user',
      through:  'api',
      revision: null,
      edits:    [{
        kind: 'save-gate-step', stepKey: 'review-gates', name: 'Review gates', placedGateIds, whenAGateFails
      }]
    }, () => null, AT);
    scene.board.updatePipeline({ through: 'api', appliesUnchangedFirstDraft: false }, AT);
  }

  test('with a red gate of Review gates set to halt for User is abandoned at its first red', async () => {
    const scene = bringUpScene('gating');
    reviewGatesFailing(scene, { kind: 'halts-for-you' });
    await recordedGit.playStage(ABANDONED_AT_THE_MERGE, () => {
      scene.apply({ gate: gateJudged('failed') });
      return Promise.resolve();
    });
    expect(endingOf(scene)).toMatchObject({ outcome: 'bring-up-abandoned', cause: 'red-past-its-count' });
  });

  test('with Review gates\' count of 1 goes back to the session once, its red handoff allowing one resume, and the next red abandons it', async () => {
    const scene = bringUpScene('gating');
    reviewGatesFailing(scene, { kind: 'returns-the-work', atMostTimes: 1 });
    await recordedGit.playStage([HEAD_AT_THE_MERGE], () => {
      scene.apply({ gate: gateJudged('failed') });
      return Promise.resolve();
    });
    expect(keptRedHandoffOf(scene.jobFolder())).toMatchObject({ resume: 1, resumesAllowed: 1 });

    const resumedOnce = bringUpScene('gating');
    reviewGatesFailing(resumedOnce, { kind: 'returns-the-work', atMostTimes: 1 });
    plantRedResumes(resumedOnce, 1);
    await recordedGit.playStage(ABANDONED_AT_THE_MERGE, () => {
      resumedOnce.apply({ gate: gateJudged('failed') });
      return Promise.resolve();
    });
    expect(endingOf(resumedOnce)).toMatchObject({ outcome: 'bring-up-abandoned', cause: 'red-past-its-count' });
  });

  test('reporting cannot-resolve is abandoned at its head', async () => {
    const scene = bringUpScene('in-customs');
    await recordedGit.playStage(ABANDONED_AT_THE_MERGE, () => {
      scene.apply({ report: reportOf('cannot-resolve') });
      return Promise.resolve();
    });
    expect(endingOf(scene)).toMatchObject({ outcome: 'bring-up-abandoned', cause: 'cannot-resolve', commit: MERGED_TIP });
  });

  test('whose agent could not run ends failed, which stalls it', () => {
    const scene = bringUpScene('in-customs');
    scene.apply({ report: { outcome: 'resolved' } });
    expect(endingOf(scene)).toMatchObject({ outcome: 'failed', cause: BUILD_JOB_CAUSES.noReport });
  });

  test('that User stopped is abandoned once its session ended', async () => {
    const scene = bringUpScene('stopping');
    scene.board.requestJobStop(scene.jobId, 'stop', AT);
    await recordedGit.playStage(ABANDONED_AT_THE_MERGE, () => {
      scene.apply({ agentEnd: { reason: 'exited', exitCode: 0 } } as Partial<BuildJobObservation>);
      return Promise.resolve();
    });
    expect(endingOf(scene)).toMatchObject({ outcome: 'bring-up-abandoned', cause: 'stopped-by-user' });
  });
});

describeWhenGitIsRecorded('an abandoned bring-up\'s branch', () => {
  async function abandonedScene(): Promise<BringUpScene> {
    const scene = bringUpScene('in-customs');
    await recordedGit.playStage(ABANDONED_AT_THE_MERGE, () => {
      scene.apply({ report: reportOf('cannot-resolve') });
      return Promise.resolve();
    });
    return scene;
  }

  test('awaits its reset until another job of its ticket launches', async () => {
    const scene = await abandonedScene();
    expect(BringUps.abandonedBringUpsAwaitingResetOf(scene.board.logRecordsSoFar())).toEqual([{
      jobId: scene.jobId, ticketId: '001', resetTo: expect.any(String), droppedPaths: []
    }]);
    scene.board.launchJob(BringUps.bringUpLaunchOf(scene.board, '001', TARGET), AT);
    expect(BringUps.abandonedBringUpsAwaitingResetOf(scene.board.logRecordsSoFar())).toEqual([]);
  });

  test('goes back to the commit the job started from, once no uncommitted change stands in the way', async () => {
    const scene = await abandonedScene();
    await recordedGit.playStage([
      HEAD_AT_THE_MERGE,
      revisionMissing('MERGE_HEAD'),
      CLEAN_STATUS,
      revisionMissing('MERGE_HEAD'),
      commitResolved(START_TIP, START_TIP),
      { gitArguments: ['reset', '--hard', '--quiet', START_TIP], answeredAs: GIT_CALL_SHAPES.HARD_RESET_TO_A_COMMIT },
      commitResolved('HEAD', START_TIP),
    ], () => {
      BringUps.resetAbandonedBringUps(scene.context, scene.board);
      return Promise.resolve();
    });
  });

  test('is not reset over uncommitted changes, which open one setup-failed incident naming them', async () => {
    const scene = await abandonedScene();
    const modified = modifiedStatusOf('notes.txt');
    await recordedGit.playStage([HEAD_AT_THE_MERGE, revisionMissing('MERGE_HEAD'), modified], () => {
      BringUps.resetAbandonedBringUps(scene.context, scene.board);
      return Promise.resolve();
    });
    const change = { board: scene.board, at: AT } as unknown as BoardTransaction;
    for (let pass = 0; pass < 2; pass += 1) {
      await recordedGit.playStage([HEAD_AT_THE_MERGE, revisionMissing('MERGE_HEAD'), modified], () => {
        BuildJobPass.applyBuildJobObservations(change, scene.context, []);
        return Promise.resolve();
      });
    }
    expect(scene.board.incidents()).toEqual([expect.objectContaining({
      kind: 'setup-failed', jobId: scene.jobId, defaultMove: 'worktree-repair', facts: { step: 'bring-up-reset', resetTo: START_TIP, paths: 'notes.txt' }
    })]);
  });
});

describe('the main line\'s tip a bring-up merges', () => {
  test('is the tip User\'s newest ask named, and the target\'s branch with no ask', () => {
    const asked: LogRecord = {
      at:       AT,
      kind:     'code-bring-up-asked',
      ticketId: '001',
      fields:   {
        review: 1, branchCommit: START_TIP, commitsBehind: 2, mainLineCommit: MERGED_TIP
      },
    };
    const job = { kind: 'bring-up', ticketIds: ['001'], target: TARGET } as unknown as Job;
    expect(BringUps.mainLineTipToMergeOf([asked], job, 'main')).toBe(MERGED_TIP);
    expect(BringUps.mainLineTipToMergeOf([], job, 'main')).toBe(`refs/heads/${TARGET}`);
  });
});

describe('the phase a bring-up\'s judged run settles in', () => {
  /** Version 1 runs a review and version 2 none; ticket `001` is filed under version 1, `002` under version 2. */
  function boardWithTheReviewSwitchedOff(): Board {
    const first = pipelineVersionFixture();
    first.definition.reviewPhase.enabled = true;
    const second = pipelineVersionFixture({ versionNumber: 2, definition: structuredClone(first.definition) });
    second.definition.reviewPhase.enabled = false;
    const tickets = [ticketFixture({ id: '001', pipelineVersion: 1 }), ticketFixture({ id: '002', pipelineVersion: 2 })];
    return boardWithAppliedVersions([first, second], { tickets }).board;
  }

  const builderBringUpOf = (ticketId: string): Job => ({ kind: 'bring-up', role: 'builder', ticketIds: [ticketId] }) as unknown as Job;

  test('with no manifest is the one its ticket\'s version gives the role, not the applied version\'s', () => {
    const board = boardWithTheReviewSwitchedOff();
    const judgedWithoutAManifest = { ...gateJudged('failed'), manifest: null };

    expect(BringUps.judgedPhaseOf(board, builderBringUpOf('001'), judgedWithoutAManifest)).toBe('review');
    expect(BringUps.judgedPhaseOf(board, builderBringUpOf('002'), judgedWithoutAManifest)).toBe('build');
  });

  test('with a manifest is the manifest\'s', () => {
    expect(BringUps.judgedPhaseOf(boardWithTheReviewSwitchedOff(), builderBringUpOf('002'), gateJudged('failed'))).toBe('review');
  });
});
