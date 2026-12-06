/**
 * The closed shapes of the setup payloads a session or a body sends. Each reading maps untrusted JSON to its typed value or names the
 * first field that is missing, misshapen or not in the shape; whether the value fits the record is the Board's.
 */
import type { DraftEdit } from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type {
  ResearchFindingRecording,
  ResearchScript,
  SetupQuestionAsking,
  SetupQuestionStep,
  SetupQuestionSubject
} from '../../domain/tracker-model/@types/PipelineSetup.ts';
import {
  GATE_CANDIDACIES,
  RESEARCH_FINDING_TOPICS,
  SETUP_QUESTION_STEPS,
  SETUP_QUESTION_SUBJECT_KINDS
} from '../../domain/tracker-model/constants/PipelineSetupVocabulary.ts';
import { JsonRecordUtil }          from '../../lib/json-record/JsonRecordUtil.ts';
import { PathNestingUtil }         from '../../shared/utils/PathNestingUtil.ts';
import { DraftEditPayloadSchemas } from './DraftEditPayloadSchemas.ts';

export type PayloadReading<Value> =
  | { verdict: 'read'; value: Value }
  | { verdict: 'malformed'; field: string };

type PayloadRecord = Record<string, unknown>;

const FINDING_KEYS = ['topic', 'label', 'value', 'sourcePaths', 'script'] as const;
const SCRIPT_KEYS = ['name', 'run', 'meaning', 'gateCandidate', 'needs'] as const;
const QUESTION_KEYS = ['step', 'subject', 'question', 'context', 'options', 'recommended', 'multiple'] as const;
const SUBJECT_KEYS = ['kind', 'reference'] as const;
const CONSTITUTION_KEYS = ['markdown'] as const;
const PROPOSAL_KEYS = ['edits'] as const;
const READY_STEP_KEYS = ['step'] as const;

/** An option that offers "Other" is the client's own free-text answer, so the agent never sends one. */
const OTHER_OPTION_PATTERN = /^other\s*(?:$|[(:.,;-])/iu;

/** Thrown inside a reading and caught at its edge, so each check names its field in one line. */
class MalformedPayloadField extends Error {
  constructor(readonly field: string) {
    super(field);
  }
}

function malformed(field: string): never {
  throw new MalformedPayloadField(field);
}

function readingOf<Value>(read: () => Value): PayloadReading<Value> {
  try {
    return { verdict: 'read', value: read() };
  } catch (thrown) {
    if (thrown instanceof MalformedPayloadField) return { verdict: 'malformed', field: thrown.field };
    throw thrown;
  }
}

/** The record at `path`, holding no key outside `keys`; the first unknown key is named. */
function closedRecordAt(value: unknown, path: string, keys: readonly string[]): PayloadRecord {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) malformed(path === '' ? 'payload' : path);
  const unknownKey = Object.keys(value).find((key) => !keys.includes(key));
  if (unknownKey !== undefined) malformed(fieldPathOf(path, unknownKey));
  return value;
}

function fieldPathOf(path: string, key: string): string {
  return path === '' ? key : `${path}.${key}`;
}

function textAt(record: PayloadRecord, path: string, key: string): string {
  const value = Object.hasOwn(record, key) ? record[key] : undefined;
  if (typeof value !== 'string' || value.trim() === '') malformed(fieldPathOf(path, key));
  return value;
}

function textListAt(record: PayloadRecord, path: string, key: string): string[] {
  const value = Object.hasOwn(record, key) ? record[key] : undefined;
  if (!Array.isArray(value)) malformed(fieldPathOf(path, key));
  return value.map((item: unknown, index) => {
    if (typeof item !== 'string' || item.trim() === '') malformed(`${fieldPathOf(path, key)}[${index}]`);
    return item;
  });
}

function oneOf<Word extends string>(words: readonly Word[], record: PayloadRecord, path: string, key: string): Word {
  const value = Object.hasOwn(record, key) ? record[key] : undefined;
  const word  = words.find((candidate) => candidate === value);
  if (word === undefined) malformed(fieldPathOf(path, key));
  return word;
}

/** Relative to the repository root on every host, as `pipeline.json` stores a path inside the repository. */
function pathInsideRepositoryIsWellFormed(path: string): boolean {
  return path.trim() !== '' && !PathNestingUtil.wirePathIsWellFormed(path) && PathNestingUtil.relativeWirePathStaysInside(path);
}

function sourcePathsAt(record: PayloadRecord, path: string): string[] {
  const sourcePaths = textListAt(record, path, 'sourcePaths');
  const malformedIndex = sourcePaths.findIndex((sourcePath) => !pathInsideRepositoryIsWellFormed(sourcePath));
  if (malformedIndex !== -1) malformed(`${fieldPathOf(path, 'sourcePaths')}[${malformedIndex}]`);
  return sourcePaths;
}

function scriptOf(value: unknown): ResearchScript | null {
  if (value === null || value === undefined) return null;
  const script = closedRecordAt(value, 'script', SCRIPT_KEYS);
  return {
    name:          textAt(script, 'script', 'name'),
    run:           textAt(script, 'script', 'run'),
    meaning:       textAt(script, 'script', 'meaning'),
    gateCandidate: oneOf(GATE_CANDIDACIES, script, 'script', 'gateCandidate'),
    needs:         Object.hasOwn(script, 'needs') ? textListAt(script, 'script', 'needs') : [],
  };
}

/** A finding's value is null when it is only a label; its source paths and script are optional. */
function findingReadingOf(payload: unknown): PayloadReading<ResearchFindingRecording> {
  return readingOf(() => {
    const record = closedRecordAt(payload, '', FINDING_KEYS);
    const value  = Object.hasOwn(record, 'value') ? record['value'] : null;
    if (value !== null && typeof value !== 'string') malformed('value');
    return {
      topic:       oneOf(RESEARCH_FINDING_TOPICS, record, '', 'topic'),
      label:       textAt(record, '', 'label'),
      value,
      sourcePaths: Object.hasOwn(record, 'sourcePaths') ? sourcePathsAt(record, '') : [],
      script:      scriptOf(record['script']),
    };
  });
}

function subjectOf(value: unknown): SetupQuestionSubject | null {
  if (value === null || value === undefined) return null;
  const subject = closedRecordAt(value, 'subject', SUBJECT_KEYS);
  return { kind: oneOf(SETUP_QUESTION_SUBJECT_KINDS, subject, 'subject', 'kind'), reference: textAt(subject, 'subject', 'reference') };
}

/** No option offers "Other"; how many options and recommendations a question takes is the Board's. */
function questionReadingOf(payload: unknown): PayloadReading<SetupQuestionAsking> {
  return readingOf(() => {
    const record      = closedRecordAt(payload, '', QUESTION_KEYS);
    const optionTexts = textListAt(record, '', 'options');
    const otherIndex  = optionTexts.findIndex((text) => OTHER_OPTION_PATTERN.test(text.trim()));
    if (otherIndex !== -1) malformed(`options[${otherIndex}]`);
    const multiple = Object.hasOwn(record, 'multiple') ? record['multiple'] : false;
    if (typeof multiple !== 'boolean') malformed('multiple');
    const context = Object.hasOwn(record, 'context') ? record['context'] : '';
    if (typeof context !== 'string') malformed('context');
    return {
      step:               oneOf(SETUP_QUESTION_STEPS, record, '', 'step'),
      subject:            subjectOf(record['subject']),
      question:           textAt(record, '', 'question'),
      context,
      optionTexts,
      recommendedLetters: textListAt(record, '', 'recommended'),
      multiple,
    };
  });
}

/** The markdown is kept byte for byte, the whole document each time. */
function constitutionReadingOf(payload: unknown): PayloadReading<{ markdown: string }> {
  return readingOf(() => {
    const { markdown } = closedRecordAt(payload, '', CONSTITUTION_KEYS);
    if (typeof markdown !== 'string') malformed('markdown');
    return { markdown };
  });
}

/** The agent's edits of the draft, each of the closed kinds User's edits have; a kind outside them, or a misshapen one, is malformed. */
function proposalReadingOf(payload: unknown): PayloadReading<DraftEdit[]> {
  return readingOf(() => {
    const { edits } = closedRecordAt(payload, '', PROPOSAL_KEYS);
    if (!Array.isArray(edits) || edits.length === 0) malformed('edits');
    return edits.map((edit: unknown, index) => {
      const reading = DraftEditPayloadSchemas.anyDraftEditReadingOf(edit, index);
      if (reading.verdict === 'malformed') malformed(reading.field);
      return reading.value;
    });
  });
}

/** Only a step the agent works on: research, constitution or pipeline. */
function readyStepReadingOf(payload: unknown): PayloadReading<SetupQuestionStep> {
  return readingOf(() => oneOf(SETUP_QUESTION_STEPS, closedRecordAt(payload, '', READY_STEP_KEYS), '', 'step'));
}

export const SetupPayloadSchemas = Object.freeze({
  findingReadingOf,
  questionReadingOf,
  constitutionReadingOf,
  proposalReadingOf,
  readyStepReadingOf,
});
