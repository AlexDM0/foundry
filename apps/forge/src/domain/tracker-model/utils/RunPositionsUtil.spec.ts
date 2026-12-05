/**
 * The rows before a reader, which every refusal of a hook and an approval reads: Approve the code signs off the code first, a hook done by
 * User signs off its own list and delivers nothing, a step a route does not run has no rows on it, and a deliverer counts only before.
 */
import { describe, expect, test } from 'bun:test';

import type { SignOffHook }       from '../@types/Pipeline.ts';
import { PipelineDefinitionUtil } from './PipelineDefinitionUtil.ts';
import { RunPositionsUtil }       from './RunPositionsUtil.ts';

const TICKET = { kind: 'delivered-file', fileName: 'ticket.md' } as const;

function signOffHookOf(overrides: Partial<SignOffHook> = {}): SignOffHook {
  return { hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Check the build'), ...overrides };
}

describe('what a row signs off', () => {
  test('Approve the code signs off the code first, then its own list', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    definition.mergePhase.codeApproval.mustSignOff = [TICKET];
    const approveTheCode = RunPositionsUtil.positionsOfRoute(definition, 'single-ticket').find((position) => position.stepKey === 'approve-the-code');
    expect(approveTheCode?.signsOff).toEqual([{ kind: 'the-code' }, TICKET]);
  });

  test('a hook done by User signs off its own list, delivers nothing and changes no code', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    definition.hookPoints['after-the-build'].push(signOffHookOf({ mustSignOff: [TICKET], alsoSee: [{ kind: 'constitution' }] }));
    const hook = RunPositionsUtil.positionsOfRoute(definition, 'single-ticket').find((position) => position.hookId === 'hook-1');
    expect(hook).toMatchObject({
      phase: 'build', rowName: 'Check the build', delivers: [], mayChangeTheCode: false, signsOff: [TICKET],
    });
  });

  test('a step that is no approval signs off nothing', () => {
    const builder = RunPositionsUtil.positionsOfRoute(PipelineDefinitionUtil.defaultDefinitionOf(), 'single-ticket').find((position) => position.stepKey === 'builder');
    expect(builder?.signsOff).toEqual([]);
  });
});

describe('the rows before a reader', () => {
  test('a step one route does not run has rows before it on the other route alone', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    const beforeTheSpecApproval = RunPositionsUtil.positionsBeforeStepOnEachRoute(definition, 'approve-the-spec');
    expect(beforeTheSpecApproval).toHaveLength(1);
    expect(beforeTheSpecApproval[0]?.map((position) => position.stepKey)).toContain('spec');
    expect(RunPositionsUtil.positionsBeforeStepOnEachRoute(definition, 'approve-the-code')).toHaveLength(2);
  });

  test('a file counts as delivered by a row before the reader, matched through its pattern, and not by a row after it', () => {
    const definition = PipelineDefinitionUtil.defaultDefinitionOf();
    definition.buildPhase.builder.delivers = [{ fileName: 'build-*.md', expects: { kind: 'any-number', atMost: null } }];
    const beforeTheCodeApproval = RunPositionsUtil.positionsBeforeStepOnEachRoute(definition, 'approve-the-code');
    expect(RunPositionsUtil.deliveredBefore(beforeTheCodeApproval, 'build-notes.md')).toBe(true);
    const beforeTheTicketApproval = RunPositionsUtil.positionsBeforeStepOnEachRoute(definition, 'approve-the-ticket');
    expect(RunPositionsUtil.deliveredBefore(beforeTheTicketApproval, 'build-notes.md')).toBe(false);
  });

  test('each hook point belongs to the phase it ends', () => {
    expect(RunPositionsUtil.phaseOfHookPoint('after-the-ticket')).toBe('ticket');
    expect(RunPositionsUtil.phaseOfHookPoint('after-the-review')).toBe('review');
    expect(RunPositionsUtil.phaseOfHookPoint('after-the-merge')).toBe('merge');
  });
});
