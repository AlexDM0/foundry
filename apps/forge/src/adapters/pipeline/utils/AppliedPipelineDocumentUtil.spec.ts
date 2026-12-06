/**
 * The applied pipeline as the `gate` verbs print it. What matters: each phase names the gates its gate step places, the review and the
 * re-review after a conflict appear only while the review phase is on, every switch is printed, the board settings appear only where they
 * are stored, and the content hash moves with the definition and the settings but not with the billing.
 */
import { describe, expect, test } from 'bun:test';

import type { AppliedPipeline, BoardSettingsRecord, PipelineDefinition } from '../../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                                        from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { boardSettingsFixture, pipelineDefinitionFixture }               from '../../../testing/BoardFixtures.ts';
import { AppliedPipelineDocumentUtil }                                   from './AppliedPipelineDocumentUtil.ts';

function appliedOf(edit: (definition: PipelineDefinition) => void = () => undefined, boardSettings: BoardSettingsRecord = boardSettingsFixture()): AppliedPipeline {
  const definition = pipelineDefinitionFixture();
  edit(definition);
  return { definition, boardSettings };
}

describe('the applied pipeline the gate verbs print', () => {
  test('names in each phase the gates its gate step places, in the step\'s order, whether or not the step is on', () => {
    const applied = appliedOf((definition) => { definition.reviewPhase.reviewGates.enabled = false; });
    expect(AppliedPipelineDocumentUtil.documentOf(applied).phases).toEqual({ build: ['Example lint'], review: ['Example lint'], merge: ['Example lint', 'Example tests'] });
  });

  test('has no review and no re-review after a conflict while the review phase is off', () => {
    const document = AppliedPipelineDocumentUtil.documentOf(appliedOf());
    expect([document.review, document.airlock]).toEqual([undefined, undefined]);
  });

  test('names the review for the reviewer, with both re-review thresholds, while the review phase is on', () => {
    const document = AppliedPipelineDocumentUtil.documentOf(appliedOf((definition) => {
      definition.reviewPhase.enabled = true;
      definition.reviewPhase.reviewer.name = 'Example review';
      definition.reviewPhase.reReview.thresholdLines = 300;
      definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines = 120;
    }));
    expect(document.review).toEqual({ name: 'Example review', reReview: { thresholdLines: 300 } });
    expect(document.airlock).toEqual({ reReview: { thresholdLines: 120 } });
  });

  test('prints all four switches, User\'s approval of the code as the merge approval', () => {
    const document = AppliedPipelineDocumentUtil.documentOf(appliedOf((definition) => {
      definition.ticketPhase.ticketApproval.enabled = false;
      definition.ticketPhase.planApproval.enabled = false;
      definition.mergePhase.codeApprover = 'you-approve-the-code';
    }));
    expect(document.approvals).toEqual({
      tickets: false, spec: true, plan: false, merge: true
    });
  });

  test.each([['single-ticket', 'one-ticket'], ['spec-then-plan', 'spec-then-plan']] as const)('prints the route %p as the ticket writing %p', (route, ticketWriting) => {
    expect(AppliedPipelineDocumentUtil.documentOf(appliedOf((definition) => { definition.ticketPhase.route = route; })).ticketWriting).toBe(ticketWriting);
  });

  test('takes the billing, the agent\'s program, the tools, the Assistant\'s switch and the reach from the board settings', () => {
    const document = AppliedPipelineDocumentUtil.documentOf(appliedOf(undefined, boardSettingsFixture({
      billing:   { mode: 'api', maxBudgetUsd: 5 },
      agent:     { vendor: 'example-vendor', program: { follows: 'machine' } },
      tools:     [{ name: 'git', path: '/usr/bin/git' }],
      assistant: true,
      reach:     ['/packages/shared'],
    })));
    expect([document.billing, document.agent, document.tools, document.assistant, document.reach]).toEqual([
      { mode: 'api', maxBudgetUsd: 5 }, { vendor: 'example-vendor', program: { follows: 'machine' } }, [{ name: 'git', path: '/usr/bin/git' }], true, ['/packages/shared'],
    ]);
  });

  test('sets none of the board settings\' keys where the settings hold none, and the Assistant off', () => {
    const document = AppliedPipelineDocumentUtil.documentOf(appliedOf());
    expect(['billing', 'agent', 'tools', 'reach'].filter((key) => key in document)).toEqual([]);
    expect(document.assistant).toBe(false);
  });

  test('prints forge\'s default definition with no prepare step, no gate and no review', () => {
    const document = AppliedPipelineDocumentUtil.documentOf({ definition: PipelineDefinitionUtil.defaultDefinitionOf(), boardSettings: boardSettingsFixture() });
    expect([document.prepare, document.gates, document.phases, document.review]).toEqual([[], [], { build: [], review: [], merge: [] }, undefined]);
  });
});

describe('the hashes of the applied pipeline', () => {
  test('move the content hash with a change of the definition or a board setting, never with the billing', () => {
    const { contentHash } = AppliedPipelineDocumentUtil.hashesOf(appliedOf());
    expect(AppliedPipelineDocumentUtil.hashesOf(appliedOf((definition) => { definition.buildPhase.builder.model = 'haiku'; })).contentHash).not.toBe(contentHash);
    expect(AppliedPipelineDocumentUtil.hashesOf(appliedOf(undefined, boardSettingsFixture({ assistant: true }))).contentHash).not.toBe(contentHash);
    expect(AppliedPipelineDocumentUtil.hashesOf(appliedOf(undefined, boardSettingsFixture({ billing: { mode: 'api', maxBudgetUsd: 5 } }))).contentHash).toBe(contentHash);
  });

  test('move a phase\'s hash with its gates alone', () => {
    const { phaseHashes } = AppliedPipelineDocumentUtil.hashesOf(appliedOf());
    const moved = AppliedPipelineDocumentUtil.hashesOf(appliedOf((definition) => { definition.mergePhase.airlockMerge.placedGateIds = ['gate-2']; })).phaseHashes;
    expect([moved.build, moved.review, moved.merge === phaseHashes.merge]).toEqual([phaseHashes.build, phaseHashes.review, false]);
  });
});
