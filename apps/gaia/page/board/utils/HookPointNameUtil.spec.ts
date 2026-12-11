/**
 * The hook points in words: each named for what it follows, "after Approve the code" among them and the first one by the route; the phase
 * a ticket's head names; dormancy by the step or phase a hook point follows; a hook found by its id wherever it sits; and the applied
 * definition they are named by.
 */
import { describe, expect, test } from 'bun:test';

import { STAGING_SMOKE_HOOK }                                                         from '../testing/ExampleHooksFixture.ts';
import { exampleRecordDefinition, pipelineBoardStateOf, REVIEW_OFF_DRAFT_DEFINITION } from '../testing/PipelineFixture.ts';
import { exampleTicketPipelineAt }                                                    from '../testing/TicketPipelineFixture.ts';
import { HOOK_POINTS_IN_RUN_ORDER, HookPointNameUtil }                                from './HookPointNameUtil.ts';

const DEFINITION = exampleRecordDefinition();

const SINGLE_TICKET = exampleRecordDefinition({ ticketPhase: { ...DEFINITION.ticketPhase, route: 'single-ticket' } });

describe('the hook points in words', () => {
  test('are named for what they follow, "after Approve the code" among them, and "after the ticket step" on Single ticket', () => {
    expect(HOOK_POINTS_IN_RUN_ORDER.map((hookPoint) => HookPointNameUtil.hookPointNameOf(hookPoint, DEFINITION))).toEqual([
      'after the spec', 'after the plan', 'after the ticket', 'after the build', 'after the review', 'after Approve the code', 'after the merge',
    ]);
    expect(HookPointNameUtil.hookPointNameOf('after-the-spec-or-ticket-step', SINGLE_TICKET)).toBe('after the ticket step');
    expect(HookPointNameUtil.hookPointNameOf('after-the-spec-or-ticket-step', null)).toBe('after the spec');
  });

  test('name the first one by a ticket\'s own pipeline as by a definition, since only its phases decide', () => {
    const ticketPipeline = exampleTicketPipelineAt('builder');
    const singleTicketPipeline = { ...ticketPipeline, ticketPhase: { ...ticketPipeline.ticketPhase, route: 'single-ticket' as const } };
    expect(HookPointNameUtil.hookPointNameOf('after-the-spec-or-ticket-step', ticketPipeline)).toBe('after the spec');
    expect(HookPointNameUtil.hookPointNameOf('after-the-spec-or-ticket-step', singleTicketPipeline)).toBe('after the ticket step');
  });

  test('each belong to the phase they close, and what runs after the merge to none', () => {
    expect(HOOK_POINTS_IN_RUN_ORDER.map(HookPointNameUtil.phaseNameOf)).toEqual([
      'Ticket phase', 'Ticket phase', 'Ticket phase', 'Build phase', 'Review phase', 'Merge phase', 'After the merge',
    ]);
  });

  test('turn dormant with the step or phase they follow', () => {
    expect(HOOK_POINTS_IN_RUN_ORDER.filter((hookPoint) => HookPointNameUtil.hookPointIsDormant(hookPoint, SINGLE_TICKET))).toEqual(['after-the-plan']);
    expect(HOOK_POINTS_IN_RUN_ORDER.filter((hookPoint) => HookPointNameUtil.hookPointIsDormant(hookPoint, REVIEW_OFF_DRAFT_DEFINITION)))
      .toEqual(['after-the-review', 'after-approve-the-code']);
  });

  test('find a hook by its id wherever it sits, and nothing for an id the definition does not hold', () => {
    expect(HookPointNameUtil.hookOf('hook-3', DEFINITION)).toEqual(STAGING_SMOKE_HOOK);
    expect(HookPointNameUtil.hookOf('hook-99', DEFINITION)).toBeNull();
  });

  test('are named by the applied version\'s definition, and by none while the board cannot read it', () => {
    const applied = HookPointNameUtil.appliedDefinitionOf(pipelineBoardStateOf('view-mode-with-draft'));
    expect(applied?.hookPoints['after-the-plan'].map((hook) => hook.name)).toEqual(['Test criteria']);
    expect(HookPointNameUtil.appliedDefinitionOf(pipelineBoardStateOf('view-mode-unreadable'))).toBeNull();
  });
});
