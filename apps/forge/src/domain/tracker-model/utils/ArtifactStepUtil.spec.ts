import { describe, expect, test } from 'bun:test';

import { ticketPipelineViewFixture }                 from '../../../testing/BoardFixtures.ts';
import type { TicketRecord }                         from '../@types/TicketRecord.ts';
import { ArtifactStepUtil, type TicketPipelineView } from './ArtifactStepUtil.ts';
import { PipelineDefinitionUtil }                    from './PipelineDefinitionUtil.ts';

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
