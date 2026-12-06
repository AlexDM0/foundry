import { describe, expect, test } from 'bun:test';

import { ticketPipelineViewFixture }                                  from '../../../testing/BoardFixtures.ts';
import type { TicketRecord }                                          from '../@types/TicketRecord.ts';
import { ArtifactStepUtil, type FlowRowKey, type TicketPipelineView } from './ArtifactStepUtil.ts';
import { PipelineDefinitionUtil }                                     from './PipelineDefinitionUtil.ts';

const AT = '2026-12-02T10:00:00.000Z';

function specThenPlanView(): TicketPipelineView {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.ticketPhase.route = 'spec-then-plan';
  return ticketPipelineViewFixture(definition);
}

function recordOf(signed: boolean): TicketRecord {
  return {
    formatVersion: 1,
    ticketNumber:  '001',
    entries:       [
      {
        entry:       'artifact-version',
        fileName:    'spec.md',
        version:     'aa',
        byteCount:   3,
        at:          AT,
        deliveredBy: {
          kind: 'agent', rowId: 'spec', runIdentity: 'run-1', jobId: 'J1'
        }
      },
      ...(signed ? [{
        entry: 'sign-off' as const, subject: { kind: 'artifact' as const, fileName: 'spec.md' }, version: 'aa', userId: 'USER' as const, approvalRowId: 'approve-the-spec', at: AT
      }] : []),
    ],
  };
}

describe('the spec on the route "Spec, then plan"', () => {
  test('is delivered by Spec and closed by Approve the spec', () => {
    expect(ArtifactStepUtil.spanOf(specThenPlanView(), 'spec.md')).toEqual({ fileName: 'spec.md', deliveringRowId: 'spec', closingApprovalRowId: 'approve-the-spec' });
  });

  test('stays at its step at its approval until the approval signs its current version', () => {
    expect(ArtifactStepUtil.standingOf(specThenPlanView(), 'approve-the-spec', recordOf(false), 'spec.md').standing).toBe('at-its-step');
    expect(ArtifactStepUtil.standingOf(specThenPlanView(), 'approve-the-spec', recordOf(true), 'spec.md').standing).toBe('past-its-step');
    expect(ArtifactStepUtil.standingOf(specThenPlanView(), 'plan', recordOf(false), 'spec.md').standing).toBe('past-its-step');
  });

  test('a draft moves to the plan once the spec is signed off', () => {
    expect(ArtifactStepUtil.positionOf(specThenPlanView(), 'draft', recordOf(false))).toBe('spec');
    expect(ArtifactStepUtil.positionOf(specThenPlanView(), 'draft', recordOf(true))).toBe('plan');
  });

  test('with its approval switched off, it is past its step once the flow leaves Spec', () => {
    const view = specThenPlanView();
    view.ticketPhase.specApproval.enabled = false;
    expect(ArtifactStepUtil.spanOf(view, 'spec.md')?.closingApprovalRowId).toBeNull();
    expect(ArtifactStepUtil.standingOf(view, 'approve-the-spec', recordOf(false), 'spec.md').standing).toBe('past-its-step');
  });
});

describe('the plan on the route "Spec, then plan" with the spec\'s approval switched off', () => {
  test('a draft whose spec is delivered is at the plan, and the plan is at its step', () => {
    const view = specThenPlanView();
    view.ticketPhase.specApproval.enabled = false;
    expect(ArtifactStepUtil.positionOf(view, 'draft', recordOf(false))).toBe('plan');
    expect(ArtifactStepUtil.standingOf(view, 'plan', recordOf(false), 'plan.md').standing).toBe('at-its-step');
  });

  test('a draft with no spec delivered is still at the spec', () => {
    const view = specThenPlanView();
    view.ticketPhase.specApproval.enabled = false;
    expect(ArtifactStepUtil.positionOf(view, 'draft', null)).toBe('spec');
  });
});

describe('a file the Re-review row delivers', () => {
  function reReviewView(): TicketPipelineView {
    const view = specThenPlanView();
    view.reviewPhase.reReview.delivers = [{ fileName: 'rereview.md', expects: { kind: 'exactly-one' } }];
    return view;
  }

  test('is at its step while the ticket\'s review is a re-review, and before it in the first review', () => {
    const view = reReviewView();
    expect(ArtifactStepUtil.positionOf(view, 'in-review', null, true)).toBe('re-review');
    expect(ArtifactStepUtil.standingOf(view, 're-review', null, 'rereview.md').standing).toBe('at-its-step');
    expect(ArtifactStepUtil.standingOf(view, ArtifactStepUtil.positionOf(view, 'in-review', null), null, 'rereview.md').standing).toBe('before-its-step');
  });
});

describe('a ticket waiting at a hook point', () => {
  function builderView(): TicketPipelineView {
    const view = specThenPlanView();
    view.buildPhase.builder.delivers = [{ fileName: 'summary.md', expects: { kind: 'exactly-one' } }];
    view.reviewPhase.reviewer.delivers = [{ fileName: 'review.md', expects: { kind: 'exactly-one' } }];
    return view;
  }

  test('stands between the rows around it: the step before it is past, the step after it not yet reached', () => {
    const view = builderView();
    const position = ArtifactStepUtil.positionOf(view, 'in-progress', null, false, new Set(), 'after-the-build');
    expect(position).toBe('after-the-build');
    expect(ArtifactStepUtil.standingOf(view, position, null, 'summary.md').standing).toBe('past-its-step');
    expect(ArtifactStepUtil.standingOf(view, position, null, 'review.md').standing).toBe('before-its-step');
    expect(ArtifactStepUtil.standingOf(view, ArtifactStepUtil.positionOf(view, 'in-progress', null), null, 'summary.md').standing).toBe('at-its-step');
  });

  test('has passed the hook points before its place in the run order, and every one once it is done on main', () => {
    const view = specThenPlanView();
    expect(ArtifactStepUtil.hookPointsBehindOf(view, 'reviewer')).toEqual(['after-the-spec-or-ticket-step', 'after-the-plan', 'after-the-ticket', 'after-the-build']);
    expect(ArtifactStepUtil.hookPointsBehindOf(view, 'after-the-build')).toEqual(['after-the-spec-or-ticket-step', 'after-the-plan', 'after-the-ticket']);
    expect(ArtifactStepUtil.hookPointsBehindOf(view, 'spec')).toEqual([]);
    expect(ArtifactStepUtil.hookPointsBehindOf(view, 'done-on-main').at(-1)).toBe('after-the-merge');
  });

  test('places every hook point of the route between its rows, in run order', () => {
    expect(ArtifactStepUtil.positionsOf(specThenPlanView())).toEqual([
      'spec',
      'after-the-spec-or-ticket-step',
      'approve-the-spec',
      'plan',
      'after-the-plan',
      'approve-the-plan-and-test-criteria',
      'after-the-ticket',
      'builder',
      'build-gates',
      'after-the-build',
      'review-gates',
      'reviewer',
      're-review',
      'after-the-review',
      'approve-the-code',
      'after-approve-the-code',
      'airlock-merge',
      'done-on-main',
      'after-the-merge',
    ]);
  });
});

describe('what a run of a row reads', () => {
  function viewOnRoute(route: 'single-ticket' | 'spec-then-plan'): TicketPipelineView {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    definition.ticketPhase.route = route;
    return ticketPipelineViewFixture(definition);
  }

  test('is the delivered files its step\'s Context names, and none it does not name', () => {
    const view = viewOnRoute('spec-then-plan');
    view.buildPhase.builder.context = [{ kind: 'delivered-file', fileName: 'plan.md' }];

    expect(ArtifactStepUtil.namesReadByRowOf(view, 'builder')).toEqual(['plan.md']);
  });

  test('leaves out an entry only the route not taken delivers', () => {
    const view = viewOnRoute('single-ticket');
    view.buildPhase.builder.context = [{ kind: 'delivered-file', fileName: 'spec.md' }, { kind: 'delivered-file', fileName: 'ticket.md' }];

    expect(ArtifactStepUtil.namesReadByRowOf(view, 'builder')).toEqual(['ticket.md']);
  });

  test('of a Ticket phase row is read on that row\'s own route, whichever route the ticket took', () => {
    const view = viewOnRoute('single-ticket');
    view.ticketPhase.plan.context = [{ kind: 'delivered-file', fileName: 'spec.md' }];

    expect(ArtifactStepUtil.namesReadByRowOf(view, 'plan')).toEqual(['spec.md']);
  });

  test('is nothing for a row no agent step runs', () => {
    expect(ArtifactStepUtil.namesReadByRowOf(viewOnRoute('spec-then-plan'), 'build-gates')).toEqual([]);
  });

  test('takes the constitution only where the step\'s Context names it, and for no row an agent step does not run', () => {
    const view = viewOnRoute('spec-then-plan');
    view.reviewPhase.reviewer.context = [{ kind: 'delivered-file', fileName: 'plan.md' }];
    view.buildPhase.builder.context = [{ kind: 'constitution' }];

    const rows: readonly FlowRowKey[] = ['builder', 'reviewer', 'build-gates'];
    expect(rows.map((rowId) => ArtifactStepUtil.rowReadsTheConstitution(view, rowId))).toEqual([true, false, false]);
  });
});
