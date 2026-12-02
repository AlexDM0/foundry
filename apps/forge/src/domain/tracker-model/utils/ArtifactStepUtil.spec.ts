import { describe, expect, test } from 'bun:test';

import type { TicketRecord }                         from '../@types/TicketRecord.ts';
import { ArtifactStepUtil, type TicketPipelineView } from './ArtifactStepUtil.ts';
import { PipelineDefinitionUtil }                    from './PipelineDefinitionUtil.ts';

const AT = '2026-12-02T10:00:00.000Z';

function specThenPlanView(): TicketPipelineView {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.ticketPhase.route = 'spec-then-plan';
  return definition;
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
