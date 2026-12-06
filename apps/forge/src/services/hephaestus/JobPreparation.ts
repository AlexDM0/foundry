/**
 * Preparing a worktree job before its session: the ticket's worktree made from its fork point, and its install steps run in order once per
 * worktree. A worktree is prepared for the prepare steps it last installed, kept in its own git folder, so a worktree made again is not.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync
} from 'node:fs';
import { join }                                    from 'node:path';
import type { WorktreeCreationFailure }            from '../../adapters/worktree-failure/@types/WorktreeCreationFailure.ts';
import { createWorktreeFailureWriter }             from '../../adapters/worktree-failure/WorktreeFailureWriter.ts';
import type { Job, PipelineStepRun }               from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline, PipelineStep }      from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                              from '../../domain/tracker-model/Board.ts';
import { AppliedPipelineUtil }                     from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { TicketBodyHashUtil }                      from '../../domain/tracker-model/utils/TicketBodyHashUtil.ts';
import { TicketLineUtil }                          from '../../domain/tracker-model/utils/TicketLineUtil.ts';
import { writeFileAtomically }                     from '../../lib/atomic-file/AtomicFile.ts';
import { GitProcess }                              from '../../lib/git/GitProcess.ts';
import { GitWorktrees }                            from '../../lib/git/GitWorktrees.ts';
import { worktreeGitFolderWithoutGit }             from '../../lib/git/RepositoryRootWithoutGit.ts';
import { changedTrackedPathsOf }                   from '../../lib/git/Worktrees.ts';
import { WorktreesFolder }                         from '../../shared/WorktreesFolder.ts';
import { GateRun }                                 from '../lifecycle/GateRun.ts';
import type { BuildJobObservation, SetupProgress } from './@types/BuildJobObservation.ts';
import type { JobLaunchContext }                   from './@types/JobLaunchContext.ts';
import { JobLines }                                from './JobLines.ts';
import { LineMerge }                               from './LineMerge.ts';
import { MergeIntoTree }                           from './MergeIntoTree.ts';
import { StoredFileUnreadable }                    from './StoredFileUnreadable.ts';
import { TrackWorktrees }                          from './TrackWorktrees.ts';
import { JOB_FILES, WorktreeJobs }                 from './WorktreeJobs.ts';

export const INSTALL_CHILD_FOLDER = 'install';

/** In the worktree's own git folder, which git removes with the worktree: the hash of the prepare steps its last install ran. */
const PREPARED_STEPS_FILE = 'forge-prepared-steps';

function preparedStepsHashOf(prepare: readonly PipelineStep[]): string {
  return TicketBodyHashUtil.bodyHashOf(JSON.stringify(prepare.map((step) => ({ name: step.name, run: step.run, in: step.in ?? null }))));
}

/** A worktree whose last install ran these prepare steps; one never prepared, or prepared for other steps, is not. */
function worktreeIsPreparedFor(worktree: string, prepare: readonly PipelineStep[]): boolean {
  const gitFolder = worktreeGitFolderWithoutGit(worktree);
  if (gitFolder === null) return false;
  try {
    return readFileSync(join(gitFolder, PREPARED_STEPS_FILE), 'utf8').trim() === preparedStepsHashOf(prepare);
  } catch {
    return false;
  }
}

/**
 * The job's line merge brought the main line in, or may yet; a branch that already held the main tip settles merged on its own start, and a
 * conflicted merge is undone, leaving the merge to the builder and the prepare steps to its gate run.
 */
function lineMergeBroughtTheMainLineIn(context: JobLaunchContext, job: Readonly<Job>): boolean {
  const record = LineMerge.lineMergeRecordOf(context, job);
  if (record === null) return false;
  if (StoredFileUnreadable.isUnreadableFile(record)) return true;
  const settlement = MergeIntoTree.mergeSettlementOf(context.workspace.trackerDirectory, join(WorktreeJobs.jobFolderOf(context.workspace, job), JOB_FILES.lineMergeSettlement));
  if (settlement === null || StoredFileUnreadable.isUnreadableFile(settlement)) return true;
  if (settlement.verdict === 'conflicted') return false;
  return settlement.verdict !== 'merged' || settlement.mergeCommit !== record.startTip;
}

/**
 * A track build whose line merge conflicted: the merge was undone, so its builder merges the main line in after the job's install. A line
 * merge that cannot be read is taken as conflicted, since preparing again is the safe verdict.
 */
function builderMergesTheMainLineIn(context: JobLaunchContext, job: Readonly<Job>): boolean {
  if (job.kind !== 'build') return false;
  const lineMerge = LineMerge.lineMergeOf(context, job);
  return StoredFileUnreadable.isUnreadableFile(lineMerge) || lineMerge.verdict === 'conflicted';
}

/** The job ran an install of its own: a first step launched, or the job merged the main line in first, after which the worktree prepares again. */
function jobInstallsItsOwn(context: JobLaunchContext, job: Readonly<Job>, prepare: readonly PipelineStep[]): boolean {
  const jobFolder = WorktreeJobs.jobFolderOf(context.workspace, job);
  const firstStepLaunched = prepare.length > 0 && context.boardChildren.newestInstanceIn(join(jobFolder, JobLines.stepFolderOf(INSTALL_CHILD_FOLDER, 0))) !== null;
  return firstStepLaunched || lineMergeBroughtTheMainLineIn(context, job) || !worktreeIsPreparedFor(WorktreeJobs.worktreeOf(context.workspace, job), prepare);
}

/**
 * Each prepare step runs as a line of its own, in list order, the first that does not pass stopping the rest; each step line that ended is
 * kept with its run time, which the hold that acts on the install verdict records. A worktree an earlier job prepared for these steps, with
 * no merge of the main line since, installs nothing again.
 */
function setupReadingOf(context: JobLaunchContext, job: Readonly<Job>, prepare: readonly PipelineStep[]): Pick<BuildJobObservation, 'setup' | 'installStepRuns'> {
  const jobFolder = WorktreeJobs.jobFolderOf(context.workspace, job);
  if (existsSync(join(jobFolder, JOB_FILES.worktreeFailure))) return { setup: 'worktree-failed', installStepRuns: [] };
  if (existsSync(join(jobFolder, JOB_FILES.worktreeUnnormalised))) return { setup: 'worktree-unnormalised', installStepRuns: [] };
  if (!existsSync(WorktreeJobs.worktreeOf(context.workspace, job))) return { setup: 'creating-worktree', installStepRuns: [] };
  if (!jobInstallsItsOwn(context, job, prepare)) return { setup: 'installed', installStepRuns: [] };
  const installStepRuns: PipelineStepRun[] = [];
  for (const [stepIndex, step] of prepare.entries()) {
    const folderName = JobLines.stepFolderOf(INSTALL_CHILD_FOLDER, stepIndex);
    const end = JobLines.lineEndOf(context.boardChildren, join(jobFolder, folderName));
    if (JobLines.lineIsUnjudged(end)) return { setup: 'installing', installStepRuns };
    const exitMeaning = JobLines.stepExitMeaningOf(context, end, jobFolder, folderName);
    installStepRuns.push(...JobLines.stepRunsOfLineWithOutcome({ kind: 'prepare', stepName: step.name }, end, exitMeaning));
    if (exitMeaning !== 'passed') return { setup: GateRun.lineRanPastTheStop({ endReason: end.reason }) ? 'install-cannot-run' : 'install-failed', installStepRuns };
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

/** A bring-up's agent merges the main line in after the job's install, a review may merge its target in, and a builder a conflicted line merge. */
function jobMergesAfterItsInstall(context: JobLaunchContext, jobFolder: string, job: Readonly<Job>): boolean {
  return job.kind === 'bring-up' || existsSync(join(jobFolder, JOB_FILES.targetMerge)) || builderMergesTheMainLineIn(context, job);
}

/**
 * After the hold: a job whose own install passed every step marks its worktree prepared for those steps, once. A job that merges after its
 * install leaves the mark to the gate run after that merge.
 */
function markWorktreePrepared(context: JobLaunchContext, job: Readonly<Job>, pipeline: Readonly<AppliedPipeline>): void {
  const prepare = AppliedPipelineUtil.prepareStepsOf(pipeline);
  const worktree = WorktreeJobs.worktreeOf(context.workspace, job);
  const jobFolder = WorktreeJobs.jobFolderOf(context.workspace, job);
  if (prepare.length === 0 || jobMergesAfterItsInstall(context, jobFolder, job) || worktreeIsPreparedFor(worktree, prepare)) return;
  const everyStepPassed = prepare.every((_step, stepIndex) => {
    const folderName = JobLines.stepFolderOf(INSTALL_CHILD_FOLDER, stepIndex);
    const end = JobLines.lineEndOf(context.boardChildren, join(jobFolder, folderName));
    return !JobLines.lineIsUnjudged(end) && JobLines.stepPassed(context, end, jobFolder, folderName);
  });
  if (everyStepPassed) markWorktreePreparedFor(worktree, prepare);
}

function markWorktreePreparedFor(worktree: string, prepare: readonly PipelineStep[]): void {
  const gitFolder = worktreeGitFolderWithoutGit(worktree);
  if (gitFolder !== null && !worktreeIsPreparedFor(worktree, prepare)) writeFileAtomically(join(gitFolder, PREPARED_STEPS_FILE), `${preparedStepsHashOf(prepare)}\n`);
}

/**
 * A gate run after a merge of the main line keeps the mark only once its prepare steps all passed; until then the worktree is not prepared,
 * so a job after a run that stopped before they passed installs again.
 */
function recordPreparationAfterAMerge(worktree: string, prepare: readonly PipelineStep[], everyStepPassed: boolean): void {
  if (everyStepPassed) {
    markWorktreePreparedFor(worktree, prepare);
    return;
  }
  const gitFolder = worktreeGitFolderWithoutGit(worktree);
  if (gitFolder !== null) rmSync(join(gitFolder, PREPARED_STEPS_FILE), { force: true });
}

/**
 * Launches the first prepare step with an instance due, once every step before it exited 0; a running or failed step launches none, and
 * a paused one runs again. A worktree prepared for these steps launches none.
 */
async function spawnNextInstallStep(context: JobLaunchContext, job: Readonly<Job>, pipeline: Readonly<AppliedPipeline>): Promise<void> {
  if (!jobInstallsItsOwn(context, job, AppliedPipelineUtil.prepareStepsOf(pipeline))) return;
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
  markWorktreePrepared,
  recordPreparationAfterAMerge,
  builderMergesTheMainLineIn,
  worktreeIsPreparedFor,
});
