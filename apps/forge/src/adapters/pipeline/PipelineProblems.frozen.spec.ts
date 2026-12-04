/**
 * What User reads does not change: each reason a setup record's draft gives stays the sentence its frozen table holds. A row with a
 * `record` is of the pipeline record, a stored definition or the board settings, whose rows were added when that record was,
 * those of its hooks when hooks were, and those of the approvals' lists when they were; a new shape of the record adds its fields
 * to each stored row, which keeps its sentence.
 */
import { expect, test } from 'bun:test';

import frozenProblems             from './FrozenPipelineProblems.json' with { type: 'json' };
import { PipelineFile }           from './PipelineFile.ts';
import { PipelineProblemWording } from './PipelineProblemWording.ts';


interface FrozenProblemRow {
  case:     string;
  record?:  'definition' | 'board-settings';
  stored:   string | null;
  sentence: string;
}

const FROZEN_ROWS: readonly FrozenProblemRow[] = frozenProblems as FrozenProblemRow[];

function recordProblemSentenceOf(record: 'definition' | 'board-settings', stored: string): string {
  const document: unknown = JSON.parse(stored);
  const reading = record === 'definition' ? PipelineFile.definitionReadingOf(document, 'definition') : PipelineFile.boardSettingsReadingOf(document);
  if (reading.verdict !== 'malformed') throw new Error(`expected a malformed reading, read ${reading.verdict}`);
  return PipelineProblemWording.sentenceOf(reading.problem);
}

test.each(FROZEN_ROWS.filter((row) => row.record !== undefined))('$case', ({ record, stored, sentence }) => {
  expect(recordProblemSentenceOf(record ?? 'definition', stored ?? '')).toBe(sentence);
});

test.each(FROZEN_ROWS.filter((row) => row.record === undefined))('$case', ({ stored, sentence }) => {
  const reading = PipelineFile.documentReadingOf(JSON.parse(stored ?? ''));

  if (reading.verdict !== 'malformed') throw new Error(`expected a malformed reading, read ${reading.verdict}`);
  expect(PipelineProblemWording.sentenceOf(reading.problem)).toBe(sentence);
});
