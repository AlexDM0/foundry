/**
 * The steps the files of the pipeline record share: the stored text parsed, the format version judged, and the envelope's fields checked,
 * each a value or the first problem, never a throw.
 */
import type { PipelineProblem } from '../../../domain/tracker-model/@types/PipelineProblem.ts';
import { JsonRecordUtil }       from '../../../lib/json-record/JsonRecordUtil.ts';
import { storedFileTextOf }     from '../../StoredFileText.ts';
import { StoredValueUtil }      from '../../utils/StoredValueUtil.ts';

export type MappedField<Value> = { value: Value } | { problem: PipelineProblem };

export type StoredDocument =
  | { verdict: 'absent' }
  | { verdict: 'parsed'; document: Record<string, unknown> }
  | { verdict: 'malformed'; problem: PipelineProblem };

export type FormatVersionVerdict = { verdict: 'current' } | { verdict: 'older' } | { verdict: 'malformed'; problem: PipelineProblem };

function storedDocumentOf(filePath: string): StoredDocument {
  const storedText = storedFileTextOf(filePath);
  if (storedText.verdict === 'absent') return storedText;
  if (storedText.verdict === 'unreadable') return { verdict: 'malformed', problem: storedText.problem };
  const parsedJson = StoredValueUtil.parsedJsonOf(storedText.text);
  if (parsedJson.verdict === 'unparseable') return { verdict: 'malformed', problem: parsedJson.problem };
  if (!JsonRecordUtil.valueIsAPlainObject(parsedJson.value)) return { verdict: 'malformed', problem: { code: 'not-a-json-object' } };
  return { verdict: 'parsed', document: parsedJson.value };
}

/** No release converts an earlier record: one with no format version or a lower one is `older`, and a higher one is malformed. */
function formatVersionVerdictOf(document: Record<string, unknown>, readVersion: number): FormatVersionVerdict {
  const { formatVersion } = document;
  if (formatVersion === undefined) return { verdict: 'older' };
  if (!StoredValueUtil.valueIsAWholeNumber(formatVersion)) return { verdict: 'malformed', problem: { code: 'not-a-whole-number', field: 'formatVersion' } };
  if (formatVersion < readVersion) return { verdict: 'older' };
  if (formatVersion > readVersion) {
    return {
      verdict: 'malformed',
      problem: {
        code: 'newer-format', field: 'formatVersion', storedVersion: formatVersion, readVersion
      },
    };
  }
  return { verdict: 'current' };
}

function unknownKeyProblemOf(document: Record<string, unknown>, knownKeys: readonly string[]): PipelineProblem | null {
  const unknownKey = Object.keys(document).find((key) => !knownKeys.includes(key));
  return unknownKey === undefined ? null : { code: 'unknown-pipeline-key', key: unknownKey, knownKeys };
}

function wordOf<Word extends string>(value: unknown, field: string, words: readonly Word[]): MappedField<Word> {
  const word = words.find((known) => known === value);
  return word === undefined ? { problem: { code: 'not-one-of', field, choices: words } } : { value: word };
}

function wholeNumberOf(value: unknown, field: string, lowest: number): MappedField<number> {
  return StoredValueUtil.wholeNumberIsAtLeast(value, lowest) ? { value } : { problem: { code: 'not-a-whole-number-of-at-least', field, lowest } };
}

function nonBlankTextOf(value: unknown, field: string): MappedField<string> {
  return typeof value === 'string' && value.trim() !== '' ? { value } : { problem: { code: 'not-a-non-blank-text', field } };
}

/** A git object's name as git writes it: forty hex digits, or sixty-four in a repository of the longer hash. */
const GIT_OBJECT_NAME_PATTERN = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;

function gitObjectNameOrNullOf(value: unknown, field: string): MappedField<string | null> {
  if (value === null) return { value: null };
  return typeof value === 'string' && GIT_OBJECT_NAME_PATTERN.test(value) ? { value } : { problem: { code: 'not-a-git-object-name', field } };
}

function listOf<Item>(value: unknown, field: string, itemOf: (item: unknown, itemField: string) => MappedField<Item>): MappedField<Item[]> {
  if (!Array.isArray(value)) return { problem: { code: 'not-a-list', field } };
  const items: Item[] = [];
  for (const [index, item] of value.entries()) {
    const mapped = itemOf(item, `${field}[${index}]`);
    if ('problem' in mapped) return mapped;
    items.push(mapped.value);
  }
  return { value: items };
}

export const PipelineRecordFileUtil = Object.freeze({
  storedDocumentOf,
  formatVersionVerdictOf,
  unknownKeyProblemOf,
  wordOf,
  wholeNumberOf,
  nonBlankTextOf,
  gitObjectNameOrNullOf,
  listOf,
});
