/**
 * "Edit gate", "New gate", "Edit prepare step" and "Add a prepare step", pure: a prepare step is edited like a gate, without placement or a
 * fix command. The form a dialog opens with, what it refuses in place by itself, why its primary waits, the one edit its primary or remove
 * sends, where a refusal of the forge falls, and where a gate runs.
 */
import type {
  BoardGateDefinitionDocument,
  BoardGateIdDocument,
  BoardGateStepKeyDocument,
  BoardNetworkReachDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPrepareStepIdDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { GATES_PANEL_COLUMNS, GatesPanelModel } from '../../gates/GatesPanelModel.ts';

export type GateDefinitionTarget =
  | { readonly kind: 'new-gate'; readonly placeInGateStep: BoardGateStepKeyDocument | null }
  | { readonly kind: 'edit-gate'; readonly gateId: BoardGateIdDocument }
  | { readonly kind: 'new-prepare-step' }
  | { readonly kind: 'edit-prepare-step'; readonly prepareStepId: BoardPrepareStepIdDocument };

export interface GateDefinitionForm {
  readonly name:           string;
  readonly folder:         string;
  readonly command:        string;
  readonly fixCommand:     string;
  readonly reachesNetwork: boolean;
  readonly domains:        readonly string[];
  readonly writesOutside:  readonly string[];
  readonly definedBy:      readonly string[];
}

/** The parts of the dialog a refusal falls under; `whole` is the gate or prepare step as a whole. */
export type GateDefinitionField = 'name' | 'folder' | 'command' | 'fixCommand' | 'network' | 'writesOutside' | 'definedBy' | 'whole';

export interface GateDefinitionFieldRefusal {
  readonly field: GateDefinitionField;
  readonly text:  string;
}

/** What the dialog refuses by itself, before it sends anything. */
export type GateDefinitionLocalRefusals = Partial<Record<Exclude<GateDefinitionField, 'whole' | 'fixCommand' | 'definedBy'>, string>>;

/** "Runs in": the steps that place the gate, each with its link, or the words where none does yet. */
export type GateRunsIn =
  | { readonly kind: 'placed'; readonly places: readonly { readonly stepKey: BoardGateStepKeyDocument; readonly phaseName: string; readonly linkText: string }[] }
  | { readonly kind: 'placed-on-add'; readonly phaseName: string }
  | { readonly kind: 'not-placed' };

export interface GateDefinitionWords {
  readonly title:        string;
  readonly subtitle:     string;
  readonly primaryLabel: string;
  readonly removeLabel:  string | null;
  readonly isGate:       boolean;
  readonly isNew:        boolean;
}

const EMPTY_FORM: GateDefinitionForm = {
  name: '', folder: '', command: '', fixCommand: '', reachesNetwork: false, domains: [], writesOutside: [], definedBy: [],
};

const FORGE_FIELDS: Readonly<Record<string, GateDefinitionField>> = {
  name:                  'name',
  folder:                'folder',
  command:               'command',
  fixCommand:            'fixCommand',
  network:               'network',
  writesOutsideWorktree: 'writesOutside',
  definedBy:             'definedBy',
};

const GATE_SUBTITLE = 'The same command wherever it runs';

const PREPARE_STEP_SUBTITLE = 'Runs once per worktree and again after each merge of main, before the build gates';

function wordsOf(target: GateDefinitionTarget): GateDefinitionWords {
  switch (target.kind) {
    case 'new-gate':
      return {
        title: 'New gate', subtitle: GATE_SUBTITLE, primaryLabel: 'Add gate', removeLabel: null, isGate: true, isNew: true,
      };
    case 'edit-gate':
      return {
        title: 'Edit gate', subtitle: GATE_SUBTITLE, primaryLabel: 'Save', removeLabel: 'Remove gate', isGate: true, isNew: false,
      };
    case 'new-prepare-step':
      return {
        title: 'Add a prepare step', subtitle: PREPARE_STEP_SUBTITLE, primaryLabel: 'Add prepare step', removeLabel: null, isGate: false, isNew: true,
      };
    case 'edit-prepare-step':
      return {
        title: 'Edit prepare step', subtitle: PREPARE_STEP_SUBTITLE, primaryLabel: 'Save', removeLabel: 'Remove prepare step', isGate: false, isNew: false,
      };
  }
}

function networkFieldsOf(network: BoardNetworkReachDocument): Pick<GateDefinitionForm, 'reachesNetwork' | 'domains'> {
  return network.kind === 'reaches' ? { reachesNetwork: true, domains: network.domains } : { reachesNetwork: false, domains: [] };
}

function storedGateOf(definition: BoardPipelineRecordDefinitionDocument, gateId: BoardGateIdDocument): BoardGateDefinitionDocument | null {
  return definition.gates.find((gate) => gate.gateId === gateId) ?? null;
}

/** The stored gate's or prepare step's fields, or the empty form; a target the draft no longer holds opens empty too. */
function formOf(target: GateDefinitionTarget, definition: BoardPipelineRecordDefinitionDocument): GateDefinitionForm {
  if (target.kind === 'edit-gate') {
    const gate = storedGateOf(definition, target.gateId);
    if (gate === null) return EMPTY_FORM;
    return {
      name:          gate.name,
      folder:        gate.folder ?? '',
      command:       gate.command,
      fixCommand:    gate.fixCommand ?? '',
      ...networkFieldsOf(gate.network),
      writesOutside: gate.writesOutsideWorktree,
      definedBy:     gate.definedBy,
    };
  }
  if (target.kind === 'edit-prepare-step') {
    const step = definition.prepareSteps.find((candidate) => candidate.prepareStepId === target.prepareStepId);
    if (step === undefined) return EMPTY_FORM;
    return {
      ...EMPTY_FORM, name: step.name, folder: step.folder ?? '', command: step.command, ...networkFieldsOf(step.network),
    };
  }
  return EMPTY_FORM;
}

/** A folder of the project, or of the repository when it starts with `/`: never a step up, a drive or a backslash. */
function folderIsRefused(folder: string): boolean {
  const trimmed = folder.trim();
  return trimmed.includes('\\') || /^[A-Za-z]:/u.test(trimmed) || trimmed.split('/').includes('..');
}

/** A folder a gate writes is absolute or under the home; which folders hold programs is the forge's to judge. */
function writtenFolderIsRefused(folder: string): boolean {
  return !folder.startsWith('/') && !folder.startsWith('~/');
}

function localRefusalsOf(form: GateDefinitionForm, isNew: boolean): GateDefinitionLocalRefusals {
  return {
    ...(form.name.trim() === '' && !isNew ? { name: 'A name is needed.' } : {}),
    ...(form.command.trim() === '' && !isNew ? { command: 'A command is needed.' } : {}),
    ...(folderIsRefused(form.folder) ? { folder: 'A folder of the project, without "..".' } : {}),
    ...(form.reachesNetwork && form.domains.length === 0 ? { network: 'Name at least one domain' } : {}),
    ...(form.writesOutside.some(writtenFolderIsRefused) ? { writesOutside: 'Not a folder a gate may write.' } : {}),
  };
}

function primaryReasonOf(form: GateDefinitionForm, local: GateDefinitionLocalRefusals, forgeRefusal: GateDefinitionFieldRefusal | null): string | undefined {
  const nameIsEmpty = form.name.trim() === '';
  const commandIsEmpty = form.command.trim() === '';
  if (nameIsEmpty && commandIsEmpty) return 'Give it a name and a command';
  if (nameIsEmpty) return 'Give it a name';
  if (commandIsEmpty) return 'Give it a command';
  if (local.folder !== undefined) return 'Change the folder to save';
  if (local.network !== undefined) return 'Name a domain to save';
  if (local.writesOutside !== undefined) return 'Change the refused folder to save';
  return forgeRefusal === null ? undefined : 'Change what was refused to save';
}

function fieldsOf(form: GateDefinitionForm) {
  const folder = form.folder.trim();
  const network: BoardNetworkReachDocument = form.reachesNetwork ? { kind: 'reaches', domains: form.domains } : { kind: 'does-not-reach' };
  return {
    name: form.name.trim(), folder: folder === '' ? null : folder, command: form.command.trim(), network,
  };
}

function primaryEditOf(target: GateDefinitionTarget, form: GateDefinitionForm): BoardPipelineDraftEditDocument {
  const fields = fieldsOf(form);
  const fixCommand = form.fixCommand.trim();
  const gate = {
    ...fields, fixCommand: fixCommand === '' ? null : fixCommand, writesOutsideWorktree: form.writesOutside, definedBy: form.definedBy,
  };
  switch (target.kind) {
    case 'new-gate':
      return {
        kind: 'define-gate', gate, placeInGateStep: target.placeInGateStep, forgeOnly: null,
      };
    case 'edit-gate':
      return {
        kind: 'save-gate', gateId: target.gateId, gate, forgeOnly: null,
      };
    case 'new-prepare-step':
      return { kind: 'add-prepare-step', prepareStep: fields };
    case 'edit-prepare-step':
      return { kind: 'save-prepare-step', prepareStepId: target.prepareStepId, prepareStep: fields };
  }
}

function removeEditOf(target: GateDefinitionTarget): BoardPipelineDraftEditDocument | null {
  if (target.kind === 'edit-gate') return { kind: 'remove-gate', gateId: target.gateId };
  if (target.kind === 'edit-prepare-step') return { kind: 'remove-prepare-step', prepareStepId: target.prepareStepId };
  return null;
}

function stepNameOf(definition: BoardPipelineRecordDefinitionDocument, stepKey: BoardGateStepKeyDocument): string {
  if (stepKey === 'build-gates') return definition.buildPhase.buildGates.name;
  if (stepKey === 'review-gates') return definition.reviewPhase.reviewGates.name;
  return definition.mergePhase.airlockMerge.name;
}

function runsInOf(target: GateDefinitionTarget, definition: BoardPipelineRecordDefinitionDocument): GateRunsIn {
  if (target.kind === 'new-gate') {
    const column = GATES_PANEL_COLUMNS.find((candidate) => candidate.stepKey === target.placeInGateStep);
    return column === undefined ? { kind: 'not-placed' } : { kind: 'placed-on-add', phaseName: column.heading };
  }
  if (target.kind !== 'edit-gate') return { kind: 'not-placed' };
  const places = GATES_PANEL_COLUMNS
    .filter((column) => GatesPanelModel.placedGateIdsOf(definition, column.column).includes(target.gateId))
    .map((column) => ({ stepKey: column.stepKey, phaseName: column.heading, linkText: `Change in ${stepNameOf(definition, column.stepKey)}` }));
  return places.length === 0 ? { kind: 'not-placed' } : { kind: 'placed', places };
}

/** "Also takes it out of Build and Merge", beside "Remove gate"; nothing where the gate runs nowhere. */
function removeNoteOf(runsIn: GateRunsIn): string | null {
  if (runsIn.kind !== 'placed') return null;
  const names = runsIn.places.map((place) => place.phaseName);
  const listed = names.length === 1 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''}`;
  return `Also takes it out of ${listed}`;
}

/** A refusal's field path, such as `writesOutsideWorktree[1]`, names the field it falls under; any other falls at the whole. */
function fieldRefusalOf(text: string, forgeField: string | null): GateDefinitionFieldRefusal {
  const [, fieldName = ''] = /^([A-Za-z]+)/u.exec(forgeField ?? '') ?? [];
  const field = Object.hasOwn(FORGE_FIELDS, fieldName) ? FORGE_FIELDS[fieldName] ?? 'whole' : 'whole';
  return { field, text };
}

export const GateDefinitionDialogModel = Object.freeze({
  fieldRefusalOf,
  formOf,
  localRefusalsOf,
  primaryEditOf,
  primaryReasonOf,
  removeEditOf,
  removeNoteOf,
  runsInOf,
  stepNameOf,
  wordsOf,
});
