/** Which jobs a pass launches a session for, and the launch of each as an agent child of the board's Talos. */
import { mkdirSync }     from 'node:fs';
import { dirname, join } from 'node:path';

import {
  AIRLOCK_AGENT_REPORT_SCHEMA,
  BUILDER_REPORT_SCHEMA,
  HOOK_AGENT_REPORT_SCHEMA,
  REVIEWER_REPORT_SCHEMA
} from '../../adapters/reports/ReportSchemas.ts';
import type { JsonSchema }                           from '../../adapters/reports/ReportValidation.ts';
import type { Job, JobKind }                         from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                                from '../../domain/tracker-model/Board.ts';
import { JobAgentStepUtil }                          from '../../domain/tracker-model/utils/JobAgentStepUtil.ts';
import type { AgentLaunchRequest }                   from '../../lib/agent-launch/AgentLaunchRequest.ts';
import { AgentBillingUtil }                          from '../../lib/agent-launch/utils/AgentBillingUtil.ts';
import { GitProcess }                                from '../../lib/git/GitProcess.ts';
import type { ConfinementRefusal }                   from '../../shared/@types/ConfinementRefusal.ts';
import { JOB_ID_VARIABLE, HATCH_DIRECTORY_VARIABLE } from '../../shared/Environment.ts';
import { WorktreesFolder }                           from '../../shared/WorktreesFolder.ts';
import { AgentTools }                                from '../control/AgentTools.ts';
import { projectLocationOf }                         from '../tracker/ProjectLocation.ts';
import type {
  AgentProgramRefused,
  AirlockConflictsUnknown,
  ApiBillingKeyMissing,
  HookSnapshotUnmade,
  PipelineSnapshotUnmade,
  LaunchRefusal,
  SessionConfinementRefused,
  SetupBillingNotChosen,
  TalosDidNotLaunch,
  TicketHeldAtLaunch,
  UnreadableJobFileRefusal
} from './@types/AgentLaunchRefusal.ts';
import type { DrivePassRequest }                                          from './@types/DrivePassRequest.ts';
import { type JobLaunchContext }                                          from './@types/JobLaunchContext.ts';
import { AgentHookSessions, RECORDED_AGENT_HOOK_RUNS, type AgentHookRun } from './AgentHookSessions.ts';
import { AirlockSandboxIncident, type UnmadeAirlockAgentRoot }            from './AirlockSandboxIncident.ts';
import type { BoardChildren }                                             from './BoardChildren.ts';
import { DocumentAgentSessions }                                          from './DocumentAgentSessions.ts';
import { HatchInbox }                                                     from './HatchInbox.ts';
import { InstructionFiles }                                               from './InstructionFiles.ts';
import { JobLaunch }                                                      from './JobLaunch.ts';
import { JobResumption }                                                  from './JobResumption.ts';
import { JobSandbox }                                                     from './JobSandbox.ts';
import { LaunchAgentPrograms }                                            from './LaunchAgentPrograms.ts';
import { LaunchFacts }                                                    from './LaunchFacts.ts';
import { LaunchProfile }                                                  from './LaunchProfile.ts';
import { LaunchSettings, type SessionLaunchSettings }                     from './LaunchSettings.ts';
import { PipelineAgentSessions, type PreparedSnapshot }                   from './PipelineAgentSessions.ts';
import { RedHandoff }                                                     from './RedHandoff.ts';
import { RunContextFiles }                                                from './RunContextFiles.ts';
import { SessionBounds }                                                  from './SessionBounds.ts';
import { SessionConfinement }                                             from './SessionConfinement.ts';
import { SessionLabelledData }                                            from './SessionLabelledData.ts';
import { SessionPlaces, type SessionPlace }                               from './SessionPlace.ts';
import { StoredFileUnreadable }                                           from './StoredFileUnreadable.ts';
import { TicketGatePipelines }                                            from './TicketGatePipelines.ts';
import { UnreadableJobFileIncident, type UnreadableJobFile }              from './UnreadableJobFileIncident.ts';
import { WorkerProfiles }                                                 from './WorkerProfiles.ts';
import { WorktreeJobs }                                                   from './WorktreeJobs.ts';

/** The `step` a refused worker launch names in its `sandbox-unavailable` incident. */
const WORKER_LAUNCH_STEP = 'worker';

const REPORT_SCHEMA_OF_JOB_KIND: Partial<Record<JobKind, JsonSchema>> = {
  'build':       BUILDER_REPORT_SCHEMA,
  'review':      REVIEWER_REPORT_SCHEMA,
  'merge-agent': AIRLOCK_AGENT_REPORT_SCHEMA,
  'agent-hook':  HOOK_AGENT_REPORT_SCHEMA,
  'bring-up':    AIRLOCK_AGENT_REPORT_SCHEMA,
};

/** A conflict re-reviewer reports as a reviewer while it re-reviews; resumed for a red merged tree, it reports as any Airlock agent. */
function reportSchemaOf(board: Board, job: Readonly<Job>): JsonSchema | null {
  if (job.kind === 'merge-agent' && LaunchFacts.airlockAgentPhaseOf(board, job) === 're-reviewing') return REVIEWER_REPORT_SCHEMA;
  return REPORT_SCHEMA_OF_JOB_KIND[job.kind] ?? null;
}

function repositorySignsCommits(repositoryRoot: string): boolean {
  const run = GitProcess.run(repositoryRoot, ['config', '--bool', 'commit.gpgsign']);
  return run !== null && GitProcess.succeeded(run) && run.standardOutput.trim() === 'true';
}

/**
 * A session forge's confinement refuses opens today's `sandbox-unavailable` incident: a worktree job's through its sandbox refusal, which
 * ends the job, an Airlock agent's through the Airlock's own, tried again each pass; any other job is logged and tried again each pass.
 */
function sessionConfinementRefusalOf(
  request: DrivePassRequest, jobLaunchContext: JobLaunchContext, job: Readonly<Job>, refusal: ConfinementRefusal,
): UnmadeAirlockAgentRoot | SessionConfinementRefused | null {
  if (WorktreeJobs.isWorktreeJob(job)) {
    JobSandbox.recordSandboxRefusal(jobLaunchContext, job, { step: WORKER_LAUNCH_STEP, refusal: { code: 'confinement-refused', confinementRefusal: refusal } });
    return null;
  }
  if (job.kind === 'merge-agent') return { jobId: job.id, refusal: { code: 'confinement-refused', confinementRefusal: refusal } };
  request.log({ kind: 'session-confinement-refused', jobId: job.id, confinementRefusal: refusal });
  return { sessionConfinementRefusedFor: job.id };
}

type UnmadeSnapshot = Extract<PreparedSnapshot, { verdict: 'unmade' }>;

/**
 * A pipeline or document agent works in its snapshot of the main line, a reviewer without the code in a folder of its own, any other session
 * in its ticket's worktree or a folder of its own.
 */
function sessionPlaceOf(
  snapshotContext: Parameters<typeof PipelineAgentSessions.prepareSnapshot>[0], board: Board, job: Readonly<Job>
): SessionPlace | UnmadeSnapshot {
  const location = projectLocationOf(snapshotContext.workspace.rootDirectory);
  if (PipelineAgentSessions.isPipelineAgentJob(job)) {
    const prepared = PipelineAgentSessions.prepareSnapshot(snapshotContext, board, job);
    return prepared.verdict === 'prepared' ? SessionPlaces.snapshotSessionPlaceOf(location, prepared.snapshot) : prepared;
  }
  if (DocumentAgentSessions.isDocumentAgentJob(job)) return SessionPlaces.snapshotSessionPlaceOf(location, DocumentAgentSessions.prepareSnapshot(snapshotContext, board, job));
  if (JobAgentStepUtil.reviewIsWithoutTheCode(board.ticketPipelineViewOfJob(job), job)) return SessionPlaces.sessionFolderPlaceOf(snapshotContext.workspace, job.id);
  return SessionPlaces.ticketSessionPlaceOf(snapshotContext.workspace, location, job);
}

/** Exactly the approved tools' folders, then the program's own, then the system's: nothing else of the inherited search path. */
function agentSearchFoldersOf(request: DrivePassRequest, board: Board, job: Readonly<Job>, programPath: string): string[] {
  const launch = AgentTools.forgeLaunchToolsOf(TicketGatePipelines.toolNamingStepsOfJobOnBoard(board, job), {
    platformPorts: request.platformPorts, homeDirectory: request.homeDirectory, monitorFolder: request.monitorFolder, rootDirectory: request.workspace.rootDirectory
  });
  for (const refused of launch.refusedTools) request.log({
    kind: 'tool-left-off-search-path', toolName: refused.name, jobId: job.id, toolPath: refused.path, forbiddenRoot: refused.forbiddenRoot,
  });
  return [...AgentTools.toolFoldersOf(launch.tools), dirname(programPath)];
}

/** Whether the job's step names the constitution in its Context, in the pipeline its ticket runs on; a job of no step is not asked. */
function stepContextNamesTheConstitution(board: Board, job: Readonly<Job>): boolean {
  const stepKey = JobAgentStepUtil.agentStepKeyOfRole(job.role);
  const phases = board.ticketPipelineViewOfJob(job);
  return stepKey === null || phases === null || JobAgentStepUtil.readsTheConstitution(phases, stepKey);
}

/** Logs the refused launch; a file read for the launch is the reading job's, unless its reading names the job it belongs to. */
function unreadableJobFileRefusalOf(
  request: Pick<DrivePassRequest, 'log'>, job: Readonly<Job>, unreadable: UnreadableJobFile | StoredFileUnreadable
): UnreadableJobFileRefusal {
  const unreadableJobFile = StoredFileUnreadable.isUnreadableFile(unreadable) ? StoredFileUnreadable.unreadableJobFileOn(job.id, unreadable) : unreadable;
  request.log({
    kind: 'job-file-unreadable-at-launch', jobId: job.id, file: unreadableJobFile.file, problem: unreadableJobFile.problem
  });
  return { unreadableJobFile };
}

/**
 * Refused, spawning nothing, when the agent's instructions or constitution cannot be read or its program does not resolve: the refusal is the notice.
 * An Airlock agent whose denied root cannot be made answers that root, and one whose conflicted files nothing tells answers so; nothing
 * marks its instance spawned, so the next pass tries it again. A job file the launch needs that cannot be read answers that file.
 */
async function launchAgentChild(
  request: DrivePassRequest,
  jobLaunchContext: JobLaunchContext,
  board: Board,
  trackerId: string,
  job: Readonly<Job>,
): Promise<
  LaunchRefusal | AgentProgramRefused | UnmadeAirlockAgentRoot | ApiBillingKeyMissing | SetupBillingNotChosen | AirlockConflictsUnknown | TalosDidNotLaunch
  | SessionConfinementRefused | UnreadableJobFileRefusal | TicketHeldAtLaunch | HookSnapshotUnmade | PipelineSnapshotUnmade | null
  > {
  const { workspace, agentAdapter } = request;
  const billing = PipelineAgentSessions.launchBillingOf(board, job);
  if (billing.verdict === 'not-chosen') {
    request.log({ kind: 'pipeline-agent-awaits-billing', jobId: job.id });
    return { setupBillingNotChosenFor: job.id };
  }
  const billingReadiness = AgentBillingUtil.launchReadinessOf(agentAdapter.billingOptions, billing.billing, request.agentVariableIsSet);
  if (billingReadiness.verdict === 'key-missing') return { apiBillingKeyMissingFor: job.id };
  const agentHookRun = AgentHookSessions.isAgentHookJob(job) ? (request.agentHookRunOf ?? RECORDED_AGENT_HOOK_RUNS)(board, job) : null;
  // The hold ends a run whose hook no version names before any launch, so this only keeps a run from spawning in between.
  if (AgentHookSessions.isAgentHookJob(job) && agentHookRun === null) return { talosDidNotLaunch: job.id };
  const hookDocuments = agentHookRun === null ? null : AgentHookSessions.documentsOf(workspace.rootDirectory, request.mainLine, agentHookRun);
  if (hookDocuments?.verdict === 'instructions-missing') return { kind: 'instructions-missing', jobId: job.id, path: hookDocuments.path };
  const instructions = hookDocuments === null
    ? InstructionFiles.launchReadingFor(
      workspace.rootDirectory, request.mainLine, InstructionFiles.trackedConstitutionPathOf(board), job, {
        setup:                           board.pipelineSetup(),
        setupDraft:                      board.pipelineSetupDraft(),
        stepContextNamesTheConstitution: stepContextNamesTheConstitution(board, job),
        boardDocumentsWereCommitted:     board.pipelineVersions().some((version) => version.boardDocumentsCommit !== null),
      },
    )
    : {
      verdict: 'read' as const, instructions: hookDocuments.instructions, constitution: null, files: []
    };
  // A main line git cannot read refuses as a missing document does, naming the file, so no agent runs on a default the board did not choose.
  if (instructions.verdict !== 'read') return { kind: 'instructions-missing', jobId: job.id, path: instructions.path };
  const location = projectLocationOf(workspace.rootDirectory);
  const program = LaunchAgentPrograms.agentProgramResolutionOf(request, board, job);
  if (program.verdict === 'not-launched') return { notLaunchedJobId: job.id, notLaunched: program.notLaunched };
  const children         = request.boardChildren;
  const jobFolder        = children.jobFolderOf(job.id);
  const hatchDirectory   = HatchInbox.hatchDirectoryOf(workspace.rootDirectory, job.id);
  mkdirSync(join(hatchDirectory, 'requests'), { recursive: true });
  request.watchHatchFolder?.(hatchDirectory);
  const snapshotContext = { workspace, worktreesRoot: WorktreesFolder.worktreesRootOf(workspace.rootDirectory), mainLine: request.mainLine };
  const hookPlace = agentHookRun === null ? null : AgentHookSessions.placeOf(workspace, board, job, agentHookRun);
  // Nothing spawns: the next hold ends a run whose code was not handed over, and the pass's hold one whose checkout git could not make.
  if (hookPlace?.verdict === 'no-code-handed-over') return { talosDidNotLaunch: job.id };
  if (hookPlace?.verdict === 'code-snapshot-unmade') return { hookSnapshotUnmadeFor: job.id };
  const place = hookPlace?.place ?? sessionPlaceOf(snapshotContext, board, job);
  if ('verdict' in place) {
    request.log({ kind: 'pipeline-agent-snapshot-unmade', jobId: job.id, problem: place.problem });
    return { pipelineSnapshotUnmadeFor: job.id };
  }
  if (WorktreeJobs.isWorktreeJob(job) && JobSandbox.deniedRootRefusalRecorded(jobLaunchContext, job, WORKER_LAUNCH_STEP)) return null;
  if (job.kind === 'merge-agent') {
    const unmadeRoot = AirlockSandboxIncident.unmadeRootOf(
      job.id,
      {
        worktree:                      place.checkout,
        sandboxDenyShape:              agentAdapter.sandboxDenyShape,
        agentConfigurationFolderNames: agentAdapter.configurationNames.folderNames,
        projectPrefix:                 location.projectPrefix,
      },
      request.folderMaker,
    );
    if (unmadeRoot !== null) {
      request.log({ kind: 'airlock-agent-root-unmade', jobId: job.id, lineRefusal: unmadeRoot.refusal });
      return unmadeRoot;
    }
  }
  const airlock = LaunchFacts.airlockFactsOf(board, workspace.trackerDirectory, job, place.checkout);
  if (airlock !== null && airlock !== 'conflicts-unknown' && 'unreadableJobFile' in airlock) return unreadableJobFileRefusalOf(request, job, airlock.unreadableJobFile);
  if (airlock === 'conflicts-unknown') {
    request.log({ kind: 'airlock-agent-conflicts-unknown', jobId: job.id });
    return { airlockConflictsUnknownFor: job.id };
  }
  const runContext = await RunContextFiles.runContextOf({
    board,
    job,
    ticketArtifacts:   request.boardStore.reads.ticketArtifacts(),
    trackerDataFolder: workspace.trackerDirectory,
    ...(agentHookRun === null ? {} : { hookContext: agentHookRun.context, hookKeptByForge: agentHookRun.keptByForge ?? [] }),
  });
  // A held ticket's record cannot be read, so its run does not start; dispatch holds the ticket until the record can be used again.
  if (runContext === 'ticket-held') return { ticketHeldFor: job.id };
  const factsRead = LaunchFacts.launchFactsOf(board, request, job, {
    instructions: instructions.instructions, constitution: instructions.constitution, airlock, place, runContext
  });
  if (StoredFileUnreadable.isUnreadableFile(factsRead)) return unreadableJobFileRefusalOf(request, job, factsRead);
  const constitution = hookDocuments?.verdict === 'read' ? hookDocuments.constitution : null;
  const hookLaunch = { code: hookPlace?.code ?? null, constitution, hatchDirectory };
  const agentHook = agentHookRun === null ? null : AgentHookSessions.factsOf(board, job, agentHookRun, hookLaunch);
  const launchFacts      = { ...factsRead, agentHook };
  const text             = request.launchTextOf(job, launchFacts);
  const redHandoffTakenOver = launchFacts.redHandoff ?? null;
  // A resumed instance reads the owner its first instance recorded, though the handoff it took over may read otherwise by now.
  const staleGreenSessionOwnerAnswer = redHandoffTakenOver === null && !JobResumption.isResumedInstance(job)
    ? null
    : JobResumption.staleGreenSessionOwnerOf(children, workspace.trackerDirectory, board.logRecordsSoFar(), job, agentAdapter);
  if (staleGreenSessionOwnerAnswer?.verdict === 'unreadable') return unreadableJobFileRefusalOf(request, job, staleGreenSessionOwnerAnswer.unreadableFile);
  const staleGreenSessionOwner = staleGreenSessionOwnerAnswer?.sessionOwnerJobId ?? null;
  const sessionOwnerJobId = staleGreenSessionOwner ?? JobResumption.sessionOwnerJobIdOf(board.logRecordsSoFar(), job);
  const resumesASession   = JobResumption.isResumedInstance(job) || sessionOwnerJobId !== job.id;
  const startPlace        = resumesASession ? SessionPlaces.resumedSessionPlaceOf(place, children.jobFolderOf(sessionOwnerJobId), request.agentAdapter.capabilities) : place;
  const resumeLine        = JobResumption.resumeLineOf(workspace.trackerDirectory, board, job, request, () => startPlace);
  if (StoredFileUnreadable.isUnreadableFile(resumeLine)) return unreadableJobFileRefusalOf(request, job, resumeLine);
  // Read before the launch writes anything, so a pair that cannot be read leaves the job as it was.
  const launchSettings    = sessionLaunchSettingsOf(workspace.trackerDirectory, board, job, sessionOwnerJobId, agentHookRun);
  if (StoredFileUnreadable.isUnreadableFile(launchSettings)) return unreadableJobFileRefusalOf(request, job, launchSettings);
  JobResumption.recordStaleGreenSessionOwner(workspace.trackerDirectory, job, staleGreenSessionOwner);
  // A resumed stale-green session is told its red handoff as a resume of its own ladder, never its task again.
  const taskMessage      = staleGreenSessionOwner === null || redHandoffTakenOver === null
    ? text.firstMessage
    : request.redHandoffMessageOf(redHandoffTakenOver, job.kind, launchFacts.handOver) + request.nextGatesLinesOf(job, launchFacts.nextGateStep);
  // A resumed session is given its labelled data again only once it changed since the session was last given it.
  const labelledData     = text.labelledData ?? '';
  const sessionOwnerFolder = children.jobFolderOf(sessionOwnerJobId);
  const givesDataAgain   = resumesASession && SessionLabelledData.changedSinceGiven(sessionOwnerFolder, labelledData);
  if (givesDataAgain && JobResumption.isResumedInstance(job)) SessionLabelledData.storeResumeNotice(jobFolder, job.childInstance, labelledData);
  const firstMessage     = givesDataAgain && !JobResumption.isResumedInstance(job) ? taskMessage + labelledData : taskMessage;
  const launchParts      = JobResumption.launchPartsOf(job, firstMessage, resumeLine);
  if (!launchParts.resume && redHandoffTakenOver !== null) RedHandoff.adoptRedHandoff(jobFolder, redHandoffTakenOver);
  if (WorktreeJobs.isWorktreeJob(job)) JobLaunch.recordJobStart(jobLaunchContext, board, job);
  if (!launchParts.resume) JobResumption.storeFirstMessage(jobFolder, job.childInstance, launchParts.firstMessage);
  const { workingDirectory } = startPlace;
  const { launchEnvironment } = request.platformPorts;
  const launchRequest: AgentLaunchRequest = {
    programPath:   program.programPath,
    sessionId:     agentAdapter.sessionIdOf(trackerId, sessionOwnerJobId),
    resume:        resumesASession,
    workingDirectory,
    homeDirectory: request.homeDirectory,
    firstMessage:  launchParts.firstMessage,
    roleBrief:     text.roleBrief,
    ...launchSettings,
    environment:   launchEnvironment.withSearchFolders(
      launchEnvironment.launchEnvironmentOf(
        request.inheritedEnvironment,
        { [JOB_ID_VARIABLE]: job.id, [HATCH_DIRECTORY_VARIABLE]: hatchDirectory },
        agentAdapter.inheritedVariableNames
      ),
      agentSearchFoldersOf(request, board, job, program.programPath),
    ),
    profile:              LaunchProfile.launchProfileOf(jobLaunchContext, board, job, place, hatchDirectory),
    confinement:          launchFacts.confinement,
    launchFilesDirectory: jobFolder,
    reportSchema:         reportSchemaOf(board, job),
    ...(billing.billing === undefined ? {} : { billing: billing.billing }),
  };
  if (WorktreeJobs.isWorktreeJob(job) || job.kind === 'merge-agent') {
    const notice = WorkerProfiles.unsignedCommitNoticeOf(launchRequest.profile, repositorySignsCommits(location.repositoryRoot), job.id);
    if (notice !== null) request.log(notice);
  }
  if (launchRequest.profile.networkDomainGuard?.programPath === null) JobSandbox.logUnstartableGuard(jobLaunchContext, job);
  JobLaunch.recordInstructionsRead(jobFolder, job.childInstance, instructions.files);
  JobLaunch.recordLaunchSettings(jobFolder, launchSettings);
  const boundTurns = SessionBounds.stepBoundTurnsOf(board, job);
  if (boundTurns !== null) SessionBounds.recordSessionBound(jobFolder, boundTurns);
  const sessionLaunch = SessionConfinement.sessionLaunchOf(agentAdapter, request.platformPorts.gateConfinement, launchRequest);
  if (sessionLaunch.verdict === 'refused') return sessionConfinementRefusalOf(request, jobLaunchContext, job, sessionLaunch.refusal);
  const launched = await children.launchAgent({
    childFolder:                    jobFolder,
    instance:                       job.childInstance,
    label:                          job.id,
    workingDirectory,
    plan:                           sessionLaunch.plan,
    treeStopAtEndGraceMilliseconds: JobLaunch.treeStopAtEndOf(job).treeStopAtEndGraceMilliseconds ?? null,
  });
  const launchedChild = {
    jobId: job.id, childInstance: job.childInstance, jobKind: job.kind, ticketIds: job.ticketIds
  };
  if (launched.verdict === 'talos-unavailable' || launched.verdict === 'refused') {
    request.log({ kind: 'child-instance-not-launched', ...launchedChild, talosRefusal: launched.verdict === 'refused' ? launched.reason : null });
    return { talosDidNotLaunch: job.id };
  }
  request.log({ kind: 'child-instance-launched', ...launchedChild });
  // A resumed instance's data counts as given once its resume line goes out, which an answer may take the place of.
  if (!resumesASession || (givesDataAgain && !JobResumption.isResumedInstance(job))) SessionLabelledData.recordGiven(sessionOwnerFolder, labelledData);
  return null;
}

/**
 * The pair a launch runs its session on, so a later pipeline edit never changes a running session: the pair the job recorded at its first
 * launch, else the one recorded by the job whose session it resumes, else resolved now: a hook's agent from its hook.
 */
function sessionLaunchSettingsOf(
  trackerDirectory: string, board: Board, job: Readonly<Job>, sessionOwnerJobId: string, agentHookRun: Pick<AgentHookRun, 'model' | 'effort'> | null,
): SessionLaunchSettings | StoredFileUnreadable {
  const recordedOf = (jobId: string): SessionLaunchSettings | null | StoredFileUnreadable => JobLaunch.recordedLaunchSettingsOf(trackerDirectory, jobId);
  const recorded = recordedOf(job.id) ?? (sessionOwnerJobId === job.id ? null : recordedOf(sessionOwnerJobId));
  if (recorded !== null) return recorded;
  if (agentHookRun !== null) return { model: agentHookRun.model, effort: agentHookRun.effort };
  const lastWorkerJobId = JobResumption.lastWorkerJobIdOf(board.logRecordsSoFar(), job);
  const lastWorkers = lastWorkerJobId === null ? null : recordedOf(lastWorkerJobId);
  if (StoredFileUnreadable.isUnreadableFile(lastWorkers)) return lastWorkers;
  return LaunchSettings.launchSettingsOf(board.ticketPipelineViewOfJob(job), job, lastWorkers);
}

/**
 * The job's own unreadable file, or one of the merge job an Airlock agent works for, stands as an incident. Never the Assistant's: it is
 * the session that takes the move on an incident.
 */
function waitsOnAnUnreadableFileIncident(board: Board, job: Readonly<Job>): boolean {
  if (job.kind === 'assistant') return false;
  return [job.id, job.parentJobId].some((jobId) => jobId !== null && UnreadableJobFileIncident.standsOpenFor(board, jobId));
}

/**
 * A job launching, or resumed into `running`, whose current instance nobody claimed yet; spawning twice is harmless, since the claim is
 * exclusive. A build job launches its session only once its worktree is prepared, as it moves into `running`. A job that waits on an
 * unreadable file's incident is not tried again until a move on it, and no job of a ticket whose record cannot be used launches.
 */
function jobsNeedingAChild(
  children: BoardChildren,
  board: Board,
  spawnedInstances: ReadonlySet<string>,
  heldTicketIds: readonly string[],
): readonly Readonly<Job>[] {
  const recordHeldTicketIds = board.ticketIdsWithAnUnusableRecord();
  return board.jobs().filter((job) => ((job.state === 'launching' && !WorktreeJobs.isWorktreeJob(job)) || job.state === 'running')
    && job.role !== null
    && job.notLaunched === undefined
    && !job.ticketIds.some((ticketId) => heldTicketIds.includes(ticketId) || recordHeldTicketIds.includes(ticketId))
    && !waitsOnAnUnreadableFileIncident(board, job)
    && !spawnedInstances.has(`${job.id}:${job.childInstance}`)
    && children.livenessOf(children.jobFolderOf(job.id), job.childInstance).verdict === 'unlaunched');
}

export const AgentChildLaunch = Object.freeze({
  repositorySignsCommits,
  launchAgentChild,
  jobsNeedingAChild,
});
