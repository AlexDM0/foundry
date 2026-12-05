/**
 * Preparing a worktree job before its session: the ticket's worktree made from its fork point, and its install steps run in order.
 */
import { existsSync, mkdirSync }                   from 'node:fs';
import { join }                                    from 'node:path';
import type { WorktreeCreationFailure }            from '../../adapters/worktree-failure/@types/WorktreeCreationFailure.ts';
import { createWorktreeFailureWriter }             from '../../adapters/worktree-failure/WorktreeFailureWriter.ts';
import type { Job, PipelineStepRun }               from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline, PipelineStep }      from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                              from '../../domain/tracker-model/Board.ts';
import { AppliedPipelineUtil }                     from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { TicketLineUtil }                          from '../../domain/tracker-model/utils/TicketLineUtil.ts';
import { writeFileAtomically }                     from '../../lib/atomic-file/AtomicFile.ts';
import { GitProcess }                              from '../../lib/git/GitProcess.ts';
import { GitWorktrees }                            from '../../lib/git/GitWorktrees.ts';
import { changedTrackedPathsOf }                   from '../../lib/git/Worktrees.ts';
import { WorktreesFolder }                         from '../../shared/WorktreesFolder.ts';
import { GateRun }                                 from '../lifecycle/GateRun.ts';
import type { BuildJobObservation, SetupProgress } from './@types/BuildJobObservation.ts';
import type { JobLaunchContext }                   from './@types/JobLaunchContext.ts';
import { JobLines }                                from './JobLines.ts';
import { TrackWorktrees }                          from './TrackWorktrees.ts';
import { JOB_FILES, WorktreeJobs }                 from './WorktreeJobs.ts';

export const INSTALL_CHILD_FOLDER = 'install';

/**
 * Each prepare step runs as a line of its own, in list order, the first that does not pass stopping the rest; each step line that ended is
 * kept with its run time, which the hold that acts on the install verdict records.
 */
function setupReadingOf(context: JobLaunchContext, job: Readonly<Job>, prepare: readonly PipelineStep[]): Pick<BuildJobObservation, 'setup' | 'installStepRuns'> {
  const jobFolder = WorktreeJobs.jobFolderOf(context.workspace, job);
  if (existsSync(join(jobFolder, JOB_FILES.worktreeFailure))) return { setup: 'worktree-failed', installStepRuns: [] };
  if (existsSync(join(jobFolder, JOB_FILES.worktreeUnnormalised))) return { setup: 'worktree-unnormalised', installStepRuns: [] };
  if (!existsSync(WorktreeJobs.worktreeOf(context.workspace, job))) return { setup: 'creating-worktree', installStepRuns: [] };
  const installStepRuns: PipelineStepRun[] = [];
  for (const [stepIndex, step] of prepare.entries()) {
    const folderName = JobLines.stepFolderOf(INSTALL_CHILD_FOLDER, stepIndex);
    const end = JobLines.lineEndOf(context.boardChildren, join(jobFolder, folderName));
    if (JobLines.lineIsUnjudged(end)) return { setup: 'installing', installStepRuns };
    const passed = JobLines.stepPassed(context, end, jobFolder, folderName);
    installStepRuns.push(...JobLines.stepRunsOfLine({ kind: 'prepare', stepName: step.name }, end, passed));
    if (!passed) return { setup: GateRun.lineRanPastTheStop({ endReason: end.reason }) ? 'install-cannot-run' : 'install-failed', installStepRuns };
  }
  return { setup: 'installed', installStepRuns };
}

function setupProgressOf(context: JobLaunchContext, job: Readonly<Job>, pipeline: Readonly<AppliedPipeline> | null): SetupProgress {
  return setupReadingOf(context, job, AppliedPipelineUtil.prepareStepsOf(pipeline)).setup;
}

/** A checkout dirty before anyone touched it is a repository whose stored files `.gitattributes` would convert; its paths stop the install. */
function recordAnUnnormalisedCheckout(context: JobLaunchContext, job: Readonly<Job>, worktree: string): void {
  const changedPaths = changedTrackedPathsOf(worktree);
  if (changedPaths === null || changedPaths.length === 0) return;
  mkdirSync(WorktreeJobs.jobFolderOf(context.workspace, job), { recursive: true });
  writeFileAtomically(join(WorktreeJobs.jobFolderOf(context.workspace, job), JOB_FILES.worktreeUnnormalised), `${changedPaths.join('\n')}\n`);
  context.log({ kind: 'fresh-worktree-differs', jobId: job.id, changedFileCount: changedPaths.length });
}

/**
 * A ticket's branch forks off its fork point's branch ref: the main line, or its track's branch, which is made at the main line's tip when
 * the track has none yet. Only a track's fork point asks git for the track's branch.
 */
function createWorktree(context: JobLaunchContext, board: Board, job: Readonly<Job>): void {
  const { rootDirectory } = context.workspace;
  const { repositoryRoot } = WorktreeJobs.projectLocationOfContext(context);
  const worktree  = WorktreeJobs.worktreeOf(context.workspace, job);
  const line      = board.ticketLineOf(WorktreeJobs.ticketIdOf(job));
  const forkPoint = TicketLineUtil.baseBranchOf(line, { mainLine: context.mainLine, trackBranchPrefix: context.branchNames.trackBranchPrefix });
  if (line.kind === 'track') {
    const track = TrackWorktrees.makeTrackBranch(repositoryRoot, WorktreesFolder.worktreesRootOf(rootDirectory), forkPoint, context.mainLine);
    if (track.verdict === 'git-failed') {
      recordWorktreeFailure(context, job, track.problem);
      return;
    }
    if (track.verdict === 'made') context.log({ kind: 'track-branch-made', trackBranch: forkPoint, commit: track.commit });
  }
  const branchExists = GitProcess.resolvedCommitOf(repositoryRoot, `refs/heads/${WorktreeJobs.branchOf(context, job)}`) !== null;
  const run = GitProcess.run(repositoryRoot, branchExists
    ? ['worktree', 'add', worktree, WorktreeJobs.branchOf(context, job)]
    : ['worktree', 'add', '-b', WorktreeJobs.branchOf(context, job), worktree, forkPoint]);
  if (GitProcess.succeeded(run)) {
    recordAnUnnormalisedCheckout(context, job, worktree);
    return;
  }
  recordWorktreeFailure(context, job, run === null ? { code: 'git-did-not-run' } : { code: 'worktree-add-refused', gitMessage: run.standardError.trim() });
}

function recordWorktreeFailure(context: JobLaunchContext, job: Readonly<Job>, failure: WorktreeCreationFailure): void {
  mkdirSync(WorktreeJobs.jobFolderOf(context.workspace, job), { recursive: true });
  createWorktreeFailureWriter(join(WorktreeJobs.jobFolderOf(context.workspace, job), JOB_FILES.worktreeFailure)).write(failure);
  context.log({ kind: 'worktree-creation-failed', jobId: job.id, failure });
}

/** Created when absent; a leftover folder that git does not read as a checkout of the repository is a failure, never reused. */
function prepareWorktree(context: JobLaunchContext, board: Board, job: Readonly<Job>, jobFolder: string): boolean {
  const worktree = WorktreeJobs.worktreeOf(context.workspace, job);
  if (existsSync(join(jobFolder, JOB_FILES.worktreeFailure))) return false;
  const { repositoryRoot } = WorktreeJobs.projectLocationOfContext(context);
  const state = GitWorktrees.worktreeStateOf(repositoryRoot, worktree);
  if (state === 'leftover') recordWorktreeFailure(context, job, { code: 'leftover-not-a-checkout', path: worktree });
  if (state === 'absent') createWorktree(context, board, job);
  return GitWorktrees.worktreeIsCheckoutOf(repositoryRoot, worktree);
}

/**
 * Launches the first prepare step with an instance due, once every step before it exited 0; a running or failed step launches none, and
 * a paused one runs again.
 */
async function spawnNextInstallStep(context: JobLaunchContext, job: Readonly<Job>, pipeline: Readonly<AppliedPipeline>): Promise<void> {
  const jobFolder = WorktreeJobs.jobFolderOf(context.workspace, job);
  const confinement = GateRun.prepareConfinementOf(AppliedPipelineUtil.runGatesOf(pipeline));
  for (const [stepIndex, step] of AppliedPipelineUtil.prepareStepsOf(pipeline).entries()) {
    const folderName = JobLines.stepFolderOf(INSTALL_CHILD_FOLDER, stepIndex);
    const end = JobLines.lineEndOf(context.boardChildren, join(jobFolder, folderName));
    if (JobLines.lineIsUnjudged(end)) {
      await JobLines.spawnLineChild(context, job, pipeline, folderName, { line: step.run, confinement, subfolder: step.in ?? null });
      return;
    }
    if (!JobLines.stepPassed(context, end, jobFolder, folderName)) return;
  }
}

export const JobPreparation = Object.freeze({
  setupReadingOf,
  setupProgressOf,
  prepareWorktree,
  spawnNextInstallStep,
});
