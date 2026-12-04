/**
 * The hook points' drawn set, the dialog's subtitle per hook point, and where a hook may land: by the forge's
 * offers, so a hook that reads the code never lands before the build and one that returns the work never after the merge.
 */
import { describe, expect, test } from 'bun:test';

import { ARCHITECTURE_CHECK_HOOK, CHANGELOG_NOTE_HOOK }         from '../../../testing/ExampleHooksFixture.ts';
import { EXAMPLE_HOOK_RULES }                                   from '../../../testing/HookRulesFixture.ts';
import { exampleRecordDefinition, REVIEW_OFF_DRAFT_DEFINITION } from '../../../testing/PipelineFixture.ts';
import { HOOK_POINTS_IN_RUN_ORDER }                             from '../../../utils/HookPointNameUtil.ts';
import { HookPointModel }                                       from './HookPointModel.ts';

const DEFINITION = exampleRecordDefinition();

const SINGLE_TICKET = exampleRecordDefinition({ ticketPhase: { ...DEFINITION.ticketPhase, route: 'single-ticket' } });

describe('the hook points', () => {
  test('are drawn while live or dormant with a kept hook, and never where the Review phase is off', () => {
    expect(HookPointModel.hookPointIsDrawn('after-the-review', REVIEW_OFF_DRAFT_DEFINITION)).toBe(false);
    expect(HookPointModel.hookPointIsDrawn('after-approve-the-code', REVIEW_OFF_DRAFT_DEFINITION)).toBe(true);
    const keepsNothing = exampleRecordDefinition({ ...SINGLE_TICKET, hookPoints: { ...DEFINITION.hookPoints, 'after-the-plan': [] } });
    expect(HookPointModel.hookPointIsDrawn('after-the-plan', keepsNothing)).toBe(false);
  });

  test('say where a hook there runs, as its dialog\'s subtitle', () => {
    expect(HookPointModel.subtitleOf('after-the-build', DEFINITION)).toBe('Runs after the build, before review');
    expect(HookPointModel.subtitleOf('after-the-plan', DEFINITION)).toBe('Runs after the plan, before your approval');
    expect(HookPointModel.subtitleOf('after-approve-the-code', DEFINITION)).toBe('Runs after Approve the code, before the merge');
    expect(HookPointModel.subtitleOf('after-the-merge', DEFINITION)).toBe('Runs after the merge, once the ticket is on main');
    expect(HookPointModel.subtitleOf('after-the-build', REVIEW_OFF_DRAFT_DEFINITION)).toBe('Runs after the build, before the merge');
  });
});

describe('where a hook may land', () => {
  test('a hook that reads the code and returns the work lands where it is, after the review and after Approve the code', () => {
    expect(HookPointModel.landingHookPointsOf(ARCHITECTURE_CHECK_HOOK, DEFINITION, EXAMPLE_HOOK_RULES)).toEqual(['after-the-build', 'after-the-review', 'after-approve-the-code']);
  });

  test('a hook that never blocks and reads no code lands at every drawn hook point', () => {
    expect(HookPointModel.landingHookPointsOf(CHANGELOG_NOTE_HOOK, DEFINITION, EXAMPLE_HOOK_RULES)).toEqual([...HOOK_POINTS_IN_RUN_ORDER]);
  });
});
