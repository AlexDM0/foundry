/**
 * The closed shape of each kind of edit of the pipeline's draft, read from untrusted JSON: a key outside the kind's shape, a missing key or
 * a value of the wrong type names its field. Whether the edited pipeline is one forge can run is the definition's own check, after the edit.
 */
import {
  CODE_APPROVERS,
  DELIVERS_EXPECTATION_KINDS,
  type DeliversEntry,
  type DeliversExpectation,
  type GateId,
  type NetworkReach,
  type PrepareStepId,
  TICKET_ROUTES
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type {
  ApprovalStepKey,
  DraftEdit,
  GateFields,
  GateStepKey,
  PrepareStepFields,
  SwitchableApprovalStepKey
} from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { AGENT_EFFORTS, AGENT_MODELS } from '../../domain/tracker-model/constants/AgentSettings.ts';
import type { AgentStepKey }           from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { JsonRecordUtil }              from '../../lib/json-record/JsonRecordUtil.ts';

export type DraftEditPayloadReading =
  | { verdict: 'read'; value: DraftEdit }
  | { verdict: 'malformed'; field: string };

type PayloadRecord = Record<string, unknown>;

const AGENT_STEP_KEYS: readonly AgentStepKey[] = ['spec', 'plan', 'ticket', 'builder', 'reviewer', 're-review'];
const GATE_STEP_KEYS: readonly GateStepKey[] = ['build-gates', 'review-gates', 'airlock-merge'];
const SWITCHABLE_APPROVAL_STEP_KEYS: readonly SwitchableApprovalStepKey[] = ['approve-the-spec', 'approve-the-plan-and-test-criteria', 'approve-the-ticket'];
const APPROVAL_STEP_KEYS: readonly ApprovalStepKey[] = [...SWITCHABLE_APPROVAL_STEP_KEYS, 'approve-the-code'];

const GATE_FIELD_KEYS = ['name', 'folder', 'command', 'fixCommand', 'network', 'writesOutsideWorktree', 'definedBy'] as const;
const PREPARE_STEP_FIELD_KEYS = ['name', 'folder', 'command', 'network'] as const;

/** Each kind's keys beside `kind`; a key marked optional may be left out. */
const KEYS_OF_KIND: Readonly<Record<DraftEdit['kind'], readonly string[]>> = Object.freeze({
  'set-ticket-route':            ['route'],
  'set-review-phase':            ['enabled'],
  'set-code-approver':           ['codeApprover'],
  'set-step-switch':             ['stepKey', 'enabled'],
  'save-agent-step':             ['stepKey', 'name', 'model', 'effort', 'thresholdLines', 'delivers'],
  'save-gate-step':              ['stepKey', 'name', 'placedGateIds', 'reReviewAfterConflictThresholdLines'],
  'save-approval-step':          ['stepKey', 'name'],
  'define-gate':                 ['gate', 'placeInGateStep', 'forgeOnly'],
  'save-gate':                   ['gateId', 'gate', 'forgeOnly'],
  'remove-gate':                 ['gateId'],
  'add-prepare-step':            ['prepareStep'],
  'save-prepare-step':           ['prepareStepId', 'prepareStep'],
  'remove-prepare-step':         ['prepareStepId'],
  'order-prepare-steps':         ['prepareStepIds'],
  'set-ticket-artifact-storage': ['adapterId'],
});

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

function draftEditAt(value: unknown, path: string): DraftEdit {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) malformed(path);
  const kind = oneOf(DRAFT_EDIT_KINDS, value, path, 'kind');
  const record = closedRecordAt(value, path, ['kind', ...KEYS_OF_KIND[kind]]);
  switch (kind) {
    case 'set-ticket-route':  return { kind, route: oneOf(TICKET_ROUTES, record, path, 'route') };
    case 'set-review-phase':  return { kind, enabled: flagAt(record, path, 'enabled') };
    case 'set-code-approver': return { kind, codeApprover: oneOf(CODE_APPROVERS, record, path, 'codeApprover') };
    case 'set-step-switch':   return { kind, stepKey: oneOf(SWITCHABLE_APPROVAL_STEP_KEYS, record, path, 'stepKey'), enabled: flagAt(record, path, 'enabled') };
    case 'save-agent-step': {
      const model = optionalOneOf(AGENT_MODELS, record, path, 'model');
      const effort = optionalOneOf(AGENT_EFFORTS, record, path, 'effort');
      const thresholdLines = valueAt(record, 'thresholdLines') === undefined ? undefined : wholeNumberAt(record, path, 'thresholdLines');
      const delivers = deliversAt(record, path);
      return {
        kind,
        stepKey: oneOf(AGENT_STEP_KEYS, record, path, 'stepKey'),
        name:    textAt(record, path, 'name'),
        ...(model === undefined ? {} : { model }),
        ...(effort === undefined ? {} : { effort }),
        ...(thresholdLines === undefined ? {} : { thresholdLines }),
        ...(delivers === undefined ? {} : { delivers }),
      };
    }
    case 'save-gate-step': {
      const threshold = valueAt(record, 'reReviewAfterConflictThresholdLines') === undefined
        ? undefined
        : wholeNumberAt(record, path, 'reReviewAfterConflictThresholdLines');
      return {
        kind,
        stepKey:       oneOf(GATE_STEP_KEYS, record, path, 'stepKey'),
        name:          textAt(record, path, 'name'),
        placedGateIds: identifierListAt<GateId>(record, path, 'placedGateIds', 'gate-'),
        ...(threshold === undefined ? {} : { reReviewAfterConflictThresholdLines: threshold }),
      };
    }
    case 'save-approval-step': return { kind, stepKey: oneOf(APPROVAL_STEP_KEYS, record, path, 'stepKey'), name: textAt(record, path, 'name') };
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
  }
}

/** The edit at `edits[index]`, or the first field of it that is not of its kind's closed shape. */
function draftEditReadingOf(value: unknown, index: number): DraftEditPayloadReading {
  try {
    return { verdict: 'read', value: draftEditAt(value, `edits[${index}]`) };
  } catch (thrown) {
    if (thrown instanceof MalformedDraftEditField) return { verdict: 'malformed', field: thrown.field };
    throw thrown;
  }
}

export const DraftEditPayloadSchemas = Object.freeze({ DRAFT_EDIT_KINDS, draftEditReadingOf });
