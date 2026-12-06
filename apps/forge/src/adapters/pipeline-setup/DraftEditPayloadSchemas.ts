/**
 * The closed shape of each kind of edit of the pipeline's draft, read from untrusted JSON: a key outside the kind's shape, a missing key or
 * a value of the wrong type names its field. Whether the edited pipeline is one forge can run is the definition's own check, after the edit.
 */
import {
  AGENT_HOOK_CODE_ACCESSES,
  APPROVAL_ENTRY_KINDS,
  type ApprovalEntry,
  BOARD_DOCUMENT_KINDS,
  type BoardDocument,
  COPYABLE_AGENT_STEPS,
  CODE_APPROVERS,
  CONTEXT_ENTRY_KINDS,
  type ContextEntry,
  DELIVERS_EXPECTATION_KINDS,
  type DeliversEntry,
  type DeliversExpectation,
  GATE_FAILURE_ACTION_KINDS,
  type GateFailureAction,
  type GateId,
  HOOK_WORK_DONE_BY,
  HOW_THE_PLAN_IS_MADE_CHOICES,
  type HookId,
  KEPT_BY_FORGE_FILES,
  type NetworkReach,
  type PrepareStepId,
  SCRIPT_HOOK_CODE_ACCESSES,
  SHOW_ME_CHOICES,
  STEP_APPROVAL_ENTRY_KINDS,
  STEP_CONTEXT_ENTRY_KINDS,
  type StepContextEntry,
  TICKET_ROUTES,
  WHEN_IT_SAYS_NO_KINDS,
  type WhenItSaysNo
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type {
  ApprovalStepKey,
  DefinitionDraftEdit,
  DraftEdit,
  GateFields,
  GateStepKey,
  HookFields,
  PrepareStepFields,
  SwitchableApprovalStepKey
} from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { AGENT_EFFORTS, AGENT_MODELS }                                             from '../../domain/tracker-model/constants/AgentSettings.ts';
import { HOOK_POINT_NAMES }                                                        from '../../domain/tracker-model/constants/HookPointVocabulary.ts';
import { type AgentStepKey, DEFAULT_GATE_RETURN_COUNT, DEFAULT_HOOK_RETURN_COUNT } from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { BoardDocumentChangesUtil }                                                from '../../domain/tracker-model/utils/BoardDocumentChangesUtil.ts';
import { JsonRecordUtil }                                                          from '../../lib/json-record/JsonRecordUtil.ts';

export type DraftEditPayloadReading<Edit extends DraftEdit = DraftEdit> =
  | { verdict: 'read'; value: Edit }
  | { verdict: 'malformed'; field: string };

type PayloadRecord = Record<string, unknown>;

const AGENT_STEP_KEYS: readonly AgentStepKey[] = ['spec', 'plan', 'ticket', 'builder', 'reviewer', 're-review'];
const GATE_STEP_KEYS: readonly GateStepKey[] = ['build-gates', 'review-gates', 'airlock-merge'];
const SWITCHABLE_APPROVAL_STEP_KEYS: readonly SwitchableApprovalStepKey[] = ['approve-the-spec', 'approve-the-plan-and-test-criteria', 'approve-the-ticket'];
const APPROVAL_STEP_KEYS: readonly ApprovalStepKey[] = [...SWITCHABLE_APPROVAL_STEP_KEYS, 'approve-the-code'];
const SWITCHABLE_STEP_KEYS: readonly (SwitchableApprovalStepKey | GateStepKey)[] = [...SWITCHABLE_APPROVAL_STEP_KEYS, ...GATE_STEP_KEYS];

const GATE_FIELD_KEYS = ['name', 'folder', 'command', 'fixCommand', 'network', 'writesOutsideWorktree', 'definedBy'] as const;
const PREPARE_STEP_FIELD_KEYS = ['name', 'folder', 'command', 'network'] as const;

/** Each kind's keys beside `kind`; a key marked optional may be left out. */
const KEYS_OF_KIND: Readonly<Record<DraftEdit['kind'], readonly string[]>> = Object.freeze({
  'set-ticket-route':  ['route'],
  'set-review-phase':  ['enabled'],
  'set-code-approver': ['codeApprover'],
  'set-step-switch':   ['stepKey', 'enabled'],
  'save-agent-step':   [
    'stepKey', 'name', 'model', 'effort', 'thresholdLines', 'context', 'delivers', 'turnsUntilFirstDelivery', 'howThePlanIsMade', 'boundTurns', 'readsTheCode',
  ],
  'save-gate-step':                 ['stepKey', 'name', 'placedGateIds', 'reReviewAfterConflictThresholdLines', 'whenAGateFails'],
  'save-approval-step':             ['stepKey', 'name', 'mustSignOff', 'alsoSee', 'showMe', 'askedAgainAfterMergeThresholdLines'],
  'define-gate':                    ['gate', 'placeInGateStep', 'forgeOnly'],
  'save-gate':                      ['gateId', 'gate', 'forgeOnly'],
  'remove-gate':                    ['gateId'],
  'add-prepare-step':               ['prepareStep'],
  'save-prepare-step':              ['prepareStepId', 'prepareStep'],
  'remove-prepare-step':            ['prepareStepId'],
  'order-prepare-steps':            ['prepareStepIds'],
  'set-ticket-artifact-storage':    ['adapterId'],
  'add-hook':                       ['hookPoint', 'hook', 'reservedHookId'],
  'save-hook':                      ['hookId', 'hook'],
  'move-hook':                      ['hookId', 'toHookPoint'],
  'remove-hook':                    ['hookId'],
  'write-board-document':           ['document', 'markdown'],
  'copy-instructions':              ['agentStep'],
  'return-instructions-to-default': ['agentStep'],
});

/** A hook's keys by its kind of work: an agent hook has no Secrets, so a secret sent to one is a key outside its shape. */
const AGENT_HOOK_FIELD_KEYS = ['name', 'workDoneBy', 'model', 'effort', 'context', 'codeAccess', 'delivers', 'network', 'boundTurns', 'whenItSaysNo'] as const;
const SCRIPT_HOOK_FIELD_KEYS = ['name', 'workDoneBy', 'command', 'reads', 'codeAccess', 'delivers', 'network', 'boundMinutes', 'secrets', 'whenItSaysNo'] as const;
const SIGN_OFF_HOOK_FIELD_KEYS = ['name', 'workDoneBy', 'mustSignOff', 'alsoSee', 'showMe'] as const;

const DRAFT_EDIT_KINDS = Object.keys(KEYS_OF_KIND) as DraftEdit['kind'][];

class MalformedDraftEditField extends Error {
  constructor(readonly field: string) {
    super(field);
  }
}

function malformed(field: string): never {
  throw new MalformedDraftEditField(field);
}

function fieldPathOf(path: string, key: string): string {
  return `${path}.${key}`;
}

function closedRecordAt(value: unknown, path: string, keys: readonly string[]): PayloadRecord {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) malformed(path);
  const unknownKey = Object.keys(value).find((key) => !keys.includes(key));
  if (unknownKey !== undefined) malformed(fieldPathOf(path, unknownKey));
  return value;
}

function valueAt(record: PayloadRecord, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function textAt(record: PayloadRecord, path: string, key: string): string {
  const value = valueAt(record, key);
  if (typeof value !== 'string') malformed(fieldPathOf(path, key));
  return value;
}

function textOrNullAt(record: PayloadRecord, path: string, key: string): string | null {
  const value = valueAt(record, key);
  if (value !== null && typeof value !== 'string') malformed(fieldPathOf(path, key));
  return value;
}

function textListAt(record: PayloadRecord, path: string, key: string): string[] {
  const value = valueAt(record, key);
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) malformed(fieldPathOf(path, key));
  return [...value] as string[];
}

function flagAt(record: PayloadRecord, path: string, key: string): boolean {
  const value = valueAt(record, key);
  if (typeof value !== 'boolean') malformed(fieldPathOf(path, key));
  return value;
}

function wholeNumberAt(record: PayloadRecord, path: string, key: string): number {
  const value = valueAt(record, key);
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) malformed(fieldPathOf(path, key));
  return value;
}

function oneOf<Word extends string>(words: readonly Word[], record: PayloadRecord, path: string, key: string): Word {
  const value = valueAt(record, key);
  const word = words.find((candidate) => candidate === value);
  if (word === undefined) malformed(fieldPathOf(path, key));
  return word;
}

function optionalOneOf<Word extends string>(words: readonly Word[], record: PayloadRecord, path: string, key: string): Word | undefined {
  return valueAt(record, key) === undefined ? undefined : oneOf(words, record, path, key);
}

function textIsAnIdentifier(value: string, prefix: string): boolean {
  return new RegExp(`^${prefix}[1-9][0-9]*$`).test(value);
}

/** The id's form only; whether the draft holds it is the move's to judge. */
function identifierAt<Identifier extends string>(record: PayloadRecord, path: string, key: string, prefix: string): Identifier {
  const value = textAt(record, path, key);
  if (!textIsAnIdentifier(value, prefix)) malformed(fieldPathOf(path, key));
  return value as Identifier;
}

function identifierListAt<Identifier extends string>(record: PayloadRecord, path: string, key: string, prefix: string): Identifier[] {
  return textListAt(record, path, key).map((value, index) => {
    if (!textIsAnIdentifier(value, prefix)) malformed(`${fieldPathOf(path, key)}[${index}]`);
    return value as Identifier;
  });
}

function networkAt(record: PayloadRecord, path: string): NetworkReach {
  const networkPath = fieldPathOf(path, 'network');
  const network = closedRecordAt(valueAt(record, 'network'), networkPath, ['kind', 'domains']);
  const kind = oneOf(['does-not-reach', 'reaches'] as const, network, networkPath, 'kind');
  if (kind === 'does-not-reach') {
    if (valueAt(network, 'domains') !== undefined) malformed(fieldPathOf(networkPath, 'domains'));
    return { kind };
  }
  return { kind, domains: textListAt(network, networkPath, 'domains') };
}

/** An `atMost` is a whole number or `null`; whether it is at least one is the definition's own check. */
function expectationAt(value: unknown, path: string): DeliversExpectation {
  const kindRecord = closedRecordAt(value, path, ['kind', 'atMost']);
  const kind = oneOf(DELIVERS_EXPECTATION_KINDS, kindRecord, path, 'kind');
  if (kind === 'exactly-one') {
    if (valueAt(kindRecord, 'atMost') !== undefined) malformed(fieldPathOf(path, 'atMost'));
    return { kind };
  }
  const atMost = valueAt(kindRecord, 'atMost') === null ? null : wholeNumberAt(kindRecord, path, 'atMost');
  return { kind, atMost };
}

function deliversAt(record: PayloadRecord, path: string): DeliversEntry[] | undefined {
  const value = valueAt(record, 'delivers');
  if (value === undefined) return undefined;
  const listPath = fieldPathOf(path, 'delivers');
  if (!Array.isArray(value)) malformed(listPath);
  return value.map((entry: unknown, index) => {
    const entryPath = `${listPath}[${index}]`;
    const entryRecord = closedRecordAt(entry, entryPath, ['fileName', 'expects']);
    return { fileName: textAt(entryRecord, entryPath, 'fileName'), expects: expectationAt(valueAt(entryRecord, 'expects'), fieldPathOf(entryPath, 'expects')) };
  });
}

function contextAt(record: PayloadRecord, path: string, key: string): ContextEntry[] {
  const value = valueAt(record, key);
  const listPath = fieldPathOf(path, key);
  if (!Array.isArray(value)) malformed(listPath);
  return value.map((entry: unknown, index): ContextEntry => {
    const entryPath = `${listPath}[${index}]`;
    const entryRecord = closedRecordAt(entry, entryPath, ['kind', 'fileName', 'file']);
    const kind = oneOf(CONTEXT_ENTRY_KINDS, entryRecord, entryPath, 'kind');
    if (kind === 'kept-by-forge') {
      if (valueAt(entryRecord, 'fileName') !== undefined) malformed(fieldPathOf(entryPath, 'fileName'));
      return { kind, file: oneOf(KEPT_BY_FORGE_FILES, entryRecord, entryPath, 'file') };
    }
    if (valueAt(entryRecord, 'file') !== undefined) malformed(fieldPathOf(entryPath, 'file'));
    if (kind === 'constitution') {
      if (valueAt(entryRecord, 'fileName') !== undefined) malformed(fieldPathOf(entryPath, 'fileName'));
      return { kind };
    }
    return { kind, fileName: textAt(entryRecord, entryPath, 'fileName') };
  });
}

/** An agent step's Context: the files of earlier rows and the constitution; a file forge keeps is a hook's to read. */
function stepContextAt(record: PayloadRecord, path: string): StepContextEntry[] | undefined {
  const value = valueAt(record, 'context');
  if (value === undefined) return undefined;
  const listPath = fieldPathOf(path, 'context');
  if (!Array.isArray(value)) malformed(listPath);
  return value.map((entry: unknown, index): StepContextEntry => {
    const entryPath = `${listPath}[${index}]`;
    const entryRecord = closedRecordAt(entry, entryPath, ['kind', 'fileName']);
    const kind = oneOf(STEP_CONTEXT_ENTRY_KINDS, entryRecord, entryPath, 'kind');
    if (kind === 'delivered-file') return { kind, fileName: textAt(entryRecord, entryPath, 'fileName') };
    if (valueAt(entryRecord, 'fileName') !== undefined) malformed(fieldPathOf(entryPath, 'fileName'));
    return { kind };
  });
}

/** A count is a whole number, two where none is sent; whether it is at least one is the definition's own check. */
function whenAGateFailsAt(record: PayloadRecord, path: string): GateFailureAction | undefined {
  if (valueAt(record, 'whenAGateFails') === undefined) return undefined;
  const whenPath = fieldPathOf(path, 'whenAGateFails');
  const whenRecord = closedRecordAt(valueAt(record, 'whenAGateFails'), whenPath, ['kind', 'atMostTimes']);
  const kind = oneOf(GATE_FAILURE_ACTION_KINDS, whenRecord, whenPath, 'kind');
  if (kind === 'returns-the-work') {
    const countIsSent = valueAt(whenRecord, 'atMostTimes') !== undefined;
    return { kind, atMostTimes: countIsSent ? wholeNumberAt(whenRecord, whenPath, 'atMostTimes') : DEFAULT_GATE_RETURN_COUNT };
  }
  if (valueAt(whenRecord, 'atMostTimes') !== undefined) malformed(fieldPathOf(whenPath, 'atMostTimes'));
  return { kind };
}

/** One list of an approval, of the entry kinds its row may hold. */
function approvalEntriesAt<Kind extends ApprovalEntry['kind']>(record: PayloadRecord, path: string, key: string, kinds: readonly Kind[]): Extract<ApprovalEntry, { kind: Kind }>[] {
  const value = valueAt(record, key);
  const listPath = fieldPathOf(path, key);
  if (!Array.isArray(value)) malformed(listPath);
  return value.map((entry: unknown, index) => {
    const entryPath = `${listPath}[${index}]`;
    const entryRecord = closedRecordAt(entry, entryPath, ['kind', 'fileName']);
    const kind = oneOf(kinds, entryRecord, entryPath, 'kind');
    if (kind !== 'delivered-file') {
      if (valueAt(entryRecord, 'fileName') !== undefined) malformed(fieldPathOf(entryPath, 'fileName'));
      return { kind } as Extract<ApprovalEntry, { kind: Kind }>;
    }
    return { kind, fileName: textAt(entryRecord, entryPath, 'fileName') } as Extract<ApprovalEntry, { kind: Kind }>;
  });
}

/** A count is a whole number, two where none is sent; whether it is at least one is the definition's own check. */
function whenItSaysNoAt(record: PayloadRecord, path: string): WhenItSaysNo {
  const whenPath = fieldPathOf(path, 'whenItSaysNo');
  const whenRecord = closedRecordAt(valueAt(record, 'whenItSaysNo'), whenPath, ['kind', 'atMostTimes']);
  const kind = oneOf(WHEN_IT_SAYS_NO_KINDS, whenRecord, whenPath, 'kind');
  if (kind === 'returns-the-work') {
    const countIsSent = valueAt(whenRecord, 'atMostTimes') !== undefined;
    return { kind, atMostTimes: countIsSent ? wholeNumberAt(whenRecord, whenPath, 'atMostTimes') : DEFAULT_HOOK_RETURN_COUNT };
  }
  if (valueAt(whenRecord, 'atMostTimes') !== undefined) malformed(fieldPathOf(whenPath, 'atMostTimes'));
  return { kind };
}

function hookFieldsAt(value: unknown, path: string): HookFields {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) malformed(path);
  const workDoneBy = oneOf(HOOK_WORK_DONE_BY, value, path, 'workDoneBy');
  if (workDoneBy === 'you') {
    const signOffRecord = closedRecordAt(value, path, SIGN_OFF_HOOK_FIELD_KEYS);
    return {
      name:        textAt(signOffRecord, path, 'name'),
      workDoneBy,
      mustSignOff: approvalEntriesAt(signOffRecord, path, 'mustSignOff', APPROVAL_ENTRY_KINDS),
      alsoSee:     approvalEntriesAt(signOffRecord, path, 'alsoSee', APPROVAL_ENTRY_KINDS),
      showMe:      oneOf(SHOW_ME_CHOICES, signOffRecord, path, 'showMe'),
    };
  }
  const record = closedRecordAt(value, path, workDoneBy === 'agent' ? AGENT_HOOK_FIELD_KEYS : SCRIPT_HOOK_FIELD_KEYS);
  const delivers = deliversAt(record, path);
  if (delivers === undefined) malformed(fieldPathOf(path, 'delivers'));
  const shared = {
    name: textAt(record, path, 'name'), delivers, network: networkAt(record, path), whenItSaysNo: whenItSaysNoAt(record, path),
  };
  if (workDoneBy === 'agent') {
    return {
      ...shared,
      workDoneBy,
      model:      oneOf(AGENT_MODELS, record, path, 'model'),
      effort:     oneOf(AGENT_EFFORTS, record, path, 'effort'),
      context:    contextAt(record, path, 'context'),
      codeAccess: oneOf(AGENT_HOOK_CODE_ACCESSES, record, path, 'codeAccess'),
      boundTurns: wholeNumberAt(record, path, 'boundTurns'),
    };
  }
  return {
    ...shared,
    workDoneBy,
    command:      textAt(record, path, 'command'),
    reads:        contextAt(record, path, 'reads'),
    codeAccess:   oneOf(SCRIPT_HOOK_CODE_ACCESSES, record, path, 'codeAccess'),
    boundMinutes: wholeNumberAt(record, path, 'boundMinutes'),
    secrets:      textListAt(record, path, 'secrets'),
  };
}

function gateFieldsAt(value: unknown, path: string): GateFields {
  const record = closedRecordAt(value, path, GATE_FIELD_KEYS);
  return {
    name:                  textAt(record, path, 'name'),
    folder:                textOrNullAt(record, path, 'folder'),
    command:               textAt(record, path, 'command'),
    fixCommand:            textOrNullAt(record, path, 'fixCommand'),
    network:               networkAt(record, path),
    writesOutsideWorktree: textListAt(record, path, 'writesOutsideWorktree'),
    definedBy:             textListAt(record, path, 'definedBy'),
  };
}

function prepareStepFieldsAt(value: unknown, path: string): PrepareStepFields {
  const record = closedRecordAt(value, path, PREPARE_STEP_FIELD_KEYS);
  return {
    name: textAt(record, path, 'name'), folder: textOrNullAt(record, path, 'folder'), command: textAt(record, path, 'command'), network: networkAt(record, path)
  };
}

function optionalForgeOnlyOf(record: PayloadRecord, path: string): { forgeOnly?: boolean } {
  return valueAt(record, 'forgeOnly') === undefined ? {} : { forgeOnly: flagAt(record, path, 'forgeOnly') };
}

function boardDocumentAt(value: unknown, path: string): BoardDocument {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) malformed(path);
  const kind = oneOf(BOARD_DOCUMENT_KINDS, value, path, 'kind');
  switch (kind) {
    case 'constitution':
      closedRecordAt(value, path, ['kind']);
      return { kind };
    case 'instructions-copy':
      return { kind, agentStep: oneOf(COPYABLE_AGENT_STEPS, closedRecordAt(value, path, ['kind', 'agentStep']), path, 'agentStep') };
    case 'hook-instructions':
      return { kind, hookId: identifierAt<HookId>(closedRecordAt(value, path, ['kind', 'hookId']), path, 'hookId', 'hook-') };
  }
}

function draftEditAt(value: unknown, path: string): DraftEdit {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) malformed(path);
  const kind = oneOf(DRAFT_EDIT_KINDS, value, path, 'kind');
  const record = closedRecordAt(value, path, ['kind', ...KEYS_OF_KIND[kind]]);
  switch (kind) {
    case 'set-ticket-route':  return { kind, route: oneOf(TICKET_ROUTES, record, path, 'route') };
    case 'set-review-phase':  return { kind, enabled: flagAt(record, path, 'enabled') };
    case 'set-code-approver': return { kind, codeApprover: oneOf(CODE_APPROVERS, record, path, 'codeApprover') };
    case 'set-step-switch':   return { kind, stepKey: oneOf(SWITCHABLE_STEP_KEYS, record, path, 'stepKey'), enabled: flagAt(record, path, 'enabled') };
    case 'save-agent-step': {
      const optionalCountAt = (key: string): number | undefined => (valueAt(record, key) === undefined ? undefined : wholeNumberAt(record, path, key));
      const model = optionalOneOf(AGENT_MODELS, record, path, 'model');
      const effort = optionalOneOf(AGENT_EFFORTS, record, path, 'effort');
      const thresholdLines = optionalCountAt('thresholdLines');
      const context = stepContextAt(record, path);
      const delivers = deliversAt(record, path);
      const turnsUntilFirstDelivery = optionalCountAt('turnsUntilFirstDelivery');
      const howThePlanIsMade = optionalOneOf(HOW_THE_PLAN_IS_MADE_CHOICES, record, path, 'howThePlanIsMade');
      const boundTurns = optionalCountAt('boundTurns');
      const readsTheCode = valueAt(record, 'readsTheCode') === undefined ? undefined : flagAt(record, path, 'readsTheCode');
      return {
        kind,
        stepKey: oneOf(AGENT_STEP_KEYS, record, path, 'stepKey'),
        name:    textAt(record, path, 'name'),
        ...(model === undefined ? {} : { model }),
        ...(effort === undefined ? {} : { effort }),
        ...(thresholdLines === undefined ? {} : { thresholdLines }),
        ...(context === undefined ? {} : { context }),
        ...(delivers === undefined ? {} : { delivers }),
        ...(turnsUntilFirstDelivery === undefined ? {} : { turnsUntilFirstDelivery }),
        ...(howThePlanIsMade === undefined ? {} : { howThePlanIsMade }),
        ...(boundTurns === undefined ? {} : { boundTurns }),
        ...(readsTheCode === undefined ? {} : { readsTheCode }),
      };
    }
    case 'save-gate-step': {
      const threshold = valueAt(record, 'reReviewAfterConflictThresholdLines') === undefined
        ? undefined
        : wholeNumberAt(record, path, 'reReviewAfterConflictThresholdLines');
      const whenAGateFails = whenAGateFailsAt(record, path);
      return {
        kind,
        stepKey:       oneOf(GATE_STEP_KEYS, record, path, 'stepKey'),
        name:          textAt(record, path, 'name'),
        placedGateIds: identifierListAt<GateId>(record, path, 'placedGateIds', 'gate-'),
        ...(threshold === undefined ? {} : { reReviewAfterConflictThresholdLines: threshold }),
        ...(whenAGateFails === undefined ? {} : { whenAGateFails }),
      };
    }
    case 'save-approval-step': {
      const keyIsSent = (key: string): boolean => valueAt(record, key) !== undefined;
      const showMe = optionalOneOf(SHOW_ME_CHOICES, record, path, 'showMe');
      return {
        kind,
        stepKey: oneOf(APPROVAL_STEP_KEYS, record, path, 'stepKey'),
        name:    textAt(record, path, 'name'),
        ...(keyIsSent('mustSignOff') ? { mustSignOff: approvalEntriesAt(record, path, 'mustSignOff', STEP_APPROVAL_ENTRY_KINDS) } : {}),
        ...(keyIsSent('alsoSee') ? { alsoSee: approvalEntriesAt(record, path, 'alsoSee', STEP_APPROVAL_ENTRY_KINDS) } : {}),
        ...(showMe === undefined ? {} : { showMe }),
        ...(keyIsSent('askedAgainAfterMergeThresholdLines')
          ? { askedAgainAfterMergeThresholdLines: wholeNumberAt(record, path, 'askedAgainAfterMergeThresholdLines') }
          : {}),
      };
    }
    case 'define-gate': {
      const placeInGateStep = valueAt(record, 'placeInGateStep') === null ? null : oneOf(GATE_STEP_KEYS, record, path, 'placeInGateStep');
      return {
        kind, gate: gateFieldsAt(valueAt(record, 'gate'), fieldPathOf(path, 'gate')), placeInGateStep, ...optionalForgeOnlyOf(record, path)
      };
    }
    case 'save-gate':
      return {
        kind,
        gateId: identifierAt<GateId>(record, path, 'gateId', 'gate-'),
        gate:   gateFieldsAt(valueAt(record, 'gate'), fieldPathOf(path, 'gate')),
        ...optionalForgeOnlyOf(record, path),
      };
    case 'remove-gate':         return { kind, gateId: identifierAt<GateId>(record, path, 'gateId', 'gate-') };
    case 'add-prepare-step':    return { kind, prepareStep: prepareStepFieldsAt(valueAt(record, 'prepareStep'), fieldPathOf(path, 'prepareStep')) };
    case 'save-prepare-step':
      return {
        kind,
        prepareStepId: identifierAt<PrepareStepId>(record, path, 'prepareStepId', 'prepare-'),
        prepareStep:   prepareStepFieldsAt(valueAt(record, 'prepareStep'), fieldPathOf(path, 'prepareStep')),
      };
    case 'remove-prepare-step': return { kind, prepareStepId: identifierAt<PrepareStepId>(record, path, 'prepareStepId', 'prepare-') };
    case 'order-prepare-steps': return { kind, prepareStepIds: identifierListAt<PrepareStepId>(record, path, 'prepareStepIds', 'prepare-') };
    case 'set-ticket-artifact-storage': return { kind, adapterId: textAt(record, path, 'adapterId') };
    case 'add-hook': {
      const reservedHookId = valueAt(record, 'reservedHookId') === undefined ? undefined : identifierAt<HookId>(record, path, 'reservedHookId', 'hook-');
      return {
        kind,
        hookPoint: oneOf(HOOK_POINT_NAMES, record, path, 'hookPoint'),
        hook:      hookFieldsAt(valueAt(record, 'hook'), fieldPathOf(path, 'hook')),
        ...(reservedHookId === undefined ? {} : { reservedHookId }),
      };
    }
    case 'save-hook':
      return { kind, hookId: identifierAt<HookId>(record, path, 'hookId', 'hook-'), hook: hookFieldsAt(valueAt(record, 'hook'), fieldPathOf(path, 'hook')) };
    case 'move-hook':
      return { kind, hookId: identifierAt<HookId>(record, path, 'hookId', 'hook-'), toHookPoint: oneOf(HOOK_POINT_NAMES, record, path, 'toHookPoint') };
    case 'remove-hook': return { kind, hookId: identifierAt<HookId>(record, path, 'hookId', 'hook-') };
    case 'write-board-document':
      return { kind, document: boardDocumentAt(valueAt(record, 'document'), fieldPathOf(path, 'document')), markdown: textAt(record, path, 'markdown') };
    case 'copy-instructions':
    case 'return-instructions-to-default':
      return { kind, agentStep: oneOf(COPYABLE_AGENT_STEPS, record, path, 'agentStep') };
  }
}

/** The edit at `edits[index]`, or the first field of it that is not of its kind's closed shape. */
function anyDraftEditReadingOf(value: unknown, index: number): DraftEditPayloadReading {
  try {
    return { verdict: 'read', value: draftEditAt(value, `edits[${index}]`) };
  } catch (thrown) {
    if (thrown instanceof MalformedDraftEditField) return { verdict: 'malformed', field: thrown.field };
    throw thrown;
  }
}

/** As `anyDraftEditReadingOf`, of the definition's edits alone: an edit of a board document is refused at its `kind`. */
function draftEditReadingOf(value: unknown, index: number): DraftEditPayloadReading<DefinitionDraftEdit> {
  const reading = anyDraftEditReadingOf(value, index);
  if (reading.verdict === 'malformed') return reading;
  const { value: edit } = reading;
  return BoardDocumentChangesUtil.isBoardDocumentEdit(edit) ? { verdict: 'malformed', field: `edits[${index}].kind` } : { verdict: 'read', value: edit };
}

export const DraftEditPayloadSchemas = Object.freeze({ DRAFT_EDIT_KINDS, anyDraftEditReadingOf, draftEditReadingOf });
