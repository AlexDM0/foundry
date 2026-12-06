/**
 * A hook's dialog in a happy-dom document: the fields of each kind of work, what the forge's rules offer at each hook point ("May change
 * the code" after the build and the review only, "Returns the work" not after the ticket, nothing blocking after the merge), every
 * refusal it draws in place by itself with its primary's reason, and the forge's refusal drawn at the field it names.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardPipelineDraftEditDocument }                                   from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { ARCHITECTURE_CHECK_HOOK, CHANGELOG_NOTE_HOOK, POST_TO_STOREFRONT_HOOK } from '../../../testing/ExampleHooksFixture.ts';
import { clickSettled }                                                          from '../../../testing/FakeControls.ts';
import { EXAMPLE_HOOK_RULES }                                                    from '../../../testing/HookRulesFixture.ts';
import { exampleRecordDefinition, PIPELINE_CHOICES_FIXTURE }                     from '../../../testing/PipelineFixture.ts';
import { HOOK_POINTS_IN_RUN_ORDER }                                              from '../../../utils/HookPointNameUtil.ts';
import { HookDialog, type HookDialogTarget, type HookEditAnswer }                from './HookDialog.tsx';

afterEach(cleanup);

interface RenderedHookDialog {
  readonly sent:     BoardPipelineDraftEditDocument[];
  readonly closings: () => number;
}

function renderHookDialog(target: HookDialogTarget, answer: HookEditAnswer = { verdict: 'applied' }): RenderedHookDialog {
  const sent: BoardPipelineDraftEditDocument[] = [];
  let closings = 0;
  render(
    <HookDialog
      target={target}
      definition={exampleRecordDefinition()}
      rules={EXAMPLE_HOOK_RULES}
      choices={PIPELINE_CHOICES_FIXTURE}
      onSend={(edit) => {
        sent.push(edit);
        return Promise.resolve(answer);
      }}
      onClose={() => {
        closings += 1;
      }}
    />,
  );
  return { sent, closings: () => closings };
}

function dialog(): HTMLElement {
  return screen.getByRole('dialog');
}

function primary(name: string): HTMLButtonElement {
  return within(dialog()).getByRole('button', { name }) as HTMLButtonElement;
}

function typeInto(name: string, value: string): void {
  fireEvent.change(within(dialog()).getByRole('textbox', { name }), { target: { value } });
}

describe('a new hook', () => {
  test('opens on an agent, its primary waiting for a name, and its code switch waiting for the code', () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    expect(within(dialog()).getByRole('radio', { name: 'Agent' })).toHaveProperty('checked', true);
    expect(primary('Add hook').disabled).toBe(true);
    expect(within(dialog()).getByText('Give it a name')).toBeDefined();
    expect(within(dialog()).getByText('No instructions yet')).toBeDefined();
    expect(within(dialog()).queryByRole('button', { name: /Write/ })).toBeNull();
    expect(within(dialog()).getByRole('switch', { name: 'May change the code' }).hasAttribute('disabled')).toBe(true);
    expect(within(dialog()).getByText('Give it the code first')).toBeDefined();
  });

  test('"May change the code" on works in the ticket\'s worktree, the code checkbox checked and fixed', async () => {
    const { sent } = renderHookDialog({ kind: 'add', hookPoint: 'after-the-review', reservedHookId: null });
    typeInto('Name', 'Fix the lint');
    await clickSettled(within(dialog()).getByRole('checkbox', { name: 'A snapshot of the code' }));
    await clickSettled(within(dialog()).getByRole('switch', { name: 'May change the code' }));
    const worktree = within(dialog()).getByRole('checkbox', { name: 'The ticket\'s worktree' });
    expect([(worktree as HTMLInputElement).checked, worktree.hasAttribute('disabled')]).toEqual([true, true]);
    expect(within(dialog()).getByText('Its commits pass the gates again.')).toBeDefined();
    await clickSettled(primary('Add hook'));
    expect(sent[0]?.kind === 'add-hook' && sent[0].hook.workDoneBy === 'agent' && sent[0].hook.codeAccess).toBe('worktree');
  });

  test('"May change the code" is not offered after Approve the code, and before the build the code cannot be had', () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-approve-the-code', reservedHookId: null });
    expect(within(dialog()).queryByRole('switch', { name: 'May change the code' })).toBeNull();
    cleanup();
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-plan', reservedHookId: null });
    expect(within(dialog()).getByRole('checkbox', { name: /A snapshot of the code/ }).hasAttribute('disabled')).toBe(true);
    expect(within(dialog()).getByText('No code exists before the build.')).toBeDefined();
    expect(within(dialog()).queryByRole('switch', { name: 'May change the code' })).toBeNull();
  });

  test('after the ticket a no can only halt; after the merge it cannot block at all', () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-ticket', reservedHookId: null });
    expect(within(dialog()).getByRole('radio', { name: 'Returns the work' }).hasAttribute('disabled')).toBe(true);
    expect(within(dialog()).getByRole('radio', { name: 'Halts for you' }).hasAttribute('disabled')).toBe(false);
    expect(within(dialog()).getByText('After the ticket, a no can only halt for you.')).toBeDefined();
    cleanup();
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-merge', reservedHookId: null });
    expect(['Returns the work', 'Halts for you'].map((name) => within(dialog()).getByRole('radio', { name }).hasAttribute('disabled'))).toEqual([true, true]);
    expect(within(dialog()).getByText('The ticket is on main; nothing after the merge holds it.')).toBeDefined();
    expect(within(dialog()).queryByRole('switch', { name: 'May change the code' })).toBeNull();
  });

  test('the script\'s card reads "Command"; it asks for a name and a command, and its Secrets wait while it gets the code', async () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    await clickSettled(within(dialog()).getByRole('radio', { name: 'Command' }));
    expect(within(dialog()).getByText('Give it a name and a command')).toBeDefined();
    expect(within(dialog()).getByRole('group', { name: 'Reads' })).toBeDefined();
    expect(within(dialog()).getByRole('button', { name: 'About how the script reads them' })).toBeDefined();
    expect(within(dialog()).getByRole('button', { name: 'Add a secret' })).toBeDefined();
    await clickSettled(within(dialog()).getByRole('checkbox', { name: 'A snapshot of the code' }));
    expect(within(dialog()).queryByRole('button', { name: 'Add a secret' })).toBeNull();
    expect(within(dialog()).getByText('Not for a hook that gets the code.')).toBeDefined();
  });

  test('the bound names its unit beside the stepper: turns for an agent, a minute or minutes for a command', async () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    const unitBesideTheStepper = (name: string): string | null => within(dialog()).getByRole('group', { name }).nextElementSibling?.textContent ?? null;
    expect(unitBesideTheStepper('Bound in turns')).toBe('turns');
    await clickSettled(within(dialog()).getByRole('radio', { name: 'Command' }));
    expect(unitBesideTheStepper('Bound in minutes')).toBe('minute');
    await clickSettled(within(dialog()).getByRole('button', { name: 'More minutes' }));
    expect(unitBesideTheStepper('Bound in minutes')).toBe('minutes');
  });

  test('done by you, it draws an approval\'s lists and "Show me" and no field of work, and waits for a file to sign off', async () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    await clickSettled(within(dialog()).getByRole('radio', { name: 'You' }));
    typeInto('Name', 'Look at it');
    expect(within(dialog()).getByText('Choose at least one file to sign off')).toBeDefined();
    expect(within(dialog()).queryByRole('group', { name: 'When it says no' })).toBeNull();
    expect(within(dialog()).queryByRole('switch', { name: 'Reaches the network' })).toBeNull();
    expect(within(dialog()).getByRole('group', { name: 'You also see' })).toBeDefined();
    expect(within(dialog()).getByRole('radiogroup', { name: 'Show me' })).toBeDefined();
    expect(primary('Add hook').disabled).toBe(true);
  });

  test('done by you after the build, it may sign off the code, and Add hook sends its lists alone', async () => {
    const { sent } = renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    await clickSettled(within(dialog()).getByRole('radio', { name: 'You' }));
    typeInto('Name', 'Look at it');
    const mustSignOff = within(dialog()).getByRole('group', { name: 'You must sign off' });
    fireEvent.click(within(mustSignOff).getByRole('button', { name: 'Choose an artifact' }));
    fireEvent.click(within(mustSignOff).getByRole('button', { name: /^The code of the ticket/ }));
    await clickSettled(primary('Add hook'));
    expect(sent).toEqual([{
      kind:      'add-hook',
      hookPoint: 'after-the-build',
      hook:      {
        name: 'Look at it', workDoneBy: 'you', mustSignOff: [{ kind: 'the-code' }], alsoSee: [], showMe: 'what-changed-since-signed-off',
      },
    }]);
  });

  test('done by you before the build, the code is not offered; after the merge, "You" cannot be picked', async () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-plan', reservedHookId: null });
    await clickSettled(within(dialog()).getByRole('radio', { name: 'You' }));
    const mustSignOff = within(dialog()).getByRole('group', { name: 'You must sign off' });
    fireEvent.click(within(mustSignOff).getByRole('button', { name: 'Choose an artifact' }));
    expect(within(mustSignOff).queryByRole('button', { name: /^The code of the ticket/ })).toBeNull();
    cleanup();
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-merge', reservedHookId: null });
    expect(within(dialog()).getByRole('radio', { name: 'You' }).hasAttribute('disabled')).toBe(true);
  });

  test('a refusal of the forge at a list of a hook done by you stands under that list', async () => {
    const refusal = { verdict: 'refused', refusal: 'No code exists before the build.', field: 'mustSignOff[0]' } as const;
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null }, refusal);
    await clickSettled(within(dialog()).getByRole('radio', { name: 'You' }));
    typeInto('Name', 'Look at it');
    const mustSignOff = within(dialog()).getByRole('group', { name: 'You must sign off' });
    fireEvent.click(within(mustSignOff).getByRole('button', { name: 'Choose an artifact' }));
    fireEvent.click(within(mustSignOff).getByRole('button', { name: 'plan.md Plan' }));
    await clickSettled(primary('Add hook'));
    expect(within(dialog()).getByRole('alert').textContent).toBe('No code exists before the build.');
    expect(within(dialog()).getByText('Change the refused file to save')).toBeDefined();
  });

  test('the network on without a domain is refused in place', async () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    typeInto('Name', 'Scan');
    await clickSettled(within(dialog()).getByRole('switch', { name: 'Reaches the network' }));
    expect(within(dialog()).getByRole('alert').textContent).toBe('Name at least one domain');
    expect(within(dialog()).getByText('Name a domain to save')).toBeDefined();
  });

  test('a file name another row delivers, or one with a slash, is refused under its row', async () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    typeInto('Name', 'Scan');
    await clickSettled(within(dialog()).getByRole('button', { name: 'Add an artifact' }));
    typeInto('File name', 'spec.md');
    expect(within(dialog()).getByRole('alert').textContent).toBe('spec.md is already delivered by Spec.');
    expect(within(dialog()).getByText('Change the refused file name to save')).toBeDefined();
    typeInto('File name', 'reports/scan.md');
    expect(within(dialog()).getByRole('alert').textContent).toBe('A file name holds letters, digits, ., -, _ and *, and no /.');
  });

  test('Context offers what is delivered before the hook, the constitution added by default, and shows what comes after', async () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    await clickSettled(within(dialog()).getByRole('button', { name: 'Add context' }));
    const earlier = screen.getByRole('group', { name: 'Delivered before this step' });
    expect(within(earlier).getByRole('button', { name: 'constitution.md Added by default' })).toBeDefined();
    expect(within(earlier).getByRole('button', { name: 'plan.md Plan' })).toBeDefined();
    expect(within(earlier).queryByRole('button', { name: /^changelog-note\.md/ })).toBeNull();
    const later = screen.getByRole('group', { name: 'Delivered after this step' });
    expect(within(later).getByRole('button', { name: 'changelog-note.md Changelog note' })).toBeDefined();
  });

  test('a hook\'s menu ends with meta.json, kept by forge, and after Approve the code also with the notes, picked as their own entries', async () => {
    renderHookDialog({ kind: 'add', hookPoint: 'after-the-build', reservedHookId: null });
    await clickSettled(within(dialog()).getByRole('button', { name: 'Add context' }));
    const earlier = screen.getByRole('group', { name: 'Delivered before this step' });
    const names = within(earlier).getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent);
    expect(names.at(-1)).toContain('meta.json');
    expect(within(earlier).queryByRole('button', { name: /code-approval-notes/ })).toBeNull();
    cleanup();
    const { sent } = renderHookDialog({ kind: 'add', hookPoint: 'after-approve-the-code', reservedHookId: null });
    typeInto('Name', 'Read the notes');
    await clickSettled(within(dialog()).getByRole('button', { name: 'Add context' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Delivered before this step' })).getByRole('button', { name: 'code-approval-notes-*.md Kept by forge' }));
    expect(within(dialog()).getByText('Kept by forge')).toBeDefined();
    await clickSettled(primary('Add hook'));
    expect(sent[0]?.kind === 'add-hook' && sent[0].hook.workDoneBy === 'agent' && sent[0].hook.context).toEqual([{ kind: 'kept-by-forge', file: 'code-approval-notes' }]);
  });

  test('at each hook point, an agent\'s Context and a script\'s Reads end with the files the forge keeps there, and start with none', async () => {
    for (const hookPoint of HOOK_POINTS_IN_RUN_ORDER) {
      const keptNames = EXAMPLE_HOOK_RULES.offersAtHookPoint[hookPoint].keptByForgeFiles.map((file) => (file === 'meta.json' ? file : 'code-approval-notes-*.md'));
      for (const work of ['Agent', 'Command'] as const) {
        renderHookDialog({ kind: 'add', hookPoint, reservedHookId: null });
        await clickSettled(within(dialog()).getByRole('radio', { name: work }));
        const list = within(dialog()).getByRole('group', { name: work === 'Agent' ? 'Context' : 'Reads' });
        expect(within(list).queryByText('Kept by forge')).toBeNull();
        await clickSettled(within(list).getByRole('button', { name: work === 'Agent' ? 'Add context' : 'Choose an artifact' }));
        const earlier = screen.getByRole('group', { name: 'Delivered before this step' });
        const names = within(earlier).getAllByRole('button').map((button) => button.textContent ?? '');
        expect([hookPoint, work, names.slice(-keptNames.length)]).toEqual([hookPoint, work, keptNames.map((name) => `${name}Kept by forge`)]);
        expect([hookPoint, work, names.slice(0, -keptNames.length).some((name) => name.endsWith('Kept by forge'))]).toEqual([hookPoint, work, false]);
        cleanup();
      }
    }
  });
});

describe('a placed hook', () => {
  test('opens with its own values, its instructions named by its id, and Save sends the whole hook', async () => {
    const { sent, closings } = renderHookDialog({ kind: 'edit', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK_HOOK });
    expect(within(dialog()).getByText('Runs after the build, before review')).toBeDefined();
    expect(within(dialog()).getByText('forge/agents/hook-2.md')).toBeDefined();
    expect(within(within(dialog()).getByRole('group', { name: 'Context' })).getByText('Delivered by Plan')).toBeDefined();
    expect(within(dialog()).getByRole('radio', { name: 'Returns the work' })).toHaveProperty('checked', true);
    await clickSettled(primary('Save'));
    const { hookId, ...fields } = ARCHITECTURE_CHECK_HOOK;
    expect(sent).toEqual([{ kind: 'save-hook', hookId, hook: fields }]);
    expect(closings()).toBe(1);
  });

  test('a name emptied is refused under the field', () => {
    renderHookDialog({ kind: 'edit', hookPoint: 'after-the-merge', hook: CHANGELOG_NOTE_HOOK });
    typeInto('Name', ' ');
    expect(within(dialog()).getByRole('alert').textContent).toBe('A name is needed.');
    expect(primary('Save').disabled).toBe(true);
  });

  test('the forge\'s refusal at a Delivers entry stands under it until that entry changes', async () => {
    const refusal = 'The pipeline\'s draft would not be a pipeline the board can run: delivers[0] clashes. Nothing was written.';
    const { closings } = renderHookDialog({ kind: 'edit', hookPoint: 'after-the-merge', hook: CHANGELOG_NOTE_HOOK }, { verdict: 'refused', refusal, field: 'delivers[0]' });
    await clickSettled(primary('Save'));
    expect(closings()).toBe(0);
    expect(within(dialog()).getByRole('alert').textContent).toBe(refusal);
    expect(primary('Save').disabled).toBe(true);
    typeInto('File name', 'changelog.md');
    expect(within(dialog()).queryByRole('alert')).toBeNull();
    expect(primary('Save').disabled).toBe(false);
  });

  test('an agent hook that may change the code, made a command, keeps a snapshot it can clear and then names secrets', async () => {
    if (ARCHITECTURE_CHECK_HOOK.workDoneBy !== 'agent') throw new Error('Architecture check is an agent hook.');
    renderHookDialog({ kind: 'edit', hookPoint: 'after-the-build', hook: { ...ARCHITECTURE_CHECK_HOOK, codeAccess: 'worktree' } });
    await clickSettled(within(dialog()).getByRole('radio', { name: 'Command' }));
    const snapshot = within(dialog()).getByRole('checkbox', { name: 'A snapshot of the code' });
    expect([(snapshot as HTMLInputElement).checked, snapshot.hasAttribute('disabled')]).toEqual([true, false]);
    await clickSettled(snapshot);
    expect(within(dialog()).getByRole('button', { name: 'Add a secret' })).toBeDefined();
  });

  test('a forge refusal at a field the new kind of work does not draw goes with the change of work, and the primary may save', async () => {
    const refusal = 'Architecture check reads unknown.md, which nothing earlier delivers. Nothing was written.';
    const answer: HookEditAnswer = { verdict: 'refused', refusal, field: 'context[0]' };
    renderHookDialog({ kind: 'edit', hookPoint: 'after-the-build', hook: ARCHITECTURE_CHECK_HOOK }, answer);
    await clickSettled(primary('Save'));
    expect(within(dialog()).getByText('Change the refused context to save')).toBeDefined();
    await clickSettled(within(dialog()).getByRole('radio', { name: 'Command' }));
    typeInto('Command', 'bun run check');
    expect(within(dialog()).queryByText(refusal)).toBeNull();
    expect(primary('Save').disabled).toBe(false);
  });

  test('a script hook\'s secret is a chip with its own remove button', () => {
    renderHookDialog({ kind: 'edit', hookPoint: 'after-the-build', hook: POST_TO_STOREFRONT_HOOK });
    expect(within(dialog()).getByRole('textbox', { name: 'Command' })).toHaveProperty('value', 'bun scripts/post-to-slack.ts');
    expect(within(dialog()).getByRole('button', { name: 'Remove SLACK_WEBHOOK_URL' })).toBeDefined();
  });
});
