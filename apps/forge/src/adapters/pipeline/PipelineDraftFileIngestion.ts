/**
 * The one draft, `pipeline-draft.json`, read whole: its envelope, its changes, then its definition and counters through the definition's
 * validation. A draft of another definition format holds a whole definition forge cannot read, so it is `older`, as a lower format is.
 */
import {
  APPLIED_THROUGH_CHANNELS,
  BOARD_DOCUMENT_CHANGE_OF_TEXT_KINDS,
  BOARD_DOCUMENTS_COMMIT_REASONS,
  BOARD_DOCUMENT_KINDS,
  type BoardDocument,
  type BoardDocumentChange,
  type BoardDocumentChangeOfText,
  COPYABLE_AGENT_STEPS,
  DOCUMENT_AGENT_WRITES,
  DRAFT_EDIT_KINDS,
  type DraftAuthor,
  type DraftChange,
  LEFT_DIALOG_ORIGIN_KINDS,
  type LeftDialog,
  type LeftDialogOrigin,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  PIPELINE_DRAFT_FORMAT_VERSION,
  PIPELINE_UPDATE_REQUEST_STATES,
  type PhaseWithASwitch,
  type PipelineDraftPurpose,
  type PipelineDocumentAgent,
  type PipelineDraftRecord,
  type PipelineUpdateRequest,
  type ProposedDocumentEdit,
  type DefinitionRowReference,
  type RowReference,
  STEP_KEYS
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineProblem }                     from '../../domain/tracker-model/@types/PipelineProblem.ts';
import type { PipelineDraftReading }                from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { HOOK_POINT_NAMES }                         from '../../domain/tracker-model/constants/HookPointVocabulary.ts';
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
  'boardDocumentChanges',
  'leftDialogs',
] as const satisfies readonly (keyof PipelineDraftRecord)[];

/** Written only while an update waits for the board documents' commit, or was refused it, and once a document's agent started. */
const OPTIONAL_DRAFT_KEYS = ['updateRequest', 'documentAgent'] as const satisfies readonly (keyof PipelineDraftRecord)[];

const DOCUMENT_AGENT_KEYS = ['jobId', 'document', 'writes', 'proposedEdit'] as const satisfies readonly (keyof PipelineDocumentAgent)[];

const PROPOSED_EDIT_KEYS = ['markdown', 'at'] as const satisfies readonly (keyof ProposedDocumentEdit)[];

const UPDATE_REQUEST_KEYS = ['through', 'state', 'reason', 'blockingFiles', 'gitFailure'] as const satisfies readonly (keyof PipelineUpdateRequest)[];

const CHANGE_KEYS = ['changeNumber', 'by', 'through', 'editKinds', 'rows', 'at'] as const satisfies readonly (keyof DraftChange)[];

const PURPOSES: readonly PipelineDraftPurpose[] = ['edit', 'setup'];
const AUTHORS: readonly DraftAuthor[] = ['user', 'pipeline-agent'];
const DEFINITION_ROW_KINDS: readonly DefinitionRowReference['kind'][] = ['step', 'hook', 'gate', 'prepare-step', 'phase'];
const ROW_KINDS: readonly RowReference['kind'][] = [...DEFINITION_ROW_KINDS, 'board-document'];
const PHASES_WITH_A_SWITCH: readonly PhaseWithASwitch[] = ['ticket', 'review', 'merge'];
const GATE_STEP_KEYS = ['build-gates', 'review-gates', 'airlock-merge'] as const;
const BOARD_DOCUMENT_CHANGE_KEYS = ['document', 'change', 'mainBlobWhenStarted'] as const satisfies readonly (keyof BoardDocumentChange)[];
const LEFT_DIALOG_KEYS = ['dialog', 'unsavedEdit'] as const satisfies readonly (keyof LeftDialog)[];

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
  if (kind.value !== 'board-document') return definitionRowReferenceOf(value, field);
  const record = closedRecordOf(value, field, ['kind', 'document']);
  if ('problem' in record) return record;
  const document = boardDocumentOf(record.value['document'], `${field}.document`);
  return 'problem' in document ? document : { value: { kind: 'board-document', document: document.value } };
}

function definitionRowReferenceOf(value: unknown, field: string): MappedField<DefinitionRowReference> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const kind = PipelineRecordFileUtil.wordOf(value['kind'], `${field}.kind`, DEFINITION_ROW_KINDS);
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

function boardDocumentOf(value: unknown, field: string): MappedField<BoardDocument> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const kind = PipelineRecordFileUtil.wordOf(value['kind'], `${field}.kind`, BOARD_DOCUMENT_KINDS);
  if ('problem' in kind) return kind;
  switch (kind.value) {
    case 'constitution': {
      const record = closedRecordOf(value, field, ['kind']);
      return 'problem' in record ? record : { value: { kind: 'constitution' } };
    }
    case 'instructions-copy': {
      const record = closedRecordOf(value, field, ['kind', 'agentStep']);
      if ('problem' in record) return record;
      const agentStep = PipelineRecordFileUtil.wordOf(record.value['agentStep'], `${field}.agentStep`, COPYABLE_AGENT_STEPS);
      return 'problem' in agentStep ? agentStep : { value: { kind: 'instructions-copy', agentStep: agentStep.value } };
    }
    case 'hook-instructions': {
      const record = closedRecordOf(value, field, ['kind', 'hookId']);
      if ('problem' in record) return record;
      const hookId = identifierOf(record.value['hookId'], `${field}.hookId`, 'hooks');
      return 'problem' in hookId ? hookId : { value: { kind: 'hook-instructions', hookId: hookId.value as `hook-${number}` } };
    }
  }
}

function markdownOf(value: unknown, field: string): MappedField<string> {
  return typeof value === 'string' ? { value } : { problem: { code: 'not-a-text', field } };
}

function changeOfTextOf(value: unknown, field: string): MappedField<BoardDocumentChangeOfText> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const kind = PipelineRecordFileUtil.wordOf(value['kind'], `${field}.kind`, BOARD_DOCUMENT_CHANGE_OF_TEXT_KINDS);
  if ('problem' in kind) return kind;
  switch (kind.value) {
    case 'remove': {
      const record = closedRecordOf(value, field, ['kind']);
      return 'problem' in record ? record : { value: { kind: 'remove' } };
    }
    case 'write': {
      const record = closedRecordOf(value, field, ['kind', 'markdown']);
      if ('problem' in record) return record;
      const markdown = markdownOf(record.value['markdown'], `${field}.markdown`);
      return 'problem' in markdown ? markdown : { value: { kind: 'write', markdown: markdown.value } };
    }
    case 'copy-from-default': {
      const record = closedRecordOf(value, field, ['kind', 'markdown', 'copiedFromDefaultMarkdown', 'copiedFromDefaultHash']);
      if ('problem' in record) return record;
      const markdown = markdownOf(record.value['markdown'], `${field}.markdown`);
      if ('problem' in markdown) return markdown;
      const copiedFromDefaultMarkdown = markdownOf(record.value['copiedFromDefaultMarkdown'], `${field}.copiedFromDefaultMarkdown`);
      if ('problem' in copiedFromDefaultMarkdown) return copiedFromDefaultMarkdown;
      const copiedFromDefaultHash = PipelineRecordFileUtil.nonBlankTextOf(record.value['copiedFromDefaultHash'], `${field}.copiedFromDefaultHash`);
      if ('problem' in copiedFromDefaultHash) return copiedFromDefaultHash;
      return {
        value: {
          kind: 'copy-from-default', markdown: markdown.value, copiedFromDefaultMarkdown: copiedFromDefaultMarkdown.value, copiedFromDefaultHash: copiedFromDefaultHash.value
        },
      };
    }
  }
}

function boardDocumentChangeOf(value: unknown, field: string): MappedField<BoardDocumentChange> {
  const record = closedRecordOf(value, field, BOARD_DOCUMENT_CHANGE_KEYS);
  if ('problem' in record) return record;
  const document = boardDocumentOf(record.value['document'], `${field}.document`);
  if ('problem' in document) return document;
  const change = changeOfTextOf(record.value['change'], `${field}.change`);
  if ('problem' in change) return change;
  const mainBlobWhenStarted = PipelineRecordFileUtil.gitObjectNameOrNullOf(record.value['mainBlobWhenStarted'], `${field}.mainBlobWhenStarted`);
  return 'problem' in mainBlobWhenStarted ? mainBlobWhenStarted : { value: { document: document.value, change: change.value, mainBlobWhenStarted: mainBlobWhenStarted.value } };
}

function leftDialogOriginOf(value: unknown, field: string): MappedField<LeftDialogOrigin> {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { problem: { code: 'not-an-object', field } };
  const kind = PipelineRecordFileUtil.wordOf(value['kind'], `${field}.kind`, LEFT_DIALOG_ORIGIN_KINDS);
  if ('problem' in kind) return kind;
  switch (kind.value) {
    case 'row': {
      const record = closedRecordOf(value, field, ['kind', 'row']);
      if ('problem' in record) return record;
      const row = definitionRowReferenceOf(record.value['row'], `${field}.row`);
      return 'problem' in row ? row : { value: { kind: 'row', row: row.value } };
    }
    case 'add-a-hook': {
      const record = closedRecordOf(value, field, ['kind', 'hookPoint', 'reservedHookId']);
      if ('problem' in record) return record;
      const hookPoint = PipelineRecordFileUtil.wordOf(record.value['hookPoint'], `${field}.hookPoint`, HOOK_POINT_NAMES);
      if ('problem' in hookPoint) return hookPoint;
      const reservedHookId = identifierOf(record.value['reservedHookId'], `${field}.reservedHookId`, 'hooks');
      if ('problem' in reservedHookId) return reservedHookId;
      return { value: { kind: 'add-a-hook', hookPoint: hookPoint.value, reservedHookId: reservedHookId.value as `hook-${number}` } };
    }
    case 'new-gate': {
      const record = closedRecordOf(value, field, ['kind', 'placeInGateStep']);
      if ('problem' in record) return record;
      if (record.value['placeInGateStep'] === null) return { value: { kind: 'new-gate', placeInGateStep: null } };
      const placeInGateStep = PipelineRecordFileUtil.wordOf(record.value['placeInGateStep'], `${field}.placeInGateStep`, GATE_STEP_KEYS);
      return 'problem' in placeInGateStep ? placeInGateStep : { value: { kind: 'new-gate', placeInGateStep: placeInGateStep.value } };
    }
    case 'add-a-prepare-step': {
      const record = closedRecordOf(value, field, ['kind']);
      return 'problem' in record ? record : { value: { kind: 'add-a-prepare-step' } };
    }
  }
}

/** The unsaved values are checked only when the dialog's primary sends them; here only their kind of edit is. */
function leftDialogOf(value: unknown, field: string): MappedField<LeftDialog> {
  const record = closedRecordOf(value, field, LEFT_DIALOG_KEYS);
  if ('problem' in record) return record;
  const dialog = leftDialogOriginOf(record.value['dialog'], `${field}.dialog`);
  if ('problem' in dialog) return dialog;
  const { unsavedEdit } = record.value;
  if (!JsonRecordUtil.valueIsAPlainObject(unsavedEdit)) return { problem: { code: 'not-an-object', field: `${field}.unsavedEdit` } };
  const kind = PipelineRecordFileUtil.wordOf(unsavedEdit['kind'], `${field}.unsavedEdit.kind`, DRAFT_EDIT_KINDS);
  return 'problem' in kind ? kind : { value: { dialog: dialog.value, unsavedEdit } };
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

/** A waiting request has no reason; a held or refused one has one, and only a held one blocking files, only a refused one git's text. */
function updateRequestOf(value: unknown, field: string): MappedField<PipelineUpdateRequest> {
  const record = closedRecordOf(value, field, UPDATE_REQUEST_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const through = PipelineRecordFileUtil.wordOf(fields['through'], `${field}.through`, APPLIED_THROUGH_CHANNELS);
  if ('problem' in through) return through;
  const state = PipelineRecordFileUtil.wordOf(fields['state'], `${field}.state`, PIPELINE_UPDATE_REQUEST_STATES);
  if ('problem' in state) return state;
  const reason = state.value === 'waiting' && fields['reason'] === null
    ? { value: null }
    : PipelineRecordFileUtil.wordOf(fields['reason'], `${field}.reason`, BOARD_DOCUMENTS_COMMIT_REASONS);
  if ('problem' in reason) return reason;
  const blockingFiles = PipelineRecordFileUtil.listOf(fields['blockingFiles'], `${field}.blockingFiles`, PipelineRecordFileUtil.nonBlankTextOf);
  if ('problem' in blockingFiles) return blockingFiles;
  const gitFailure = fields['gitFailure'] === null ? { value: null } : PipelineRecordFileUtil.nonBlankTextOf(fields['gitFailure'], `${field}.gitFailure`);
  if ('problem' in gitFailure) return gitFailure;
  return {
    value: {
      through: through.value, state: state.value, reason: reason.value, blockingFiles: blockingFiles.value, gitFailure: gitFailure.value
    }
  };
}

function proposedEditOf(value: unknown, field: string): MappedField<ProposedDocumentEdit | null> {
  if (value === null) return { value: null };
  const record = closedRecordOf(value, field, PROPOSED_EDIT_KEYS);
  if ('problem' in record) return record;
  const markdown = markdownOf(record.value['markdown'], `${field}.markdown`);
  if ('problem' in markdown) return markdown;
  const at = PipelineRecordFileUtil.nonBlankTextOf(record.value['at'], `${field}.at`);
  if ('problem' in at) return at;
  return { value: { markdown: markdown.value, at: at.value } };
}

function documentAgentOf(value: unknown, field: string): MappedField<PipelineDocumentAgent> {
  const record = closedRecordOf(value, field, DOCUMENT_AGENT_KEYS);
  if ('problem' in record) return record;
  const fields = record.value;
  const jobId = PipelineRecordFileUtil.nonBlankTextOf(fields['jobId'], `${field}.jobId`);
  if ('problem' in jobId) return jobId;
  const document = boardDocumentOf(fields['document'], `${field}.document`);
  if ('problem' in document) return document;
  const writes = PipelineRecordFileUtil.wordOf(fields['writes'], `${field}.writes`, DOCUMENT_AGENT_WRITES);
  if ('problem' in writes) return writes;
  const proposedEdit = proposedEditOf(fields['proposedEdit'], `${field}.proposedEdit`);
  if ('problem' in proposedEdit) return proposedEdit;
  return {
    value: {
      jobId: jobId.value, document: document.value, writes: writes.value, proposedEdit: proposedEdit.value
    }
  };
}

function baseVersionNumberOf(value: unknown): MappedField<number | null> {
  return value === null ? { value: null } : PipelineRecordFileUtil.wholeNumberOf(value, 'baseVersionNumber', LOWEST_VERSION_NUMBER);
}

function draftOf(document: Record<string, unknown>): { value: PipelineDraftRecord } | { problem: PipelineProblem } {
  const unknownKey = PipelineRecordFileUtil.unknownKeyProblemOf(document, [...DRAFT_KEYS, ...OPTIONAL_DRAFT_KEYS]);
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
  const boardDocumentChanges = PipelineRecordFileUtil.listOf(document['boardDocumentChanges'], 'boardDocumentChanges', boardDocumentChangeOf);
  if ('problem' in boardDocumentChanges) return boardDocumentChanges;
  const leftDialogs = PipelineRecordFileUtil.listOf(document['leftDialogs'], 'leftDialogs', leftDialogOf);
  if ('problem' in leftDialogs) return leftDialogs;
  const updateRequest = document['updateRequest'] === undefined ? null : updateRequestOf(document['updateRequest'], 'updateRequest');
  if (updateRequest !== null && 'problem' in updateRequest) return updateRequest;
  const documentAgent = document['documentAgent'] === undefined ? null : documentAgentOf(document['documentAgent'], 'documentAgent');
  if (documentAgent !== null && 'problem' in documentAgent) return documentAgent;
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
      boardDocumentChanges:    boardDocumentChanges.value,
      leftDialogs:             leftDialogs.value,
      ...(updateRequest === null ? {} : { updateRequest: updateRequest.value }),
      ...(documentAgent === null ? {} : { documentAgent: documentAgent.value }),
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
