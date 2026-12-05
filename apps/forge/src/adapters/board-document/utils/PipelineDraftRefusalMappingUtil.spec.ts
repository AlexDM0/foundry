/**
 * Where a refused edit of the draft falls: a field path read to its row by id or step key, an approval's and a hook done by User's at one
 * entry of a list, a hook's by its index at its hook point in the edited draft, and the rows a Board reason names itself.
 */
import { describe, expect, test } from 'bun:test';

import type { PipelineDefinition }         from '../../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }          from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { pipelineDefinitionFixture }       from '../../../testing/BoardFixtures.ts';
import { PipelineDraftRefusalMappingUtil } from './PipelineDraftRefusalMappingUtil.ts';

function definitionWithHooks(): PipelineDefinition {
  const definition = pipelineDefinitionFixture();
  const agentHook = { ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Example review'), hookId: 'hook-3' } as const;
  const scriptHook = { ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Example scan'), hookId: 'hook-5' } as const;
  const signOffHook = { ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Example sign-off'), hookId: 'hook-6' } as const;
  return { ...definition, hookPoints: { ...definition.hookPoints, 'after-the-review': [agentHook, scriptHook], 'after-the-build': [signOffHook] } };
}

const EDITED = definitionWithHooks();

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

  test('at a hook is that hook\'s, by its id at its index in the edited draft, with its field or one entry of a list', () => {
    expect(placeOfProblemAt('definition.hookPoints.after-the-review[1].secrets')).toEqual({ row: { kind: 'hook', hookId: 'hook-5' }, field: 'secrets' });
    expect(placeOfProblemAt('definition.hookPoints.after-the-review[0].context[1]')).toEqual({ row: { kind: 'hook', hookId: 'hook-3' }, field: 'context[1]' });
    expect(placeOfProblemAt('definition.hookPoints.after-the-review[0]')).toEqual({ row: { kind: 'hook', hookId: 'hook-3' }, field: null });
  });

  test('of an approval\'s lists or threshold is its step\'s, with the list entry or the field', () => {
    const problem = { code: 'in-both-lists', field: 'definition.ticketPhase.planApproval.alsoSee[1]', entry: { kind: 'delivered-file', fileName: 'plan.md' } } as const;
    const inBothLists = PipelineDraftRefusalMappingUtil.problemPlaceOf(problem, () => EDITED);

    expect(inBothLists).toEqual({ row: { kind: 'step', stepKey: 'approve-the-plan-and-test-criteria' }, field: 'alsoSee[1]' });
    expect(placeOfProblemAt('definition.ticketPhase.specApproval.mustSignOff')).toEqual({ row: { kind: 'step', stepKey: 'approve-the-spec' }, field: 'mustSignOff' });
    expect(placeOfProblemAt('definition.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines'))
      .toEqual({ row: { kind: 'step', stepKey: 'approve-the-code' }, field: 'askedAgainAfterMergeThresholdLines' });
  });

  test('of a hook done by User is its row\'s, at one entry of a list or at who does its work', () => {
    expect(placeOfProblemAt('definition.hookPoints.after-the-build[0].mustSignOff[0]')).toEqual({ row: { kind: 'hook', hookId: 'hook-6' }, field: 'mustSignOff[0]' });
    expect(placeOfProblemAt('definition.hookPoints.after-the-build[0].workDoneBy')).toEqual({ row: { kind: 'hook', hookId: 'hook-6' }, field: 'workDoneBy' });
  });

  test('at a hook the edited draft does not hold, or at no hook point, has a place with neither', () => {
    expect(placeOfProblemAt('definition.hookPoints.after-the-review[4].secrets')).toEqual({ row: null, field: null });
    expect(placeOfProblemAt('definition.hookPoints.after-the-plan[0]')).toEqual({ row: null, field: null });
    expect(placeOfProblemAt('definition.hookPoints.toString[0]')).toEqual({ row: null, field: null });
  });

  test('of a hook id the draft does not hold names that hook\'s row, with no field', () => {
    const place = PipelineDraftRefusalMappingUtil.problemPlaceOf({
      code: 'names-no-hook', field: 'hookId', hookId: 'hook-9', hookIds: ['hook-3', 'hook-5']
    }, () => EDITED);
    expect(place).toEqual({ row: { kind: 'hook', hookId: 'hook-9' }, field: null });
    expect(PipelineDraftRefusalMappingUtil.problemPlaceOf({
      code: 'names-no-hook', field: 'hookId', hookId: 'first', hookIds: []
    }, () => EDITED))
      .toEqual({ row: null, field: null });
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
    const thresholdOfAnotherApproval = { reason: 'draft-edit-field-not-of-its-step', stepKey: 'approve-the-spec', field: 'askedAgainAfterMergeThresholdLines' } as const;
    expect(PipelineDraftRefusalMappingUtil.placeOf(thresholdOfAnotherApproval, noDefinition))
      .toEqual({ row: { kind: 'step', stepKey: 'approve-the-spec' }, field: 'askedAgainAfterMergeThresholdLines' });
    expect(PipelineDraftRefusalMappingUtil.placeOf({ reason: 'unknown-gate-identifier', gateId: 'gate-9', gateIds: ['gate-1'] }, noDefinition))
      .toEqual({ row: { kind: 'gate', gateId: 'gate-9' }, field: null });
    expect(PipelineDraftRefusalMappingUtil.placeOf({ reason: 'names-more-than-one-gate', name: 'Lint', gateIds: ['gate-1', 'gate-3'] }, noDefinition))
      .toEqual({ row: null, field: null });
    expect(PipelineDraftRefusalMappingUtil.placeOf({ reason: 'no-pipeline-draft' }, noDefinition)).toBeNull();
  });
});
