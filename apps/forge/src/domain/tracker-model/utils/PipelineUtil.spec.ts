/**
 * The content hash of a pipeline of the setup draft's shape and the instructions a role reads. The hashes below are frozen, since a
 * changed hash moves what a setup's Apply compares; retake them only in a change that means to.
 */
import { describe, expect, test } from 'bun:test';

import type { GatePhase }                  from '../@types/GatePhase.ts';
import type { InstructionEntry, Pipeline } from '../@types/Pipeline.ts';
import { PipelineUtil }                    from './PipelineUtil.ts';

const PIPELINE_WITHOUT_A_REACH: Pipeline = {
  version: 5,
  prepare: [{ name: 'install', run: 'bun install' }],
  gates:   [
    { name: 'lint', run: 'bun run lint', writes: ['~/.cache/lint'] },
    {
      name: 'tests', run: 'bun test', in: 'service', writes: ['~/.cache/tests', '~/.cache/lint']
    },
    { name: 'smoke', run: 'bun run smoke' },
  ],
  phases:       { build: ['tests', 'lint'], review: ['lint'], merge: ['lint', 'tests', 'smoke'] },
  review:       { name: 'review', reReview: { thresholdLines: 750 } },
  airlock:      { reReview: { thresholdLines: 300 } },
  constitution: { path: 'CONSTITUTION.md' },
  agents:       { builder: { model: 'opus', effort: 'high' }, reviewer: { instructions: [] } },
  approvals:    { tickets: true, merge: true },
  billing:      { mode: 'api', maxBudgetUsd: 5 },
};

const FULL_PIPELINE: Pipeline = { ...PIPELINE_WITHOUT_A_REACH, reach: ['/packages/shared', '/bun.lock'] };

const FULL_PHASE_HASHES: Record<GatePhase, string> = { build: 'dd93953cd8c482ca', review: '44f03d15a807a38e', merge: 'aa09246912164ae0' };

const FROZEN_PHASE_AND_CONTENT_HASHES: readonly [string, Pipeline, Record<GatePhase, string>, string][] = [
  ['the minimal pipeline', {
    version: 5, prepare: [], gates: [], phases: { build: [], review: [], merge: [] }
  }, { build: '146c3b4ca0984372', review: '146c3b4ca0984372', merge: '146c3b4ca0984372' }, '8de260a0f4134564'],
  ['a pipeline with a gate folder of the project and no reach', PIPELINE_WITHOUT_A_REACH, FULL_PHASE_HASHES, '3b90576ba10b58cb'],
  ['a pipeline with every key', FULL_PIPELINE, FULL_PHASE_HASHES, 'da3c4b98b2f16f18'],
];

const EDITS_OUTSIDE_THE_GATES: readonly [string, Pipeline][] = [
  ['an agent setting', { ...FULL_PIPELINE, agents: { builder: { model: 'sonnet', effort: 'high' }, reviewer: { instructions: [] } } }],
  ['an instruction list', { ...FULL_PIPELINE, agents: { builder: { model: 'opus', effort: 'high', instructions: [{ kind: 'file', path: 'docs/build.md' }] } } }],
  ['the constitution', { ...FULL_PIPELINE, constitution: { path: 'docs/constitution.md' } }],
  ['the review re-review', { ...FULL_PIPELINE, review: { name: 'review' } }],
  ['the merge train re-review', { ...FULL_PIPELINE, airlock: { reReview: { thresholdLines: 500 } } }],
  ['the approvals', { ...FULL_PIPELINE, approvals: { tickets: false } }],
  ['the Assistant\'s switch', { ...FULL_PIPELINE, assistant: true }],
  ['the billing', { ...FULL_PIPELINE, billing: { mode: 'subscription' } }],
  ['the reach', { ...FULL_PIPELINE, reach: ['/packages/shared'] }],
  ['the ticket writing route', { ...FULL_PIPELINE, ticketWriting: 'spec-then-plan' }],
  ['the spec approval', { ...FULL_PIPELINE, approvals: { tickets: true, merge: true, spec: false } }],
  ['the plan approval', { ...FULL_PIPELINE, approvals: { tickets: true, merge: true, plan: true } }],
  ['the documents a builder reads', { ...FULL_PIPELINE, agents: { builder: { model: 'opus', effort: 'high', documents: { plan: 'never' } }, reviewer: { instructions: [] } } }],
  ['the documents a reviewer reads', { ...FULL_PIPELINE, agents: { builder: { model: 'opus', effort: 'high' }, reviewer: { instructions: [], documents: { plan: 'always' } } } }],
];

describe('the content hash', () => {
  for (const [description, pipeline, , frozenContentHash] of FROZEN_PHASE_AND_CONTENT_HASHES) {
    test(`stays the frozen hash for ${description}`, () => {
      expect(PipelineUtil.contentHashOf(pipeline)).toBe(frozenContentHash);
    });
  }

  for (const [description, edited] of EDITS_OUTSIDE_THE_GATES.filter(([description]) => description !== 'the billing')) {
    test(`changes when only ${description} changes`, () => {
      expect(PipelineUtil.contentHashOf(edited)).not.toBe(PipelineUtil.contentHashOf(FULL_PIPELINE));
    });
  }

  test('changes when a gate, a phase order or a prepare step changes', () => {
    const baseHash = PipelineUtil.contentHashOf(FULL_PIPELINE);

    expect(PipelineUtil.contentHashOf({ ...FULL_PIPELINE, gates: [...FULL_PIPELINE.gates, { name: 'audit', run: 'bun audit' }] })).not.toBe(baseHash);
    expect(PipelineUtil.contentHashOf({ ...FULL_PIPELINE, phases: { ...FULL_PIPELINE.phases, review: [] } })).not.toBe(baseHash);
    expect(PipelineUtil.contentHashOf({ ...FULL_PIPELINE, prepare: [] })).not.toBe(baseHash);
  });

  test('keeps its hash when only the billing changes', () => {
    const { billing: _billing, ...unbilled } = FULL_PIPELINE;

    expect(PipelineUtil.contentHashOf(unbilled)).toBe(PipelineUtil.contentHashOf(FULL_PIPELINE));
    expect(PipelineUtil.contentHashOf({ ...FULL_PIPELINE, billing: { mode: 'subscription' } })).toBe(PipelineUtil.contentHashOf(FULL_PIPELINE));
  });
});

describe('the instructions a role reads', () => {
  test('gives the default list of a role with no settings or no list', () => {
    expect(PipelineUtil.resolvedInstructionsOf(null, 'reReviewer')).toEqual([
      { kind: 'constitution' }, { kind: 'default-brief', role: 'reviewer' }, { kind: 'default-brief', role: 'reReviewer' },
    ]);
    expect(PipelineUtil.resolvedInstructionsOf(FULL_PIPELINE, 'builder')).toEqual([{ kind: 'constitution' }, { kind: 'default-brief', role: 'builder' }]);
    expect(PipelineUtil.resolvedInstructionsOf(FULL_PIPELINE, 'assistant')).toEqual([{ kind: 'default-brief', role: 'assistant' }]);
  });

  test('keeps an explicit empty list empty, for the caller to replace with the built-in brief', () => {
    expect(PipelineUtil.resolvedInstructionsOf(FULL_PIPELINE, 'reviewer')).toEqual([]);
  });

  test('gives an explicit list as written, in its order', () => {
    const instructions: InstructionEntry[] = [{ kind: 'file', path: 'docs/intake.md' }, { kind: 'default-brief', role: 'productOwner' }];
    const listed: Pipeline = { ...FULL_PIPELINE, agents: { productOwner: { instructions } } };

    expect(PipelineUtil.resolvedInstructionsOf(listed, 'productOwner')).toEqual(instructions);
  });
});
