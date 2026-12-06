/**
 * The gate and prepare step dialogs, pure: a new one waits for a name and a command, a folder may not step up or name a drive, the network
 * on with no domain and a written folder outside the home are refused in place, each primary sends its one edit, and "Runs in" names
 * every step that places the gate.
 */
import { describe, expect, test } from 'bun:test';

import { exampleRecordDefinition }   from '../../../../testing/PipelineFixture.ts';
import { GateDefinitionDialogModel } from './GateDefinitionDialogModel.ts';

const DEFINITION = exampleRecordDefinition();

const EDIT_E2E = { kind: 'edit-gate', gateId: 'gate-4' } as const;

describe('a gate\'s form', () => {
  test('opens on the stored gate, and a new gate empty', () => {
    expect(GateDefinitionDialogModel.formOf(EDIT_E2E, DEFINITION)).toMatchObject({
      name: 'e2e', folder: '', command: 'playwright test', reachesNetwork: true, domains: ['staging.example.com'],
    });
    expect(GateDefinitionDialogModel.formOf({ kind: 'new-gate', placeInGateStep: 'build-gates' }, DEFINITION).name).toBe('');
  });

  test('a new gate waits for a name and a command before anything is refused in place', () => {
    const empty = GateDefinitionDialogModel.formOf({ kind: 'new-gate', placeInGateStep: null }, DEFINITION);
    const local = GateDefinitionDialogModel.localRefusalsOf(empty, true);
    expect(local).toEqual({});
    expect(GateDefinitionDialogModel.primaryReasonOf(empty, local, null)).toBe('Give it a name and a command');
    expect(GateDefinitionDialogModel.primaryReasonOf({ ...empty, name: 'audit' }, local, null)).toBe('Give it a command');
  });

  test('refuses a folder that steps up, names a drive or holds a backslash, and takes one from the repository\'s root', () => {
    const form = GateDefinitionDialogModel.formOf(EDIT_E2E, DEFINITION);
    for (const folder of ['../web', 'apps/../..', 'C:/web', 'apps\\web']) {
      expect(GateDefinitionDialogModel.localRefusalsOf({ ...form, folder }, false).folder).toBe('A folder of the project, without "..".');
    }
    expect(GateDefinitionDialogModel.localRefusalsOf({ ...form, folder: '/apps/web' }, false)).toEqual({});
  });

  test('refuses the network on with no domain, and a written folder neither absolute nor under the home', () => {
    const form = { ...GateDefinitionDialogModel.formOf(EDIT_E2E, DEFINITION), domains: [], writesOutside: ['~/.cache/ms-playwright', 'build'] };
    const local = GateDefinitionDialogModel.localRefusalsOf(form, false);
    expect(local).toEqual({ network: 'Name at least one domain', writesOutside: 'Not a folder a gate may write.' });
    expect(GateDefinitionDialogModel.primaryReasonOf(form, local, null)).toBe('Name a domain to save');
  });
});

describe('a gate\'s edits', () => {
  test('"Add gate" defines the gate, placed last in the step it was added from', () => {
    const form = {
      ...GateDefinitionDialogModel.formOf({ kind: 'new-gate', placeInGateStep: 'build-gates' }, DEFINITION), name: ' audit ', command: 'bun audit', fixCommand: ' '
    };
    expect(GateDefinitionDialogModel.primaryEditOf({ kind: 'new-gate', placeInGateStep: 'build-gates' }, form)).toEqual({
      kind: 'define-gate',
      gate: {
        name: 'audit', folder: null, command: 'bun audit', network: { kind: 'does-not-reach' }, fixCommand: null, writesOutsideWorktree: [], definedBy: []
      },
      placeInGateStep: 'build-gates',
      forgeOnly:       null,
    });
  });

  test('Save keeps the gate\'s id, and Remove takes it out with every placement', () => {
    const form = { ...GateDefinitionDialogModel.formOf(EDIT_E2E, DEFINITION), folder: 'apps/web' };
    expect(GateDefinitionDialogModel.primaryEditOf(EDIT_E2E, form)).toMatchObject({
      kind: 'save-gate', gateId: 'gate-4', gate: { folder: 'apps/web' }, forgeOnly: null
    });
    expect(GateDefinitionDialogModel.removeEditOf(EDIT_E2E)).toEqual({ kind: 'remove-gate', gateId: 'gate-4' });
  });

  test('a prepare step adds at the end, saves by its id, and removes', () => {
    const form = { ...GateDefinitionDialogModel.formOf({ kind: 'new-prepare-step' }, DEFINITION), name: 'codegen', command: 'bun run codegen' };
    expect(GateDefinitionDialogModel.primaryEditOf({ kind: 'new-prepare-step' }, form)).toEqual({
      kind:        'add-prepare-step',
      prepareStep: {
        name: 'codegen', folder: null, command: 'bun run codegen', network: { kind: 'does-not-reach' }
      },
    });
    const edit = { kind: 'edit-prepare-step', prepareStepId: 'prepare-1' } as const;
    const stored = GateDefinitionDialogModel.formOf(edit, DEFINITION);
    expect(GateDefinitionDialogModel.primaryEditOf(edit, stored)).toMatchObject({ kind: 'save-prepare-step', prepareStepId: 'prepare-1' });
    expect(GateDefinitionDialogModel.removeEditOf(edit)).toEqual({ kind: 'remove-prepare-step', prepareStepId: 'prepare-1' });
  });
});

describe('where a gate runs', () => {
  test('names every step that places it, each with its link, and Remove says what it takes the gate out of', () => {
    const runsIn = GateDefinitionDialogModel.runsInOf({ kind: 'edit-gate', gateId: 'gate-2' }, DEFINITION);
    expect(runsIn).toEqual({
      kind:   'placed',
      places: [
        { stepKey: 'build-gates', phaseName: 'Build', linkText: 'Change in Build gates' },
        { stepKey: 'review-gates', phaseName: 'Review', linkText: 'Change in Review gates' },
        { stepKey: 'airlock-merge', phaseName: 'Merge', linkText: 'Change in Airlock merge' },
      ],
    });
    expect(GateDefinitionDialogModel.removeNoteOf(runsIn)).toBe('Also takes it out of Build, Review and Merge');
  });

  test('reads the step a new gate is added from, and "Not placed yet" from the panel', () => {
    expect(GateDefinitionDialogModel.runsInOf({ kind: 'new-gate', placeInGateStep: 'build-gates' }, DEFINITION)).toEqual({ kind: 'placed-on-add', phaseName: 'Build' });
    expect(GateDefinitionDialogModel.runsInOf({ kind: 'new-gate', placeInGateStep: null }, DEFINITION)).toEqual({ kind: 'not-placed' });
  });

  test('a refusal of the forge falls at the field its path names', () => {
    expect(GateDefinitionDialogModel.fieldRefusalOf('Not a folder a gate may write.', 'writesOutsideWorktree[0]').field).toBe('writesOutside');
    expect(GateDefinitionDialogModel.fieldRefusalOf('Refused.', null).field).toBe('whole');
  });
});
