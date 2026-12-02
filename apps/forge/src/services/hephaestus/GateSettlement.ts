/**
 * A worktree job's judged gate run in the hold: recorded on the row, a red gate handed back to the session, and a green build or review
 * moved on.
 */
import { mkdirSync }                              from 'node:fs';
import { join }                                   from 'node:path';
import type { GateRunStamp }                      from '../../domain/tracker-model/@types/GatePhase.ts';
import type { GateOutcome, Job }                  from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecordFieldsOf }                 from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Board }                             from '../../domain/tracker-model/Board.ts';
import { AppliedPipelineUtil }                    from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { writeFileAtomically }                    from '../../lib/atomic-file/AtomicFile.ts';
import { LIFECYCLE_LIMITS }                       from '../../shared/constants/LifecycleLimits.ts';
import { ReviewOutcome }                          from '../lifecycle/ReviewOutcome.ts';
import type { BuildJobObservation, GateProgress } from './@types/BuildJobObservation.ts';
import type { HoldContext }                       from './@types/HoldContext.ts';
import { BuildJobHold }                           from './BuildJobHold.ts';
import { BuildReport }                            from './BuildReport.ts';
import {
  GATE_LOG_FILE,
  JobGateRuns,
  PREPARE_STEP_NAME,
  REGATE_MARKER_FILE
} from './JobGateRuns.ts';
import { JobLaunch }                     from './JobLaunch.ts';
import { StoredFileUnreadable }          from './StoredFileUnreadable.ts';
import { REVIEW_JOB_KIND, WorktreeJobs } from './WorktreeJobs.ts';
import { BUILD_JOB_CAUSES }              from './constants/BuildJobCauses.ts';

/** A judged run's log record: its gates' cache reports go with the phase of the manifest it ran. */
function gateRanFieldsOf(gate: Extract<GateProgress, { verdict: 'judged' }>, outcome: GateOutcome): LogRecordFieldsOf<'gate-ran'> {
  const { manifest, cacheReports } = gate;
  const reports = manifest === null || cacheReports.length === 0 ? {} : { cacheReports: { phase: manifest.phase, gates: cacheReports } };
  return {
    tree: gate.treeId, outcome, cached: false, ...reports
  };
}

/** Each step line of a judged run with its run time, in the phase of the manifest it ran; a run that ran no line records none. */
function recordGateStepRuns(hold: HoldContext, gate: Extract<GateProgress, { verdict: 'judged' }>): void {
  if (gate.manifest === null) return;
  hold.logged.push(...hold.change.board.recordPipelineStepsRan(gate.stepRuns, gate.manifest.phase, hold.change.at).logged);
}

/**
 * Records a judged gate run and its step lines on the row, and routes a run that did not pass: a failed prepare step or a gate that cannot
 * run opens its incident and stops the job, a red gate is the session's red handoff. Returns whether the run passed.
 */
function settleJudgedGate(hold: HoldContext, job: Readonly<Job>, gate: Extract<GateProgress, { verdict: 'judged' }>, stamp: GateRunStamp | null): boolean {
  const { board, at } = hold.change;
  board.recordPipelineJudgedBy(WorktreeJobs.ticketIdOf(job), gate.outcome === 'passed' ? gate.treeId : null, stamp, at);
  recordGateStepRuns(hold, gate);
  if (gate.outcome === 'setup-failed') {
    BuildJobHold.openIncidentFor(hold, job, 'setup-failed', { step: PREPARE_STEP_NAME });
    BuildJobHold.endJob(hold, job, { outcome: 'stopped', cause: BUILD_JOB_CAUSES.setupFailed });
    return false;
  }
  if (gate.ran) hold.logged.push(...board.recordGateRan(gateRanFieldsOf(gate, gate.outcome), at).logged);
  if (gate.outcome === 'cannot-run') {
    BuildJobHold.openIncidentFor(hold, job, 'gate-cannot-run', { tree: gate.treeId, gate: gate.step ?? '' });
    BuildJobHold.endJob(hold, job, { outcome: 'stopped', cause: BUILD_JOB_CAUSES.gateCannotRun });
    return false;
  }
  if (gate.outcome === 'failed') {
    hold.context.log({
      kind: 'gate-red', jobId: job.id, ticketId: WorktreeJobs.ticketIdOf(job), gate: gate.step ?? '', treeId: gate.treeId, outputFile: GATE_LOG_FILE
    });
    const pipelineGate = gate.manifest?.gates.find((candidate) => candidate.name === gate.step);
    BuildJobHold.interruptOnRedHandoff(hold, job, {
      kind:        'gate',
      name:        gate.step ?? '',
      command:     pipelineGate?.run ?? null,
      fixCommand:  pipelineGate?.fix ?? null,
      exitCode:    gate.exitCode ?? null,
      fullLogPath: join(WorktreeJobs.jobFolderOf(hold.context.workspace, job), GATE_LOG_FILE),
      output:      gate.output,
    });
    return false;
  }
  return true;
}

/** The review job recorded its review already: its session is back from a resume that `merging-main` sent it on. */
function reviewPassIsSettled(board: Board, job: Readonly<Job>): boolean {
  let launched = false;
  for (const record of board.logRecordsSoFar()) {
    if (record.kind === 'job-launched' && record.jobId === job.id) launched = true;
    if (launched && record.kind === 'review-recorded' && record.ticketId === WorktreeJobs.ticketIdOf(job)) return true;
  }
  return false;
}

/**
 * With merge approval on, a gated build with no review phase that lands on the main line merges the target into its worktree before its
 * ticket waits for User's Merge; one bound for a track queues at once.
 */
function buildMergesMainFirst(board: Board, job: Readonly<Job>, mainLine: string): boolean {
  return !board.reviewIsSetFor(WorktreeJobs.ticketIdOf(job)) && board.mergeApprovalAppliesTo(job.target ?? mainLine, mainLine);
}

/** The builder's verified work: its Handoff written from the report, the job ended `built` and the ticket moved `in-review`. */
function settleBuilt(hold: HoldContext, job: Readonly<Job>, report: unknown, headCommit: string): void {
  const { board, at } = hold.change;
  const ticketBody = board.tickets().find((candidate) => candidate.frontmatter.id === WorktreeJobs.ticketIdOf(job))?.body ?? '';
  const body = { text: BuildReport.bodyWithBuildHandoffOf(ticketBody, report), appends: false };
  hold.logged.push(...board.editTicket(WorktreeJobs.ticketIdOf(job), { body, writtenBy: 'board' }, at).logged);
  BuildJobHold.endJob(hold, job, { outcome: 'built', commit: headCommit });
  hold.logged.push(...board.moveTicket(WorktreeJobs.ticketIdOf(job), 'in-review', {
    checksLegality: true,
    branch:         WorktreeJobs.branchOf(hold.context, job),
    commit:         headCommit,
  }, at).logged);
}

function settleGate(hold: HoldContext, job: Readonly<Job>, observation: BuildJobObservation): void {
  const { gate } = observation;
  if (gate.verdict !== 'judged' || !hold.pipelineStored) return;
  const { board, at } = hold.change;
  const phase = JobGateRuns.gatePhaseOfJob(job);
  if (!gate.ran && !board.greenIsCurrent(WorktreeJobs.ticketIdOf(job), gate.treeId, phase)) {
    const jobFolder = WorktreeJobs.jobFolderOf(hold.context.workspace, job);
    mkdirSync(jobFolder, { recursive: true });
    writeFileAtomically(join(jobFolder, REGATE_MARKER_FILE), `${gate.treeId}\n`);
    return;
  }
  // Read before the run is recorded, so a start that cannot be read leaves the whole settlement for the move on its incident.
  const start = JobLaunch.jobStartOf(hold.context.workspace.trackerDirectory, job.id);
  if (StoredFileUnreadable.isUnreadableFile(start)) {
    BuildJobHold.openUnreadableFileIncident(hold, job, start);
    return;
  }
  // A run stamps the manifest it ran under; a review that ran nothing keeps the green the hold just found current.
  const pipeline = board.appliedPipeline();
  const keptStamp = pipeline === null ? null : AppliedPipelineUtil.gateRunStampOf(pipeline, phase);
  if (!settleJudgedGate(hold, job, gate, gate.ran ? gate.manifest : keptStamp)) return;
  const headCommit = String(BuildReport.reportFieldOf(observation.report, 'headCommit'));
  if (job.kind === REVIEW_JOB_KIND) {
    if (reviewPassIsSettled(board, job)) {
      hold.logged.push(...board.moveJob(job.id, 'merging-main', at).logged);
      return;
    }
    const settled = ReviewOutcome.settleReviewPass({
      board,
      at,
      job,
      report:            observation.report,
      worktreePath:      WorktreeJobs.worktreeOf(hold.context.workspace, job),
      reviewStartCommit: start?.startCommit ?? headCommit,
      headTree:          gate.treeId,
      jobFolder:         WorktreeJobs.jobFolderOf(hold.context.workspace, job),
      limits:            LIFECYCLE_LIMITS,
      decisionWordingOf: hold.context.decisionWordingOf,
      mainLine:          hold.context.mainLine,
    });
    hold.logged.push(...settled.logged);
    return;
  }
  if (buildMergesMainFirst(board, job, hold.context.mainLine)) {
    hold.logged.push(...board.moveJob(job.id, 'merging-main', at).logged);
    return;
  }
  settleBuilt(hold, job, observation.report, headCommit);
  // A pipeline without a review phase lands a gated build directly: it waits in review only for its Airlock. A green the pipeline changed
  // under while it ran is not current: the ticket waits unqueued, and the Airlock sweep gates it again.
  const queuesAtOnce = !board.reviewIsSetFor(WorktreeJobs.ticketIdOf(job))
    && board.greenIsCurrent(WorktreeJobs.ticketIdOf(job), gate.treeId, board.greenPhaseOf(WorktreeJobs.ticketIdOf(job)));
  if (queuesAtOnce) hold.logged.push(...board.queueTicketForMerge(WorktreeJobs.ticketIdOf(job), job.target ?? hold.context.mainLine, gate.treeId, at).logged);
}

export const GateSettlement = Object.freeze({
  gateRanFieldsOf,
  recordGateStepRuns,
  settleJudgedGate,
  settleBuilt,
  settleGate,
});
