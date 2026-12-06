/**
 * An agent step's Context against the rows before it, each refusal beside the twin it lets through: the pipeline forge proposes holds; a
 * file nothing delivers, or only a later row, is refused; a file whose only deliverer is on the route not taken or is off is kept, dormant.
 * And an edit that takes away the one deliverer of a file any reader names, a step, an approval or a hook of each kind of work.
 */
import { describe, expect, test } from 'bun:test';

import type {
  DeliversEntry,
  PipelineDefinition,
  SignOffHook,
  StepContextEntry
} from '../@types/Pipeline.ts';
import { PipelineDefinitionUtil } from './PipelineDefinitionUtil.ts';
import { ReaderRulesUtil }        from './ReaderRulesUtil.ts';

function fileEntry(fileName: string): StepContextEntry {
  return { kind: 'delivered-file', fileName };
}

function exactlyOne(fileName: string): DeliversEntry {
  return { fileName, expects: { kind: 'exactly-one' } };
}

function definitionWith(change: (definition: PipelineDefinition) => void): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  change(definition);
  return definition;
}

function signOffHookOf(overrides: Partial<SignOffHook> = {}): SignOffHook {
  return { hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Check the build'), ...overrides };
}

describe('an agent step\'s Context at "Update pipeline"', () => {
  test('the pipeline forge proposes holds on either route', () => {
    expect(ReaderRulesUtil.updateProblemOf(PipelineDefinitionUtil.defaultDefinitionOf())).toBeNull();
    expect(ReaderRulesUtil.updateProblemOf(definitionWith((definition) => {
      definition.ticketPhase.route = 'spec-then-plan';
    }))).toBeNull();
  });

  test('a file nothing delivers is refused at the step\'s entry', () => {
    const definition = definitionWith((edited) => {
      edited.buildPhase.builder.context.push(fileEntry('design.md'));
    });
    expect(ReaderRulesUtil.updateProblemOf(definition)).toEqual({
      code: 'reads-what-nothing-earlier-delivers', field: 'definition.buildPhase.builder.context[4]', readerName: 'Builder', fileName: 'design.md',
    });
  });

  test('a file only a later row delivers is refused; the same file read after it is not', () => {
    const readBeforeItIsDelivered = definitionWith((edited) => {
      edited.reviewPhase.reviewer.delivers = [exactlyOne('review.md')];
      edited.buildPhase.builder.context.push(fileEntry('review.md'));
    });
    expect(ReaderRulesUtil.updateProblemOf(readBeforeItIsDelivered)).toMatchObject({ code: 'reads-what-nothing-earlier-delivers', readerName: 'Builder', fileName: 'review.md' });
    const readAfterItIsDelivered = definitionWith((edited) => {
      edited.reviewPhase.reviewer.delivers = [exactlyOne('review.md')];
      edited.reviewPhase.reReview.context.push(fileEntry('review.md'));
    });
    expect(ReaderRulesUtil.updateProblemOf(readAfterItIsDelivered)).toBeNull();
  });

  test('the ticket\'s own document of the route not taken is kept, dormant', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    expect(definition.ticketPhase.route).toBe('single-ticket');
    expect(definition.buildPhase.builder.context).toContainEqual(fileEntry('spec.md'));
    expect(ReaderRulesUtil.updateProblemOf(definition)).toBeNull();
  });

  test('a file whose only deliverer is a step that is off is kept, dormant', () => {
    const definition = definitionWith((edited) => {
      edited.reviewPhase.reviewer.delivers = [exactlyOne('review.md')];
      edited.reviewPhase.reReview.context.push(fileEntry('review.md'));
    });
    expect(definition.reviewPhase.enabled).toBe(false);
    expect(ReaderRulesUtil.updateProblemOf(definition)).toBeNull();
  });

  test('the constitution needs no deliverer', () => {
    expect(ReaderRulesUtil.updateProblemOf(definitionWith((edited) => {
      edited.ticketPhase.spec.context = [{ kind: 'constitution' }];
    }))).toBeNull();
  });
});

describe('a Delivers entry a later row reads', () => {
  test('removing the one deliverer of a file an approval signs off is refused at the approval\'s entry', () => {
    const before = PipelineDefinitionUtil.defaultDefinitionOf();
    const after = definitionWith((edited) => {
      edited.ticketPhase.plan.delivers = [exactlyOne('outline.md')];
    });
    expect(ReaderRulesUtil.deliveryStillReadProblemOf(before, after)).toEqual({
      code: 'delivery-still-read', field: 'definition.ticketPhase.planApproval.mustSignOff[0]', fileName: 'plan.md', readerName: 'Approve the plan and test criteria',
    });
  });

  test('removing an entry no row reads, or that another row still delivers, is not refused', () => {
    const before = definitionWith((edited) => {
      edited.ticketPhase.plan.delivers.push({ fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } });
    });
    expect(ReaderRulesUtil.deliveryStillReadProblemOf(before, PipelineDefinitionUtil.defaultDefinitionOf())).toBeNull();
  });

  test('removing the one deliverer of a file a later step\'s Context names is refused at that step\'s entry', () => {
    const before = definitionWith((edited) => {
      edited.buildPhase.builder.delivers = [exactlyOne('build-notes.md')];
      edited.reviewPhase.reviewer.context.push(fileEntry('build-notes.md'));
    });
    const after = definitionWith((edited) => {
      edited.reviewPhase.reviewer.context.push(fileEntry('build-notes.md'));
    });
    expect(ReaderRulesUtil.deliveryStillReadProblemOf(before, after)).toEqual({
      code: 'delivery-still-read', field: 'definition.reviewPhase.reviewer.context[4]', fileName: 'build-notes.md', readerName: 'Reviewer',
    });
  });

  test('an agent hook\'s Context and a script hook\'s Reads keep the Delivers entry they name', () => {
    const agentHook = { hookId: 'hook-1' as const, ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check'), context: [fileEntry('build-notes.md')] };
    const scriptHook = {
      hookId: 'hook-1' as const, ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Staging smoke'), command: 'bun run smoke', reads: [fileEntry('build-notes.md')],
    };
    for (const hook of [agentHook, scriptHook]) {
      const before = definitionWith((edited) => {
        edited.buildPhase.builder.delivers = [exactlyOne('build-notes.md')];
        edited.hookPoints['after-the-build'].push(hook);
      });
      const after = structuredClone(before);
      after.buildPhase.builder.delivers = [];
      const listName = hook.workDoneBy === 'agent' ? 'context' : 'reads';
      expect(ReaderRulesUtil.deliveryStillReadProblemOf(before, after)).toEqual({
        code: 'delivery-still-read', field: `definition.hookPoints.after-the-build[0].${listName}[0]`, fileName: 'build-notes.md', readerName: hook.name,
      });
    }
  });

  test('a hook done by User keeps the Delivers entry it names as an approval does', () => {
    const before = definitionWith((edited) => {
      edited.buildPhase.builder.delivers = [exactlyOne('build-notes.md')];
      edited.hookPoints['after-the-build'].push(signOffHookOf({ mustSignOff: [{ kind: 'delivered-file', fileName: 'build-notes.md' }] }));
    });
    const after = structuredClone(before);
    after.buildPhase.builder.delivers = [];
    expect(ReaderRulesUtil.deliveryStillReadProblemOf(before, after)).toMatchObject({ code: 'delivery-still-read', readerName: 'Check the build', fileName: 'build-notes.md' });
  });

  test('a reader whose file was already undelivered is left to "Update pipeline"', () => {
    const before = definitionWith((edited) => {
      edited.buildPhase.builder.context.push(fileEntry('design.md'));
    });
    expect(ReaderRulesUtil.deliveryStillReadProblemOf(before, structuredClone(before))).toBeNull();
  });

  test('a file already undelivered does not hide a later entry of the same reader that loses its deliverer', () => {
    const before = definitionWith((edited) => {
      edited.buildPhase.builder.delivers = [exactlyOne('build-notes.md')];
      edited.reviewPhase.reviewer.context.push(fileEntry('design.md'), fileEntry('build-notes.md'));
    });
    const after = structuredClone(before);
    after.buildPhase.builder.delivers = [];
    expect(ReaderRulesUtil.deliveryStillReadProblemOf(before, after)).toEqual({
      code: 'delivery-still-read', field: 'definition.reviewPhase.reviewer.context[5]', fileName: 'build-notes.md', readerName: 'Reviewer',
    });
  });
});
