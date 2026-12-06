/**
 * The edit a dialog left, as the forge keeps it: it checks only the edit's kind, so a step's fields are each taken where they hold a
 * value of their type and passed over otherwise, and a hook is taken only whole, for the same hook or a new one at the same hook point,
 * with every field its work has.
 */
import { describe, expect, test } from 'bun:test';

import { ARCHITECTURE_CHECK_HOOK, STAGING_SMOKE_HOOK } from '../../../testing/ExampleHooksFixture.ts';
import { EXAMPLE_HOOK_RULES }                          from '../../../testing/HookRulesFixture.ts';
import { LeftDialogEditUtil }                          from './LeftDialogEditUtil.ts';

const { hookId: _architectureCheckId, ...ARCHITECTURE_CHECK_FIELDS } = ARCHITECTURE_CHECK_HOOK;
const { hookId: _stagingSmokeId, ...STAGING_SMOKE_FIELDS } = STAGING_SMOKE_HOOK;

describe('an agent step\'s left Save', () => {
  test('takes each field that holds a value of its type and passes over the others', () => {
    const left = {
      kind:       'save-agent-step',
      stepKey:    'plan',
      name:       'Plan, as left',
      model:      'opus',
      context:    [{ kind: 'constitution' }],
      delivers:   'plan.md',
      boundTurns: 12.5,
      effort:     null,
    };
    expect(LeftDialogEditUtil.agentStepFieldsOf(left, 'plan')).toEqual({ name: 'Plan, as left', model: 'opus', context: [{ kind: 'constitution' }] });
  });

  test('passes over a Delivers whose entry has no expectation, and a Save of another step or another kind', () => {
    const left = { kind: 'save-agent-step', stepKey: 'plan', delivers: [{ fileName: 'plan.md' }] };
    expect(LeftDialogEditUtil.agentStepFieldsOf(left, 'plan')).toEqual({});
    expect(LeftDialogEditUtil.agentStepFieldsOf({ kind: 'save-agent-step', stepKey: 'builder', name: 'Builder, as left' }, 'plan')).toEqual({});
    expect(LeftDialogEditUtil.agentStepFieldsOf({ kind: 'save-hook', stepKey: 'plan', name: 'Plan, as left' }, 'plan')).toEqual({});
  });
});

describe('a hook\'s left Save', () => {
  test('is the hook it holds, for the same hook, with every field of its work', () => {
    expect(LeftDialogEditUtil.hookFieldsOf({ kind: 'save-hook', hookId: 'hook-2', hook: ARCHITECTURE_CHECK_FIELDS }, 'hook-2', EXAMPLE_HOOK_RULES))
      .toEqual(ARCHITECTURE_CHECK_FIELDS);
    expect(LeftDialogEditUtil.hookFieldsOf({ kind: 'save-hook', hookId: 'hook-3', hook: STAGING_SMOKE_FIELDS }, 'hook-3', EXAMPLE_HOOK_RULES))
      .toEqual(STAGING_SMOKE_FIELDS);
  });

  test('is none for another hook, a hook cut short, a field of another type, or a work the rules do not name', () => {
    const withoutDelivers = Object.fromEntries(Object.entries(ARCHITECTURE_CHECK_FIELDS).filter(([field]) => field !== 'delivers'));
    const leftHooks = [
      { hookId: 'hook-9', hook: ARCHITECTURE_CHECK_FIELDS },
      { hookId: 'hook-2', hook: { name: 'Architecture check', workDoneBy: 'agent' } },
      { hookId: 'hook-2', hook: withoutDelivers },
      { hookId: 'hook-2', hook: { ...ARCHITECTURE_CHECK_FIELDS, network: { kind: 'reaches' } } },
      { hookId: 'hook-2', hook: { ...ARCHITECTURE_CHECK_FIELDS, boundTurns: '40' } },
      { hookId: 'hook-2', hook: { ...ARCHITECTURE_CHECK_FIELDS, workDoneBy: 'robot' } },
    ];
    for (const left of leftHooks) expect(LeftDialogEditUtil.hookFieldsOf({ kind: 'save-hook', ...left }, 'hook-2', EXAMPLE_HOOK_RULES)).toBeNull();
  });
});

describe('a left "Add a hook"', () => {
  test('is the new hook it holds at the same hook point, with every field of its work', () => {
    const left = { kind: 'add-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK_FIELDS };
    expect(LeftDialogEditUtil.addedHookFieldsOf(left, 'after-the-build', EXAMPLE_HOOK_RULES)).toEqual(ARCHITECTURE_CHECK_FIELDS);
  });

  test('is none at another hook point, for a Save of a placed hook, or for a hook cut short', () => {
    expect(LeftDialogEditUtil.addedHookFieldsOf({ kind: 'add-hook', hookPoint: 'after-the-review', hook: ARCHITECTURE_CHECK_FIELDS }, 'after-the-build', EXAMPLE_HOOK_RULES))
      .toBeNull();
    expect(LeftDialogEditUtil.addedHookFieldsOf({ kind: 'save-hook', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK_FIELDS }, 'after-the-build', EXAMPLE_HOOK_RULES))
      .toBeNull();
    expect(LeftDialogEditUtil.addedHookFieldsOf({ kind: 'add-hook', hookPoint: 'after-the-build', hook: { name: 'Lint check' } }, 'after-the-build', EXAMPLE_HOOK_RULES))
      .toBeNull();
  });
});
