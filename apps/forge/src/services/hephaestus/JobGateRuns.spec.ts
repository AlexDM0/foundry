/**
 * The manifest a gate run fixes as it starts: the gates its phase's gate step places, none while the step is switched off, so a run of a
 * build, a review, a bring-up or a catch-up with its gate step off passes at once and prepares nothing.
 */
import { describe, expect, test } from 'bun:test';

import { GATE_PHASES }                                      from '../../domain/tracker-model/@types/GatePhase.ts';
import type { AppliedPipeline, PipelineDefinition }         from '../../domain/tracker-model/@types/Pipeline.ts';
import { gateDefinitionFixture, pipelineDefinitionFixture } from '../../testing/BoardFixtures.ts';
import { JobGateRuns }                                      from './JobGateRuns.ts';

function appliedOf(edit: (definition: PipelineDefinition) => void = () => undefined): AppliedPipeline {
  const definition = pipelineDefinitionFixture();
  definition.gates = [gateDefinitionFixture({ gateId: 'gate-1', name: 'tests', command: 'bun test' })];
  definition.buildPhase.buildGates.placedGateIds = ['gate-1'];
  definition.reviewPhase.reviewGates.placedGateIds = ['gate-1'];
  definition.mergePhase.airlockMerge.placedGateIds = ['gate-1'];
  edit(definition);
  return { definition, boardSettings: { formatVersion: 1 } } as AppliedPipeline;
}

function gateNamesOf(applied: AppliedPipeline): string[][] {
  return GATE_PHASES.map((phase) => JobGateRuns.manifestOf(applied, phase).gates.map((gate) => gate.name));
}

describe('a gate run\'s manifest', () => {
  test('holds the gates each phase\'s gate step places while every switch is on', () => {
    expect(gateNamesOf(appliedOf())).toEqual([['tests'], ['tests'], ['tests']]);
  });

  test('holds no gate of a step switched off, and only of that step', () => {
    expect(gateNamesOf(appliedOf((definition) => { definition.reviewPhase.reviewGates.enabled = false; }))).toEqual([['tests'], [], ['tests']]);
    expect(gateNamesOf(appliedOf((definition) => { definition.buildPhase.buildGates.enabled = false; }))).toEqual([[], ['tests'], ['tests']]);
    expect(gateNamesOf(appliedOf((definition) => { definition.mergePhase.airlockMerge.runMergeGates = false; }))).toEqual([['tests'], ['tests'], []]);
  });

  test('of a step switched off runs no step at all, its prepare steps included', () => {
    const applied = appliedOf((definition) => { definition.buildPhase.buildGates.enabled = false; });
    const place = {
      phase: 'build', childInstance: 1, folderPrefix: '', preparesFirst: true
    } as const;
    expect(JobGateRuns.gateStepsOf(JobGateRuns.manifestOf(applied, 'build'), place)).toEqual([]);
  });
});
