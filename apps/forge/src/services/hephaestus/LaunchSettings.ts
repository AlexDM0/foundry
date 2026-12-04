/**
 * The model and effort a session launches on: its pipeline step's settings where the pipeline names them, else its role's default. An Airlock agent
 * carries on the last worker's session, so it takes that worker's recorded pair.
 */

import type { Job, JobRole }                       from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedPipeline, PipelineAgentRole } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { AgentPair }                          from '../../domain/tracker-model/@types/Ticket.ts';
import { AppliedPipelineUtil }                     from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import type { AgentEffort }                        from '../../lib/agent-launch/AgentLaunchRequest.ts';
import {
  DEFAULT_AGENT_PAIR_OF_ROLE,
  EFFECT_READER_EFFORT,
  EFFECT_READER_MODEL,
  WORKER_EFFORT,
  WORKER_MODEL
} from '../../shared/constants/HephaestusLimits.ts';

export interface SessionLaunchSettings {
  model:  string;
  effort: AgentEffort;
}

/** The roles no pipeline role speaks for: the effect reader runs on its own fixed settings, a hook's agent on its hook's. */
type RoleOutsideThePipelineRoles = 'effect-reader' | 'hook-agent';

const PIPELINE_ROLE_OF_JOB_ROLE: Readonly<Record<Exclude<JobRole, RoleOutsideThePipelineRoles>, PipelineAgentRole>> = Object.freeze({
  'builder':              'builder',
  'reviewer':             'reviewer',
  're-reviewer':          'reReviewer',
  'conflict-re-reviewer': 'conflictReReviewer',
  'assistant':            'assistant',
  'product-owner':        'productOwner',
  'pipeline-agent':       'pipelineAgent',
  'spec-agent':           'specAgent',
  'plan-agent':           'planAgent',
});

const WORKER_SETTINGS: SessionLaunchSettings = Object.freeze({ model: WORKER_MODEL, effort: WORKER_EFFORT });

const EFFECT_READER_SETTINGS: SessionLaunchSettings = Object.freeze({ model: EFFECT_READER_MODEL, effort: EFFECT_READER_EFFORT });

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
  return job.role === null || job.role === 'effect-reader' || job.role === 'hook-agent' ? null : PIPELINE_ROLE_OF_JOB_ROLE[job.role];
}

/**
 * Resolved once, at a session's first launch: the caller records the pair and gives every resume of that session the recorded one. An
 * Airlock agent in a builder's or reviewer's place takes `lastWorkerSettings`, the pair that worker recorded, and its own role's pair only when
 * no worker recorded one.
 */
function launchSettingsOf(
  pipeline: Readonly<AppliedPipeline> | null, job: Readonly<Pick<Job, 'kind' | 'role'>>, lastWorkerSettings: SessionLaunchSettings | null
): SessionLaunchSettings {
  if (job.kind === 'merge-agent' && job.role !== 'conflict-re-reviewer' && lastWorkerSettings !== null) return lastWorkerSettings;
  if (job.role === 'effect-reader') return EFFECT_READER_SETTINGS;
  const role = pipelineRoleOf(job);
  if (role === null) return WORKER_SETTINGS;
  const stored   = AppliedPipelineUtil.agentStepOfRole(pipeline, role);
  const fallback = defaultLaunchSettingsOf(role);
  return { model: stored?.model ?? fallback.model, effort: stored?.effort ?? fallback.effort };
}

export const LaunchSettings = Object.freeze({
  defaultLaunchSettingsOf,
  defaultAgentPairOf,
  launchSettingsOf,
  pipelineRoleOf,
});
