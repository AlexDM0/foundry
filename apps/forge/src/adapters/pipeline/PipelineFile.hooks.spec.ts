/**
 * The hooks of a stored definition: each hook point's list is read whole, a dormant one's too, and a hook a dialog would refuse in place is
 * refused at its field: no name or command, a bound or a count under one, the network with no domain, a secret to an agent hook or a name
 * that is no variable, and two hooks with one id or an id the counters never issued.
 */
import { describe, expect, test } from 'bun:test';

import { PipelineDefinitionUtil }    from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { pipelineDefinitionFixture } from '../../testing/BoardFixtures.ts';
import { PipelineFile }              from './PipelineFile.ts';

const AGENT_HOOK = { hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check') };

const SCRIPT_HOOK = { hookId: 'hook-2', ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Post to #storefront'), command: 'bun scripts/post.ts' };

const AGENT_FIELD = 'definition.hookPoints.after-the-build[0]';

const SCRIPT_FIELD = 'definition.hookPoints.after-the-build[1]';

function storedWith(agentHook: Record<string, unknown>, scriptHook: Record<string, unknown> = SCRIPT_HOOK): unknown {
  const definition: Record<string, unknown> = JSON.parse(JSON.stringify(pipelineDefinitionFixture()));
  definition['hookPoints'] = { ...(definition['hookPoints'] as object), 'after-the-build': [agentHook, scriptHook] };
  return definition;
}

function problemOf(stored: unknown): unknown {
  const reading = PipelineFile.definitionReadingOf(stored, 'definition');
  return reading.verdict === 'malformed' ? reading.problem : null;
}

describe('a stored definition\'s hooks', () => {
  test('read back as written, a dormant hook point keeping its list', () => {
    const stored = storedWith(AGENT_HOOK) as { hookPoints: Record<string, unknown[]> };
    stored.hookPoints['after-the-review'] = [{ ...AGENT_HOOK, hookId: 'hook-3', name: 'Review notes' }];

    const reading = PipelineFile.definitionReadingOf(stored, 'definition');

    expect(reading.verdict === 'readable' ? reading.definition.reviewPhase.enabled : null).toBe(false);
    expect(reading.verdict === 'readable' ? reading.definition.hookPoints : null).toEqual(stored.hookPoints as never);
  });

  test.each<[string, Record<string, unknown>, Record<string, unknown> | undefined, unknown]>([
    ['an empty name', { ...AGENT_HOOK, name: ' ' }, undefined, { code: 'has-no-name', field: AGENT_FIELD }],
    ['an empty command', AGENT_HOOK, { ...SCRIPT_HOOK, command: '' }, { code: 'has-no-command', field: SCRIPT_FIELD }],
    ['a bound in turns under one', { ...AGENT_HOOK, boundTurns: 0 }, undefined, { code: 'under-one', field: `${AGENT_FIELD}.boundTurns` }],
    ['a bound in minutes under one', AGENT_HOOK, { ...SCRIPT_HOOK, boundMinutes: 0 }, { code: 'under-one', field: `${SCRIPT_FIELD}.boundMinutes` }],
    [
      'a return count under one',
      { ...AGENT_HOOK, whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 0 } },
      undefined,
      { code: 'under-one', field: `${AGENT_FIELD}.whenItSaysNo.atMostTimes` },
    ],
    ['the network on with no domain', { ...AGENT_HOOK, network: { kind: 'reaches', domains: [] } }, undefined, { code: 'reaches-no-domain', field: `${AGENT_FIELD}.network` }],
    ['a secret to an agent hook', { ...AGENT_HOOK, secrets: ['EXAMPLE_TOKEN'] }, undefined, { code: 'secret-to-an-agent-hook', field: `${AGENT_FIELD}.secrets` }],
    [
      'a secret that names no variable',
      AGENT_HOOK,
      { ...SCRIPT_HOOK, secrets: ['EXAMPLE TOKEN'] },
      { code: 'not-a-variable-name', field: `${SCRIPT_FIELD}.secrets`, name: 'EXAMPLE TOKEN' },
    ],
    [
      'a script hook with the worktree',
      AGENT_HOOK,
      { ...SCRIPT_HOOK, codeAccess: 'worktree' },
      { code: 'not-one-of', field: `${SCRIPT_FIELD}.codeAccess`, choices: ['none', 'snapshot'] },
    ],
    ['two hooks with one id', AGENT_HOOK, { ...SCRIPT_HOOK, hookId: 'hook-1' }, { code: 'holds-an-identifier-twice', field: 'definition.hookPoints', identifier: 'hook-1' }],
  ])('%s is refused at its field', (_case, agentHook, scriptHook, problem) => {
    expect(problemOf(storedWith(agentHook, scriptHook))).toEqual(problem);
  });

  test('a secret to a script hook that reads no code is kept', () => {
    expect(problemOf(storedWith(AGENT_HOOK, { ...SCRIPT_HOOK, secrets: ['EXAMPLE_WEBHOOK_URL'] }))).toBeNull();
  });

  test('a hook id the counters never issued is refused, and one they did is not', () => {
    const reading = PipelineFile.definitionReadingOf(storedWith(AGENT_HOOK), 'definition');
    if (reading.verdict !== 'readable') throw new Error('expected a readable definition');
    expect(PipelineFile.identifiersIssuedReadingOf({ hooks: 1, gates: 2, prepareSteps: 1 }, 'identifiersIssued', reading.definition)).toEqual({
      verdict: 'malformed',
      problem: {
        code: 'identifier-not-issued', field: 'identifiersIssued.hooks', identifier: 'hook-2', issuedNumber: 1
      },
    });
    expect(PipelineFile.identifiersIssuedReadingOf({ hooks: 2, gates: 2, prepareSteps: 1 }, 'identifiersIssued', reading.definition).verdict).toBe('readable');
  });
});
