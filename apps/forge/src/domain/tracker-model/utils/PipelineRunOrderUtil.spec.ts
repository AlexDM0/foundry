/**
 * The run order of each route, which "earlier" reads, and dormancy: a hook point is dormant only by the route, the review phase or the
 * code's approver, never by a step's own switch; a step is dormant off its route, while its switch or its phase is off.
 */
import { describe, expect, test } from 'bun:test';

import type { HookPointName }                            from '../@types/HookPoint.ts';
import type { PipelineDefinition, RunOrderRow, StepKey } from '../@types/Pipeline.ts';
import { PipelineDefinitionUtil }                        from './PipelineDefinitionUtil.ts';
import { PipelineRunOrderUtil }                          from './PipelineRunOrderUtil.ts';

function rowNameOf(row: Readonly<RunOrderRow>): string {
  if (row.kind === 'step') return row.stepKey;
  return row.kind === 'fixed-row' ? row.fixedRowKey : `[${row.hookPoint}]`;
}

const ROWS_AFTER_THE_TICKET_PHASE = [
  '[after-the-ticket]',
  'builder',
  'merge-main-into-the-tree-in-build',
  'builder-fixes-the-merge',
  'build-gates',
  '[after-the-build]',
  'merge-main-into-the-tree-in-review',
  'review-gates',
  'reviewer',
  're-review',
  '[after-the-review]',
  'approve-the-code',
  '[after-approve-the-code]',
  'airlock-merge',
  'done-on-main',
  '[after-the-merge]',
];

function definitionWith(edit: (definition: PipelineDefinition) => void): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  edit(definition);
  return definition;
}

describe('the run order', () => {
  test('on "Spec, then plan" runs the spec, its approval, the plan and its approval, then the rows every route shares', () => {
    expect(PipelineRunOrderUtil.runOrderOf('spec-then-plan').map(rowNameOf)).toEqual([
      'spec',
      '[after-the-spec-or-ticket-step]',
      'approve-the-spec',
      'plan',
      '[after-the-plan]',
      'approve-the-plan-and-test-criteria',
      ...ROWS_AFTER_THE_TICKET_PHASE,
    ]);
  });

  test('on "Single ticket" runs the ticket and its approval, then the rows every route shares', () => {
    expect(PipelineRunOrderUtil.runOrderOf('single-ticket').map(rowNameOf)).toEqual([
      'ticket', '[after-the-spec-or-ticket-step]', 'approve-the-ticket', ...ROWS_AFTER_THE_TICKET_PHASE,
    ]);
  });

  test('puts before Approve the code every row from the route\'s first step to the hook point after the review', () => {
    const earlier = PipelineRunOrderUtil.rowsBefore('single-ticket', { kind: 'step', stepKey: 'approve-the-code' }).map(rowNameOf);
    expect(earlier.at(0)).toBe('ticket');
    expect(earlier.at(-1)).toBe('[after-the-review]');
    expect(earlier).not.toContain('approve-the-code');
  });

  test('puts nothing before the route\'s first step', () => {
    expect(PipelineRunOrderUtil.rowsBefore('spec-then-plan', { kind: 'step', stepKey: 'spec' })).toEqual([]);
  });

  test('puts nothing before a row the route does not have', () => {
    expect(PipelineRunOrderUtil.rowsBefore('single-ticket', { kind: 'step', stepKey: 'plan' })).toEqual([]);
    expect(PipelineRunOrderUtil.rowsBefore('single-ticket', { kind: 'hook-point', hookPoint: 'after-the-plan' })).toEqual([]);
  });
});

describe('a dormant hook point', () => {
  const HOOK_POINTS: readonly HookPointName[] = [
    'after-the-spec-or-ticket-step', 'after-the-plan', 'after-the-ticket', 'after-the-build', 'after-the-review', 'after-approve-the-code', 'after-the-merge',
  ];

  function dormantHookPointsOf(definition: Readonly<PipelineDefinition>): HookPointName[] {
    return HOOK_POINTS.filter((hookPoint) => PipelineRunOrderUtil.hookPointIsDormant(definition, hookPoint));
  }

  test('on the default pipeline is after the plan, after the review and after Approve the code', () => {
    expect(dormantHookPointsOf(PipelineDefinitionUtil.defaultDefinitionOf())).toEqual(['after-the-plan', 'after-the-review', 'after-approve-the-code']);
  });

  test('wakes after the plan on "Spec, then plan", after the review with review on, and after Approve the code when User approves it', () => {
    const everythingOn = definitionWith((definition) => {
      definition.ticketPhase.route = 'spec-then-plan';
      definition.reviewPhase.enabled = true;
      definition.mergePhase.codeApprover = 'you-approve-the-code';
    });
    expect(dormantHookPointsOf(everythingOn)).toEqual([]);
  });

  test('is never made so by a step\'s own switch', () => {
    const switchesOff = definitionWith((definition) => {
      definition.ticketPhase.route = 'spec-then-plan';
      definition.reviewPhase.enabled = true;
      definition.mergePhase.codeApprover = 'you-approve-the-code';
      definition.ticketPhase.specApproval.enabled = false;
      definition.ticketPhase.planApproval.enabled = false;
      definition.ticketPhase.ticketApproval.enabled = false;
    });
    expect(dormantHookPointsOf(switchesOff)).toEqual([]);
  });
});

describe('a dormant step', () => {
  function dormantStepsOf(definition: Readonly<PipelineDefinition>): StepKey[] {
    const allSteps: StepKey[] = [
      'spec',
      'approve-the-spec',
      'plan',
      'approve-the-plan-and-test-criteria',
      'ticket',
      'approve-the-ticket',
      'builder',
      'build-gates',
      'review-gates',
      'reviewer',
      're-review',
      'approve-the-code',
      'airlock-merge',
    ];
    return allSteps.filter((stepKey) => PipelineRunOrderUtil.stepIsDormant(definition, stepKey));
  }

  test('on the default pipeline is every step of the other route, of the review phase, and Approve the code', () => {
    expect(dormantStepsOf(PipelineDefinitionUtil.defaultDefinitionOf())).toEqual([
      'spec', 'approve-the-spec', 'plan', 'approve-the-plan-and-test-criteria', 'review-gates', 'reviewer', 're-review', 'approve-the-code',
    ]);
  });

  test('is an approval switched off, on its route', () => {
    const approvalsOff = definitionWith((definition) => {
      definition.ticketPhase.route = 'spec-then-plan';
      definition.reviewPhase.enabled = true;
      definition.mergePhase.codeApprover = 'you-approve-the-code';
      definition.ticketPhase.specApproval.enabled = false;
    });
    expect(dormantStepsOf(approvalsOff)).toEqual(['approve-the-spec', 'ticket', 'approve-the-ticket']);
  });

  test('is the ticket\'s approval switched off on "Single ticket"', () => {
    expect(dormantStepsOf(definitionWith((definition) => { definition.ticketPhase.ticketApproval.enabled = false; }))).toContain('approve-the-ticket');
  });
});
