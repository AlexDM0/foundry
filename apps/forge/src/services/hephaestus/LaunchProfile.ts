import { join } from 'node:path';

import type { Job }                                      from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                                    from '../../domain/tracker-model/Board.ts';
import { JobAgentStepUtil }                              from '../../domain/tracker-model/utils/JobAgentStepUtil.ts';
import type { WorkerProfile }                            from '../../lib/agent-launch/WorkerProfile.ts';
import { WorktreesFolder }                               from '../../shared/WorktreesFolder.ts';
import { projectLocationOf }                             from '../tracker/ProjectLocation.ts';
import { type JobLaunchContext }                         from './@types/JobLaunchContext.ts';
import { AgentHookSessions, type HookAgentProfileFacts } from './AgentHookSessions.ts';
import { DocumentAgentSessions }                         from './DocumentAgentSessions.ts';
import { GpgDirectories }                                from './GpgDirectories.ts';
import { IntakeSessions }                                from './IntakeSessions.ts';
import { JobSandbox }                                    from './JobSandbox.ts';
import { PipelineAgentSessions }                         from './PipelineAgentSessions.ts';
import type { SessionPlace }                             from './SessionPlace.ts';
import { TicketGatePipelines }                           from './TicketGatePipelines.ts';
import { WorkerProfiles }                                from './WorkerProfiles.ts';
import { WorktreeJobs }                                  from './WorktreeJobs.ts';

const ROLES_THAT_MAY_ASK: ReadonlySet<string> = new Set(['builder', 'reviewer', 're-reviewer', 'conflict-re-reviewer', 'product-owner']);

function profileOf(context: JobLaunchContext, job: Readonly<Job>, place: SessionPlace, hatchDirectory: string): WorkerProfile {
  const {
    workspace, monitorFolder, agentAdapter, homeDirectory
  } = context;
  const location = projectLocationOf(workspace.rootDirectory);
  const nestedCheckoutFacts = { repositoryRoot: location.repositoryRoot, worktree: place.checkout, projectPrefix: location.projectPrefix };
  const sessionDenyFacts = {
    dataFolder:       workspace.trackerDirectory,
    monitorFolder,
    credentialPaths:  agentAdapter.credentialPathsOf(homeDirectory),
    gpgHomeDirectory: GpgDirectories.homeDirectoryOf(GpgDirectories.read(homeDirectory), homeDirectory),
    sandboxDenyShape: agentAdapter.sandboxDenyShape,
  };
  return {
    writableRoots:          [place.checkout],
    deniedWritableRoots:    [workspace.trackerDirectory],
    deniedReadableRoots:    WorkerProfiles.sessionDeniedReadableRootsOf(sessionDenyFacts),
    shellNetworkDomains:    [],
    webNetworkDomains:      'none',
    extraWritableDirectory: hatchDirectory,
    allowedCommandPrefixes: [],
    deniedCommandPrefixes:  [],
    askUser:                job.role !== null && ROLES_THAT_MAY_ASK.has(job.role),
    skills:                 false,
    subagents:              [],
    attribution:            'none',
    instructionsRoot:       location.repositoryRoot,
    ...place.holdsRepository ? WorkerProfiles.nestedCheckoutProfileOf(nestedCheckoutFacts) : {},
    gitHooksDirectory:      join(location.repositoryRoot, '.githooks'),
    commitSigning:          { kind: 'unsigned' },
    networkDomainGuard:     null,
  };
}

/**
 * A hook's agent that may change the code works in the ticket's worktree as a reviewer fixing its own findings does: the per-job worker
 * profile, with the network of its ticket's version's gates so it can run them, and no question to User, since its ticket waits at a hook point.
 */
function hookAgentInWorktreeProfileOf(jobLaunchContext: JobLaunchContext, board: Board, job: Readonly<Job>): WorkerProfile {
  const ticket = board.tickets().find((candidate) => candidate.frontmatter.id === job.ticketIds[0]);
  const pipeline = TicketGatePipelines.pipelineOfJobOnBoard(board, job);
  const toolchain = WorkerProfiles.workerToolchainOf(pipeline, ticket?.frontmatter.network ?? [], jobLaunchContext.platformPorts.shellLine);
  const profile = WorkerProfiles.profileOf('reviewer', JobSandbox.sandboxFactsFor(jobLaunchContext, job), toolchain);
  return { ...profile, askUser: false, skills: false };
}

/**
 * A reviewer whose step gives it no snapshot of the code is confined as a hook's agent that gets none: it writes only its Hatch folder and
 * neither reads nor writes the ticket's worktree, so it can make no fix; unlike a hook's agent it may still ask User.
 */
function reviewerWithoutTheCodeProfileOf(sessionProfile: WorkerProfile, facts: HookAgentProfileFacts): WorkerProfile {
  return { ...AgentHookSessions.hookAgentProfileOf(sessionProfile, facts), askUser: true };
}

/**
 * A builder or reviewer runs confined by the per-job confinement profile, in the Airlock's worktree too when it is resumed there;
 * a product owner, a pipeline agent, a document agent, a hook's agent and an effect reader get their own profile, and every other role the
 * session profile. A hook's agent in the ticket's worktree gets a worker's; a reviewer without the code none of the worktree.
 */
function launchProfileOf(jobLaunchContext: JobLaunchContext, board: Board, job: Readonly<Job>, place: SessionPlace, hatchDirectory: string): WorkerProfile {
  if (IntakeSessions.isIntakeJob(job)) return IntakeSessions.productOwnerProfileOf(profileOf(jobLaunchContext, job, place, hatchDirectory));
  if (PipelineAgentSessions.isPipelineAgentJob(job)) {
    return PipelineAgentSessions.pipelineAgentProfileOf(profileOf(jobLaunchContext, job, place, hatchDirectory), hatchDirectory);
  }
  if (DocumentAgentSessions.isDocumentAgentJob(job)) {
    return DocumentAgentSessions.documentAgentProfileOf(profileOf(jobLaunchContext, job, place, hatchDirectory), hatchDirectory);
  }
  if (AgentHookSessions.isAgentHookJob(job) && place.holdsRepository) return hookAgentInWorktreeProfileOf(jobLaunchContext, board, job);
  if (AgentHookSessions.isAgentHookJob(job)) {
    const { workspace } = jobLaunchContext;
    return AgentHookSessions.hookAgentProfileOf(profileOf(jobLaunchContext, job, place, hatchDirectory), {
      hatchDirectory,
      repositoryRoot: projectLocationOf(workspace.rootDirectory).repositoryRoot,
      sessionFolder:  place.workingDirectory,
      ticketWorktree: WorktreesFolder.ticketWorktreeOf(workspace.rootDirectory, job.ticketIds[0] ?? ''),
    });
  }
  if (JobAgentStepUtil.reviewIsWithoutTheCode(board.ticketPipelineViewOfJob(job), job)) {
    const { workspace } = jobLaunchContext;
    return reviewerWithoutTheCodeProfileOf(profileOf(jobLaunchContext, job, place, hatchDirectory), {
      hatchDirectory,
      repositoryRoot: projectLocationOf(workspace.rootDirectory).repositoryRoot,
      sessionFolder:  place.workingDirectory,
      ticketWorktree: WorktreesFolder.ticketWorktreeOf(workspace.rootDirectory, job.ticketIds[0] ?? ''),
    });
  }
  const isAirlockAgent = job.kind === 'merge-agent';
  if (!isAirlockAgent && !WorktreeJobs.isWorktreeJob(job)) return profileOf(jobLaunchContext, job, place, hatchDirectory);
  const ticket = board.tickets().find((candidate) => candidate.frontmatter.id === job.ticketIds[0]);
  const pipeline = TicketGatePipelines.pipelineOfJobOnBoard(board, job);
  const toolchain = WorkerProfiles.workerToolchainOf(pipeline, ticket?.frontmatter.network ?? [], jobLaunchContext.platformPorts.shellLine);
  const sandboxFacts = JobSandbox.sandboxFactsFor(jobLaunchContext, job, isAirlockAgent ? place.checkout : undefined);
  const profile = WorkerProfiles.profileOf(WorkerProfiles.workerRoleOf(job.role), sandboxFacts, toolchain);
  // In the Airlock the agent cannot ask User: the slot stays held while it works. A bring-up reports as an Airlock agent and asks no one.
  return isAirlockAgent || job.kind === 'bring-up' ? { ...profile, askUser: false } : profile;
}

export const LaunchProfile = Object.freeze({ launchProfileOf });
