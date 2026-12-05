/**
 * The model and effort a session launches on: its step's in the pipeline its ticket runs on, else its role's default. An Airlock agent carries
 * on the last worker's session, so it takes that worker's recorded pair.
 */

import type { Job, JobRole }                                       from '../../domain/tracker-model/@types/Job.ts';
import type { PipelineAgentRole }                                  from '../../domain/tracker-model/@types/Pipeline.ts';
import type { AgentPair }                                          from '../../domain/tracker-model/@types/Ticket.ts';
import { DEFAULT_AGENT_PAIR_OF_STEP }                              from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import type { TicketPipelinePhases }                               from '../../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { JobAgentStepUtil }                                        from '../../domain/tracker-model/utils/JobAgentStepUtil.ts';
import type { AgentEffort }                                        from '../../lib/agent-launch/AgentLaunchRequest.ts';
import { DEFAULT_AGENT_PAIR_OF_ROLE, WORKER_EFFORT, WORKER_MODEL } from '../../shared/constants/HephaestusLimits.ts';

export interface SessionLaunchSettings {
  model:  string;
  effort: AgentEffort;
}

/**
 * A hook's agent runs on its hook's settings, which no pipeline role speaks for. The editing agent of a hook's file is no step's: it runs on
 * the Spec agent's default pair, which no board changes.
 */
const PIPELINE_ROLE_OF_JOB_ROLE: Readonly<Record<Exclude<JobRole, 'hook-agent'>, PipelineAgentRole>> = Object.freeze({
  'builder':              'builder',
  'reviewer':             'reviewer',
  're-reviewer':          'reReviewer',
  'conflict-re-reviewer': 'conflictReReviewer',
  'assistant':            'assistant',
  'product-owner':        'productOwner',
  'pipeline-agent':       'pipelineAgent',
  'spec-agent':           'specAgent',
  'plan-agent':           'planAgent',
  'ticket-writer':        'specAgent',
  'editing-agent':        'specAgent',
});

const WORKER_SETTINGS: SessionLaunchSettings = Object.freeze({ model: WORKER_MODEL, effort: WORKER_EFFORT });

/** What a role launches on where the pipeline names no model or effort. */
function defaultLaunchSettingsOf(role: PipelineAgentRole): SessionLaunchSettings {
  return DEFAULT_AGENT_PAIR_OF_ROLE[role];
}

/** A role's default in the facts' vocabulary, which the flow shows on a step whose pipeline names no model or effort. */
function defaultAgentPairOf(role: PipelineAgentRole): AgentPair {
  return DEFAULT_AGENT_PAIR_OF_ROLE[role];
}

/** The pipeline step whose settings and instructions the job's sessions read; `null` for a merge or refresh job, which runs no agent. */
function pipelineRoleOf(job: Readonly<Pick<Job, 'role'>>): PipelineAgentRole | null {
  return job.role === null || job.role === 'hook-agent' ? null : PIPELINE_ROLE_OF_JOB_ROLE[job.role];
}

/**
 * Resolved once, at a session's first launch: the caller records the pair and gives every resume of that session the recorded one. A step's
 * agent launches on its step in the pipeline its ticket runs on; the product owner, the pipeline agent, the Assistant and the editing agent
 * of a hook's file, which no board setting names, on forge's own pair. An Airlock agent in a builder's or reviewer's place takes
 * `lastWorkerSettings`, the pair that worker recorded, and its own step's pair only when no worker recorded one.
 */
function launchSettingsOf(
  phases: Readonly<TicketPipelinePhases> | null, job: Readonly<Pick<Job, 'kind' | 'role'>>, lastWorkerSettings: SessionLaunchSettings | null
): SessionLaunchSettings {
  if (job.kind === 'merge-agent' && job.role !== 'conflict-re-reviewer' && lastWorkerSettings !== null) return lastWorkerSettings;
  const role = pipelineRoleOf(job);
  if (role === null) return WORKER_SETTINGS;
  const stepKey = JobAgentStepUtil.agentStepKeyOfRole(job.role);
  if (stepKey === null) return defaultLaunchSettingsOf(role);
  const { model, effort } = phases === null ? DEFAULT_AGENT_PAIR_OF_STEP[stepKey] : JobAgentStepUtil.agentStepOf(phases, stepKey);
  return { model, effort };
}

export const LaunchSettings = Object.freeze({
  defaultLaunchSettingsOf,
  defaultAgentPairOf,
  launchSettingsOf,
  pipelineRoleOf,
});
