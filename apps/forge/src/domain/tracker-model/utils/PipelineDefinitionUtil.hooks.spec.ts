/**
 * The hooks of a definition beside its fields: a new board holds none, a new hook starts as its dialog draws it (an agent hook bound at 20
 * turns, a script hook at one minute), a draft with a hook differs from its base, and each hook is found by its id with its place.
 */
import { describe, expect, test } from 'bun:test';

import { HOOK_POINT_NAMES }       from '../constants/HookPointVocabulary.ts';
import { PipelineDefinitionUtil } from './PipelineDefinitionUtil.ts';

describe('a new hook', () => {
  test('done by an agent runs on Sonnet at Medium, 20 turns, reads nothing, gets no code and never blocks', () => {
    expect(PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check')).toEqual({
      name:         'Architecture check',
      workDoneBy:   'agent',
      model:        'sonnet',
      effort:       'medium',
      context:      [],
      codeAccess:   'none',
      delivers:     [],
      network:      { kind: 'does-not-reach' },
      boundTurns:   20,
      whenItSaysNo: { kind: 'never-blocks' },
    });
  });

  test('done by a script has one minute and no secret', () => {
    expect(PipelineDefinitionUtil.newHookFieldsOf('script', 'Staging smoke')).toMatchObject({
      workDoneBy: 'script', boundMinutes: 1, secrets: [], codeAccess: 'none'
    });
  });
});

describe('the hooks of a definition', () => {
  test('a new board holds an empty list at every hook point', () => {
    const { hookPoints } = PipelineDefinitionUtil.defaultDefinitionOf();
    expect(Object.keys(hookPoints)).toEqual([...HOOK_POINT_NAMES]);
    expect(Object.values(hookPoints).every((hooks) => hooks.length === 0)).toBe(true);
  });

  test('a definition with a hook is another pipeline, and its hook is found by id with its place and field', () => {
    const base = PipelineDefinitionUtil.defaultDefinitionOf();
    const withAHook = PipelineDefinitionUtil.defaultDefinitionOf();
    const hook = { hookId: 'hook-1' as const, ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check') };
    withAHook.hookPoints['after-the-review'].push(hook);

    expect(PipelineDefinitionUtil.definitionsAreEqual(base, withAHook)).toBe(false);
    expect(PipelineDefinitionUtil.placedHookAtAHookPointOf(withAHook, 'hook-1')).toEqual({
      hook, hookPoint: 'after-the-review', index: 0, field: 'definition.hookPoints.after-the-review[0]'
    });
    expect(PipelineDefinitionUtil.placedHookOf(withAHook, 'hook-2')).toBeNull();
  });
});
