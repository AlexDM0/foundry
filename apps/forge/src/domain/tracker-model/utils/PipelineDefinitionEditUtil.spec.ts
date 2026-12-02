/**
 * Each kind of edit of the draft: what it changes, the rows it names for the count of changes, the ids it issues, and its refusals of a row
 * the definition does not hold or a field another step owns.
 */
import { describe, expect, test } from 'bun:test';

import { pipelineDefinitionFixture }  from '../../../testing/BoardFixtures.ts';
import type { DraftEdit }             from '../@types/PipelineDraftEdit.ts';
import { BoardRefusal }               from '../BoardRefusal.ts';
import { PipelineDefinitionEditUtil } from './PipelineDefinitionEditUtil.ts';

const ISSUED = { hooks: 0, gates: 2, prepareSteps: 1 };

const NEW_GATE_FIELDS = {
  name: 'Example types', folder: null, command: 'bun run typecheck', fixCommand: null, network: { kind: 'does-not-reach' as const }, writesOutsideWorktree: [], definedBy: []
};

function editedBy(edit: DraftEdit): ReturnType<typeof PipelineDefinitionEditUtil.definitionAfterEdit> {
  return PipelineDefinitionEditUtil.definitionAfterEdit(pipelineDefinitionFixture(), ISSUED, edit);
}

function refusalOf(edit: DraftEdit): unknown {
  try {
    editedBy(edit);
  } catch (error) {
    if (error instanceof BoardRefusal) return error.detail;
    throw error;
  }
  throw new Error('the edit was not refused');
}

describe('the switches', () => {
  test('a route, the review phase, who approves the code and an approval each change their one field and name their row', () => {
    const routed = editedBy({ kind: 'set-ticket-route', route: 'spec-then-plan' });
    expect(routed).toMatchObject({ definition: { ticketPhase: { route: 'spec-then-plan' } }, rows: [{ kind: 'phase', phase: 'ticket' }] });
    expect(editedBy({ kind: 'set-review-phase', enabled: true })).toMatchObject({ definition: { reviewPhase: { enabled: true } }, rows: [{ kind: 'phase', phase: 'review' }] });
    expect(editedBy({ kind: 'set-code-approver', codeApprover: 'you-approve-the-code' }).definition.mergePhase.codeApprover).toBe('you-approve-the-code');
    const switched = editedBy({ kind: 'set-step-switch', stepKey: 'approve-the-plan-and-test-criteria', enabled: false });
    expect(switched.definition.ticketPhase.planApproval.enabled).toBe(false);
    expect(switched.rows).toEqual([{ kind: 'step', stepKey: 'approve-the-plan-and-test-criteria' }]);
  });
});

describe('a saved dialog', () => {
  test('an agent step takes its name, model and effort; Re-review also its threshold', () => {
    expect(editedBy({
      kind: 'save-agent-step', stepKey: 'builder', name: 'Build it', model: 'opus', effort: 'high'
    }).definition.buildPhase.builder).toEqual({
      name: 'Build it', model: 'opus', effort: 'high', delivers: []
    });
    expect(editedBy({
      kind: 'save-agent-step', stepKey: 're-review', name: 'Re-review', model: 'sonnet', effort: 'low', thresholdLines: 300
    }).definition.reviewPhase.reReview).toMatchObject({ model: 'sonnet', thresholdLines: 300 });
  });

  test('the Ticket step keeps its stored pair, and a field of another step is refused', () => {
    expect(editedBy({ kind: 'save-agent-step', stepKey: 'ticket', name: 'Write the ticket' }).definition.ticketPhase.ticket).toMatchObject({ name: 'Write the ticket' });
    expect(refusalOf({
      kind: 'save-agent-step', stepKey: 'ticket', name: 'Ticket', model: 'opus'
    })).toEqual({ reason: 'draft-edit-field-not-of-its-step', stepKey: 'ticket', field: 'model' });
    expect(refusalOf({
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', model: 'opus', effort: 'high', thresholdLines: 10
    })).toEqual({ reason: 'draft-edit-field-not-of-its-step', stepKey: 'builder', field: 'thresholdLines' });
    expect(refusalOf({
      kind: 'save-agent-step', stepKey: 'builder', name: 'Builder', effort: 'high'
    }))
      .toEqual({ reason: 'draft-edit-field-not-of-its-step', stepKey: 'builder', field: 'model' });
  });

  test('a gate step places gates by id in its order, Airlock merge with its threshold, and an unknown gate is refused', () => {
    expect(editedBy({
      kind: 'save-gate-step', stepKey: 'build-gates', name: 'Checks', placedGateIds: ['gate-2', 'gate-1']
    }).definition.buildPhase.buildGates).toEqual({ name: 'Checks', placedGateIds: ['gate-2', 'gate-1'] });
    expect(editedBy({
      kind: 'save-gate-step', stepKey: 'airlock-merge', name: 'Airlock merge', placedGateIds: [], reReviewAfterConflictThresholdLines: 400
    }).definition.mergePhase.airlockMerge).toEqual({ name: 'Airlock merge', placedGateIds: [], reReviewAfterConflictThresholdLines: 400 });
    expect(refusalOf({
      kind: 'save-gate-step', stepKey: 'build-gates', name: 'Checks', placedGateIds: ['gate-9']
    }))
      .toEqual({ reason: 'unknown-gate-identifier', gateId: 'gate-9', gateIds: ['gate-1', 'gate-2'] });
    expect(refusalOf({
      kind: 'save-gate-step', stepKey: 'airlock-merge', name: 'Airlock merge', placedGateIds: []
    }))
      .toEqual({ reason: 'draft-edit-field-not-of-its-step', stepKey: 'airlock-merge', field: 'reReviewAfterConflictThresholdLines' });
  });

  test('an approval step takes its name', () => {
    expect(editedBy({ kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Sign off the code' }).definition.mergePhase.codeApproval.name).toBe('Sign off the code');
  });
});

describe('gates and prepare steps', () => {
  test('a new gate takes the next id, is placed last where asked, and raises the counter', () => {
    const edited = editedBy({ kind: 'define-gate', gate: NEW_GATE_FIELDS, placeInGateStep: 'review-gates' });
    expect(edited.identifiersIssued).toEqual({ hooks: 0, gates: 3, prepareSteps: 1 });
    expect(edited.definition.gates.at(-1)).toEqual({ gateId: 'gate-3', ...NEW_GATE_FIELDS, forgeOnly: false });
    expect(edited.definition.reviewPhase.reviewGates.placedGateIds).toEqual(['gate-1', 'gate-3']);
    expect(edited.rows).toEqual([{ kind: 'step', stepKey: 'review-gates' }, { kind: 'gate', gateId: 'gate-3' }]);
  });

  test('a saved gate keeps its id and its mark unless forgeOnly is sent; a removed one leaves every step that placed it', () => {
    const saved = editedBy({ kind: 'save-gate', gateId: 'gate-1', gate: NEW_GATE_FIELDS });
    expect(saved.definition.gates[0]).toEqual({ gateId: 'gate-1', ...NEW_GATE_FIELDS, forgeOnly: false });
    expect(editedBy({
      kind: 'save-gate', gateId: 'gate-1', gate: NEW_GATE_FIELDS, forgeOnly: true
    }).definition.gates[0]?.forgeOnly).toBe(true);
    const removed = editedBy({ kind: 'remove-gate', gateId: 'gate-1' });
    expect(removed.definition.gates.map((gate) => gate.gateId)).toEqual(['gate-2']);
    expect(removed.definition.mergePhase.airlockMerge.placedGateIds).toEqual(['gate-2']);
    expect(removed.identifiersIssued).toEqual(ISSUED);
    expect(refusalOf({ kind: 'remove-gate', gateId: 'gate-7' })).toMatchObject({ reason: 'unknown-gate-identifier', gateId: 'gate-7' });
  });

  test('a prepare step is added with the next id, saved, ordered only as a reorder, and removed', () => {
    const fields = {
      name: 'Example install', folder: '/', command: 'bun install', network: { kind: 'reaches' as const, domains: ['registry.npmjs.org'] }
    };
    const added = editedBy({ kind: 'add-prepare-step', prepareStep: fields });
    expect(added.definition.prepareSteps.at(-1)).toEqual({ prepareStepId: 'prepare-2', ...fields });
    expect(editedBy({ kind: 'save-prepare-step', prepareStepId: 'prepare-1', prepareStep: fields }).definition.prepareSteps).toEqual([{ prepareStepId: 'prepare-1', ...fields }]);
    expect(editedBy({ kind: 'remove-prepare-step', prepareStepId: 'prepare-1' }).definition.prepareSteps).toEqual([]);
    expect(editedBy({ kind: 'order-prepare-steps', prepareStepIds: ['prepare-1'] }).definition.prepareSteps).toHaveLength(1);
    expect(refusalOf({ kind: 'order-prepare-steps', prepareStepIds: [] }))
      .toEqual({ reason: 'prepare-step-order-not-a-reorder', prepareStepIds: [], storedPrepareStepIds: ['prepare-1'] });
  });

  test('an edit changes a copy: the definition it was given stays as it was', () => {
    const definition = pipelineDefinitionFixture();
    PipelineDefinitionEditUtil.definitionAfterEdit(definition, ISSUED, { kind: 'remove-gate', gateId: 'gate-1' });
    expect(definition).toEqual(pipelineDefinitionFixture());
  });

  test('the gates of a name are every gate that holds it', () => {
    const definition = pipelineDefinitionFixture();
    definition.gates.push({
      ...NEW_GATE_FIELDS, gateId: 'gate-3', name: 'Example lint', forgeOnly: false
    });
    expect(PipelineDefinitionEditUtil.gatesNamed(definition, 'Example lint').map((gate) => gate.gateId)).toEqual(['gate-1', 'gate-3']);
  });
});
