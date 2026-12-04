/**
 * A worktree job in Customs: its report and branch judged against the start it kept, then sent on to its gates, back to its session, or
 * ended with what its refusal opens.
 */
import type { Job }                                    from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                              from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Board }                                  from '../../domain/tracker-model/Board.ts';
import { BoardRefusal }                                from '../../domain/tracker-model/BoardRefusal.ts';
import { AppliedPipelineUtil }                         from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { ExpectedArtifactsUtil, type RunEndShortfall } from '../../domain/tracker-model/utils/ExpectedArtifactsUtil.ts';
import { TicketLineUtil }                              from '../../domain/tracker-model/utils/TicketLineUtil.ts';
import { OperationRefusal }                            from '../../shared/OperationRefusal.ts';
import { WorktreesFolder }                             from '../../shared/WorktreesFolder.ts';
import { ArtifactHandOvers }                           from '../control/ArtifactControls.ts';
import type { CustomsSubject }                         from '../lifecycle/@types/CustomsSubject.ts';
import { type CustomsVerdict, type VerificationCheck } from '../lifecycle/@types/CustomsVerdict.ts';
import { type RefMovesAllowed }                        from '../lifecycle/@types/RefMoves.ts';
import { clearCustoms, CUSTOMS_CHECKS }                from '../lifecycle/Customs.ts';
import { CustomsHistoryChecks }                        from '../lifecycle/CustomsHistoryChecks.ts';
import { CustomsRefMovesCheck }                        from '../lifecycle/CustomsRefMovesCheck.ts';
import type { BuildJobObservation }                    from './@types/BuildJobObservation.ts';
import type { HoldContext }                            from './@types/HoldContext.ts';
import type { JobLaunchContext }                       from './@types/JobLaunchContext.ts';
import { AgentConfigHits }                             from './AgentConfigHits.ts';
import { BuildJobHold }                                from './BuildJobHold.ts';
import { BuildReport }                                 from './BuildReport.ts';
import { ConstitutionCommits }                         from './ConstitutionCommits.ts';
import { HatchInbox }                                  from './HatchInbox.ts';
import { InstructionFiles }                            from './InstructionFiles.ts';
import { JobArtifactFolder }                           from './JobArtifactFolder.ts';
import { JobLaunch }                                   from './JobLaunch.ts';
import { JobNextGateSteps }                            from './JobNextGateSteps.ts';
import { JobPipelines }                                from './JobPipelines.ts';
import { JobTicketDocuments }                          from './JobTicketDocuments.ts';
import { LineMerge }                                   from './LineMerge.ts';
import { PipelineAgentSessions }                       from './PipelineAgentSessions.ts';
import { StoredFileUnreadable }                        from './StoredFileUnreadable.ts';
import { TrackBranches }                               from './TrackBranches.ts';
import { REVIEW_JOB_KIND, WorktreeJobs }               from './WorktreeJobs.ts';
import { BUILD_JOB_CAUSES }                            from './constants/BuildJobCauses.ts';

/**
 * Customs judges the job from its start and the start of a failed build it retries: one that cannot be read opens its incident, and the
 * job waits in Customs.
 */
function verifyAndRoute(hold: HoldContext, job: Readonly<Job>, observation: BuildJobObservation): void {
  const { board, at } = hold.change;
  const { trackerDirectory } = hold.context.workspace;
  const ticket = board.tickets().find((candidate) => candidate.frontmatter.id === WorktreeJobs.ticketIdOf(job));
  const start = JobLaunch.jobStartOf(trackerDirectory, job.id);
  const retriedJobId = CustomsHistoryChecks.retriedFailedBuildJobIdOf(board.logRecordsSoFar(), job.id);
  const retriedStart = retriedJobId === null ? null : JobLaunch.jobStartOf(trackerDirectory, retriedJobId);
  const lineMerge = ticket?.frontmatter.trackMerge === undefined ? null : LineMerge.lineMergeRecordOf(hold.context, job);
  const unreadable = [start, retriedStart, lineMerge].find(StoredFileUnreadable.isUnreadableFile);
  if (StoredFileUnreadable.isUnreadableFile(start) || StoredFileUnreadable.isUnreadableFile(retriedStart) || StoredFileUnreadable.isUnreadableFile(lineMerge)) {
    if (unreadable !== undefined) BuildJobHold.openUnreadableFileIncident(hold, job, unreadable);
    return;
  }
  if (ticket === undefined || start === null) {
    BuildJobHold.endJob(hold, job, { outcome: 'failed', cause: 'git-failed' });
    return;
  }
  const { projectPrefix } = WorktreeJobs.projectLocationOfContext(hold.context);
  const pipeline = board.appliedPipeline();
  const lineBranches = { mainLine: hold.context.mainLine, trackBranchPrefix: hold.context.branchNames.trackBranchPrefix };
  const projectScope = JobPipelines.projectScopeOf(projectPrefix, pipeline);
  const subject: CustomsSubject = {
    role:                  job.kind === REVIEW_JOB_KIND ? 'reviewer' : 'builder',
    worktreePath:          WorktreeJobs.worktreeOf(hold.context.workspace, job),
    startCommit:           start.startCommit,
    ...(retriedStart === null ? {} : { workStartCommit: retriedStart.startCommit }),
    report:                observation.report,
    waivedAcceptanceItems: [...board.waiversOfTicket(ticket.frontmatter.id).keys()],
    ...JobTicketDocuments.ticketTextOfCustoms(board, ticket),
    jobId:                 job.id,
    logRecords:            board.logRecordsSoFar(),
    launchSnapshot:        start.launchSnapshot,
    refMovesAllowed:       refMovesAllowedFor(hold.context, board, job),
    gates:                 pipeline === null ? [] : AppliedPipelineUtil.runGatesOf(pipeline),
    nextGates:             JobNextGateSteps.nextGateStepOfJob(board, job)?.gates ?? [],
    instructionFiles:      InstructionFiles.trackedInstructionPathsOf(InstructionFiles.trackedConstitutionPathOf(board), projectPrefix),
    // A track-merge ticket's own work is judged past its fork point, the track's branch, with the main tip it merged left out.
    target:                lineMerge === null ? job.target ?? hold.context.mainLine : TicketLineUtil.baseBranchOf(board.ticketLineOf(ticket.frontmatter.id), lineBranches),
    ...(lineMerge === null ? {} : { mergedLineTip: lineMerge.mergedTip }),
    pathStyle:             hold.context.platformPorts.dataFolders,
    agentNaming:           hold.context.agentAdapter,
    ...(projectScope === null ? {} : { projectScope }),
  };
  const reportVerdict = CUSTOMS_CHECKS.V1(subject);
  if (reportVerdict.verdict === 'refused') {
    BuildJobHold.endJob(hold, job, { outcome: 'failed', cause: reportVerdict.reason === 'report-invalid' ? BUILD_JOB_CAUSES.noReport : reportVerdict.reason });
    return;
  }
  const outcome = BuildReport.reportFieldOf(observation.report, 'outcome');
  if (outcome === 'blocked') {
    BuildJobHold.openIncidentFor(hold, job, 'blocked', { reason: String(BuildReport.reportFieldOf(observation.report, 'blockedReason') ?? '') });
    BuildJobHold.endJob(hold, job, { outcome: 'blocked' });
    return;
  }
  if (outcome === 'wound-down') {
    BuildJobHold.openIncidentFor(hold, job, 'out-of-calls', { calls: String(observation.calls) });
    BuildJobHold.endJob(hold, job, { outcome: 'wound-down' });
    return;
  }
  if (outcome === 'cannot-build') {
    BuildJobHold.endJob(hold, job, { outcome: 'failed', cause: BUILD_JOB_CAUSES.cannotBuild });
    return;
  }
  const shortfall = artifactShortfallOf(hold, job, ticket.frontmatter.id, start.startCommit);
  // A held ticket's record cannot be judged: the job waits in Customs until the record can be used again.
  if (shortfall === 'ticket-held') return;
  const verdict = clearCustoms({ ...subject, ...shortfall });
  if (verdict.verdict === 'refused') {
    routeCustomsRefusal(hold, job, verdict);
    return;
  }
  hold.logged.push(...board.moveJob(job.id, 'gating', at).logged);
}

/** The ticket's record was held at some point after the job launched, so a hand-over the session made then was refused. */
function ticketWasHeldDuringTheRun(logRecords: readonly LogRecord[], jobId: string, ticketId: string): boolean {
  const launchIndex = logRecords.findIndex((record) => record.kind === 'job-launched' && record.jobId === jobId);
  return launchIndex !== -1 && logRecords.slice(launchIndex).some((record) => record.kind === 'ticket-record-held' && record.ticketId === ticketId);
}

/** The pass hands over what the folder still holds; a refusal leaves the record as it is, and the run is judged on that. */
function handOverAfterTheHold(hold: HoldContext, job: Readonly<Job>, folder: string, runStartCommit: string | null): void {
  const listed = JobArtifactFolder.handedOverFolderOf(folder, runStartCommit);
  if (listed.listed.length === 0 && listed.tooLarge.length === 0) return;
  try {
    ArtifactHandOvers.handOverJobFolder(hold.change, job.id, listed);
  } catch (thrown) {
    if (!(thrown instanceof BoardRefusal) && !(thrown instanceof OperationRefusal)) throw thrown;
  }
}

/**
 * What the job's step still expects at its run's end; nothing for a role whose step delivers no file of its own. While the ticket is held
 * nothing can be judged; once it is usable again, a run that was held hands its folder over before it is judged.
 */
function artifactShortfallOf(
  hold: HoldContext, job: Readonly<Job>, ticketId: string, runStartCommit: string | null = null,
): { artifactShortfall?: RunEndShortfall } | 'ticket-held' {
  const rowId = ExpectedArtifactsUtil.deliveringRowOfRole(job.role);
  if (rowId === null) return {};
  const { board } = hold.change;
  if (board.ticketIdsWithAnUnusableRecord().includes(ticketId)) return 'ticket-held';
  const folder = JobArtifactFolder.artifactFolderOf(HatchInbox.hatchDirectoryOf(hold.context.workspace.rootDirectory, job.id));
  if (ticketWasHeldDuringTheRun(board.logRecordsSoFar(), job.id, ticketId)) handOverAfterTheHold(hold, job, folder, runStartCommit);
  return { artifactShortfall: board.runEndShortfallOf(ticketId, rowId, JobArtifactFolder.tooLargeFileNamesIn(folder)) };
}

/** A job waiting in Customs on a held record: nothing a pass reads changes when the record is usable again, so the sweep forces one. */
function someJobWaitsOnAHeldTicket(board: Board): boolean {
  const heldTicketIds = board.ticketIdsWithAnUnusableRecord();
  if (heldTicketIds.length === 0) return false;
  return board.jobs().some((job) => job.state === 'in-customs' && job.ticketIds.some((ticketId) => heldTicketIds.includes(ticketId)));
}

/** A resumable check sends the session back to fix; every other refusal fails the job. */
function routeCustomsRefusal(hold: HoldContext, job: Readonly<Job>, verdict: Readonly<Extract<CustomsVerdict, { verdict: 'refused' }>>): void {
  if (RESUMABLE_CUSTOMS_CHECKS.includes(verdict.check)) {
    BuildJobHold.interruptOnRedHandoff(hold, job, {
      kind:        'customs',
      name:        verdict.check,
      command:     null,
      fixCommand:  null,
      exitCode:    null,
      fullLogPath: null,
      output:      verdict.reason,
    });
    return;
  }
  if (verdict.check === 'V13') AgentConfigHits.openAgentConfigDecision(hold, job);
  BuildJobHold.endJob(hold, job, { outcome: 'failed', cause: verdict.check === 'V7' ? BUILD_JOB_CAUSES.attribution : verdict.reason });
}

/** The other jobs' branches, which their own sessions move, and the refs Hephaestus's own landings move or remove. */
function refMovesAllowedFor(context: JobLaunchContext, board: Board, job: Readonly<Job>): RefMovesAllowed {
  const worktreesRoot = WorktreesFolder.worktreesRootOf(context.workspace.rootDirectory);
  return CustomsRefMovesCheck.refMovesAllowedOf(board.logRecordsSoFar(), {
    ownJobId:                     job.id,
    ownBranch:                    WorktreeJobs.branchOf(context, job),
    otherJobBranches:             board.jobs().filter((other) => other.id !== job.id && WorktreeJobs.isWorktreeJob(other)).map((other) => WorktreeJobs.branchOf(context, other)),
    ticketBranchOf:               context.branchNames.ticketBranchOf,
    ...TrackBranches.trackRefNamingOf(context.branchNames, board),
    constitutionCommitWorktreeOf: (jobId) => ConstitutionCommits.commitWorktreeOf(worktreesRoot, jobId),
    snapshotFolders:              PipelineAgentSessions.readerSnapshotFoldersOf(worktreesRoot),
  }, CustomsRefMovesCheck.sharedRepositoryRefsOf(
    context.sharedRepository?.files ?? null, CustomsRefMovesCheck.watchedRefsOf(context.branchNames, context.mainLine, worktreesRoot),
  ));
}

/**
 * The Customs checks a resumed session can put right in its own worktree: a dirty worktree, no commit, missing or stale gate claims, and a
 * track-merge ticket's branch that does not hold the main tip it was to merge.
 */
const RESUMABLE_CUSTOMS_CHECKS: readonly VerificationCheck[] = ['V3', 'V4', 'V15', 'V19'];

export const BuildJobCustoms = Object.freeze({ artifactShortfallOf, someJobWaitsOnAHeldTicket, verifyAndRoute });
