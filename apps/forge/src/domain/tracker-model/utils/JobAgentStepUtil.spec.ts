/**
 * The agent step a job runs as, and what that step gives it. What matters: a conflict re-reviewer is Re-review's agent and the editing agent
 * of a hook's file no step's; Spec, Ticket and Plan are bound by their turns until the first delivery; only a reviewer's step can leave the
 * code out; and only a review job of such a step reviews without the code.
 */
import { describe, expect, test } from 'bun:test';

import { ticketPipelineViewFixture } from '../../../testing/BoardFixtures.ts';
import type { Job, JobRole }         from '../@types/Job.ts';
import type { AgentStepKey }         from '../constants/PipelineDefaults.ts';
import type { TicketPipelineView }   from './ArtifactStepUtil.ts';
import { JobAgentStepUtil }          from './JobAgentStepUtil.ts';
import { PipelineDefinitionUtil }    from './PipelineDefinitionUtil.ts';

/** A view whose steps each hold a bound no other step shares, the reviewer's and Re-review's with the code as given. */
function viewWith(reviewerReadsTheCode: boolean, reReviewReadsTheCode: boolean): TicketPipelineView {
  const view = ticketPipelineViewFixture(PipelineDefinitionUtil.defaultDefinitionOf());
  view.ticketPhase.spec.turnsUntilFirstDelivery = 11;
  view.ticketPhase.ticket.turnsUntilFirstDelivery = 12;
  view.ticketPhase.plan.turnsUntilFirstDelivery = 13;
  view.buildPhase.builder.boundTurns = 120;
  view.reviewPhase.reviewer.boundTurns = 60;
  view.reviewPhase.reReview.boundTurns = 30;
  view.reviewPhase.reviewer.readsTheCode = reviewerReadsTheCode;
  view.reviewPhase.reReview.readsTheCode = reReviewReadsTheCode;
  return view;
}

describe('the step of a job\'s role', () => {
  test.each<[JobRole | null, AgentStepKey | null]>([
    ['builder', 'builder'],
    ['reviewer', 'reviewer'],
    ['re-reviewer', 're-review'],
    ['conflict-re-reviewer', 're-review'],
    ['spec-agent', 'spec'],
    ['plan-agent', 'plan'],
    ['ticket-writer', 'ticket'],
    ['editing-agent', null],
    ['hook-agent', null],
    ['assistant', null],
    [null, null],
  ])('of %p is %p', (role, stepKey) => {
    expect(JobAgentStepUtil.agentStepKeyOfRole(role)).toBe(stepKey);
  });
});

describe('the bound of a step', () => {
  test.each<[AgentStepKey, number]>([
    ['spec', 11], ['ticket', 12], ['plan', 13], ['builder', 120], ['reviewer', 60], ['re-review', 30],
  ])('of %s is its own, %d turns', (stepKey, boundTurns) => {
    expect(JobAgentStepUtil.boundTurnsOf(viewWith(true, true), stepKey)).toBe(boundTurns);
  });
});

describe('a review without the code', () => {
  function jobOf(kind: Job['kind'], role: JobRole | null): Readonly<Pick<Job, 'kind' | 'role'>> {
    return { kind, role };
  }

  test('is a review job whose own step has "A snapshot of the code" off', () => {
    expect(JobAgentStepUtil.reviewIsWithoutTheCode(viewWith(false, true), jobOf('review', 'reviewer'))).toBe(true);
    expect(JobAgentStepUtil.reviewIsWithoutTheCode(viewWith(false, true), jobOf('review', 're-reviewer'))).toBe(false);
    expect(JobAgentStepUtil.reviewIsWithoutTheCode(viewWith(true, false), jobOf('review', 're-reviewer'))).toBe(true);
  });

  test('is never a job of another kind, whatever its role, nor a job of no pipeline', () => {
    expect(JobAgentStepUtil.reviewIsWithoutTheCode(viewWith(false, false), jobOf('merge-agent', 'reviewer'))).toBe(false);
    expect(JobAgentStepUtil.reviewIsWithoutTheCode(viewWith(false, false), jobOf('merge-agent', 'conflict-re-reviewer'))).toBe(false);
    expect(JobAgentStepUtil.reviewIsWithoutTheCode(null, jobOf('review', 'reviewer'))).toBe(false);
  });

  test('leaves every step but a reviewer\'s with the code', () => {
    const steps: readonly AgentStepKey[] = ['spec', 'ticket', 'plan', 'builder', 'reviewer', 're-review'];
    expect(steps.map((stepKey) => JobAgentStepUtil.readsTheCode(viewWith(false, false), stepKey))).toEqual([true, true, true, true, false, false]);
  });
});
