/**
 * Today's pipeline stored as the record: the bridge reads the stored definition back as the same pipeline, a gate or prepare step the base
 * holds keeps its id, a new one gets the next id, and the settings that are not the pipeline leave it for the board settings.
 */
import { describe, expect, test } from 'bun:test';

import type { Pipeline, PipelineDefinition }                                    from '../../../domain/tracker-model/@types/Pipeline.ts';
import { NO_IDENTIFIERS_ISSUED }                                                from '../../../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionUtil }                                               from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }                                           from '../../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import { gateDefinitionFixture, pipelineDefinitionFixture, prepareStepFixture } from '../../../testing/BoardFixtures.ts';
import { EXAMPLE_PIPELINE_AGENT }                                               from '../../../testing/ExamplePipelineAgent.ts';
import { PipelineRecordsOfPipelineUtil }                                        from './PipelineRecordsOfPipelineUtil.ts';

function bridgedPipelineOf(definition: PipelineDefinition): Pipeline {
  return PipelineFromDefinitionUtil.pipelineOf(definition, null);
}

const FIXTURE_IDENTIFIERS = { hooks: 0, gates: 2, prepareSteps: 1 };

const DEFAULT_BASE = { definition: PipelineDefinitionUtil.defaultDefinitionOf(), identifiersIssued: { ...NO_IDENTIFIERS_ISSUED } };

const FULL_PIPELINE: Pipeline = {
  version: 5,
  prepare: [{ name: 'Example install', run: 'bun install', in: '/apps/example' }],
  gates:   [
    { name: 'Example lint', run: 'bun run lint', fix: 'bun run lint --fix' },
    {
      name: 'Example tests', run: 'bun test', network: ['registry.example.com'], writes: ['~/.cache/example'], definedBy: ['bunfig.toml'], forgeOnly: true
    },
  ],
  phases:    { build: ['Example lint'], review: ['Example lint', 'Example tests'], merge: ['Example tests'] },
  review:    { name: 'Example reviewer', reReview: { thresholdLines: 300 } },
  airlock:   { reReview: { thresholdLines: 400 } },
  agents:    { builder: { model: 'opus', effort: 'high' }, reviewer: { model: 'sonnet', effort: 'low' } },
  approvals: {
    tickets: false, spec: true, plan: false, merge: true
  },
  ticketWriting: 'spec-then-plan',
  billing:       { mode: 'subscription' },
  agent:         EXAMPLE_PIPELINE_AGENT,
  assistant:     true,
  reach:         ['/packages/example'],
};

describe('definitionOf', () => {
  test('the bridge reads the stored definition back as the pipeline it was made from', () => {
    const { definition } = PipelineRecordsOfPipelineUtil.definitionOf(FULL_PIPELINE, DEFAULT_BASE);
    const boardSettings = PipelineRecordsOfPipelineUtil.boardSettingsOf(FULL_PIPELINE);
    expect(PipelineFromDefinitionUtil.pipelineOf(definition, boardSettings)).toMatchObject({ ...FULL_PIPELINE, agents: FULL_PIPELINE.agents });
  });

  test('a new gate and a new prepare step get the next ids, and the counters move with them', () => {
    const { definition, identifiersIssued } = PipelineRecordsOfPipelineUtil.definitionOf(FULL_PIPELINE, DEFAULT_BASE);
    expect(definition.gates.map((gate) => gate.gateId)).toEqual(['gate-1', 'gate-2']);
    expect(definition.prepareSteps.map((step) => step.prepareStepId)).toEqual(['prepare-1']);
    expect(identifiersIssued).toEqual({ hooks: 0, gates: 2, prepareSteps: 1 });
    expect(definition.reviewPhase.reviewGates.placedGateIds).toEqual(['gate-1', 'gate-2']);
  });

  test('a gate the base holds keeps its id and a prepare step keeps its network, while a gate added beside them takes the next id', () => {
    const base = pipelineDefinitionFixture();
    base.prepareSteps = [prepareStepFixture({ network: { kind: 'reaches', domains: ['registry.example.com'] } })];
    const bridged = PipelineFromDefinitionUtil.pipelineOf(base, null);
    const changed: Pipeline = { ...bridged, gates: [...bridged.gates, { name: 'Example types', run: 'bun run typecheck' }] };

    const { definition, identifiersIssued } = PipelineRecordsOfPipelineUtil.definitionOf(changed, { definition: base, identifiersIssued: { hooks: 0, gates: 4, prepareSteps: 1 } });

    expect(definition.gates.map((gate) => gate.gateId)).toEqual(['gate-1', 'gate-2', 'gate-5']);
    expect(definition.prepareSteps[0]?.network).toEqual({ kind: 'reaches', domains: ['registry.example.com'] });
    expect(identifiersIssued.gates).toBe(5);
  });

  test('an unchanged pipeline is the base\'s definition, so no version is new', () => {
    const base = pipelineDefinitionFixture();
    const { definition } = PipelineRecordsOfPipelineUtil.definitionOf(bridgedPipelineOf(base), { definition: base, identifiersIssued: FIXTURE_IDENTIFIERS });
    expect(PipelineDefinitionUtil.definitionsAreEqual(definition, base)).toBe(true);
  });

  test('a repeated name the bridge told apart by id maps back to that gate under its own name', () => {
    const base = pipelineDefinitionFixture();
    base.gates = [gateDefinitionFixture(), gateDefinitionFixture({ gateId: 'gate-2' })];
    const { definition } = PipelineRecordsOfPipelineUtil.definitionOf(bridgedPipelineOf(base), { definition: base, identifiersIssued: FIXTURE_IDENTIFIERS });
    expect(definition.gates.map((gate) => [gate.gateId, gate.name])).toEqual([['gate-1', 'Example lint'], ['gate-2', 'Example lint']]);
  });

  test('a renamed gate or prepare step keeps its id where its command matches one row the base no longer names', () => {
    const base = pipelineDefinitionFixture();
    const bridged = bridgedPipelineOf(base);
    const renameGate = (name: string): string => (name === 'Example tests' ? 'Example unit tests' : name);
    const renamed: Pipeline = {
      ...bridged,
      prepare: bridged.prepare.map((step) => ({ ...step, name: 'Example dependencies' })),
      gates:   bridged.gates.map((gate) => ({ ...gate, name: renameGate(gate.name) })),
      phases:  { build: bridged.phases.build.map(renameGate), review: bridged.phases.review.map(renameGate), merge: bridged.phases.merge.map(renameGate), },
    };

    const { definition, identifiersIssued } = PipelineRecordsOfPipelineUtil.definitionOf(renamed, { definition: base, identifiersIssued: FIXTURE_IDENTIFIERS });

    expect(definition.gates.map((gate) => [gate.gateId, gate.name])).toEqual([['gate-1', 'Example lint'], ['gate-2', 'Example unit tests']]);
    expect(definition.prepareSteps.map((step) => [step.prepareStepId, step.name])).toEqual([['prepare-1', 'Example dependencies']]);
    expect(definition.mergePhase.airlockMerge.placedGateIds).toEqual(['gate-1', 'gate-2']);
    expect(identifiersIssued).toEqual(FIXTURE_IDENTIFIERS);
  });

  test('a renamed gate whose command changed too is a new gate', () => {
    const base = pipelineDefinitionFixture();
    const bridged = bridgedPipelineOf(base);
    const changed: Pipeline = { ...bridged, gates: [...bridged.gates.slice(0, 1), { name: 'Example unit tests', run: 'bun test --coverage' }] };

    const { definition } = PipelineRecordsOfPipelineUtil.definitionOf(changed, { definition: base, identifiersIssued: FIXTURE_IDENTIFIERS });

    expect(definition.gates.map((gate) => gate.gateId)).toEqual(['gate-1', 'gate-3']);
  });

  test('review off keeps the reviewer\'s name and thresholds of the base, and an empty network reaches nothing', () => {
    const { definition } = PipelineRecordsOfPipelineUtil.definitionOf({
      version: 5, prepare: [], gates: [{ name: 'Example lint', run: 'bun run lint', network: [] }], phases: { build: ['Example lint'], review: [], merge: [] },
    }, DEFAULT_BASE);
    expect(definition.reviewPhase).toMatchObject({ enabled: false, reviewer: { name: 'Reviewer' }, reReview: { thresholdLines: 750 } });
    expect(definition.gates[0]?.network).toEqual({ kind: 'does-not-reach' });
  });
});

describe('boardSettingsOf', () => {
  test('takes billing, the agent, tools, the Assistant and reach, and nothing of the pipeline', () => {
    expect(PipelineRecordsOfPipelineUtil.boardSettingsOf(FULL_PIPELINE)).toEqual({
      formatVersion: 1, billing: { mode: 'subscription' }, agent: EXAMPLE_PIPELINE_AGENT, assistant: true, reach: ['/packages/example'],
    });
  });
});
