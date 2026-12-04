/**
 * The one draft, `pipeline-draft.json`, read whole: its envelope, its changes, then its definition and counters through the definition's
 * validation. A draft of another definition format holds a whole definition forge cannot read, so it is `older`, as a lower format is.
 */
import {
  APPLIED_THROUGH_CHANNELS,
  DRAFT_EDIT_KINDS,
  type DraftAuthor,
  type DraftChange,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  PIPELINE_DRAFT_FORMAT_VERSION,
  type PhaseWithASwitch,
  type PipelineDraftPurpose,
  type PipelineDraftRecord,
  type RowReference,
  STEP_KEYS
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineProblem }                     from '../../domain/tracker-model/@types/PipelineProblem.ts';
import type { PipelineDraftReading }                from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { PipelineDefinitionUtil }                   from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { JsonRecordUtil }                           from '../../lib/json-record/JsonRecordUtil.ts';
import { StoredValueUtil }                          from '../utils/StoredValueUtil.ts';
import { PipelineFile }                             from './PipelineFile.ts';
import { type MappedField, PipelineRecordFileUtil } from './utils/PipelineRecordFileUtil.ts';

const DRAFT_KEYS = [
  'formatVersion',
  'definitionFormatVersion',
  'purpose',
  'baseVersionNumber',
  'revision',
  'identifiersIssued',
  'definition',
  'changes',
] as const satisfies readonly (keyof PipelineDraftRecord)[];

const CHANGE_KEYS = ['changeNumber', 'by', 'through', 'editKinds', 'rows', 'at'] as const satisfies readonly (keyof DraftChange)[];

const PURPOSES: readonly PipelineDraftPurpose[] = ['edit', 'setup'];
const AUTHORS: readonly DraftAuthor[] = ['user', 'pipeline-agent'];
const ROW_KINDS: readonly RowReference['kind'][] = ['step', 'hook', 'gate', 'prepare-step', 'phase'];
const PHASES_WITH_A_SWITCH: readonly PhaseWithASwitch[] = ['ticket', 'review', 'merge'];

const LOWEST_VERSION_NUMBER = 1;
const LOWEST_CHANGE_NUMBER  = 1;
const LOWEST_REVISION       = 0;

function closedRecordOf(value: unknown, field: string, knownKeys: readonly string[]): MappedField<Record<string, unknown>> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const unknownKey = Object.keys(value).find((key) => !knownKeys.includes(key));
  if (unknownKey !== undefined) return {
    problem: {
      code: 'unknown-pipeline-key', field, key: unknownKey, knownKeys
    }
  };
  const missingKey = knownKeys.find((key) => value[key] === undefined);
  return missingKey === undefined ? { value } : { problem: { code: 'missing', field: `${field}.${missingKey}` } };
}

function identifierOf(value: unknown, field: string, counter: 'hooks' | 'gates' | 'prepareSteps'): MappedField<string> {
  if (typeof value === 'string' && PipelineDefinitionUtil.numberOfIdentifier(value, counter) !== null) return { value };
  return { problem: { code: 'not-an-identifier', field, form: PipelineDefinitionUtil.identifierFormOf(counter) } };
}

function rowReferenceOf(value: unknown, field: string): MappedField<RowReference> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const kind = PipelineRecordFileUtil.wordOf(value['kind'], `${field}.kind`, ROW_KINDS);
  if ('problem' in kind) return kind;
  switch (kind.value) {
    case 'step': {
      const record = closedRecordOf(value, field, ['kind', 'stepKey']);
      if ('problem' in record) return record;
      const stepKey = PipelineRecordFileUtil.wordOf(record.value['stepKey'], `${field}.stepKey`, STEP_KEYS);
      return 'problem' in stepKey ? stepKey : { value: { kind: 'step', stepKey: stepKey.value } };
    }
    case 'hook': {
      const record = closedRecordOf(value, field, ['kind', 'hookId']);
      if ('problem' in record) return record;
      const hookId = identifierOf(record.value['hookId'], `${field}.hookId`, 'hooks');
      return 'problem' in hookId ? hookId : { value: { kind: 'hook', hookId: hookId.value as `hook-${number}` } };
    }
    case 'gate': {
      const record = closedRecordOf(value, field, ['kind', 'gateId']);
      if ('problem' in record) return record;
      const gateId = identifierOf(record.value['gateId'], `${field}.gateId`, 'gates');
      return 'problem' in gateId ? gateId : { value: { kind: 'gate', gateId: gateId.value as `gate-${number}` } };
    }
    case 'prepare-step': {
      const record = closedRecordOf(value, field, ['kind', 'prepareStepId']);
      if ('problem' in record) return record;
      const prepareStepId = identifierOf(record.value['prepareStepId'], `${field}.prepareStepId`, 'prepareSteps');
      return 'problem' in prepareStepId ? prepareStepId : { value: { kind: 'prepare-step', prepareStepId: prepareStepId.value as `prepare-${number}` } };
    }
    case 'phase': {
      const record = closedRecordOf(value, field, ['kind', 'phase']);
      if ('problem' in record) return record;
      const phase = PipelineRecordFileUtil.wordOf(record.value['phase'], `${field}.phase`, PHASES_WITH_A_SWITCH);
      return 'problem' in phase ? phase : { value: { kind: 'phase', phase: phase.value } };
    }
  }
}

function changeOf(value: unknown, field: string): MappedField<DraftChange> {
  const record = closedRecordOf(value, field, CHANGE_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const changeNumber = PipelineRecordFileUtil.wholeNumberOf(fields['changeNumber'], `${field}.changeNumber`, LOWEST_CHANGE_NUMBER);
  if ('problem' in changeNumber) return changeNumber;
  const by = PipelineRecordFileUtil.wordOf(fields['by'], `${field}.by`, AUTHORS);
  if ('problem' in by) return by;
  const through = PipelineRecordFileUtil.wordOf(fields['through'], `${field}.through`, APPLIED_THROUGH_CHANNELS);
  if ('problem' in through) return through;
  const editKinds = PipelineRecordFileUtil.listOf(fields['editKinds'], `${field}.editKinds`, (item, itemField) => PipelineRecordFileUtil.wordOf(item, itemField, DRAFT_EDIT_KINDS));
  if ('problem' in editKinds) return editKinds;
  const rows = PipelineRecordFileUtil.listOf(fields['rows'], `${field}.rows`, rowReferenceOf);
  if ('problem' in rows) return rows;
  const at = PipelineRecordFileUtil.nonBlankTextOf(fields['at'], `${field}.at`);
  if ('problem' in at) return at;
  return {
    value: {
      changeNumber: changeNumber.value, by: by.value, through: through.value, editKinds: editKinds.value, rows: rows.value, at: at.value,
    },
  };
}

function baseVersionNumberOf(value: unknown): MappedField<number | null> {
  return value === null ? { value: null } : PipelineRecordFileUtil.wholeNumberOf(value, 'baseVersionNumber', LOWEST_VERSION_NUMBER);
}

function draftOf(document: Record<string, unknown>): { value: PipelineDraftRecord } | { problem: PipelineProblem } {
  const unknownKey = PipelineRecordFileUtil.unknownKeyProblemOf(document, DRAFT_KEYS);
  if (unknownKey !== null) return { problem: unknownKey };
  const missingKey = DRAFT_KEYS.find((key) => document[key] === undefined);
  if (missingKey !== undefined) return { problem: { code: 'missing', field: missingKey } };
  const purpose = PipelineRecordFileUtil.wordOf(document['purpose'], 'purpose', PURPOSES);
  if ('problem' in purpose) return purpose;
  const baseVersionNumber = baseVersionNumberOf(document['baseVersionNumber']);
  if ('problem' in baseVersionNumber) return baseVersionNumber;
  const revision = PipelineRecordFileUtil.wholeNumberOf(document['revision'], 'revision', LOWEST_REVISION);
  if ('problem' in revision) return revision;
  const definition = PipelineFile.definitionReadingOf(document['definition'], 'definition');
  if (definition.verdict === 'malformed') return { problem: definition.problem };
  const identifiersIssued = PipelineFile.identifiersIssuedReadingOf(document['identifiersIssued'], 'identifiersIssued', definition.definition);
  if (identifiersIssued.verdict === 'malformed') return { problem: identifiersIssued.problem };
  const changes = PipelineRecordFileUtil.listOf(document['changes'], 'changes', changeOf);
  if ('problem' in changes) return changes;
  return {
    value: {
      formatVersion:           PIPELINE_DRAFT_FORMAT_VERSION,
      definitionFormatVersion: PIPELINE_DEFINITION_FORMAT_VERSION,
      purpose:                 purpose.value,
      baseVersionNumber:       baseVersionNumber.value,
      revision:                revision.value,
      identifiersIssued:       identifiersIssued.identifiersIssued,
      definition:              definition.definition,
      changes:                 changes.value,
    },
  };
}

function draftReadingOf(document: Record<string, unknown>, location: string): PipelineDraftReading {
  const formatVersion = PipelineRecordFileUtil.formatVersionVerdictOf(document, PIPELINE_DRAFT_FORMAT_VERSION);
  if (formatVersion.verdict === 'older') return { verdict: 'older', location };
  if (formatVersion.verdict === 'malformed') return { verdict: 'malformed', location, problem: formatVersion.problem };
  const { definitionFormatVersion } = document;
  if (definitionFormatVersion !== undefined && !StoredValueUtil.valueIsAWholeNumber(definitionFormatVersion)) {
    return { verdict: 'malformed', location, problem: { code: 'not-a-whole-number', field: 'definitionFormatVersion' } };
  }
  if (definitionFormatVersion !== PIPELINE_DEFINITION_FORMAT_VERSION) return { verdict: 'older', location };
  const draft = draftOf(document);
  return 'problem' in draft ? { verdict: 'malformed', location, problem: draft.problem } : { verdict: 'readable', draft: draft.value };
}

export class PipelineDraftFileIngestion {
  constructor(private readonly draftFilePath: string) {}

  read(): PipelineDraftReading {
    const stored = PipelineRecordFileUtil.storedDocumentOf(this.draftFilePath);
    if (stored.verdict === 'absent') return stored;
    if (stored.verdict === 'malformed') return { verdict: 'malformed', location: this.draftFilePath, problem: stored.problem };
    return draftReadingOf(stored.document, this.draftFilePath);
  }

  static readingOfDocument(document: Record<string, unknown>, location: string): PipelineDraftReading {
    return draftReadingOf(document, location);
  }
}
