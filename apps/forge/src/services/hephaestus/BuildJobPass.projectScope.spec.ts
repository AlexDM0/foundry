/**
 * The Customs subject a build job's hold builds for a tracker in a folder of its repository, and the agent-config check before a launch: the
 * scope check (`changesStayInHomeAndReach`) holds a folder tracker to its folder and `reach`. Git answers from recorded scenarios.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path, { join }               from 'node:path';

import { afterEach, expect } from 'bun:test';

import { JOB_START_FORMAT_VERSION }                          from '../../adapters/job-start/JobStartIngestion.ts';
import type { Job }                                          from '../../domain/tracker-model/@types/Job.ts';
import type { Pipeline }                                     from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Ticket }                                       from '../../domain/tracker-model/@types/Ticket.ts';
import type { Board }                                        from '../../domain/tracker-model/Board.ts';
import { PipelineUtil }                                      from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { GitProcess }                                        from '../../lib/git/GitProcess.ts';
import { branchNamesOf }                                     from '../../shared/BranchNames.ts';
import { PRODUCT_NAMES }                                     from '../../shared/constants/ProductNames.ts';
import { boardFixture, ticketFixture }                       from '../../testing/BoardFixtures.ts';
import { fakeAgentAdapter }                                  from '../../testing/FakeAgentAdapter.ts';
import { NO_LISTED_TICKET_LOCATIONS, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import { useRecordedGit }                                    from '../../testing/RecordedGit.ts';
import { GIT_SCENARIOS }                                     from '../../testing/RecordedGitScenarios.ts';
import { createScratchDirectory, removeScratchDirectory }    from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                             from '../../testing/ToolGuard.ts';
import { launchSnapshotOf }                                  from '../lifecycle/CustomsLaunchSnapshot.ts';
import type { BoardTransaction }                             from '../tracker/BoardTransaction.ts';
import { createLocalRecordAllocation }                       from '../tracker/LocalRecordAllocation.ts';
import type { JobLaunchContext }                             from './@types/JobLaunchContext.ts';
import { AgentConfigHits }                                   from './AgentConfigHits.ts';
import { BuildJobPass }                                      from './BuildJobPass.ts';
import { jobFolderIn }                                       from './HephaestusFiles.ts';
import { WorktreeJobs }                                      from './WorktreeJobs.ts';
import { keptRedHandoffOf }                                  from './testing/KeptRedHandoff.ts';

const AT = '2026-11-16T10:00:00+01:00';
const MAIN_LINE = 'main';
const PROJECT_PREFIX = 'apps/example';
/** The file the scenario's branch commits at the repository's root, outside the project's folder. */
const FILE_OUTSIDE_THE_PROJECT = 'feature.ts';

const SCENARIO_COMMITS = { '<start>': '1'.repeat(40), '<main tip>': '8'.repeat(40), '<head>': '6'.repeat(40) };

const { enterScenario } = useRecordedGit();

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) removeScratchDirectory(folder);
});

type TrackerPlace = 'in a folder' | 'at the root';

interface LaunchedBuild {
  readonly board:            Board;
  readonly job:              Readonly<Job>;
  readonly ticket:           Readonly<Ticket>;
  readonly context:          JobLaunchContext;
  readonly trackerDirectory: string;
  readonly worktree:         string;
}

/** A build job launched on ticket `001` for a tracker in a folder or at the root, its worktree folder made on disk. */
function launchedBuildOf(place: TrackerPlace, pipeline?: Pipeline): LaunchedBuild {
  const repositoryDirectory = createScratchDirectory('job-launch-project-scope');
  folders.push(repositoryDirectory);
  const rootDirectory = place === 'in a folder' ? join(repositoryDirectory, PROJECT_PREFIX) : repositoryDirectory;
  if (place === 'in a folder') mkdirSync(join(repositoryDirectory, '.git'), { recursive: true });
  const trackerDirectory = join(rootDirectory, PRODUCT_NAMES.DATA_FOLDER);
  const ticket = ticketFixture({ id: '001', status: 'in-progress', task: 1 });
  const { board } = boardFixture({ tickets: [ticket], ...(pipeline === undefined ? {} : { pipeline }) });
  const { job } = board.launchJob({
    kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: MAIN_LINE
  }, AT);
  const context = {
    workspace:         { rootDirectory, trackerDirectory },
    mainLine:          MAIN_LINE,
    branchNames:       branchNamesOf(place === 'in a folder' ? 'example' : null),
    log:               () => undefined,
    platformPorts:     { dataFolders: { pathModule: path, foldsCase: false } },
    agentAdapter:      fakeAgentAdapter(),
    decisionWordingOf: () => ({
      questions: [{
        question: 'Example decision?', header: 'example', multiSelect: false, options: []
      }],
      context: ''
    }),
  } as unknown as JobLaunchContext;
  const worktree = WorktreeJobs.worktreeOf(context.workspace, job);
  mkdirSync(worktree, { recursive: true });
  return {
    board, job, ticket, context, trackerDirectory, worktree
  };
}

/** Hands a build job's built report to the hold, which verifies it. */
function verifiedBuildOf(place: TrackerPlace, pipeline?: Pipeline): string {
  const {
    board, job, ticket, context, trackerDirectory, worktree
  } = launchedBuildOf(place, pipeline);
  enterScenario(GIT_SCENARIOS.MAIN_INSTRUCTION_FILE_MERGED, { repositoryDirectory: worktree, commits: SCENARIO_COMMITS });
  const jobFolder = jobFolderIn(trackerDirectory, job.id);
  mkdirSync(jobFolder, { recursive: true });
  const jobStart = { startCommit: SCENARIO_COMMITS['<start>'], contentHashAtLaunch: ticket.frontmatter.contentHash ?? '', launchSnapshot: launchSnapshotOf(worktree) };
  writeFileSync(join(jobFolder, 'start.json'), JSON.stringify({ version: JOB_START_FORMAT_VERSION, ...jobStart }));
  for (const state of ['preparing', 'running', 'in-customs'] as const) board.moveJob(job.id, state, AT);
  const headCommit = GitProcess.resolvedCommitOf(worktree, 'HEAD');
  BuildJobPass.applyBuildJobObservations({
    board, at: AT, workspace: context.workspace, records: createLocalRecordAllocation(context.workspace, board, NO_UNREADABLE_RECORDS, NO_LISTED_TICKET_LOCATIONS)
  } as unknown as BoardTransaction, context, [{
    jobId:           job.id,
    setup:           'installed',
    installStepRuns: [],
    calls:           1,
    report:          {
      role:              'builder',
      outcome:           'built',
      headCommit,
      acceptance:        [{ item: 'A1', state: 'met', evidence: 'ExamplePage.spec.ts' }],
      alsoFixed:         [],
      gates:             [],
      handoff:           'Example handoff.',
      blockedReason:     null,
      cannotBuildReason: null,
    },
    agentEnd:         null,
    gate:             { verdict: 'pending' },
    sandboxRefusal:   null,
    targetCatchUp:    { verdict: 'not-checked' },
    lineMerge:        { verdict: 'not-started' },
    mainMerge:        null,
    conflictReReview: null
  }]);
  return whereTheJobWent(board, job.id, jobFolder);
}

/** An interrupted job names the check its red handoff sends the session back to. */
function whereTheJobWent(board: Board, jobId: string, jobFolder: string): string {
  const ended = board.logRecordsSoFar().find((record) => record.kind === 'job-ended' && record.jobId === jobId);
  if (ended?.kind === 'job-ended') return `${ended.fields.outcome}: ${ended.fields.cause ?? ''}`;
  const state = board.jobs().find((candidate) => candidate.id === jobId)?.state ?? 'gone';
  return state === 'interrupted' ? `${state}: ${keptRedHandoffOf(jobFolder)?.name ?? ''}` : state;
}

testWhenGitIsRecorded('a folder tracker\'s build that changed a file outside its folder and its reach fails Customs V17', () => {
  expect(verifiedBuildOf('in a folder')).toBe('failed: changed-outside-home-and-reach');
});

testWhenGitIsRecorded('a folder tracker\'s build passes to its gates once the pipeline\'s reach names the file', () => {
  const pipeline: Pipeline = { ...PipelineUtil.minimalPipelineOf(), reach: [`/${FILE_OUTSIDE_THE_PROJECT}`] };
  expect(verifiedBuildOf('in a folder', pipeline)).toBe('gating');
});

testWhenGitIsRecorded('a tracker at its repository\'s root passes the same build to its gates, the whole repository being its home', () => {
  expect(verifiedBuildOf('at the root')).toBe('gating');
});

testWhenGitIsRecorded('before a launch, a folder tracker\'s branch that committed .claude/ inside the project\'s folder holds its ticket', () => {
  const { job, context, worktree } = launchedBuildOf('in a folder');
  enterScenario(GIT_SCENARIOS.TICKET_BRANCH_NESTS_AGENT_CONFIG, { repositoryDirectory: worktree, commits: SCENARIO_COMMITS });
  expect(AgentConfigHits.ticketIdsTouchingAgentConfigOf(context, [job])).toEqual(['001']);
});

testWhenGitIsRecorded('before a launch, a root tracker launches the same branch, its .claude/ protected only at the repository\'s root', () => {
  const { job, context, worktree } = launchedBuildOf('at the root');
  enterScenario(GIT_SCENARIOS.TICKET_BRANCH_NESTS_AGENT_CONFIG, { repositoryDirectory: worktree, commits: SCENARIO_COMMITS });
  expect(AgentConfigHits.ticketIdsTouchingAgentConfigOf(context, [job])).toEqual([]);
});
