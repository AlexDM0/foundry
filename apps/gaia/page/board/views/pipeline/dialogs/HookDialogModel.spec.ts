/**
 * A hook dialog's model: a placed hook's form saves the same hook back, a new one starts from the forge's rules, a refusal of the forge
 * falls under the field it names, the dialog's own refusals and its primary's reasons, and the files before and after the hook.
 */
import { describe, expect, test } from 'bun:test';

import { ARCHITECTURE_CHECK_HOOK, POST_TO_STOREFRONT_HOOK, STAGING_SMOKE_HOOK } from '../../../testing/ExampleHooksFixture.ts';
import { EXAMPLE_HOOK_RULES }                                                   from '../../../testing/HookRulesFixture.ts';
import { exampleRecordDefinition }                                              from '../../../testing/PipelineFixture.ts';
import { HookDialogModel }                                                      from './HookDialogModel.ts';

const DEFINITION = exampleRecordDefinition();

describe('a hook\'s form', () => {
  test('saves a placed hook back unchanged, an agent and a script alike', () => {
    for (const hook of [ARCHITECTURE_CHECK_HOOK, POST_TO_STOREFRONT_HOOK, STAGING_SMOKE_HOOK]) {
      const { hookId, ...fields } = hook;
      expect([hookId, HookDialogModel.fieldsOf(HookDialogModel.formOf(hook, EXAMPLE_HOOK_RULES))]).toEqual([hookId, fields]);
    }
  });

  test('a new hook starts from the forge\'s rules, its name empty, and done by you saves nothing', () => {
    const form = HookDialogModel.formOf(null, EXAMPLE_HOOK_RULES);
    expect([form.name, form.workDoneBy, form.model, form.boundTurns, form.boundMinutes, form.returnCount]).toEqual(['', 'agent', 'sonnet', 20, 1, 2]);
    expect(HookDialogModel.fieldsOf({ ...form, workDoneBy: 'you' })).toBeNull();
  });
});

describe('a hook dialog\'s refusals', () => {
  test('a refusal of the forge falls under the field and the entry it names, else at the hook', () => {
    expect(HookDialogModel.fieldRefusalOf('No.', 'delivers[2]')).toEqual({ field: 'delivers', index: 2, text: 'No.' });
    expect(HookDialogModel.fieldRefusalOf('No.', 'boundTurns')).toEqual({ field: 'bound', index: null, text: 'No.' });
    expect(HookDialogModel.fieldRefusalOf('No.', null)).toEqual({ field: 'hook', index: null, text: 'No.' });
    expect(HookDialogModel.fieldRefusalOf('No.', 'unknown')).toEqual({ field: 'hook', index: null, text: 'No.' });
  });

  test('the primary waits for a name and a command, a domain, a file name it may save, and a forge refusal\'s field to change', () => {
    const script = { ...HookDialogModel.formOf(null, EXAMPLE_HOOK_RULES), workDoneBy: 'script' as const };
    const reasonOf = (form: typeof script, forge = null as Parameters<typeof HookDialogModel.primaryReasonOf>[2]) => HookDialogModel.primaryReasonOf(
      form,
      HookDialogModel.localRefusalsOf(form, DEFINITION, null, true),
      forge,
    );
    expect(reasonOf(script)).toBe('Give it a name and a command');
    expect(reasonOf({ ...script, name: 'Post' })).toBe('Give it a command');
    const named = { ...script, name: 'Post', command: 'bun post.ts' };
    expect(reasonOf({ ...named, reachesNetwork: true })).toBe('Name a domain to save');
    expect(reasonOf({ ...named, delivers: [{ fileName: 'plan.md', expects: 'exactly-one' }] })).toBe('Change the refused file name to save');
    expect(reasonOf(named, { field: 'secrets', index: null, text: 'No.' })).toBe('Change the refused secrets to save');
    expect(reasonOf(named)).toBeUndefined();
  });

  test('a file another row delivers names that row', () => {
    const form = { ...HookDialogModel.formOf(null, EXAMPLE_HOOK_RULES), delivers: [{ fileName: 'architecture-report.md', expects: 'exactly-one' as const }] };
    expect(HookDialogModel.localRefusalsOf(form, DEFINITION, null, true).delivers).toEqual(['architecture-report.md is already delivered by Architecture check.']);
    expect(HookDialogModel.localRefusalsOf(form, DEFINITION, 'hook-2', false).delivers).toEqual([undefined]);
  });
});

describe('the files a hook may read', () => {
  test('before it: the constitution and what the rows before it deliver; after it: the rest', () => {
    const { before, after } = HookDialogModel.listedFilesOf(DEFINITION, 'after-the-build', 'hook-2');
    expect(before.map((file) => file.fileName)).toEqual(['constitution.md', 'spec.md', 'plan.md', 'illustration-*.html', 'notes-*.md', 'test-criteria.md']);
    expect(after.map((file) => `${file.fileName} ${file.source}`)).toEqual(['changelog-note.md Changelog note']);
  });
});
