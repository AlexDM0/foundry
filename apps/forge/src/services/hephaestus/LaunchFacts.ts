import type { RedHandoffFacts }            from '../../adapters/red-handoff/RedHandoffIngestion.ts';
import type { DecisionAnswer }             from '../../domain/tracker-model/@types/Decision.ts';
import type { HookPointName }              from '../../domain/tracker-model/@types/HookPoint.ts';
import type { Job }                        from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                  from '../../domain/tracker-model/@types/LogRecord.ts';
import type { HookId }                     from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                      from '../../domain/tracker-model/Board.ts';
import { Playbook }                        from '../../domain/tracker-model/Playbook.ts';
import { REVIEWED_WITHOUT_THE_CODE_CAUSE } from '../../domain/tracker-model/constants/JobStates.ts';
import { ArtifactStepUtil }                from '../../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { ExpectedArtifactsUtil }           from '../../domain/tracker-model/utils/ExpectedArtifactsUtil.ts';
import { JobAgentStepUtil }                from '../../domain/tracker-model/utils/JobAgentStepUtil.ts';
import { PipelineDefinitionUtil }          from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { GitProcess }                      from '../../lib/git/GitProcess.ts';
import { GitWorktrees }                    from '../../lib/git/GitWorktrees.ts';
import { LIFECYCLE_LIMITS }                from '../../shared/constants/LifecycleLimits.ts';
import type { UnreadableJobFileRefusal }   from './@types/AgentLaunchRefusal.ts';
import type { DrivePassRequest }           from './@types/DrivePassRequest.ts';
import type {
  AirlockFacts,
  BringUpFacts,
  HandOverFacts,
  JobLaunchFacts,
  LineMergeConflictFacts,
  ReturnedWorkFacts,
  ReviewFindingsFacts,
  ReviewWithoutTheCodeFacts,
  TargetCatchUpFacts
} from './@types/JobLaunchFacts.ts';
import { AirlockFactsFile, type AirlockAgentPhase } from './AirlockFactsFile.ts';
import { AssistantBoot }                            from './AssistantBoot.ts';
import { BringUps }                                 from './BringUps.ts';
import { DocumentAgentSessions }                    from './DocumentAgentSessions.ts';
import { HatchInbox }                               from './HatchInbox.ts';
import { jobFolderIn }                              from './HephaestusFiles.ts';
import { IntakeSessions }                           from './IntakeSessions.ts';
import { JobArtifactFolder }                        from './JobArtifactFolder.ts';
import { JobNextGateSteps }                         from './JobNextGateSteps.ts';
import { JobResumption }                            from './JobResumption.ts';
import { JobTicketDocuments }                       from './JobTicketDocuments.ts';
import { LineMerge }                                from './LineMerge.ts';
import { PipelineAgentSessions }                    from './PipelineAgentSessions.ts';
import { RedHandoff }                               from './RedHandoff.ts';
import { RunContextFiles, type RunContextFacts }    from './RunContextFiles.ts';
import { SessionConfinement }                       from './SessionConfinement.ts';
import type { SessionPlace }                        from './SessionPlace.ts';
import { StoredFileUnreadable }                     from './StoredFileUnreadable.ts';
import { TargetCatchUps }                           from './TargetCatchUps.ts';
import { WorktreeJobs }                             from './WorktreeJobs.ts';

/** The Airlock phase an agent is launched or resumed in, read from its merge job's slot. */
function airlockAgentPhaseOf(board: Board, job: Readonly<Job>): AirlockAgentPhase {
  const parent = board.jobs().find((candidate) => candidate.id === job.parentJobId);
  const phase = parent?.airlock?.phase;
  return phase === 'fixing' || phase === 're-reviewing' ? phase : 'resolving';
}

/**
 * `null` for a job that is no Airlock agent; `conflicts-unknown` when neither the kept facts nor git tell which files conflict; a file of
 * the merge job the agent is told of that cannot be read stops the launch, and its incident opens on the merge job that owns it.
 */
function airlockFactsOf(
  board: Board, trackerDirectory: string, job: Readonly<Job>, checkout: string
): AirlockFacts | null | 'conflicts-unknown' | UnreadableJobFileRefusal {
  if (job.kind !== 'merge-agent' || job.parentJobId === null) return null;
  const mergeJob       = board.jobs().find((candidate) => candidate.id === job.parentJobId);
  const resumesSession = JobResumption.sessionOwnerJobIdOf(board.logRecordsSoFar(), job) !== job.id;
  const mergeJobFolder = jobFolderIn(trackerDirectory, job.parentJobId);
  const phase          = airlockAgentPhaseOf(board, job);
  const kept           = AirlockFactsFile.keptFactsOf(mergeJobFolder, job.parentJobId);
  if (kept.verdict === 'unreadable') return { unreadableJobFile: kept.unreadableFile };
  const keptFacts      = kept.verdict === 'kept' ? kept.facts : null;
  const conflicts      = AirlockFactsFile.conflictedFilesOf(keptFacts, phase, checkout);
  if (conflicts.verdict === 'unknown') return 'conflicts-unknown';
  const redHandoff = RedHandoff.redHandoffFactsOf(trackerDirectory, mergeJobFolder);
  if (StoredFileUnreadable.isUnreadableFile(redHandoff)) return { unreadableJobFile: StoredFileUnreadable.unreadableJobFileOn(job.parentJobId, redHandoff) };
  return {
    worktree:        checkout,
    branchTip:       mergeJob?.airlock?.branchTip ?? '',
    targetTip:       mergeJob?.airlock?.targetTip ?? '',
    phase,
    conflictedFiles: conflicts.conflictedFiles,
    redHandoff,
    resumesSession,
  };
}

/** The claim results a reviewer fixes when it carries on: an item that does not hold, and one whose waiver User did not grant. */
const CLAIM_RESULTS_TO_FIX: readonly string[] = ['does-not-hold', 'waiver-proposed'];

/** What a reviewer whose session is carried on is told of its own review that did not hold, from the ticket's newest review record. */
function reviewFindingsOf(board: Board, job: Readonly<Job>): ReviewFindingsFacts | null {
  const logRecords = board.logRecordsSoFar();
  if (job.kind !== 'review' || JobResumption.sessionOwnerJobIdOf(logRecords, job) === job.id) return null;
  const newestRecord = logRecords.findLast((record) => record.kind === 'review-recorded' && job.ticketIds.includes(record.ticketId));
  const recorded = newestRecord?.kind === 'review-recorded' ? newestRecord.fields : null;
  return {
    round:           recorded?.round ?? job.attempt,
    itemsNotHolding: (recorded?.claims ?? []).filter((claim) => CLAIM_RESULTS_TO_FIX.includes(claim.result)).map((claim) => claim.item),
    findings:        recorded?.findings ?? [],
    resume:          Playbook.handoffCycleResumesOf(job, logRecords),
    resumesAllowed:  LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING,
  };
}

/**
 * What a builder whose session is carried on is told when a review by a reviewer without the code did not hold since the ticket's last
 * build launched: that review's items and findings, from its record. Only the first build after such a review answers it.
 */
function returnedReviewOf(logRecords: readonly LogRecord[], job: Readonly<Job>): ReviewFindingsFacts | null {
  const [ticketId] = job.ticketIds;
  if (job.kind !== 'build' || ticketId === undefined || JobResumption.sessionOwnerJobIdOf(logRecords, job) === job.id) return null;
  const reviewJobIds = new Set<string>();
  let newestReviewEnding: Extract<LogRecord, { kind: 'job-ended' }> | null = null;
  for (const record of logRecords) {
    if (record.kind === 'job-launched' && record.jobId === job.id) break;
    const launchedForTheTicket = record.kind === 'job-launched' && record.fields.ticketIds.includes(ticketId);
    if (launchedForTheTicket && record.fields.kind === 'build') newestReviewEnding = null;
    if (launchedForTheTicket && record.fields.kind === 'review') reviewJobIds.add(record.jobId);
    if (record.kind === 'job-ended' && reviewJobIds.has(record.jobId)) newestReviewEnding = record;
  }
  if (newestReviewEnding?.fields.outcome !== 'does-not-hold' || newestReviewEnding.fields.cause !== REVIEWED_WITHOUT_THE_CODE_CAUSE) return null;
  const newestRecord = logRecords.findLast((record) => record.kind === 'review-recorded' && record.ticketId === ticketId);
  const recorded = newestRecord?.kind === 'review-recorded' ? newestRecord.fields : null;
  const claimsToFix = (recorded?.claims ?? []).filter((claim) => CLAIM_RESULTS_TO_FIX.includes(claim.result));
  return {
    round:           recorded?.round ?? job.attempt,
    itemsNotHolding: claimsToFix.map((claim) => claim.item),
    findings:        recorded?.findings ?? [],
    resume:          Playbook.handoffCycleResumesOf(job, logRecords),
    resumesAllowed:  LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING,
  };
}

/** The commit a reviewer without the code is told, its worktree's HEAD, which it never gets; absent for every other job. */
function reviewWithoutTheCodeOf(board: Board, request: LaunchFactsSource, job: Readonly<Job>): { reviewWithoutTheCode?: ReviewWithoutTheCodeFacts } {
  if (!JobAgentStepUtil.reviewIsWithoutTheCode(board.ticketPipelineViewOfJob(job), job)) return {};
  const worktree = WorktreeJobs.worktreeOf(request.workspace, job);
  return { reviewWithoutTheCode: { headCommit: GitProcess.resolvedCommitOf(worktree, 'HEAD', GitWorktrees.ceilingOf(worktree)) ?? '' } };
}

/** What a builder whose session is carried on is told of why it is back: bringing its branch up to the target before its review failed. */
function targetCatchUpOf(board: Board, trackerDirectory: string, job: Readonly<Job>): TargetCatchUpFacts | null | StoredFileUnreadable {
  if (job.kind !== 'build' || JobResumption.sessionOwnerJobIdOf(board.logRecordsSoFar(), job) === job.id) return null;
  const handover = TargetCatchUps.targetCatchUpHandoverOf(trackerDirectory, board.logRecordsSoFar(), job.ticketIds[0] ?? '');
  if (StoredFileUnreadable.isUnreadableFile(handover)) return handover;
  return {
    handover,
    resume:         Playbook.handoffCycleResumesOf(job, board.logRecordsSoFar()),
    resumesAllowed: LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING,
  };
}

/** The hook points whose blocking no returns the work to the builder or reviewer the Playbook launches next. */
const HOOK_POINTS_RETURNING_THE_CODE: readonly HookPointName[] = ['after-the-build', 'after-the-review', 'after-approve-the-code'];

const CODE_WORK_JOB_KINDS: readonly string[] = ['build', 'review'];

/**
 * The return a builder's or reviewer's launch answers: a blocking no that gave the code back since the ticket's last builder or reviewer
 * launched, with that hook's newest findings; `null` when none lies between them, since the first launched after a return answers it.
 */
function returnedWorkOf(board: Board, job: Readonly<Job>): ReturnedWorkFacts | null {
  const [ticketId] = job.ticketIds;
  if (!CODE_WORK_JOB_KINDS.includes(job.kind) || ticketId === undefined) return null;
  const hookIdOfRun = new Map<string, string>();
  const findingsOfHook = new Map<string, readonly string[]>();
  let returned: { hookId: string; hookPoint: HookPointName } | null = null;
  for (const record of board.logRecordsSoFar()) {
    if (record.kind === 'job-launched' && record.jobId === job.id) break;
    if (record.kind === 'job-launched' && record.fields.ticketIds[0] === ticketId) {
      if (CODE_WORK_JOB_KINDS.includes(record.fields.kind)) returned = null;
      if (record.fields.hookId !== undefined) hookIdOfRun.set(record.jobId, record.fields.hookId);
    }
    const hookId = record.kind === 'job-ended' ? hookIdOfRun.get(record.jobId) : undefined;
    if (record.kind === 'job-ended' && hookId !== undefined && record.fields.outcome === 'said-no') findingsOfHook.set(hookId, record.fields.findings ?? []);
    const returnsTheCode = record.kind === 'hook-point-left' && HOOK_POINTS_RETURNING_THE_CODE.includes(record.fields.hookPoint);
    if (returnsTheCode && record.ticketId === ticketId && record.fields.how === 'returned' && record.fields.hookId !== undefined) {
      returned = { hookId: record.fields.hookId, hookPoint: record.fields.hookPoint };
    }
  }
  if (returned === null) return null;
  const definition = board.appliedPipeline()?.definition;
  const hook = definition === undefined ? null : PipelineDefinitionUtil.placedHookOf(definition, returned.hookId as HookId)?.hook ?? null;
  return { hookName: hook?.name ?? returned.hookId, hookPoint: returned.hookPoint, findings: findingsOfHook.get(returned.hookId) ?? [] };
}

type LiveJob = { kind: string; ticketIds: readonly string[] };

function sameTicketsAs(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((ticketId) => second.includes(ticketId));
}

/**
 * User's answers to the questions a job of the same kind on the job's tickets asked and ended before its answer came, since the launch
 * of that kind before the job's own. The asking job is the one live job on exactly the question's tickets; a question of any other job
 * kind, or one whose asker is not known, reaches nobody.
 */
function outlivedAnswersOf(logRecords: readonly LogRecord[], job: Readonly<Job>): DecisionAnswer[] {
  if (job.kind !== 'build' && job.kind !== 'review') return [];
  const onTheTickets = (ticketIds: readonly string[]): boolean => ticketIds.some((ticketId) => job.ticketIds.includes(ticketId));
  const liveJobs = new Map<string, LiveJob>();
  const askingJobIdOfQuestion = new Map<string, string>();
  const askingJobKinds = new Map<string, string>();
  let answers: DecisionAnswer[] = [];
  const noteAsker = (questionId: string, ticketIds: readonly string[]): void => {
    if (!onTheTickets(ticketIds)) return;
    const askers = [...liveJobs].filter(([, liveJob]) => sameTicketsAs(liveJob.ticketIds, ticketIds));
    const [onlyAsker] = askers;
    if (askers.length === 1 && onlyAsker !== undefined) askingJobIdOfQuestion.set(questionId, onlyAsker[0]);
  };
  for (const record of logRecords) {
    if (record.kind === 'job-launched' && record.jobId === job.id) break;
    if (record.kind === 'job-launched') {
      liveJobs.set(record.jobId, { kind: record.fields.kind, ticketIds: record.fields.ticketIds });
      askingJobKinds.set(record.jobId, record.fields.kind);
      if (record.fields.kind === job.kind && onTheTickets(record.fields.ticketIds)) answers = [];
    }
    if (record.kind === 'job-ended') liveJobs.delete(record.jobId);
    if (record.kind === 'decision-opened' && record.fields.kind === 'agent-question') noteAsker(record.decisionId, record.fields.ticketIds);
    if (record.kind === 'incident-opened') noteAsker(record.incidentId, record.fields.ticketIds);
    const answered = record.kind === 'decision-answered' ? { questionId: record.decisionId, answer: record.fields.answer }
      : record.kind === 'incident-answered' ? { questionId: record.incidentId, answer: record.fields.answer } : null;
    const askingJobId = answered === null ? undefined : askingJobIdOfQuestion.get(answered.questionId);
    if (answered === null || askingJobId === undefined) continue;
    if (!liveJobs.has(askingJobId) && askingJobKinds.get(askingJobId) === job.kind) answers.push(answered.answer);
  }
  return answers;
}

type LaunchFactsSource = Pick<DrivePassRequest, 'workspace' | 'platformPorts' | 'branchNames' | 'mainLine' | 'agentAdapter' | 'boardChildren'>;

/** The conflict a track-merge ticket's build left its builder to resolve; `null` for every other job and a line merge that went clean. */
function lineMergeConflictOf(board: Board, request: LaunchFactsSource, job: Readonly<Job>): LineMergeConflictFacts | null | StoredFileUnreadable {
  const [ticketId] = job.ticketIds;
  if (job.kind !== 'build' || ticketId === undefined) return null;
  const line = board.ticketLineOf(ticketId);
  if (line.kind !== 'track' || line.merge === undefined) return null;
  const step = LineMerge.lineMergeOf(request, job);
  if (StoredFileUnreadable.isUnreadableFile(step)) return step;
  if (step.verdict !== 'conflicted') return null;
  return {
    mainLine: request.mainLine, mainTip: step.mainTip, trackBranch: request.branchNames.trackBranchOf(line.epicKey), conflictedFiles: step.conflictedFiles
  };
}

function bringUpFactsOf(board: Board, request: LaunchFactsSource, job: Readonly<Job>, place: SessionPlace): BringUpFacts {
  return {
    mainLineCommit: BringUps.mainLineTipToMergeOf(board.logRecordsSoFar(), job, request.mainLine),
    branch:         request.branchNames.ticketBranchOf(job.ticketIds[0] ?? ''),
    worktree:       place.checkout,
  };
}

/** What a job's launch text is filled from, read off the board and the tracker's job folders; a job file it reads that cannot be read stops the launch. */
function launchFactsOf(
  board: Board,
  request: LaunchFactsSource,
  job: Readonly<Job>,
  launch: { instructions: string; constitution?: string | null; airlock: AirlockFacts | null; place: SessionPlace; runContext?: RunContextFacts },
): JobLaunchFacts | StoredFileUnreadable {
  const { trackerDirectory } = request.workspace;
  const { instructions, airlock, place } = launch;
  const constitution = launch.constitution ?? null;
  const pipelineAgentLaunch = { lineGrammar: request.platformPorts.shellLine.lineGrammar, rootDirectory: request.workspace.rootDirectory, agentAdapter: request.agentAdapter };
  const targetCatchUp = targetCatchUpOf(board, trackerDirectory, job);
  if (StoredFileUnreadable.isUnreadableFile(targetCatchUp)) return targetCatchUp;
  const outlivedAnswers = outlivedAnswersOf(board.logRecordsSoFar(), job);
  const redHandoff = JobResumption.redHandoffTakenOverOf(trackerDirectory, board.logRecordsSoFar(), job);
  if (StoredFileUnreadable.isUnreadableFile(redHandoff)) return redHandoff;
  const lineMergeConflict = lineMergeConflictOf(board, request, job);
  if (StoredFileUnreadable.isUnreadableFile(lineMergeConflict)) return lineMergeConflict;
  const fixesAMerge = lineMergeConflict !== null || targetCatchUp?.handover?.kind === 'conflict' || redHandoff?.kind === 'merge-conflict';
  return {
    instructions,
    constitution,
    confinement: SessionConfinement.launchConfinementOf(request.agentAdapter.capabilities, request.platformPorts.gateConfinement),
    airlock,
    tickets:     board.tickets()
      .filter((ticket) => job.ticketIds.includes(ticket.frontmatter.id))
      .map((ticket) => {
        const documents = JobTicketDocuments.ticketDocumentReadingsOf(board, job, ticket.frontmatter.id);
        return {
          id:     ticket.frontmatter.id,
          title:  ticket.frontmatter.title,
          body:   board.ticketTextOf(ticket.frontmatter.id),
          branch: request.branchNames.ticketBranchOf(ticket.frontmatter.id),
          ...(documents.length === 0 ? {} : { documents }),
        };
      }),
    nextGateStep:           JobResumption.nextGateStepFromStartOf(JobNextGateSteps.nextGateStepOfJob(board, job, fixesAMerge), place),
    ...place.projectFolderFromStart === '' ? {} : { projectFolder: place.projectFolderFromStart },
    mergeApprovalIsOn:      board.mergeApprovalAppliesTo(job.target ?? request.mainLine, request.mainLine),
    earlierSessionReplaced: JobResumption.earlierSessionWasReplaced(board.logRecordsSoFar(), job),
    redHandoff,
    reviewFindings:         reviewFindingsOf(board, job),
    targetCatchUp,
    returnedReview:         returnedReviewOf(board.logRecordsSoFar(), job),
    ...reviewWithoutTheCodeOf(board, request, job),
    returnedWork:           returnedWorkOf(board, job),
    ...(BringUps.isBringUp(job) ? { bringUp: bringUpFactsOf(board, request, job, place) } : {}),
    ...(outlivedAnswers.length === 0 ? {} : { outlivedAnswers }),
    ...(lineMergeConflict === null ? {} : { lineMergeConflict }),
    intake:                 IntakeSessions.intakeFactsOf(board, job, request.agentAdapter),
    assistant:              AssistantBoot.assistantFactsOf(board, job),
    pipelineAgent:          PipelineAgentSessions.pipelineAgentFactsOf(board, job, pipelineAgentLaunch),
    documentAgent:          DocumentAgentSessions.documentAgentFactsOf(board, job),
    ...handOverFactsOf(board, request, job, redHandoff),
    ...(launch.runContext === undefined || RunContextFiles.runContextIsEmpty(launch.runContext) ? {} : { runContext: launch.runContext }),
  };
}

/**
 * The job whose session this job carries on: the newest of its kind and ticket that ended before it launched, as the session's owner is
 * read, or the stale-green session it resumes; `null` for a job that starts a session of its own.
 */
function sessionPredecessorJobIdOf(logRecords: readonly LogRecord[], job: Readonly<Job>, staleGreenSessionOwnerJobId: string | null = null): string | null {
  if (staleGreenSessionOwnerJobId === null && JobResumption.sessionOwnerJobIdOf(logRecords, job) === job.id) return null;
  const jobsOfItsKind = new Set<string>();
  let newestEndedJobId: string | null = null;
  for (const record of logRecords) {
    if (record.kind === 'job-launched' && record.jobId === job.id) return newestEndedJobId;
    if (record.kind === 'job-launched' && record.fields.kind === job.kind && record.fields.ticketIds.some((ticketId) => job.ticketIds.includes(ticketId))) {
      jobsOfItsKind.add(record.jobId);
    }
    if (record.kind === 'job-ended' && jobsOfItsKind.has(record.jobId)) newestEndedJobId = record.jobId;
  }
  return newestEndedJobId;
}

/** The stale-green session a fresh job resumes, read as its launch reads it; `null` when it resumes none or the answer cannot be read. */
function staleGreenSessionOwnerAtLaunchOf(
  request: LaunchFactsSource, logRecords: readonly LogRecord[], job: Readonly<Job>, redHandoff: RedHandoffFacts | null
): string | null {
  if (redHandoff === null) return null;
  const answer = JobResumption.staleGreenSessionOwnerOf(request.boardChildren, request.workspace.trackerDirectory, logRecords, job, request.agentAdapter);
  return answer.verdict === 'answered' ? answer.sessionOwnerJobId : null;
}

/**
 * The folder is made here, at launch, so the first message names a folder that is there. A resumed session gets the files of the folder it
 * worked in, so a hand-over from its new folder withdraws nothing it delivered before; only the first instance copies, before any session
 * of this job could write its folder.
 */
function handOverFactsOf(board: Board, request: LaunchFactsSource, job: Readonly<Job>, redHandoff: RedHandoffFacts | null): { handOver?: HandOverFacts } {
  const rowId    = ExpectedArtifactsUtil.deliveringRowOfRole(job.role);
  const ticketId = job.ticketIds[0];
  if (rowId === null || ticketId === undefined) return {};
  const { rootDirectory } = request.workspace;
  const artifactFolder = JobArtifactFolder.makeArtifactFolder(HatchInbox.hatchDirectoryOf(rootDirectory, job.id));
  if (!JobResumption.isResumedInstance(job)) {
    const logRecords = board.logRecordsSoFar();
    const predecessorJobId = sessionPredecessorJobIdOf(logRecords, job, staleGreenSessionOwnerAtLaunchOf(request, logRecords, job, redHandoff));
    if (predecessorJobId !== null) {
      JobArtifactFolder.carryOverFiles(JobArtifactFolder.artifactFolderOf(HatchInbox.hatchDirectoryOf(rootDirectory, predecessorJobId)), artifactFolder);
    }
  }
  return { handOver: { artifactFolder, delivers: ArtifactStepUtil.deliversOfRow(board.ticketPipelineViewOf(ticketId), rowId) } };
}

export const LaunchFacts = Object.freeze({
  airlockAgentPhaseOf,
  airlockFactsOf,
  launchFactsOf,
  outlivedAnswersOf,
  returnedReviewOf,
  returnedWorkOf,
  reviewFindingsOf,
  sessionPredecessorJobIdOf,
});
