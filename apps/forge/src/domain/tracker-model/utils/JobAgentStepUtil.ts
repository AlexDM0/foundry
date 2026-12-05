/**
 * The agent step a job's session runs as, and what that step gives the session in the pipeline its ticket runs on: its model and effort, its
 * bound in turns, its Context and whether it reads the code.
 */
import type { Job, JobRole }                           from '../@types/Job.ts';
import type { AgentStep }                              from '../@types/Pipeline.ts';
import type { AgentStepKey }                           from '../constants/PipelineDefaults.ts';
import { ArtifactStepUtil, type TicketPipelinePhases } from './ArtifactStepUtil.ts';

/** A conflict re-review is Re-review's agent; the editing agent of a hook's file, a hook's agent and the fixed agents are no step's. */
const AGENT_STEP_OF_JOB_ROLE: Readonly<Partial<Record<JobRole, AgentStepKey>>> = Object.freeze({
  'builder':              'builder',
  'reviewer':             'reviewer',
  're-reviewer':          're-review',
  'conflict-re-reviewer': 're-review',
  'spec-agent':           'spec',
  'plan-agent':           'plan',
  'ticket-writer':        'ticket',
});

function agentStepKeyOfRole(role: JobRole | null): AgentStepKey | null {
  return role === null ? null : AGENT_STEP_OF_JOB_ROLE[role] ?? null;
}

function agentStepOf(phases: Readonly<TicketPipelinePhases>, stepKey: AgentStepKey): Readonly<AgentStep> {
  switch (stepKey) {
    case 'spec':      return phases.ticketPhase.spec;
    case 'plan':      return phases.ticketPhase.plan;
    case 'ticket':    return phases.ticketPhase.ticket;
    case 'builder':   return phases.buildPhase.builder;
    case 'reviewer':  return phases.reviewPhase.reviewer;
    case 're-review': return phases.reviewPhase.reReview;
  }
}

/** The builder's and the reviewers' bound over the session; Spec's, Ticket's and Plan's over the turns before their first delivery only. */
function boundTurnsOf(phases: Readonly<TicketPipelinePhases>, stepKey: AgentStepKey): number {
  switch (stepKey) {
    case 'spec':      return phases.ticketPhase.spec.turnsUntilFirstDelivery;
    case 'plan':      return phases.ticketPhase.plan.turnsUntilFirstDelivery;
    case 'ticket':    return phases.ticketPhase.ticket.turnsUntilFirstDelivery;
    case 'builder':   return phases.buildPhase.builder.boundTurns;
    case 'reviewer':  return phases.reviewPhase.reviewer.boundTurns;
    case 're-review': return phases.reviewPhase.reReview.boundTurns;
  }
}

/** Only a reviewer's step may leave the code out; every other agent step that works on the code has it. */
function readsTheCode(phases: Readonly<TicketPipelinePhases>, stepKey: AgentStepKey): boolean {
  if (stepKey === 'reviewer') return phases.reviewPhase.reviewer.readsTheCode;
  if (stepKey === 're-review') return phases.reviewPhase.reReview.readsTheCode;
  return true;
}

/** A review job whose step, the reviewer's or Re-review's, has "A snapshot of the code" off; every other job's agent has the code. */
function reviewIsWithoutTheCode(phases: Readonly<TicketPipelinePhases> | null, job: Readonly<Pick<Job, 'kind' | 'role'>>): boolean {
  if (phases === null || job.kind !== 'review') return false;
  return !readsTheCode(phases, agentStepKeyOfRole(job.role) ?? 'reviewer');
}

function readsTheConstitution(phases: Readonly<TicketPipelinePhases>, stepKey: AgentStepKey): boolean {
  return ArtifactStepUtil.rowReadsTheConstitution(phases, stepKey);
}

/** The ticket's files the step's Context names that a row before it delivers on the ticket's route, or that no route leaves dormant. */
function contextFileNamesOf(phases: Readonly<TicketPipelinePhases>, stepKey: AgentStepKey): string[] {
  return ArtifactStepUtil.namesReadByRowOf(phases, stepKey);
}

export const JobAgentStepUtil = Object.freeze({
  agentStepKeyOfRole,
  agentStepOf,
  boundTurnsOf,
  contextFileNamesOf,
  readsTheCode,
  readsTheConstitution,
  reviewIsWithoutTheCode,
});
