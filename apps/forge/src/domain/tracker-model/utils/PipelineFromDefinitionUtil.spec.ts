/**
 * A definition and the board settings in the shape a setup record's draft keeps, each field as Apply maps that shape into the record,
 * read backwards. No version applied is no pipeline.
 */
import { describe, expect, test } from 'bun:test';

import {
  boardSettingsFixture,
  gateDefinitionFixture,
  pipelineDefinitionFixture,
  pipelineVersionFixture,
  prepareStepFixture
} from '../../../testing/BoardFixtures.ts';
import type { PipelineDefinition }    from '../@types/Pipeline.ts';
import { PipelineDefinitionUtil }     from './PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil } from './PipelineFromDefinitionUtil.ts';

function definitionWith(edit: (definition: PipelineDefinition) => void): PipelineDefinition {
  const definition = pipelineDefinitionFixture();
  edit(definition);
  return definition;
}

const REVIEW_ON = definitionWith((definition) => {
  definition.reviewPhase.enabled = true;
  definition.reviewPhase.reviewer.name = 'Example review';
  definition.reviewPhase.reReview.thresholdLines = 300;
  definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines = 120;
});

describe('the bridge to today\'s pipeline', () => {
  test('writes the format of today\'s pipeline', () => {
    expect(PipelineFromDefinitionUtil.pipelineOf(pipelineDefinitionFixture(), null).version).toBe(5);
  });

  test('maps each prepare step\'s command to run and its folder to in, a step with no folder to none', () => {
    const definition = definitionWith((edited) => {
      edited.prepareSteps = [prepareStepFixture(), prepareStepFixture({
        prepareStepId: 'prepare-2', name: 'Example generate', command: 'bun run generate', folder: 'packages/example'
      })];
    });
    expect(PipelineFromDefinitionUtil.pipelineOf(definition, null).prepare).toEqual([
      { name: 'Example install', run: 'bun install --frozen-lockfile' },
      { name: 'Example generate', run: 'bun run generate', in: 'packages/example' },
    ]);
  });

  test('maps each gate\'s fields to today\'s keys, leaving out what is empty, off or null', () => {
    const definition = definitionWith((edited) => {
      edited.gates = [
        gateDefinitionFixture(),
        gateDefinitionFixture({
          gateId:                'gate-2',
          name:                  'Example tests',
          folder:                '/apps/example',
          command:               'bun test',
          fixCommand:            'bun run fix',
          network:               { kind: 'reaches', domains: ['registry.example.com'] },
          writesOutsideWorktree: ['~/.cache/example'],
          definedBy:             ['bunfig.toml'],
          forgeOnly:             true,
        }),
      ];
    });
    expect(PipelineFromDefinitionUtil.pipelineOf(definition, null).gates).toEqual([
      { name: 'Example lint', run: 'bun run lint' },
      {
        name:      'Example tests',
        run:       'bun test',
        fix:       'bun run fix',
        in:        '/apps/example',
        definedBy: ['bunfig.toml'],
        network:   ['registry.example.com'],
        writes:    ['~/.cache/example'],
        forgeOnly: true,
      },
    ]);
  });

  test('maps each gate step\'s placed ids to the names of its phase, in the step\'s order', () => {
    expect(PipelineFromDefinitionUtil.pipelineOf(pipelineDefinitionFixture(), null).phases).toEqual({
      build:  ['Example lint'],
      review: ['Example lint'],
      merge:  ['Example lint', 'Example tests'],
    });
  });

  test('gives a gate whose name an earlier gate or prepare step holds its id beside the name, so each name is one row\'s', () => {
    const definition = definitionWith((edited) => {
      edited.prepareSteps = [prepareStepFixture({ name: 'Example lint' })];
      edited.gates = [gateDefinitionFixture({ name: 'Example lint' }), gateDefinitionFixture({ gateId: 'gate-2', name: 'Example lint', command: 'bun run lint:strict' })];
    });
    const pipeline = PipelineFromDefinitionUtil.pipelineOf(definition, null);
    expect(pipeline.prepare.map((step) => step.name)).toEqual(['Example lint']);
    expect(pipeline.gates.map((gate) => gate.name)).toEqual(['Example lint (gate-1)', 'Example lint (gate-2)']);
    expect(pipeline.phases.merge).toEqual(['Example lint (gate-1)', 'Example lint (gate-2)']);
  });

  test('has no review and no re-review after a conflict while the review phase is off', () => {
    const pipeline = PipelineFromDefinitionUtil.pipelineOf(pipelineDefinitionFixture(), null);
    expect([pipeline.review, pipeline.airlock]).toEqual([undefined, undefined]);
  });

  test('maps the review phase on to a review named for the reviewer, with both re-review thresholds', () => {
    const pipeline = PipelineFromDefinitionUtil.pipelineOf(REVIEW_ON, null);
    expect(pipeline.review).toEqual({ name: 'Example review', reReview: { thresholdLines: 300 } });
    expect(pipeline.airlock).toEqual({ reReview: { thresholdLines: 120 } });
  });

  test('maps the agent steps\' models and efforts to their roles, the re-review step\'s to both re-reviewers', () => {
    const definition = definitionWith((edited) => {
      edited.ticketPhase.spec   = {
        ...edited.ticketPhase.spec, name: 'Spec', model: 'haiku', effort: 'low', delivers: []
      };
      edited.ticketPhase.plan   = {
        ...edited.ticketPhase.plan, name: 'Plan', model: 'fable', effort: 'max', delivers: []
      };
      edited.ticketPhase.ticket = {
        ...edited.ticketPhase.ticket, name: 'Ticket', model: 'haiku', effort: 'high', delivers: []
      };
      edited.buildPhase.builder = {
        ...edited.buildPhase.builder, name: 'Builder', model: 'sonnet', effort: 'xhigh', delivers: []
      };
      edited.reviewPhase.reviewer = {
        ...edited.reviewPhase.reviewer, name: 'Reviewer', model: 'opus', effort: 'low', delivers: []
      };
      edited.reviewPhase.reReview = {
        ...edited.reviewPhase.reReview, name: 'Re-review', model: 'sonnet', effort: 'high', thresholdLines: 750, delivers: []
      };
    });
    expect(PipelineFromDefinitionUtil.pipelineOf(definition, null).agents).toEqual({
      specAgent:          { model: 'haiku', effort: 'low' },
      planAgent:          { model: 'fable', effort: 'max' },
      builder:            { model: 'sonnet', effort: 'xhigh' },
      reviewer:           { model: 'opus', effort: 'low' },
      reReviewer:         { model: 'sonnet', effort: 'high' },
      conflictReReviewer: { model: 'sonnet', effort: 'high' },
    });
  });

  test('leaves the product owner, the pipeline agent and the Assistant on forge\'s fixed settings', () => {
    const { agents } = PipelineFromDefinitionUtil.pipelineOf(pipelineDefinitionFixture(), null);
    expect([agents?.productOwner, agents?.pipelineAgent, agents?.assistant]).toEqual([undefined, undefined, undefined]);
  });

  test('maps the three approval switches to their approvals, and User\'s approval of the code to the merge approval', () => {
    const definition = definitionWith((edited) => {
      edited.ticketPhase.ticketApproval.enabled = false;
      edited.ticketPhase.planApproval.enabled = false;
      edited.mergePhase.codeApprover = 'you-approve-the-code';
    });
    expect(PipelineFromDefinitionUtil.pipelineOf(definition, null).approvals).toEqual({
      tickets: false, spec: true, plan: false, merge: true
    });
    expect(PipelineFromDefinitionUtil.pipelineOf(pipelineDefinitionFixture(), null).approvals?.merge).toBe(false);
  });

  test.each([['single-ticket', 'one-ticket'], ['spec-then-plan', 'spec-then-plan']] as const)('maps the route %p to the ticket writing %p', (route, ticketWriting) => {
    expect(PipelineFromDefinitionUtil.pipelineOf(definitionWith((edited) => { edited.ticketPhase.route = route; }), null).ticketWriting).toBe(ticketWriting);
  });

  test('names no constitution, which stays at its default path', () => {
    expect(PipelineFromDefinitionUtil.pipelineOf(pipelineDefinitionFixture(), null).constitution).toBeUndefined();
  });

  test('takes the billing, the agent\'s program, the tools, the Assistant\'s switch and the reach from the board settings', () => {
    const boardSettings = boardSettingsFixture({
      billing:   { mode: 'api', maxBudgetUsd: 5 },
      agent:     { vendor: 'example-vendor', program: { follows: 'machine' } },
      tools:     [{ name: 'git', path: '/usr/bin/git' }],
      assistant: true,
      reach:     ['/packages/shared'],
    });
    const pipeline = PipelineFromDefinitionUtil.pipelineOf(pipelineDefinitionFixture(), boardSettings);
    expect([pipeline.billing, pipeline.agent, pipeline.tools, pipeline.assistant, pipeline.reach]).toEqual([
      { mode: 'api', maxBudgetUsd: 5 }, { vendor: 'example-vendor', program: { follows: 'machine' } }, [{ name: 'git', path: '/usr/bin/git' }], true, ['/packages/shared'],
    ]);
  });

  test('sets none of the board settings\' keys where the settings hold none', () => {
    const pipeline = PipelineFromDefinitionUtil.pipelineOf(pipelineDefinitionFixture(), boardSettingsFixture());
    expect(['billing', 'agent', 'tools', 'assistant', 'reach'].filter((key) => key in pipeline)).toEqual([]);
  });

  test('makes the default definition today\'s minimal pipeline with no gates, which counts as set', () => {
    const pipeline = PipelineFromDefinitionUtil.pipelineOf(PipelineDefinitionUtil.defaultDefinitionOf(), null);
    expect([pipeline.prepare, pipeline.gates, pipeline.phases, pipeline.review]).toEqual([[], [], { build: [], review: [], merge: [] }, undefined]);
  });
});

describe('the applied pipeline in the setup draft\'s shape', () => {
  test('is none where no version is applied', () => {
    expect(PipelineFromDefinitionUtil.setupShapeOf(null)).toBeNull();
  });

  test('is the applied version\'s definition with the board settings', () => {
    const version = pipelineVersionFixture();
    expect(PipelineFromDefinitionUtil.setupShapeOf({ definition: version.definition, boardSettings: boardSettingsFixture({ assistant: true }) }))
      .toEqual(PipelineFromDefinitionUtil.pipelineOf(version.definition, boardSettingsFixture({ assistant: true })));
  });
});
