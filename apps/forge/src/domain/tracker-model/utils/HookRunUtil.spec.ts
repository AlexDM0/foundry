/**
 * The log reading of a hook's runs against its own contract: the version of what a hook reads, which a delivered file's new version and a new
 * commit change and the constitution never does, and the count of returns, which User's unhold gives back.
 */
import { describe, expect, test } from 'bun:test';

import type { LogRecord }    from '../@types/LogRecord.ts';
import type { TicketRecord } from '../@types/TicketRecord.ts';
import {
  agentHookOf,
  handedOverAt,
  HOOK_RUN_AT,
  scriptHookOf
} from '../testing/HookRunWorld.ts';
import { HookRunUtil } from './HookRunUtil.ts';

const AT = HOOK_RUN_AT;

function recordHolding(...files: [string, string][]): TicketRecord {
  return {
    formatVersion: 1,
    ticketNumber:  '001',
    entries:       files.map(([fileName, version]) => ({
      entry: 'artifact-version', fileName, version, byteCount: 1, at: AT, deliveredBy: { kind: 'kept-by-forge', rowId: 'plan' }
    })),
  };
}

describe('the version of what a hook reads', () => {
  test('is none for a hook that reads nothing of the ticket, the constitution included', () => {
    expect(HookRunUtil.readsVersionOf(scriptHookOf('hook-1', { reads: [{ kind: 'constitution' }] }), null, null)).toBeNull();
  });

  test('names the commit handed over for a hook that reads the code', () => {
    expect(HookRunUtil.readsVersionOf(agentHookOf('hook-1', { codeAccess: 'snapshot' }), handedOverAt('a'.repeat(40)), null)).toBe(`code ${'a'.repeat(40)}`);
  });

  test('names the green tree handed over without a commit, so new code after Approve the code is a new version', () => {
    const hook = agentHookOf('hook-1', { codeAccess: 'snapshot' });
    const first = HookRunUtil.readsVersionOf(hook, { commit: null, tree: 'b'.repeat(40), target: 'main' }, null);
    expect(first).toBe(`code tree ${'b'.repeat(40)}`);
    expect(HookRunUtil.readsVersionOf(hook, { commit: null, tree: 'c'.repeat(40), target: 'main' }, null)).not.toBe(first);
    expect(HookRunUtil.readsVersionOf(hook, null, null)).toBe('code none');
  });

  test('changes with a new version of a file it reads, and not with a file it does not read', () => {
    const hook = scriptHookOf('hook-1', { reads: [{ kind: 'delivered-file', fileName: 'plan*.md' }] });
    const first = HookRunUtil.readsVersionOf(hook, null, recordHolding(['plan.md', '1'.repeat(64)], ['notes.md', '2'.repeat(64)]));
    expect(HookRunUtil.readsVersionOf(hook, null, recordHolding(['plan.md', '1'.repeat(64)], ['notes.md', '3'.repeat(64)]))).toBe(first);
    expect(HookRunUtil.readsVersionOf(hook, null, recordHolding(['plan.md', '4'.repeat(64)]))).not.toBe(first);
  });

  test('names a file it reads that the ticket does not hold yet, so its first version is a change', () => {
    const hook = scriptHookOf('hook-1', { reads: [{ kind: 'delivered-file', fileName: 'plan.md' }] });
    expect(HookRunUtil.readsVersionOf(hook, null, null)).toBe('plan.md none');
  });
});

describe('the returns of a hook', () => {
  function returned(hookId: string): LogRecord {
    return {
      at: AT, kind: 'hook-point-left', ticketId: '001', fields: { hookPoint: 'after-the-build', how: 'returned', hookId }
    };
  }
  test('count each return of that hook on the ticket, and start again at User\'s unhold', () => {
    const unheld: LogRecord = {
      at: AT, kind: 'ticket-unheld', ticketId: '001', fields: {}
    };
    expect(HookRunUtil.returnsSoFarOf([returned('hook-1'), returned('hook-2'), returned('hook-1')], '001', 'hook-1')).toBe(2);
    expect(HookRunUtil.returnsSoFarOf([returned('hook-1'), unheld, returned('hook-1')], '001', 'hook-1')).toBe(1);
  });
});
