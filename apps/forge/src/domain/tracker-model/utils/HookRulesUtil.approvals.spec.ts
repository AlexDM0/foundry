/**
 * The hooks' refusals where approvals and forge's own files meet them, each beside the twin it lets through: `meta.json` in a hook's
 * Context or Reads at every hook point, the notes of the reviews of the code only after Approve the code and after the merge; a hook done by
 * User reading what earlier rows deliver and the code only where it exists; and the move check of each approval's own "You must sign off".
 */
import { describe, expect, test } from 'bun:test';

import type { HookPointName } from '../@types/HookPoint.ts';
import type {
  AgentHook,
  HookAtAHookPoint,
  PipelineDefinition,
  ScriptHook,
  SignOffHook
} from '../@types/Pipeline.ts';
import { HOOK_POINT_NAMES }                        from '../constants/HookPointVocabulary.ts';
import { HookRulesUtil }                           from './HookRulesUtil.ts';
import { type PlacedHook, PipelineDefinitionUtil } from './PipelineDefinitionUtil.ts';

function agentHookOf(overrides: Partial<AgentHook> = {}): AgentHook {
  return { hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check'), ...overrides };
}

function scriptHookOf(overrides: Partial<ScriptHook> = {}): ScriptHook {
  return {
    hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Staging smoke'), command: 'bun run smoke:staging', ...overrides,
  };
}

function signOffHookOf(overrides: Partial<SignOffHook> = {}): SignOffHook {
  return { hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Check the build'), ...overrides };
}

function definitionWith(placements: readonly (readonly [HookPointName, HookAtAHookPoint])[]): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  for (const [hookPoint, hook] of placements) definition.hookPoints[hookPoint].push(hook);
  return definition;
}

function placedHookNamed(definition: PipelineDefinition, hookId: string): PlacedHook {
  const placed = PipelineDefinitionUtil.placedHooksOf(definition).find((candidate) => candidate.hook.hookId === hookId);
  if (placed === undefined) throw new Error(`expected the hook ${hookId}`);
  return placed;
}

const RECORD = { kind: 'kept-by-forge', file: 'meta.json' } as const;
const NOTES = { kind: 'kept-by-forge', file: 'code-approval-notes' } as const;

describe('forge\'s own files in a hook\'s Context or Reads', () => {
  test('meta.json may be read by an agent hook and a script hook at every hook point', () => {
    for (const hookPoint of HOOK_POINT_NAMES) {
      expect(HookRulesUtil.updateProblemOf(definitionWith([[hookPoint, agentHookOf({ context: [RECORD] })]]))).toBeNull();
      expect(HookRulesUtil.updateProblemOf(definitionWith([[hookPoint, scriptHookOf({ reads: [RECORD] })]]))).toBeNull();
    }
  });

  test('the notes of the reviews of the code may be read after Approve the code and after the merge, and nowhere before', () => {
    for (const hookPoint of ['after-approve-the-code', 'after-the-merge'] as const) {
      expect(HookRulesUtil.updateProblemOf(definitionWith([[hookPoint, agentHookOf({ context: [NOTES] })]]))).toBeNull();
    }
    for (const hookPoint of ['after-the-ticket', 'after-the-build', 'after-the-review'] as const) {
      expect(HookRulesUtil.updateProblemOf(definitionWith([[hookPoint, scriptHookOf({ reads: [NOTES] })]]))).toEqual({
        code: 'reads-what-nothing-earlier-delivers', field: `definition.hookPoints.${hookPoint}[0].reads[0]`, readerName: 'Staging smoke', fileName: 'code-approval-notes-*.md',
      });
    }
  });

  test('meta.json named as a delivered file is refused, as no row delivers it', () => {
    const definition = definitionWith([['after-the-build', agentHookOf({ context: [{ kind: 'delivered-file', fileName: 'meta.json' }] })]]);
    expect(HookRulesUtil.updateProblemOf(definition)).toMatchObject({ code: 'reads-what-nothing-earlier-delivers', fileName: 'meta.json' });
  });
});

describe('a hook done by User', () => {
  test('it stands at every hook point but after the merge, where it would hold a ticket already on main', () => {
    const signsOffTheTicket = signOffHookOf({ mustSignOff: [{ kind: 'delivered-file', fileName: 'ticket.md' }] });
    for (const hookPoint of HOOK_POINT_NAMES.filter((name) => name !== 'after-the-merge')) {
      expect(HookRulesUtil.placementProblemOf(signsOffTheTicket, hookPoint, 'hook')).toBeNull();
    }
    expect(HookRulesUtil.placementProblemOf(signsOffTheTicket, 'after-the-merge', 'hook')).toEqual({ code: 'blocks-after-the-merge', field: 'hook.workDoneBy' });
  });

  test('it may sign off the code where the code exists, and not before the build', () => {
    const signsOffTheCode = signOffHookOf({ mustSignOff: [{ kind: 'the-code' }] });
    expect(HookRulesUtil.placementProblemOf(signsOffTheCode, 'after-the-build', 'hook')).toBeNull();
    expect(HookRulesUtil.placementProblemOf(signsOffTheCode, 'after-the-ticket', 'hook'))
      .toEqual({ code: 'reads-the-code-before-it-exists', field: 'hook.mustSignOff[0]', hookPoint: 'after-the-ticket' });
  });

  test('it signs off what a row before it delivers, and not a file only a later row delivers', () => {
    const readsTheTicket = definitionWith([['after-the-build', signOffHookOf({ mustSignOff: [{ kind: 'delivered-file', fileName: 'ticket.md' }] })]]);
    expect(HookRulesUtil.updateProblemOf(readsTheTicket)).toBeNull();
    const readsTheReview = definitionWith([['after-the-build', signOffHookOf({ mustSignOff: [{ kind: 'delivered-file', fileName: 'review.md' }] })]]);
    readsTheReview.reviewPhase.reviewer.delivers = [{ fileName: 'review.md', expects: { kind: 'exactly-one' } }];
    expect(HookRulesUtil.updateProblemOf(readsTheReview)).toEqual({
      code: 'reads-what-nothing-earlier-delivers', field: 'definition.hookPoints.after-the-build[0].mustSignOff[0]', readerName: 'Check the build', fileName: 'review.md',
    });
  });
});

describe('the move check reads each approval\'s own lists', () => {
  const deliversTestCriteria = (): AgentHook => agentHookOf({ hookId: 'hook-2', delivers: [{ fileName: 'test-criteria.md', expects: { kind: 'exactly-one' } }] });

  test('a hook moved after an approval that signs off a file it delivers is refused', () => {
    const definition = definitionWith([['after-the-ticket', deliversTestCriteria()]]);
    definition.ticketPhase.route = 'spec-then-plan';
    definition.ticketPhase.planApproval.mustSignOff.push({ kind: 'delivered-file', fileName: 'test-criteria.md' });
    const changedEntry = { kind: 'delivered-file', fileName: 'test-criteria.md' } as const;
    const refusal = { code: 'moved-after-its-sign-off', changedEntry, approvalName: 'Approve the plan and test criteria' };
    expect(HookRulesUtil.signOffProblemOf(definition, placedHookNamed(definition, 'hook-2'))).toMatchObject(refusal);
  });

  test('a file the approval only shows in You also see does not hold the hook back', () => {
    const definition = definitionWith([['after-the-ticket', deliversTestCriteria()]]);
    definition.ticketPhase.planApproval.alsoSee.push({ kind: 'delivered-file', fileName: 'test-criteria.md' });
    expect(HookRulesUtil.signOffProblemOf(definition, placedHookNamed(definition, 'hook-2'))).toBeNull();
  });

  test('a file the step delivers that its approval does not sign off does not hold the hook back', () => {
    const deliversNotes = agentHookOf({ hookId: 'hook-2', delivers: [{ fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } }] });
    const definition = definitionWith([['after-the-ticket', deliversNotes]]);
    definition.ticketPhase.ticket.delivers.push({ fileName: 'notes-1.md', expects: { kind: 'exactly-one' } });
    expect(HookRulesUtil.signOffProblemOf(definition, placedHookNamed(definition, 'hook-2'))).toBeNull();
  });

  test('a hook that changes the code, placed after a hook done by User that signs the code off, is refused', () => {
    const changesTheCode = agentHookOf({ hookId: 'hook-2', codeAccess: 'worktree' });
    const definition = definitionWith([['after-the-build', signOffHookOf({ mustSignOff: [{ kind: 'the-code' }] })], ['after-the-build', changesTheCode]]);
    const refusal = { code: 'moved-after-its-sign-off', changedEntry: { kind: 'the-code' }, approvalName: 'Check the build' };
    expect(HookRulesUtil.signOffProblemOf(definition, placedHookNamed(definition, 'hook-2'))).toMatchObject(refusal);
    const before = definitionWith([['after-the-build', changesTheCode], ['after-the-build', signOffHookOf({ mustSignOff: [{ kind: 'the-code' }] })]]);
    expect(HookRulesUtil.signOffProblemOf(before, placedHookNamed(before, 'hook-2'))).toBeNull();
  });
});
