/**
 * The gate and prepare step dialogs in a happy-dom document: each control of "Edit gate", "New gate", "Edit prepare step" and "Add a
 * prepare step" does what the specification's table says. A new one waits for a name and a command; the network on with no domain is
 * refused in place; "Runs in" links to the steps that place the gate; Remove asks nothing; a refusal of the forge stands at its field.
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

import type { BoardPipelineDraftEditDocument }                 from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { clickSettled }                                        from '../../../../testing/FakeControls.ts';
import { exampleRecordDefinition }                             from '../../../../testing/PipelineFixture.ts';
import { GateDefinitionDialog, type GateDefinitionEditAnswer } from './GateDefinitionDialog.tsx';
import type { GateDefinitionTarget }                           from './GateDefinitionDialogModel.ts';

afterEach(cleanup);

/** `pending` answers nothing, as a forge that has not answered yet. */
function renderDialog(target: GateDefinitionTarget, answer: GateDefinitionEditAnswer | 'pending' = { verdict: 'applied' }) {
  const sent: BoardPipelineDraftEditDocument[] = [];
  const opened: string[] = [];
  render(
    <GateDefinitionDialog
      target={target}
      definition={exampleRecordDefinition()}
      onSend={(edit) => {
        sent.push(edit);
        return answer === 'pending' ? new Promise<GateDefinitionEditAnswer>(() => undefined) : Promise.resolve(answer);
      }}
      onClose={() => opened.push('closed')}
      onOpenStep={(stepKey) => opened.push(`step ${stepKey}`)}
    />,
  );
  return { sent, opened };
}

function dialog(name: string): HTMLElement {
  return screen.getByRole('dialog', { name });
}

function field(dialogName: string, name: string): HTMLInputElement {
  return within(dialog(dialogName)).getByRole('textbox', { name }) as HTMLInputElement;
}

function primary(dialogName: string, name: string): HTMLButtonElement {
  return within(dialog(dialogName)).getByRole('button', { name }) as HTMLButtonElement;
}

describe('"Edit gate"', () => {
  test('opens on the gate with its network, where it runs and what Remove takes it out of', () => {
    const { opened } = renderDialog({ kind: 'edit-gate', gateId: 'gate-4' });
    expect(within(dialog('Edit gate')).getByText('The same command wherever it runs')).toBeDefined();
    expect(field('Edit gate', 'Command').value).toBe('playwright test');
    expect(within(dialog('Edit gate')).getByText('staging.example.com')).toBeDefined();
    expect(within(dialog('Edit gate')).getByText('Also takes it out of Merge')).toBeDefined();
    fireEvent.click(within(dialog('Edit gate')).getByRole('button', { name: 'Change in Airlock merge' }));
    expect(opened).toEqual(['step airlock-merge']);
  });

  test('refuses the network on with no domain in place, and Save waits until a domain is named', () => {
    renderDialog({ kind: 'edit-gate', gateId: 'gate-4' });
    fireEvent.click(within(dialog('Edit gate')).getByRole('button', { name: 'Remove staging.example.com' }));
    expect(within(dialog('Edit gate')).getByRole('alert').textContent).toBe('Name at least one domain');
    expect(primary('Edit gate', 'Save').disabled).toBe(true);
    expect(within(dialog('Edit gate')).getByText('Name a domain to save')).toBeDefined();
  });

  test('refuses a folder that steps up', () => {
    renderDialog({ kind: 'edit-gate', gateId: 'gate-1' });
    fireEvent.change(field('Edit gate', 'Folder'), { target: { value: '../web' } });
    expect(within(dialog('Edit gate')).getByRole('alert').textContent).toBe('A folder of the project, without "..".');
    expect(field('Edit gate', 'Folder').getAttribute('aria-invalid')).toBe('true');
  });

  test('Save sends the gate by its id, and "Remove gate" takes it out without asking', async () => {
    const { sent } = renderDialog({ kind: 'edit-gate', gateId: 'gate-1' });
    fireEvent.change(field('Edit gate', 'Fix command'), { target: { value: 'biome check --write .' } });
    await clickSettled(primary('Edit gate', 'Save'));
    expect(sent[0]).toMatchObject({ kind: 'save-gate', gateId: 'gate-1', gate: { fixCommand: 'biome check --write .' } });
    cleanup();
    const removed = renderDialog({ kind: 'edit-gate', gateId: 'gate-1' });
    await clickSettled(primary('Edit gate', 'Remove gate'));
    expect(removed.sent).toEqual([{ kind: 'remove-gate', gateId: 'gate-1' }]);
  });

  test('sends nothing more while the forge has not answered', () => {
    const { sent } = renderDialog({ kind: 'edit-gate', gateId: 'gate-1' }, 'pending');
    fireEvent.click(primary('Edit gate', 'Remove gate'));
    fireEvent.click(primary('Edit gate', 'Remove gate'));
    fireEvent.click(primary('Edit gate', 'Save'));
    expect(sent).toEqual([{ kind: 'remove-gate', gateId: 'gate-1' }]);
  });

  test('a refusal of the forge stands under the field it names', async () => {
    renderDialog({ kind: 'edit-gate', gateId: 'gate-1' }, { verdict: 'refused', refusal: 'Not a folder a gate may write.', field: 'writesOutsideWorktree[0]' });
    await clickSettled(primary('Edit gate', 'Save'));
    expect(within(dialog('Edit gate')).getByRole('alert').textContent).toBe('Not a folder a gate may write.');
    expect(within(dialog('Edit gate')).getByText('Change what was refused to save')).toBeDefined();
    const writesOutsideGroup = within(dialog('Edit gate')).getByRole('group', { name: 'Folders it writes outside the worktree' });
    expect(document.getElementById(writesOutsideGroup.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Not a folder a gate may write.');
  });

  test('a refusal of the forge at the fix command marks that field with its message', async () => {
    renderDialog({ kind: 'edit-gate', gateId: 'gate-1' }, { verdict: 'refused', refusal: 'Not a command Hephaestus can run.', field: 'fixCommand' });
    await clickSettled(primary('Edit gate', 'Save'));
    const fixCommandField = field('Edit gate', 'Fix command');
    expect(fixCommandField.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(fixCommandField.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Not a command Hephaestus can run.');
  });

  test('a refusal of the forge at the defining files links their chip list to its message', async () => {
    renderDialog({ kind: 'edit-gate', gateId: 'gate-1' }, { verdict: 'refused', refusal: 'Not a file in the repository.', field: 'definedBy[0]' });
    await clickSettled(primary('Edit gate', 'Save'));
    const definedByGroup = within(dialog('Edit gate')).getByRole('group', { name: 'Files that define the gate' });
    expect(document.getElementById(definedByGroup.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Not a file in the repository.');
  });
});

describe('"New gate"', () => {
  test('waits for a name and a command, reads the step it is added from, and "Add gate" places it there', async () => {
    const { sent } = renderDialog({ kind: 'new-gate', placeInGateStep: 'build-gates' });
    expect(primary('New gate', 'Add gate').disabled).toBe(true);
    expect(within(dialog('New gate')).getByText('Give it a name and a command')).toBeDefined();
    expect(within(dialog('New gate')).getByText('Build')).toBeDefined();
    expect(within(dialog('New gate')).queryByRole('button', { name: 'Remove gate' })).toBeNull();
    fireEvent.change(field('New gate', 'Name'), { target: { value: 'audit' } });
    fireEvent.change(field('New gate', 'Command'), { target: { value: 'bun audit' } });
    await clickSettled(primary('New gate', 'Add gate'));
    expect(sent[0]).toMatchObject({ kind: 'define-gate', gate: { name: 'audit', command: 'bun audit' }, placeInGateStep: 'build-gates' });
  });

  test('from the Gates panel reads "Not placed yet"', () => {
    renderDialog({ kind: 'new-gate', placeInGateStep: null });
    expect(within(dialog('New gate')).getByText('Not placed yet')).toBeDefined();
  });
});

describe('the prepare step dialogs', () => {
  test('"Edit prepare step" has no fix command and no placement, and removes the step', async () => {
    const { sent } = renderDialog({ kind: 'edit-prepare-step', prepareStepId: 'prepare-1' });
    expect(within(dialog('Edit prepare step')).getByText('Runs once per worktree and again after each merge of main, before the build gates')).toBeDefined();
    expect(within(dialog('Edit prepare step')).queryByRole('textbox', { name: 'Fix command' })).toBeNull();
    expect(within(dialog('Edit prepare step')).queryByText('Runs in')).toBeNull();
    await clickSettled(primary('Edit prepare step', 'Remove prepare step'));
    expect(sent).toEqual([{ kind: 'remove-prepare-step', prepareStepId: 'prepare-1' }]);
  });

  test('"Add a prepare step" waits for a name and a command, then adds the step', async () => {
    const { sent } = renderDialog({ kind: 'new-prepare-step' });
    expect(within(dialog('Add a prepare step')).getByText('Give it a name and a command')).toBeDefined();
    fireEvent.change(field('Add a prepare step', 'Name'), { target: { value: 'codegen' } });
    fireEvent.change(field('Add a prepare step', 'Command'), { target: { value: 'bun run codegen' } });
    await clickSettled(primary('Add a prepare step', 'Add prepare step'));
    expect(sent[0]).toEqual({
      kind:        'add-prepare-step',
      prepareStep: {
        name: 'codegen', folder: null, command: 'bun run codegen', network: { kind: 'does-not-reach' }
      }
    });
  });

  test('a prepare step refuses the network on with no domain, as a gate does', () => {
    renderDialog({ kind: 'edit-prepare-step', prepareStepId: 'prepare-1' });
    fireEvent.click(within(dialog('Edit prepare step')).getByRole('switch', { name: 'Reaches the network' }));
    expect(within(dialog('Edit prepare step')).getByRole('alert').textContent).toBe('Name at least one domain');
    expect(within(dialog('Edit prepare step')).getByText('Name a domain to save')).toBeDefined();
  });
});
