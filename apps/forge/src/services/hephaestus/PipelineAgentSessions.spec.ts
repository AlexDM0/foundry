/**
 * The pipeline agent as a session, on Hephaestus's side: Customs at each turn end marks the record's snapshot touched and opens one incident
 * on a refusal, an unreadable snapshot start fails closed, a launch checks the record's snapshot out at its commit, and unheld snapshots are
 * removed. Git answers from `src/testing/RecordedGit.ts` and `src/testing/RecordedGitScenarios.ts`, whose snapshot is setup `S1`'s.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path, { join }                           from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { SnapshotStartIngestion }                                                           from '../../adapters/snapshot-start/SnapshotStartIngestion.ts';
import { createSnapshotStartWriter }                                                        from '../../adapters/snapshot-start/SnapshotStartWriter.ts';
import type { EventLogEntry }                                                               from '../../domain/talos/EventLog.ts';
import { clientEntryLineOf }                                                                from '../../domain/talos/TalosFrames.ts';
import type { Board }                                                                       from '../../domain/tracker-model/Board.ts';
import { REAL_WORKTREE_REMOVAL_PRIMITIVES, WORKTREE_REMOVAL_TRIES }                         from '../../lib/git/GitWorktrees.ts';
import { branchNamesOf }                                                                    from '../../shared/BranchNames.ts';
import { PRODUCT_NAMES }                                                                    from '../../shared/constants/ProductNames.ts';
import { boardFixture }                                                                     from '../../testing/BoardFixtures.ts';
import { EVERY_BILLING_MODE_OFFERED, EXAMPLE_PIPELINE_AGENT }                               from '../../testing/ExamplePipelineAgent.ts';
import { fakeAgentAdapter, fakeResultLine }                                                 from '../../testing/FakeAgentAdapter.ts';
import { detailsLoggerOf }                                                                  from '../../testing/LoggedDetails.ts';
import type { RecordedGitStep }                                                             from '../../testing/RecordedGit.ts';
import { GIT_CALL_SHAPES, RECORDED_PLACEHOLDERS, useRecordedGit }                           from '../../testing/RecordedGit.ts';
import { PIPELINE_AGENT_SNAPSHOT_FOLDER_NAME }                                              from '../../testing/RecordedGitScenarioCalls.ts';
import { GIT_SCENARIOS }                                                                    from '../../testing/RecordedGitScenarios.ts';
import { createScratchDirectory, removeScratchDirectory }                                   from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                                            from '../../testing/ToolGuard.ts';
import { launchSnapshotOf }                                                                 from '../lifecycle/CustomsLaunchSnapshot.ts';
import type { BoardTransaction }                                                            from '../tracker/BoardTransaction.ts';
import type { Workspace }                                                                   from '../tracker/Workspace.ts';
import type { BoardChildren }                                                               from './BoardChildren.ts';
import { jobFolderIn }                                                                      from './HephaestusFiles.ts';
import { CONSTITUTION_DEFAULT_PATH }                                                        from './InstructionFiles.ts';
import { PIPELINE_AGENT_SNAPSHOT_FOLDER, type PipelineAgentReading, PipelineAgentSessions } from './PipelineAgentSessions.ts';

const AT = '2026-10-31T12:00:00+01:00';
const SNAPSHOT_START_FILE = 'pipeline-agent-start.json';
const START_COMMIT = '1'.repeat(40);
const MOVED_COMMIT = '2'.repeat(40);
const SETUP_ID = 'S1';

function factsLaunch(): Parameters<typeof PipelineAgentSessions.pipelineAgentFactsOf>[2] {
  return { lineGrammar: 'posix-shell', rootDirectory: repositoryDirectory, agentAdapter: fakeAgentAdapter() };
}

const recordedGit = useRecordedGit();

let repositoryDirectory = '';
let trackerDirectory = '';

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('pipeline-agent-sessions');
  trackerDirectory = createScratchDirectory('pipeline-agent-tracker');
  mkdirSync(join(repositoryDirectory, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(repositoryDirectory, PIPELINE_AGENT_SNAPSHOT_FOLDER_NAME), { recursive: true });
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
  removeScratchDirectory(trackerDirectory);
});

function workspace(): Workspace {
  return { rootDirectory: repositoryDirectory, trackerDirectory } as unknown as Workspace;
}

function turnEndContext(branchNamespace: string | null = null) {
  return {
    workspace:     workspace(),
    worktreesRoot: repositoryDirectory,
    branchNames:   branchNamesOf(branchNamespace),
    mainLine:      'main',
    pathStyle:     { pathModule: path, foldsCase: false },
    agentNaming:   fakeAgentAdapter(),
  };
}

function changeOf(board: Board): BoardTransaction {
  return { board, at: AT, workspace: workspace() } as unknown as BoardTransaction;
}

/** A first setup on API billing whose agent runs, its snapshot at the start commit. */
function boardWithSetupAgent(): { board: Board; jobId: string } {
  const { board } = boardFixture();
  board.openSetup({
    agent:                      EXAMPLE_PIPELINE_AGENT,
    agentNotFound:              null,
    billing:                    { mode: 'api', maxBudgetUsd: 5 },
    offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
    replacesUnreadablePipeline: false,
  }, AT);
  const { job } = board.startPipelineAgent(AT);
  board.attachSetupAgent(SETUP_ID, job.id, START_COMMIT);
  board.moveJob(job.id, 'running', AT);
  return { board, jobId: job.id };
}

function enter(scenario: string): void {
  recordedGit.enterScenario(scenario, { repositoryDirectory, commits: { '<start>': START_COMMIT, '<moved>': MOVED_COMMIT } });
}

/** The start the launch writes: the snapshot's HEAD and every ref, taken on the untouched snapshot. */
function writeSnapshotStart(jobId: string): void {
  enter(GIT_SCENARIOS.PIPELINE_AGENT_SNAPSHOT_UNTOUCHED);
  const launchSnapshot = launchSnapshotOf(join(repositoryDirectory, PIPELINE_AGENT_SNAPSHOT_FOLDER_NAME));
  if (launchSnapshot === null) throw new Error('the recorded snapshot answers its refs');
  createSnapshotStartWriter(join(jobFolderIn(trackerDirectory, jobId), SNAPSHOT_START_FILE)).write({ startCommit: START_COMMIT, launchSnapshot });
}

function touchedIncidentsOf(board: Board): readonly (readonly [string | null, Readonly<Record<string, string>>])[] {
  return board.incidents().filter((incident) => incident.kind === 'setup-snapshot-touched').map((incident) => [incident.jobId, incident.facts] as const);
}

testWhenGitIsRecorded('an untouched snapshot passes a turn end and opens nothing', () => {
  const { board, jobId } = boardWithSetupAgent();
  writeSnapshotStart(jobId);

  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext(), [jobId]);

  expect(board.setupSnapshotIsTouched(SETUP_ID)).toBe(false);
  expect(touchedIncidentsOf(board)).toEqual([]);
});

testWhenGitIsRecorded('a refused turn end marks the snapshot touched and opens one incident, and a resume clears the mark', () => {
  const { board, jobId } = boardWithSetupAgent();
  writeSnapshotStart(jobId);
  enter(GIT_SCENARIOS.PIPELINE_AGENT_SNAPSHOT_FILE_CHANGED);

  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext(), [jobId]);
  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext(), [jobId]);

  expect(board.setupSnapshotIsTouched(SETUP_ID)).toBe(true);
  expect(touchedIncidentsOf(board)).toEqual([[jobId, {
    setupId: SETUP_ID, check: 'V4', reason: 'worktree-dirty', paths: ' M package.json'
  }]]);
  expect(board.logRecordsSoFar().filter((record) => record.kind === 'pipeline-snapshot-touched')).toHaveLength(1);
  board.resumeSetup(SETUP_ID, MOVED_COMMIT, ['package.json'], AT);
  expect(board.setupSnapshotIsTouched(SETUP_ID)).toBe(false);
});

testWhenGitIsRecorded('a branch outside a namespaced tracker\'s own refs passes its turn end, and fails one with bare branch names as before', () => {
  const { board, jobId } = boardWithSetupAgent();
  writeSnapshotStart(jobId);
  enter(GIT_SCENARIOS.PIPELINE_AGENT_SNAPSHOT_BRANCH_ADDED);

  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext('example'), [jobId]);
  expect(touchedIncidentsOf(board)).toEqual([]);
  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext(), [jobId]);
  expect(touchedIncidentsOf(board)).toEqual([[jobId, {
    setupId: SETUP_ID, check: 'V14', reason: 'foreign-ref-moved', paths: 'refs/heads/pipeline-agent-moved'
  }]]);
});

function headResolvedAs(commit: string): RecordedGitStep {
  return {
    gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', 'HEAD^{commit}'],
    answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
    filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: commit },
  };
}

function snapshotStartWritten(jobId: string): ReturnType<SnapshotStartIngestion['read']> {
  return new SnapshotStartIngestion(join(jobFolderIn(trackerDirectory, jobId), SNAPSHOT_START_FILE)).read();
}

testWhenGitIsRecorded('a launch adds the record\'s snapshot, detached at its snapshot commit, and takes the snapshot start', async () => {
  const { board, jobId } = boardWithSetupAgent();
  const job = board.jobById(jobId);
  if (job === undefined) throw new Error('the agent is on the board');
  const snapshot = join(repositoryDirectory, PIPELINE_AGENT_SNAPSHOT_FOLDER_NAME);
  removeScratchDirectory(snapshot);
  enter(GIT_SCENARIOS.PIPELINE_AGENT_SNAPSHOT_UNTOUCHED);
  const added: RecordedGitStep = {
    gitArguments: ['worktree', 'add', '--quiet', '--detach', snapshot, START_COMMIT],
    answeredAs:   GIT_CALL_SHAPES.WORKTREE_ADD_DETACHED,
    leavesFolder: snapshot,
  };
  const context = { workspace: workspace(), worktreesRoot: repositoryDirectory, mainLine: 'main' };

  const prepared = await recordedGit.playStage([added], async () => PipelineAgentSessions.prepareSnapshot(context, board, job));

  expect(prepared).toEqual({ verdict: 'prepared', snapshot });
  expect(snapshotStartWritten(jobId)).toMatchObject({ verdict: 'readable', snapshotStart: { startCommit: START_COMMIT } });
});

testWhenGitIsRecorded('a launch checks an existing snapshot out at the record\'s snapshot commit when a resume moved it', async () => {
  const { board, jobId } = boardWithSetupAgent();
  board.resumeSetup(SETUP_ID, MOVED_COMMIT, ['package.json'], AT);
  const job = board.jobById(jobId);
  if (job === undefined) throw new Error('the agent is on the board');
  const snapshot = join(repositoryDirectory, PIPELINE_AGENT_SNAPSHOT_FOLDER_NAME);
  enter(GIT_SCENARIOS.PIPELINE_AGENT_SNAPSHOT_UNTOUCHED);
  const resetToTheMovedCommit: RecordedGitStep = { gitArguments: ['reset', '--hard', '--quiet', MOVED_COMMIT], answeredAs: GIT_CALL_SHAPES.HARD_RESET_TO_A_COMMIT };
  const context = { workspace: workspace(), worktreesRoot: repositoryDirectory, mainLine: 'main' };

  await recordedGit.playStage([headResolvedAs(START_COMMIT), resetToTheMovedCommit], async () => PipelineAgentSessions.prepareSnapshot(context, board, job));

  expect(existsSync(snapshot)).toBe(true);
  expect(snapshotStartWritten(jobId)).toHaveProperty(['snapshotStart', 'launchSnapshot']);
});

test('a turn end with no snapshot start fails closed, and an agent no record names gets the incident alone', () => {
  const { board } = boardFixture();
  const { job } = board.startPipelineAgent(AT);
  board.moveJob(job.id, 'running', AT);

  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext(), [job.id]);

  expect(touchedIncidentsOf(board)).toEqual([[job.id, { check: 'V16', reason: 'git-failed', paths: 'no snapshot start' }]]);
  expect(board.logRecordsSoFar().some((record) => record.kind === 'pipeline-snapshot-touched')).toBe(false);
});

function writeVersionlessSnapshotStart(jobId: string): void {
  const jobFolder = jobFolderIn(trackerDirectory, jobId);
  mkdirSync(jobFolder, { recursive: true });
  const startOfBeforeTheVersion = { startCommit: START_COMMIT, launchSnapshot: { refs: {}, hooksFolderDigest: null } };
  writeFileSync(join(jobFolder, SNAPSHOT_START_FILE), `${JSON.stringify(startOfBeforeTheVersion)}\n`);
}

test('a turn end whose snapshot start cannot be read marks the snapshot touched, opens the incident once, retires the agent, no Customs', () => {
  const { board, jobId } = boardWithSetupAgent();
  writeVersionlessSnapshotStart(jobId);

  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext(), [jobId]);
  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext(), [jobId]);

  expect(board.incidents().map((incident) => [incident.kind, incident.jobId, incident.facts])).toEqual([
    ['system-file-unreadable', jobId, {
      file: `jobs/${jobId}/${SNAPSHOT_START_FILE}`, problem: 'version-differs', field: 'version', expectedVersion: '1'
    }],
  ]);
  expect(board.setupSnapshotIsTouched(SETUP_ID)).toBe(true);
  expect(board.jobById(jobId)?.state).toBe('stopping');
});

test('a stopping agent whose snapshot start cannot be read still marks the snapshot touched, and opens no incident', () => {
  const { board, jobId } = boardWithSetupAgent();
  writeVersionlessSnapshotStart(jobId);
  board.moveJob(jobId, 'stopping', AT);

  PipelineAgentSessions.verifyTurnEnds(changeOf(board), turnEndContext(), [jobId]);

  expect(board.incidents()).toEqual([]);
  expect(board.setupSnapshotIsTouched(SETUP_ID)).toBe(true);
});

test('the record gives its agent the billing, before any pipeline is stored, and the facts of its first message', () => {
  const { board, jobId } = boardWithSetupAgent();
  const job = board.jobById(jobId);
  if (job === undefined) throw new Error('the agent is on the board');
  const installedConstitutionPath = join(repositoryDirectory, CONSTITUTION_DEFAULT_PATH);
  mkdirSync(path.dirname(installedConstitutionPath), { recursive: true });
  writeFileSync(installedConstitutionPath, '# Constitution\n');

  const facts = PipelineAgentSessions.pipelineAgentFactsOf(board, job, factsLaunch());

  expect(PipelineAgentSessions.launchBillingOf(board, job)).toEqual({ verdict: 'chosen', billing: { mode: 'api', maxBudgetUsd: 5 } });
  expect(facts?.setup).toEqual(board.pipelineSetup());
  expect(facts?.setupDraft).toMatchObject({ purpose: 'setup' });
  expect(facts?.installedConstitution).toBe('# Constitution\n');
  expect(facts?.firstLine).toBe(fakeAgentAdapter().instructionBundleLineOf(PRODUCT_NAMES.PIPELINE_SETUP_SKILL, ''));
});

test('a setup\'s agent whose record holds no billing launches under none, never the vendor\'s default, until one is chosen', () => {
  const { board } = boardFixture();
  board.openSetup({
    agent:                      EXAMPLE_PIPELINE_AGENT,
    agentNotFound:              null,
    billing:                    null,
    offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
    replacesUnreadablePipeline: false,
  }, AT);
  const { job } = board.startPipelineAgent(AT);
  board.attachSetupAgent(SETUP_ID, job.id, null);

  expect(PipelineAgentSessions.launchBillingOf(board, job)).toEqual({ verdict: 'not-chosen' });
  board.setSetupBilling(SETUP_ID, { mode: 'subscription' }, EVERY_BILLING_MODE_OFFERED, AT);
  expect(PipelineAgentSessions.launchBillingOf(board, job)).toEqual({ verdict: 'chosen', billing: { mode: 'subscription' } });
});

test('an agent no record names reads no setup and no setup draft, and a missing installed constitution is no fact', () => {
  const { board } = boardFixture();
  board.setNoGates(AT);
  const { job } = board.startPipelineAgent(AT);

  const facts = PipelineAgentSessions.pipelineAgentFactsOf(board, job, factsLaunch());

  expect([facts?.setup, facts?.setupDraft, facts?.installedConstitution]).toEqual([null, null, null]);
});

test('an agent beside a board document in edit mode reads each document the draft changes, by its path, as the draft holds it', () => {
  const { board } = boardFixture();
  board.setNoGates(AT);
  const edits = [{ kind: 'write-board-document' as const, document: { kind: 'constitution' as const }, markdown: '# Example Agency, edited\n' }];
  board.editPipelineDraft({
    by: 'user', through: 'api', revision: null, edits, boardDocumentsOnTheMainLine: [{ document: { kind: 'constitution' }, onMainLine: null }]
  }, () => null, AT);
  const { job } = board.startPipelineAgent(AT);

  const facts = PipelineAgentSessions.pipelineAgentFactsOf(board, job, factsLaunch());

  expect(facts?.boardDocumentsInTheDraft).toEqual([{ path: 'forge/constitution.md', markdown: '# Example Agency, edited\n' }]);
});

testWhenGitIsRecorded('a record whose agent has no snapshot commit takes main\'s tip, once', async () => {
  const { board } = boardFixture();
  board.openSetup({
    agent:                      EXAMPLE_PIPELINE_AGENT,
    agentNotFound:              null,
    billing:                    { mode: 'subscription' },
    offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
    replacesUnreadablePipeline: false,
  }, AT);
  const { job } = board.startPipelineAgent(AT);
  board.attachSetupAgent(SETUP_ID, job.id, null);
  const mainResolved: RecordedGitStep = {
    gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', 'main^{commit}'],
    answeredAs:   GIT_CALL_SHAPES.BRANCH_COMMIT_RESOLVED,
    filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: START_COMMIT },
  };

  const logged: string[] = [];

  await recordedGit.playStage([mainResolved], async () => PipelineAgentSessions.pinSnapshotCommit(changeOf(board), 'main', detailsLoggerOf(logged)));
  await recordedGit.playStage([], async () => PipelineAgentSessions.pinSnapshotCommit(changeOf(board), 'main', detailsLoggerOf(logged)));

  expect(board.pipelineSetup()?.snapshotCommit).toBe(START_COMMIT);
  expect(logged).toEqual([]);
});

/** A first setup on subscription billing whose agent was started and has no snapshot commit yet. */
function boardWithUnpinnedSetupAgent(): { board: Board; jobId: string } {
  const { board } = boardFixture();
  board.openSetup({
    agent:                      EXAMPLE_PIPELINE_AGENT,
    agentNotFound:              null,
    billing:                    { mode: 'subscription' },
    offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
    replacesUnreadablePipeline: false,
  }, AT);
  const { job } = board.startPipelineAgent(AT);
  board.attachSetupAgent(SETUP_ID, job.id, null);
  return { board, jobId: job.id };
}

const MAIN_UNRESOLVED: RecordedGitStep = {
  gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', 'main^{commit}'],
  answeredAs:   GIT_CALL_SHAPES.UNBORN_BRANCH_COMMIT_UNRESOLVED,
  filledIn:     { [RECORDED_PLACEHOLDERS.BRANCH]: 'main' },
};

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

type GitCallShapeOfACreation = typeof GIT_CALL_SHAPES.UNBORN_BRANCH_CREATED | typeof GIT_CALL_SHAPES.EXISTING_BRANCH_NOT_CREATED;

/** The steps of the empty first commit on main, up to the branch's creation, which `created` answers. */
function firstCommitSteps(created: GitCallShapeOfACreation): RecordedGitStep[] {
  return [
    MAIN_UNRESOLVED,
    { gitArguments: ['mktree'], answeredAs: GIT_CALL_SHAPES.EMPTY_TREE_MADE, filledIn: { [RECORDED_PLACEHOLDERS.TREE]: EMPTY_TREE } },
    {
      gitArguments: ['commit-tree', EMPTY_TREE, '-m', 'Initial commit'],
      answeredAs:   GIT_CALL_SHAPES.EMPTY_ROOT_COMMIT_MADE,
      filledIn:     { [RECORDED_PLACEHOLDERS.COMMIT]: START_COMMIT },
    },
    {
      gitArguments: ['update-ref', 'refs/heads/main', START_COMMIT, ''],
      answeredAs:   created,
      filledIn:     { [RECORDED_PLACEHOLDERS.BRANCH]: 'main', [RECORDED_PLACEHOLDERS.COMMIT]: START_COMMIT },
    },
  ];
}

testWhenGitIsRecorded('a record on a main line with no commit gets an empty first commit made on main, logged, and takes it as its snapshot commit', async () => {
  const { board } = boardWithUnpinnedSetupAgent();
  const logged: string[] = [];

  await recordedGit.playStage(firstCommitSteps(GIT_CALL_SHAPES.UNBORN_BRANCH_CREATED), async () => {
    PipelineAgentSessions.pinSnapshotCommit(changeOf(board), 'main', detailsLoggerOf(logged));
  });

  expect(board.pipelineSetup()?.snapshotCommit).toBe(START_COMMIT);
  expect(logged).toEqual([`The main line main had no commit, so an empty first commit ${START_COMMIT} was made on it for the pipeline agent.`]);
});

testWhenGitIsRecorded('a first commit git refuses pins nothing and is logged with git\'s refusal', async () => {
  const { board } = boardWithUnpinnedSetupAgent();
  const logged: string[] = [];

  await recordedGit.playStage(firstCommitSteps(GIT_CALL_SHAPES.EXISTING_BRANCH_NOT_CREATED), async () => {
    PipelineAgentSessions.pinSnapshotCommit(changeOf(board), 'main', detailsLoggerOf(logged));
  });

  expect(board.pipelineSetup()?.snapshotCommit).toBeNull();
  expect(logged).toEqual([expect.stringContaining('The main line main has no commit, and its empty first commit was refused: git update-ref refs/heads/main')]);
});

testWhenGitIsRecorded('a record whose agent has left the board asks git nothing and makes no first commit', async () => {
  const { board, jobId } = boardWithUnpinnedSetupAgent();
  board.endJob(jobId, { outcome: 'failed' }, AT);
  const logged: string[] = [];

  await recordedGit.playStage([], async () => PipelineAgentSessions.pinSnapshotCommit(changeOf(board), 'main', detailsLoggerOf(logged)));

  expect(board.pipelineSetup()?.snapshotCommit).toBeNull();
  expect(logged).toEqual([]);
});

testWhenGitIsRecorded('a launch whose snapshot git cannot make is unmade, with git\'s failure, and takes no snapshot start', async () => {
  const { board, jobId } = boardWithUnpinnedSetupAgent();
  const job = board.jobById(jobId);
  if (job === undefined) throw new Error('the agent is on the board');
  const snapshot = join(repositoryDirectory, PIPELINE_AGENT_SNAPSHOT_FOLDER_NAME);
  removeScratchDirectory(snapshot);
  const refusedAdd: RecordedGitStep = {
    gitArguments: ['worktree', 'add', '--quiet', '--detach', snapshot, 'main'],
    answeredAs:   GIT_CALL_SHAPES.DETACHED_WORKTREE_OF_AN_UNBORN,
    filledIn:     { [RECORDED_PLACEHOLDERS.BRANCH]: 'main' },
  };
  const context = { workspace: workspace(), worktreesRoot: repositoryDirectory, mainLine: 'main' };

  const prepared = await recordedGit.playStage([refusedAdd], async () => PipelineAgentSessions.prepareSnapshot(context, board, job));

  expect(prepared).toEqual({
    verdict: 'unmade',
    problem: {
      code: 'git-exited', gitArguments: refusedAdd.gitArguments, exitCode: 128, gitMessage: 'fatal: invalid reference: main'
    },
  });
  expect(existsSync(join(jobFolderIn(trackerDirectory, jobId), SNAPSHOT_START_FILE))).toBe(false);
});

test('an agent whose snapshot was unmade ends failed in the hold, and an agent of another instance or kind is left as it is', () => {
  const { board, jobId } = boardWithUnpinnedSetupAgent();
  const job = board.jobById(jobId);
  if (job === undefined) throw new Error('the agent is on the board');

  PipelineAgentSessions.endAgentsWithUnmadeSnapshots({ board, at: AT }, [{ jobId, childInstance: job.childInstance + 1 }]);
  expect(board.jobById(jobId)?.state).toBe('launching');
  PipelineAgentSessions.endAgentsWithUnmadeSnapshots({ board, at: AT }, [{ jobId, childInstance: job.childInstance }]);

  expect(board.jobById(jobId)).toBeUndefined();
  expect(board.logRecordsSoFar().filter((record) => record.kind === 'job-ended').map((record) => [record.jobId, record.fields.outcome, record.fields.cause]))
    .toEqual([[jobId, 'failed', 'snapshot-unmade']]);
});

testWhenGitIsRecorded('a snapshot no open record holds is removed once with no agent running, and one the removal leaves is a leftover', async () => {
  const { board } = boardFixture();
  board.openSetup({
    agent:                      EXAMPLE_PIPELINE_AGENT,
    agentNotFound:              null,
    billing:                    { mode: 'subscription' },
    offeredBillingModesOf:      EVERY_BILLING_MODE_OFFERED,
    replacesUnreadablePipeline: false,
  }, AT);
  const snapshotsFolder = join(repositoryDirectory, PIPELINE_AGENT_SNAPSHOT_FOLDER);
  const discardedSnapshot = join(snapshotsFolder, 'S0');
  mkdirSync(join(discardedSnapshot, '.git'), { recursive: true });
  const declinedRemoval: RecordedGitStep = {
    gitArguments: ['worktree', 'remove', '--force', discardedSnapshot],
    answeredAs:   GIT_CALL_SHAPES.WORKTREE_REMOVE_OF_A_LEFTOVER,
    filledIn:     { [RECORDED_PLACEHOLDERS.PATH]: discardedSnapshot },
  };
  const prune: RecordedGitStep = { gitArguments: ['worktree', 'prune'], answeredAs: GIT_CALL_SHAPES.WORKTREE_PRUNE_WITH_NOTHING_STALE };
  const noPause = { ...REAL_WORKTREE_REMOVAL_PRIMITIVES, pause: () => undefined };
  const logged: string[] = [];
  const tried = new Set<string>();
  const context = { workspace: workspace(), worktreesRoot: repositoryDirectory };

  const { job } = board.startPipelineAgent(AT);
  await recordedGit.playStage([], async () => PipelineAgentSessions.removeUnheldSnapshots(board, context, tried, detailsLoggerOf(logged), noPause));
  board.endJob(job.id, { outcome: 'closed' }, AT);
  const everyTryThenPrune = [...Array.from({ length: WORKTREE_REMOVAL_TRIES }, () => declinedRemoval), prune];
  await recordedGit.playStage(everyTryThenPrune, async () => PipelineAgentSessions.removeUnheldSnapshots(board, context, tried, detailsLoggerOf(logged), noPause));
  await recordedGit.playStage([], async () => PipelineAgentSessions.removeUnheldSnapshots(board, context, tried, detailsLoggerOf(logged), noPause));

  expect(logged).toEqual([expect.stringContaining(`The pipeline agent snapshot ${discardedSnapshot} is a leftover: git worktree remove`)]);
  expect(existsSync(join(repositoryDirectory, PIPELINE_AGENT_SNAPSHOT_FOLDER_NAME))).toBe(true);
});

function idleReadingOf(jobId: string, chats: number, results: number, instance = 1): PipelineAgentReading {
  return {
    jobId, instance, chats, results
  };
}

test('an agent that finished every turn it was given, with no message waiting, is stopped so it spends nothing while it waits', () => {
  const { board, jobId } = boardWithSetupAgent();

  PipelineAgentSessions.closeInputWhenIdle(board, [idleReadingOf(jobId, 1, 1)], trackerDirectory, AT);

  expect(board.jobById(jobId)?.state).toBe('stopping');
});

test('an agent mid-turn, one whose first line was not taken, and a reading of an earlier instance all keep running', () => {
  for (const reading of [idleReadingOf('', 2, 1), idleReadingOf('', 0, 0), idleReadingOf('', 1, 1, 0)]) {
    const { board, jobId } = boardWithSetupAgent();

    PipelineAgentSessions.closeInputWhenIdle(board, [{ ...reading, jobId }], trackerDirectory, AT);

    expect(board.jobById(jobId)?.state).toBe('running');
  }
});

test('an idle agent with a message its session has not taken yet keeps running to take it', () => {
  const { board, jobId } = boardWithSetupAgent();
  board.messageJob(jobId, 'Why this gate?', [], AT);

  PipelineAgentSessions.closeInputWhenIdle(board, [idleReadingOf(jobId, 1, 1)], trackerDirectory, AT);

  expect(board.jobById(jobId)?.state).toBe('running');
});

test('an agent stopped while idle ends closed, and the next question opens the same job again', () => {
  const { board, jobId } = boardWithSetupAgent();
  PipelineAgentSessions.closeInputWhenIdle(board, [idleReadingOf(jobId, 1, 1)], trackerDirectory, AT);
  board.endJob(jobId, { outcome: 'closed' }, AT);

  board.messageJob(jobId, 'Why this gate?', [], AT);
  PipelineAgentSessions.closeInputWhenIdle(board, [idleReadingOf(jobId, 1, 1)], trackerDirectory, AT);

  expect([board.jobById(jobId)?.state, board.jobById(jobId)?.childInstance]).toEqual(['running', 2]);
});

test('a reading counts the chat lines the session took and the turns it finished in the current instance', () => {
  const { board, jobId } = boardWithSetupAgent();
  const adapter = fakeAgentAdapter();
  const chatEntry = clientEntryLineOf({ act: 'write-line', line: adapter.chatLineOf('Research the repository.', []) });
  const entries: EventLogEntry[] = [
    { sequence: 1, origin: 'client', line: chatEntry },
    { sequence: 2, origin: 'agent', line: fakeResultLine(null) },
    { sequence: 3, origin: 'client', line: chatEntry },
  ];
  const children = { jobFolderOf: (id: string) => id, eventsAfter: () => entries } as unknown as BoardChildren;

  expect(PipelineAgentSessions.readingsOf(children, adapter, board.jobs())).toEqual([{
    jobId, instance: 1, chats: 2, results: 1
  }]);
});

test('an agent whose session a restart, a forge stop or a crash ended between turns ends closed, never resumed into a turn with no work', () => {
  for (const cause of ['talos-paused', 'lease-ended', 'agent-crashed', 'talos-lost', 'reboot', 'forge-stopped'] as const) {
    const { board, jobId } = boardWithSetupAgent();
    board.interruptJob(jobId, cause, AT);

    PipelineAgentSessions.closeAgentsInterruptedWhileIdle(board, [idleReadingOf(jobId, 1, 1)], trackerDirectory, AT);

    expect([cause, board.jobById(jobId), board.endedJobOutcomeOf(jobId)?.outcome]).toEqual([cause, undefined, 'closed']);
  }
});

test('an agent cut short mid-turn, or by a usage limit, an outage or an answer to deliver, keeps its resume', () => {
  const cases = [
    { cause: 'talos-paused', reading: idleReadingOf('', 2, 1) },
    { cause: 'usage-limit', reading: idleReadingOf('', 1, 1) },
    { cause: 'network-outage', reading: idleReadingOf('', 1, 1) },
    { cause: 'answer-delivery', reading: idleReadingOf('', 1, 1) },
  ] as const;
  for (const { cause, reading } of cases) {
    const { board, jobId } = boardWithSetupAgent();
    board.interruptJob(jobId, cause, AT);

    PipelineAgentSessions.closeAgentsInterruptedWhileIdle(board, [{ ...reading, jobId }], trackerDirectory, AT);

    expect([cause, board.jobById(jobId)?.state]).toEqual([cause, 'interrupted']);
  }
});

test('an agent interrupted between turns with a message its session has not taken keeps its resume, which takes the message', () => {
  const { board, jobId } = boardWithSetupAgent();
  board.messageJob(jobId, 'Why this gate?', [], AT);
  board.interruptJob(jobId, 'talos-paused', AT);

  PipelineAgentSessions.closeAgentsInterruptedWhileIdle(board, [idleReadingOf(jobId, 1, 1)], trackerDirectory, AT);

  expect(board.jobById(jobId)?.state).toBe('interrupted');
});
