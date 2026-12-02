/** Where a refused edit of the draft falls: a field path read to its row by id or step key, and the rows a Board reason names itself. */
import { describe, expect, test } from 'bun:test';

import { pipelineDefinitionFixture }       from '../../../testing/BoardFixtures.ts';
import { PipelineDraftRefusalMappingUtil } from './PipelineDraftRefusalMappingUtil.ts';

const EDITED = pipelineDefinitionFixture();

function placeOfProblemAt(field: string): ReturnType<typeof PipelineDraftRefusalMappingUtil.problemPlaceOf> {
  return PipelineDraftRefusalMappingUtil.problemPlaceOf({ code: 'not-a-non-blank-text', field }, () => EDITED);
}

describe('a definition problem', () => {
  test('at a gate or a prepare step is that row\'s, by its id in the edited draft, with the field under it', () => {
    expect(placeOfProblemAt('definition.gates[1].folder')).toEqual({ row: { kind: 'gate', gateId: 'gate-2' }, field: 'folder' });
    expect(placeOfProblemAt('definition.gates[0]')).toEqual({ row: { kind: 'gate', gateId: 'gate-1' }, field: null });
    expect(placeOfProblemAt('definition.prepareSteps[0].command')).toEqual({ row: { kind: 'prepare-step', prepareStepId: 'prepare-1' }, field: 'command' });
    expect(placeOfProblemAt('definition.gates[9].command')).toEqual({ row: null, field: null });
  });

  test('at a step is that step\'s by its key, and at a phase\'s switch the phase\'s', () => {
    expect(placeOfProblemAt('definition.reviewPhase.reReview.thresholdLines')).toEqual({ row: { kind: 'step', stepKey: 're-review' }, field: 'thresholdLines' });
    expect(placeOfProblemAt('definition.ticketPhase.planApproval.name')).toEqual({ row: { kind: 'step', stepKey: 'approve-the-plan-and-test-criteria' }, field: 'name' });
    expect(placeOfProblemAt('definition.mergePhase.codeApprover')).toEqual({ row: { kind: 'phase', phase: 'merge' }, field: null });
  });

  test('at a Delivers entry is its step\'s, with the entry by its index; at the storage is the board\'s, with no row', () => {
    expect(placeOfProblemAt('definition.buildPhase.builder.delivers[2]')).toEqual({ row: { kind: 'step', stepKey: 'builder' }, field: 'delivers[2]' });
    expect(placeOfProblemAt('definition.ticketPhase.ticket.delivers[0]')).toEqual({ row: { kind: 'step', stepKey: 'ticket' }, field: 'delivers[0]' });
    expect(placeOfProblemAt('definition.ticketArtifactStorage.adapterId')).toEqual({ row: null, field: 'ticketArtifactStorage' });
  });

  test('that names no field, or no row, has a place with neither', () => {
    const shared = PipelineDraftRefusalMappingUtil.placeOf({ reason: 'pipeline-draft-refused', problem: { code: 'step-and-gate-share-a-name', name: 'lint' } }, () => EDITED);
    expect(shared).toEqual({ row: null, field: null });
    expect(placeOfProblemAt('definition')).toEqual({ row: null, field: null });
  });
});

describe('a Board reason of the draft\'s edits', () => {
  test('names its own row; one naming several rows names none; any other refusal has no place', () => {
    const noDefinition = () => null;
    expect(PipelineDraftRefusalMappingUtil.placeOf({ reason: 'draft-edit-field-not-of-its-step', stepKey: 'ticket', field: 'model' }, noDefinition))
      .toEqual({ row: { kind: 'step', stepKey: 'ticket' }, field: 'model' });
    expect(PipelineDraftRefusalMappingUtil.placeOf({ reason: 'unknown-gate-identifier', gateId: 'gate-9', gateIds: ['gate-1'] }, noDefinition))
      .toEqual({ row: { kind: 'gate', gateId: 'gate-9' }, field: null });
    expect(PipelineDraftRefusalMappingUtil.placeOf({ reason: 'names-more-than-one-gate', name: 'Lint', gateIds: ['gate-1', 'gate-3'] }, noDefinition))
      .toEqual({ row: null, field: null });
    expect(PipelineDraftRefusalMappingUtil.placeOf({ reason: 'no-pipeline-draft' }, noDefinition)).toBeNull();
  });
});
