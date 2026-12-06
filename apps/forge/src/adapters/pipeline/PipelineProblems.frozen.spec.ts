/**
 * What User reads does not change: each reason stays the sentence its frozen table holds, of a definition or of the board settings. A new
 * shape of a record adds its fields to each stored row.
 */
import { expect, test } from 'bun:test';

import frozenProblems             from './FrozenPipelineProblems.json' with { type: 'json' };
import { PipelineFile }           from './PipelineFile.ts';
import { PipelineProblemWording } from './PipelineProblemWording.ts';


interface FrozenProblemRow {
  case:     string;
  record:   'definition' | 'board-settings';
  stored:   string;
  sentence: string;
}

const FROZEN_ROWS = frozenProblems as FrozenProblemRow[];

function recordProblemSentenceOf(record: 'definition' | 'board-settings', stored: string): string {
  const document: unknown = JSON.parse(stored);
  const reading = record === 'definition' ? PipelineFile.definitionReadingOf(document, 'definition') : PipelineFile.boardSettingsReadingOf(document);
  if (reading.verdict !== 'malformed') throw new Error(`expected a malformed reading, read ${reading.verdict}`);
  return PipelineProblemWording.sentenceOf(reading.problem);
}

test.each(FROZEN_ROWS)('$case', ({ record, stored, sentence }) => {
  expect(recordProblemSentenceOf(record, stored)).toBe(sentence);
});
