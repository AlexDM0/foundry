/**
 * Each refusal of a hook that "Update pipeline" or a dialog makes, stated as a claim beside the twin it lets through: where a hook may stand,
 * what it may read and deliver, and a move past the approval that signs off what it delivers. A dormant deliverer still delivers.
 */
import { describe, expect, test } from 'bun:test';

import type { HookPointName } from '../@types/HookPoint.ts';
import type {
  AgentHook,
  DeliversEntry,
  Hook,
  PipelineDefinition,
  ScriptHook
} from '../@types/Pipeline.ts';
import { HookRulesUtil }                           from './HookRulesUtil.ts';
import { type PlacedHook, PipelineDefinitionUtil } from './PipelineDefinitionUtil.ts';

function agentHookOf(overrides: Partial<AgentHook> = {}): AgentHook {
  const fields = PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check');
  if (fields.workDoneBy !== 'agent') throw new Error('expected an agent hook');
  return { hookId: 'hook-1', ...fields, ...overrides };
}

function scriptHookOf(overrides: Partial<ScriptHook> = {}): ScriptHook {
  const fields = PipelineDefinitionUtil.newHookFieldsOf('script', 'Staging smoke');
  if (fields.workDoneBy !== 'script') throw new Error('expected a script hook');
  return {
    hookId: 'hook-1', ...fields, command: 'bun run smoke:staging', ...overrides
  };
}

function definitionWith(placements: readonly (readonly [HookPointName, Hook])[], change: (definition: PipelineDefinition) => void = () => undefined): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  for (const [hookPoint, hook] of placements) definition.hookPoints[hookPoint].push(hook);
  change(definition);
  return definition;
}

function onlyPlacedHookOf(definition: PipelineDefinition): PlacedHook {
  const [placed] = PipelineDefinitionUtil.placedHooksOf(definition);
  if (placed === undefined) throw new Error('expected one placed hook');
  return placed;
}

const FIELD = 'definition.hookPoints.after-the-build[0]';

const RETURNS = { kind: 'returns-the-work', atMostTimes: 2 } as const;

describe('where a hook may stand', () => {
  test('a script hook that gets the code gets no secret; with no code it may', () => {
    expect(HookRulesUtil.placementProblemOf(scriptHookOf({ codeAccess: 'snapshot', secrets: ['EXAMPLE_TOKEN'] }), 'after-the-build', FIELD))
      .toEqual({ code: 'secret-beside-code', field: `${FIELD}.secrets` });
    expect(HookRulesUtil.placementProblemOf(scriptHookOf({ codeAccess: 'none', secrets: ['EXAMPLE_TOKEN'] }), 'after-the-build', FIELD)).toBeNull();
  });

  test('a hook may change the code only after the build and after the review', () => {
    for (const hookPoint of ['after-the-build', 'after-the-review'] as const) {
      expect(HookRulesUtil.placementProblemOf(agentHookOf({ codeAccess: 'worktree' }), hookPoint, FIELD)).toBeNull();
    }
    for (const hookPoint of ['after-approve-the-code', 'after-the-merge'] as const) {
      expect(HookRulesUtil.placementProblemOf(agentHookOf({ codeAccess: 'worktree' }), hookPoint, FIELD))
        .toEqual({ code: 'changes-code-at-this-hook-point', field: `${FIELD}.codeAccess`, hookPoint });
    }
  });

  test('a hook gets no code before Builder has run, and a snapshot from the build on', () => {
    for (const hookPoint of ['after-the-spec-or-ticket-step', 'after-the-plan', 'after-the-ticket'] as const) {
      expect(HookRulesUtil.placementProblemOf(agentHookOf({ codeAccess: 'snapshot' }), hookPoint, FIELD))
        .toEqual({ code: 'reads-the-code-before-it-exists', field: `${FIELD}.codeAccess`, hookPoint });
    }
    expect(HookRulesUtil.placementProblemOf(agentHookOf({ codeAccess: 'snapshot' }), 'after-the-merge', FIELD)).toBeNull();
  });

  test('a hook after the merge never blocks', () => {
    for (const whenItSaysNo of [{ kind: 'returns-the-work', atMostTimes: 2 }, { kind: 'halts-for-you' }] as const) {
      expect(HookRulesUtil.placementProblemOf(agentHookOf({ whenItSaysNo }), 'after-the-merge', FIELD)).toEqual({ code: 'blocks-after-the-merge', field: `${FIELD}.whenItSaysNo` });
    }
    expect(HookRulesUtil.placementProblemOf(agentHookOf(), 'after-the-merge', FIELD)).toBeNull();
  });

  test('a blocking hook after the ticket halts for you and never returns the work', () => {
    expect(HookRulesUtil.placementProblemOf(agentHookOf({ whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 } }), 'after-the-ticket', FIELD))
      .toEqual({ code: 'returns-the-work-after-the-ticket', field: `${FIELD}.whenItSaysNo` });
    expect(HookRulesUtil.placementProblemOf(agentHookOf({ whenItSaysNo: { kind: 'halts-for-you' } }), 'after-the-ticket', FIELD)).toBeNull();
    expect(HookRulesUtil.placementProblemOf(agentHookOf({ whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 } }), 'after-the-plan', FIELD)).toBeNull();
  });
});

describe('what a hook delivers', () => {
  test('a name another row delivers is refused at the hook, a name of its own is not', () => {
    const taken = definitionWith([['after-the-build', agentHookOf({ delivers: [{ fileName: 'ticket.md', expects: { kind: 'exactly-one' } }] })]]);
    expect(HookRulesUtil.deliversProblemOf(taken)).toEqual({
      code: 'delivered-by-another-row', field: `${FIELD}.delivers[0]`, fileName: 'ticket.md', deliveringRowName: 'Ticket'
    });
    const own = definitionWith([['after-the-build', agentHookOf({ delivers: [{ fileName: 'architecture-report.md', expects: { kind: 'exactly-one' } }] })]]);
    expect(HookRulesUtil.deliversProblemOf(own)).toBeNull();
  });

  test('a name a later step delivers is refused at that step, the later row, and named as the hook\'s', () => {
    const definition = definitionWith(
      [['after-the-spec-or-ticket-step', agentHookOf({ delivers: [{ fileName: 'risk-report.md', expects: { kind: 'exactly-one' } }] })]],
      (edited) => { edited.buildPhase.builder.delivers = [{ fileName: 'risk-report.md', expects: { kind: 'exactly-one' } }]; },
    );
    expect(HookRulesUtil.deliversProblemOf(definition)).toEqual({
      code: 'delivered-by-another-row', field: 'definition.buildPhase.builder.delivers[0]', fileName: 'risk-report.md', deliveringRowName: 'Architecture check'
    });
    const builderOwn = definitionWith(
      [['after-the-spec-or-ticket-step', agentHookOf({ delivers: [{ fileName: 'risk-report.md', expects: { kind: 'exactly-one' } }] })]],
      (edited) => { edited.buildPhase.builder.delivers = [{ fileName: 'build-notes.md', expects: { kind: 'exactly-one' } }]; },
    );
    expect(HookRulesUtil.deliversProblemOf(builderOwn)).toBeNull();
  });

  test('two hooks whose entries one name could match clash at "Update pipeline", at the later hook', () => {
    const definition = definitionWith([
      ['after-the-build', agentHookOf({ delivers: [{ fileName: 'report-*.md', expects: { kind: 'any-number', atMost: null } }] })],
      ['after-the-review', agentHookOf({ hookId: 'hook-2', name: 'Review notes', delivers: [{ fileName: '*-final.md', expects: { kind: 'any-number', atMost: null } }] })],
    ]);
    expect(HookRulesUtil.deliversProblemOf(definition)).toBeNull();
    expect(HookRulesUtil.updateProblemOf(definition)).toMatchObject({ code: 'delivered-by-two-rows', field: 'definition.hookPoints.after-the-review[0].delivers[0]' });
  });
});

describe('what a hook reads', () => {
  const readsPlan = (hookPoint: HookPointName, change?: (definition: PipelineDefinition) => void): PipelineDefinition => definitionWith(
    [[hookPoint, agentHookOf({ context: [{ kind: 'delivered-file', fileName: 'plan.md' }] })]],
    change,
  );

  test('a name nothing delivers before the hook is refused, also when a row delivers it only later', () => {
    expect(HookRulesUtil.updateProblemOf(readsPlan('after-the-build', (definition) => { definition.ticketPhase.plan.delivers = []; }))).toEqual({
      code: 'reads-what-nothing-earlier-delivers', field: `${FIELD}.context[0]`, readerName: 'Architecture check', fileName: 'plan.md'
    });
    expect(HookRulesUtil.updateProblemOf(readsPlan('after-the-spec-or-ticket-step'))).toMatchObject({ code: 'reads-what-nothing-earlier-delivers' });
  });

  test('a name whose only deliverer is on the route not taken is kept, dormant', () => {
    expect(readsPlan('after-the-build').ticketPhase.route).toBe('single-ticket');
    expect(HookRulesUtil.updateProblemOf(readsPlan('after-the-build'))).toBeNull();
  });

  test('a name an earlier hook delivers is read, and the constitution always is', () => {
    const definition = definitionWith([
      ['after-the-build', agentHookOf({ delivers: [{ fileName: 'architecture-report.md', expects: { kind: 'exactly-one' } }] })],
      ['after-the-review', agentHookOf({ hookId: 'hook-2', context: [{ kind: 'delivered-file', fileName: 'architecture-report.md' }, { kind: 'constitution' }] })],
    ]);
    expect(HookRulesUtil.updateProblemOf(definition)).toBeNull();
  });

  test('a hook that returns the work and reads nothing its phase delivers or changes is refused; the code counts as changed by Builder', () => {
    const readsTheTicketOnly = definitionWith([['after-the-build', agentHookOf({ context: [{ kind: 'delivered-file', fileName: 'ticket.md' }], whenItSaysNo: RETURNS })]]);
    const refusal = { code: 'returns-what-its-phase-cannot-change' as const, field: `${FIELD}.whenItSaysNo`, hookName: 'Architecture check' };
    expect(HookRulesUtil.updateProblemOf(readsTheTicketOnly)).toEqual(refusal);
    const readsTheCode = definitionWith([['after-the-build', agentHookOf({ codeAccess: 'snapshot', whenItSaysNo: RETURNS })]]);
    expect(HookRulesUtil.updateProblemOf(readsTheCode)).toBeNull();
  });

  test('after the plan, a hook that returns the work and reads the plan is the planner\'s to answer', () => {
    const readsThePlan = agentHookOf({ context: [{ kind: 'delivered-file', fileName: 'plan.md' }], whenItSaysNo: RETURNS });
    const definition = definitionWith([['after-the-plan', readsThePlan]], (edited) => { edited.ticketPhase.route = 'spec-then-plan'; });
    expect(HookRulesUtil.updateProblemOf(definition)).toBeNull();
  });
});

describe('a move past a sign-off', () => {
  test('a hook placed after the approval that signs off a file it could deliver is refused, before it is not', () => {
    const delivers = (): DeliversEntry[] => [{ fileName: '*.md', expects: { kind: 'any-number', atMost: null } }];
    const after = definitionWith([['after-the-ticket', agentHookOf({ delivers: delivers() })]]);
    expect(HookRulesUtil.signOffProblemOf(after, onlyPlacedHookOf(after))).toEqual({
      code:         'moved-after-its-sign-off',
      field:        'definition.hookPoints.after-the-ticket[0]',
      hookName:     'Architecture check',
      changedEntry: { kind: 'delivered-file', fileName: '*.md' },
      approvalName: 'Approve the ticket',
    });
    const before = definitionWith([['after-the-spec-or-ticket-step', agentHookOf({ delivers: delivers() })]]);
    expect(HookRulesUtil.signOffProblemOf(before, onlyPlacedHookOf(before))).toBeNull();
  });
});
