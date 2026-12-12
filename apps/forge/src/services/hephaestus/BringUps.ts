/**
 * A bring-up job's rounds in the hold and after it: the agent's merge checked, the gates of the phase its role works in, its end, and an
 * abandoned bring-up's branch put back where the job started, never over uncommitted changes nobody confirmed dropping.
 */
import type { MergeSides }                                   from '../../adapters/merge-sides/MergeSidesIngestion.ts';
import { AIRLOCK_AGENT_REPORT_SCHEMA }                       from '../../adapters/reports/ReportSchemas.ts';
import { reportVerdictOf }                                   from '../../adapters/reports/ReportValidation.ts';
import type { BringUpAbandonCause }                          from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { GatePhase }                                    from '../../domain/tracker-model/@types/GatePhase.ts';
import type { Job, JobKind, JobRole }                        from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                    from '../../domain/tracker-model/@types/LogRecord.ts';
import type { AppliedPipeline }                              from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                                        from '../../domain/tracker-model/Board.ts';
import { AppliedPipelineUtil }                               from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { WorktreesFolder }                                   from '../../shared/WorktreesFolder.ts';
import { LIFECYCLE_LIMITS }                                  from '../../shared/constants/LifecycleLimits.ts';
import { CodeApprovalReadings }                              from '../lifecycle/CodeApprovalReadings.ts';
import { MergeRun, type ResolutionScopeVerdict }             from '../lifecycle/MergeRun.ts';
import type { BuildJobObservation, GateProgress }            from './@types/BuildJobObservation.ts';
import type { HoldContext }                                  from './@types/HoldContext.ts';
import type { GateRunPlace }                                 from './@types/JobGateRun.ts';
import type { JobLaunchContext }                             from './@types/JobLaunchContext.ts';
import { BuildJobHold }                                      from './BuildJobHold.ts';
import { GateSettlement }                                    from './GateSettlement.ts';
import { JobGateRuns }                                       from './JobGateRuns.ts';
import { JobLaunch }                                         from './JobLaunch.ts';
import { JobResumption }                                     from './JobResumption.ts';
import { StoredFileUnreadable }                              from './StoredFileUnreadable.ts';
import { TicketGatePipelines, type TicketGatePipelineBoard } from './TicketGatePipelines.ts';
import { WorktreeJobs }                                      from './WorktreeJobs.ts';
import { BUILD_JOB_CAUSES }                                  from './constants/BuildJobCauses.ts';

export const BRING_UP_JOB_KIND = 'bring-up' satisfies JobKind;

/** The checks a bring-up's merge must pass before its gates; a failed one is a red handoff to the same session. */
export const BRING_UP_CHECKS = {
  holdsTheMainLine: 'bring-up-holds-the-main-line',
  worktreeIsClean:  'bring-up-worktree-clean',
  inProjectScope:   'bring-up-in-project-scope',
  resolutionSound:  'bring-up-resolution-sound',
} as const;

/** The step a `setup-failed` incident names when an abandoned bring-up's worktree holds changes its reset would drop. */
export const BRING_UP_RESET_STEP = 'bring-up-reset';

/** Who last had the code at Approve the code, read as the role a bring-up works in where no worker ended yet. */
const WORKER_ROLES: readonly JobRole[] = ['builder', 'reviewer', 're-reviewer'];

function isBringUp(job: Readonly<Pick<Job, 'kind'>>): boolean {
  return job.kind === BRING_UP_JOB_KIND;
}

/**
 * The review's gates where the pipeline runs a review, the build's where it runs none, whichever worker the bring-up resumes: a builder
 * resumes for a review without the code too.
 */
function gatePhaseOf(job: Readonly<Job>, pipeline: Readonly<AppliedPipeline> | null): GatePhase {
  return job.role !== 'builder' || AppliedPipelineUtil.reviewOf(pipeline) !== null ? 'review' : 'build';
}

/**
 * One gate run per child instance, so a session resumed on a red gate gates its fix in folders of its own. Each follows the agent's merge
 * of the main line, so each prepares the worktree first.
 */
function gateRunOf(job: Readonly<Job>, pipeline: Readonly<AppliedPipeline> | null): GateRunPlace {
  return {
    phase: gatePhaseOf(job, pipeline), childInstance: job.childInstance, folderPrefix: '', preparesFirst: true
  };
}

function gateProgressOf(context: JobLaunchContext, job: Readonly<Job>, pipeline: Readonly<AppliedPipeline>): GateProgress {
  const treeId = WorktreeJobs.treeOf(WorktreeJobs.worktreeOf(context.workspace, job));
  return treeId === null ? { verdict: 'pending' } : JobGateRuns.gateRunProgressOf(context, job, treeId, gateRunOf(job, pipeline), pipeline);
}

async function spawnNextGateStep(context: JobLaunchContext, job: Readonly<Job>, pipeline: Readonly<AppliedPipeline>): Promise<void> {
  const progress = gateProgressOf(context, job, pipeline);
  if (progress.verdict === 'running') await JobGateRuns.spawnGateRunStep(context, job, { place: gateRunOf(job, pipeline), pipeline, stepIndex: progress.stepIndex });
}

/** The main line's tip User's ask named for the ticket's newest bring-up; `null` before any ask. */
function askedMainLineTipOf(logRecords: readonly LogRecord[], ticketId: string): string | null {
  const asked = logRecords.findLast((record) => record.kind === 'code-bring-up-asked' && record.ticketId === ticketId);
  return asked?.kind === 'code-bring-up-asked' ? asked.fields.mainLineCommit : null;
}

/** What the agent merges: the tip User's ask named, or the main line's branch where no ask names one. */
function mainLineTipToMergeOf(logRecords: readonly LogRecord[], job: Readonly<Job>, mainLine: string): string {
  return askedMainLineTipOf(logRecords, WorktreeJobs.ticketIdOf(job)) ?? `refs/heads/${job.target ?? mainLine}`;
}

/**
 * The next bring-up of a ticket at Approve the code: its agent the one that last had the code, in that agent's role, or with none ended the
 * reviewer where the ticket runs a review and the builder where it does not; each run again is one attempt on.
 */
function bringUpLaunchOf(board: Pick<Board, 'logRecordsSoFar' | 'reviewIsSetFor'>, ticketId: string, target: string): Parameters<Board['launchJob']>[0] {
  const logRecords = board.logRecordsSoFar();
  const lastWorkerRole = JobResumption.lastWorkerOf(logRecords, ticketId)?.role;
  const fallbackRole: JobRole = board.reviewIsSetFor(ticketId) ? 'reviewer' : 'builder';
  const role = lastWorkerRole !== undefined && WORKER_ROLES.includes(lastWorkerRole) ? lastWorkerRole : fallbackRole;
  const earlierAttempts = logRecords.filter((record) => record.kind === 'job-launched' && record.fields.kind === BRING_UP_JOB_KIND
    && record.fields.ticketIds.includes(ticketId)).length;
  return {
    kind: BRING_UP_JOB_KIND, role, ticketIds: [ticketId], parentJobId: null, attempt: earlierAttempts + 1, target
  };
}

/**
 * Whether the session already used every resume its next red allows: that red abandons the bring-up rather than parks its ticket. A red gate
 * allows the resumes of its phase's gate step, none where it halts for User; a failed check, the lifecycle's own.
 */
function redResumesAreSpent(context: Pick<JobLaunchContext, 'workspace'>, job: Readonly<Job>, resumesAllowed: number): boolean {
  return (BuildJobHold.ownRedHandoffInTheHoldOf(context, job)?.resume ?? 0) >= resumesAllowed;
}

/**
 * The job ends abandoned with the head it left, and the same hold names where the branch goes back to and how many commits that takes off;
 * the reset after the hold puts it back where the job started.
 */
function abandon(hold: HoldContext, job: Readonly<Job>, because: BringUpAbandonCause): void {
  const worktree = WorktreeJobs.worktreeOf(hold.context.workspace, job);
  const head = MergeRun.headOf(worktree);
  BuildJobHold.endJob(hold, job, { outcome: 'bring-up-abandoned', cause: because, ...(head === null ? {} : { commit: head }) });
  const start = JobLaunch.jobStartOf(hold.context.workspace.trackerDirectory, job.id);
  if (start === null || StoredFileUnreadable.isUnreadableFile(start) || head === null) return;
  hold.logged.push(...hold.change.board.recordBringUpAbandoned(WorktreeJobs.ticketIdOf(job), {
    jobId:           job.id,
    because,
    resetTo:         start.startCommit,
    leftAt:          head,
    commitsTakenOff: CodeApprovalReadings.commitsTakenOffOf(worktree, start.startCommit, head, job.target ?? hold.context.mainLine) ?? 0,
    droppedPaths:    [],
  }, hold.change.at).logged);
}

/** A check that failed goes back to the same session as a red gate does, while its resumes last. */
function sendBack(
  hold: HoldContext, job: Readonly<Job>, check: string, output: string, resumesAllowed: number = LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING
): void {
  if (redResumesAreSpent(hold.context, job, resumesAllowed)) {
    abandon(hold, job, 'red-past-its-count');
    return;
  }
  BuildJobHold.interruptOnRedHandoff(hold, job, {
    kind: 'customs', name: check, command: null, fixCommand: null, exitCode: null, fullLogPath: null, output
  }, resumesAllowed);
}

/**
 * For a tracker in a project folder, the Airlock's scope checks on the bring-up's commits since its start: the data folders, the board's
 * documents, the project's folder and its reach, and the agent configuration. A tracker at its repository's root asks git nothing.
 */
function scopeVerdictOf(hold: HoldContext, worktree: string, sides: MergeSides, resolvedFiles: readonly string[]): ResolutionScopeVerdict {
  const { projectPrefix } = WorktreeJobs.projectLocationOfContext(hold.context);
  const reach = hold.change.board.appliedPipeline()?.boardSettings.reach ?? [];
  return MergeRun.resolutionScopeVerdictOf(worktree, sides, resolvedFiles, { projectPrefix, reach }, hold.context.agentAdapter);
}

function resolvedFilesOf(report: unknown): string[] {
  const files = typeof report === 'object' && report !== null && Object.hasOwn(report, 'resolvedFiles') ? (report as Record<string, unknown>)['resolvedFiles'] : [];
  return Array.isArray(files) ? files.filter((file): file is string => typeof file === 'string') : [];
}

/**
 * In Customs: a report not in the Airlock agent's form is an agent that could not run; `cannot-resolve` abandons; `resolved` is gated once
 * each of `BRING_UP_CHECKS` passes.
 */
function settleReport(hold: HoldContext, job: Readonly<Job>, observation: BuildJobObservation): void {
  const { board, at } = hold.change;
  if (reportVerdictOf(AIRLOCK_AGENT_REPORT_SCHEMA, observation.report).verdict === 'invalid') {
    BuildJobHold.endJob(hold, job, { outcome: 'failed', cause: BUILD_JOB_CAUSES.noReport });
    return;
  }
  const report = observation.report as Record<string, unknown>;
  if (report['outcome'] === 'cannot-resolve') {
    abandon(hold, job, 'cannot-resolve');
    return;
  }
  const start = JobLaunch.jobStartOf(hold.context.workspace.trackerDirectory, job.id);
  if (StoredFileUnreadable.isUnreadableFile(start)) {
    BuildJobHold.openUnreadableFileIncident(hold, job, start);
    return;
  }
  const worktree = WorktreeJobs.worktreeOf(hold.context.workspace, job);
  const head = MergeRun.headOf(worktree);
  const tip = mainLineTipToMergeOf(board.logRecordsSoFar(), job, hold.context.mainLine);
  if (start === null || head === null || CodeApprovalReadings.descentOf(worktree, tip, head) !== 'descends') {
    sendBack(hold, job, BRING_UP_CHECKS.holdsTheMainLine, `The branch head ${head ?? 'that git cannot read'} does not hold ${tip}.`);
    return;
  }
  const uncommittedPaths = CodeApprovalReadings.uncommittedPathsOf(worktree);
  if (uncommittedPaths === null || uncommittedPaths.length > 0) {
    sendBack(hold, job, BRING_UP_CHECKS.worktreeIsClean, `Uncommitted: ${uncommittedPaths?.join(', ') ?? 'git cannot read the worktree'}.`);
    return;
  }
  const resolvedFiles = resolvedFilesOf(report);
  const sides = { startTip: start.startCommit, mergedTip: tip };
  const scope = scopeVerdictOf(hold, worktree, sides, resolvedFiles);
  if (scope.verdict === 'refused') {
    sendBack(hold, job, BRING_UP_CHECKS.inProjectScope, `The commits since the start were refused: ${scope.reason} ${scope.facts.join(', ')}`.trim());
    return;
  }
  if (resolvedFiles.length > 0 && !MergeRun.resolutionIsSound(worktree, sides, resolvedFiles, hold.context.agentAdapter)) {
    sendBack(hold, job, BRING_UP_CHECKS.resolutionSound, `The resolution of ${resolvedFiles.join(', ')} is not sound.`);
    return;
  }
  hold.logged.push(...board.moveJob(job.id, 'gating', at).logged);
}

/** A red gate past the session's resumes is recorded on the row as any judged run, and abandons the bring-up. */
function recordRedPastItsCount(hold: HoldContext, job: Readonly<Job>, gate: Extract<GateProgress, { verdict: 'judged' }>): void {
  const { board, at } = hold.change;
  board.recordPipelineJudgedBy(WorktreeJobs.ticketIdOf(job), null, gate.manifest, at);
  GateSettlement.recordGateStepRuns(hold, gate);
  if (gate.ran) hold.logged.push(...board.recordGateRan(GateSettlement.gateRanFieldsOf(gate, 'failed'), at).logged);
  abandon(hold, job, 'red-past-its-count');
}

/** The phase whose gates judged the run: its manifest's, else the one its ticket's version gives the role, as the run would have read. */
function judgedPhaseOf(board: TicketGatePipelineBoard, job: Readonly<Job>, gate: Extract<GateProgress, { verdict: 'judged' }>): GatePhase {
  return gate.manifest?.phase ?? gatePhaseOf(job, TicketGatePipelines.pipelineOfJobOnBoard(board, job));
}

/** Green, or no gate to run: the job ends brought up to date at its head. A red past its gate step's count abandons it. */
function settleGate(hold: HoldContext, job: Readonly<Job>, observation: BuildJobObservation): void {
  const { gate } = observation;
  if (gate.verdict !== 'judged' || !hold.pipelineStored) return;
  const { board } = hold.change;
  const resumesAllowed = board.redResumesAllowedOf(WorktreeJobs.ticketIdOf(job), judgedPhaseOf(board, job, gate));
  if (gate.outcome === 'failed' && redResumesAreSpent(hold.context, job, resumesAllowed)) {
    recordRedPastItsCount(hold, job, gate);
    return;
  }
  if (!GateSettlement.settleJudgedGate(hold, job, gate, gate.manifest)) return;
  const head = MergeRun.headOf(WorktreeJobs.worktreeOf(hold.context.workspace, job));
  BuildJobHold.endJob(hold, job, { outcome: 'brought-up-to-date', ...(head === null ? {} : { commit: head }) });
}

/**
 * A stopping bring-up whose session ended: User's stop abandons it; a fresh agent replaces it; past its budget on a red handoff it counts red
 * again, abandoning once the resumes are spent; past its budget otherwise its agent could not run.
 */
function settleStopping(hold: HoldContext, job: Readonly<Job>, observation: BuildJobObservation): void {
  if (observation.agentEnd === null && observation.childIsUnlaunched !== true) return;
  if (job.stopRequest === 'stop') {
    abandon(hold, job, 'stopped-by-user');
    return;
  }
  if (job.stopRequest === undefined && BuildJobHold.workingOffARedHandoff(hold.context, job)) {
    const output = 'The resumed session passed its calls and their grace without a report.';
    sendBack(hold, job, BuildJobHold.redHandoffCauseOf(hold.context, job).name, output, BuildJobHold.keptResumesAllowedOf(hold.context, job));
    return;
  }
  BuildJobHold.endJob(hold, job, BuildJobHold.userStopEndingOf(job) ?? { outcome: 'stopped', cause: BUILD_JOB_CAUSES.outOfCalls });
}

/**
 * A ticket's newest abandoned bring-up whose ticket started no job since: its branch goes back to where the job started, or to where User's
 * going back at a stall named, over exactly the uncommitted paths User confirmed dropping.
 */
interface AbandonedBringUp {
  jobId:        string;
  ticketId:     string;
  resetTo:      string | null;
  droppedPaths: readonly string[];
}

function abandonedBringUpsAwaitingResetOf(logRecords: readonly LogRecord[]): AbandonedBringUp[] {
  const bringUpTicketByJobId = new Map<string, string>();
  const awaitingByTicketId = new Map<string, AbandonedBringUp>();
  for (const record of logRecords) {
    if (record.kind === 'job-launched') {
      for (const ticketId of record.fields.ticketIds) awaitingByTicketId.delete(ticketId);
      const [ticketId] = record.fields.ticketIds;
      if (record.fields.kind === BRING_UP_JOB_KIND && ticketId !== undefined) bringUpTicketByJobId.set(record.jobId, ticketId);
    }
    if (record.kind === 'code-review-started') awaitingByTicketId.delete(record.ticketId);
    if (record.kind === 'code-bring-up-abandoned') {
      const { jobId, resetTo, droppedPaths } = record.fields;
      awaitingByTicketId.set(record.ticketId, {
        jobId, ticketId: record.ticketId, resetTo, droppedPaths
      });
    }
    if (record.kind !== 'job-ended' || record.fields.outcome !== 'bring-up-abandoned') continue;
    const ticketId = bringUpTicketByJobId.get(record.jobId);
    if (ticketId !== undefined) awaitingByTicketId.set(ticketId, {
      jobId: record.jobId, ticketId, resetTo: null, droppedPaths: []
    });
  }
  return [...awaitingByTicketId.values()];
}

/** The commit the abandoned bring-up started from and its worktree, while the branch is not back there; `null` once it is, or with no start. */
function pendingResetOf(context: Pick<JobLaunchContext, 'workspace'>, abandoned: AbandonedBringUp): { worktree: string; resetTo: string } | null {
  const start = abandoned.resetTo === null ? JobLaunch.jobStartOf(context.workspace.trackerDirectory, abandoned.jobId) : { startCommit: abandoned.resetTo };
  if (start === null || StoredFileUnreadable.isUnreadableFile(start)) return null;
  const worktree = WorktreesFolder.ticketWorktreeOf(context.workspace.rootDirectory, abandoned.ticketId);
  return MergeRun.headOf(worktree) === start.startCommit ? null : { worktree, resetTo: start.startCommit };
}

/** Every path left is one User confirmed dropping; none left counts as such. */
function onlyDroppedPathsRemain(paths: readonly string[] | null, abandoned: AbandonedBringUp): boolean {
  return paths !== null && paths.every((path) => abandoned.droppedPaths.includes(path));
}

/**
 * In the hold: an abandoned bring-up whose worktree holds uncommitted changes outside a merge is never reset over them; it opens one
 * `setup-failed` incident, naming them, with `worktree-repair` as its default move.
 */
function openIncidentsOverUncommittedChanges(hold: HoldContext): void {
  const { board, at } = hold.change;
  for (const abandoned of abandonedBringUpsAwaitingResetOf(board.logRecordsSoFar())) {
    const pending = pendingResetOf(hold.context, abandoned);
    if (pending === null || MergeRun.mergeIsInProgress(pending.worktree)) continue;
    const paths = CodeApprovalReadings.uncommittedPathsOf(pending.worktree);
    if (paths === null || onlyDroppedPathsRemain(paths, abandoned)) continue;
    if (board.incidents().some((incident) => incident.kind === 'setup-failed' && incident.jobId === abandoned.jobId)) continue;
    hold.logged.push(...board.openIncident({
      kind:        'setup-failed',
      ticketIds:   [abandoned.ticketId],
      jobId:       abandoned.jobId,
      facts:       { step: BRING_UP_RESET_STEP, resetTo: pending.resetTo, paths: paths.join(', ') },
      defaultMove: 'worktree-repair',
    }, at).logged);
  }
}

/**
 * After the hold: each abandoned bring-up's branch goes back to where the job started, a merge in progress aborted first; uncommitted
 * changes left after the abort keep it as it is for the hold's incident. A pass after a crash between the end and the reset does it again.
 */
function resetAbandonedBringUps(context: Pick<JobLaunchContext, 'workspace'>, board: Pick<Board, 'logRecordsSoFar'>): void {
  for (const abandoned of abandonedBringUpsAwaitingResetOf(board.logRecordsSoFar())) {
    const pending = pendingResetOf(context, abandoned);
    if (pending === null) continue;
    MergeRun.abortMerge(pending.worktree);
    if (onlyDroppedPathsRemain(CodeApprovalReadings.uncommittedPathsOf(pending.worktree), abandoned)) MergeRun.restoreBranchTip(pending.worktree, pending.resetTo);
  }
}

export const BringUps = Object.freeze({
  isBringUp,
  gatePhaseOf,
  judgedPhaseOf,
  gateRunOf,
  gateProgressOf,
  spawnNextGateStep,
  askedMainLineTipOf,
  mainLineTipToMergeOf,
  bringUpLaunchOf,
  settleReport,
  settleGate,
  settleStopping,
  abandonedBringUpsAwaitingResetOf,
  openIncidentsOverUncommittedChanges,
  resetAbandonedBringUps,
});
