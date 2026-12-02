/**
 * What User reads does not change: each reason a stored `pipeline.json` gives stays the sentence its frozen table holds. A row with a
 * `record` is of the record that replaces it, a stored definition or the board settings, whose rows were added when that record was.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join }                                   from 'node:path';
import { afterEach, expect, test }                from 'bun:test';

import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import frozenProblems                                     from './FrozenPipelineProblems.json' with { type: 'json' };
import { PipelineFile }                                   from './PipelineFile.ts';
import { PipelineProblemWording }                         from './PipelineProblemWording.ts';

let scratchDirectory: string | null = null;

afterEach(() => {
  if (scratchDirectory !== null) removeScratchDirectory(scratchDirectory);
  scratchDirectory = null;
});

function systemErrorOf(filePath: string): string {
  try {
    readFileSync(filePath);
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : '';
  }
}

/** A row without stored text is built as its case says: a directory in the file's place, or bytes that are not UTF-8. */
function writeStored(filePath: string, caseText: string, stored: string | null): void {
  if (stored !== null) writeFileSync(filePath, stored);
  else if (caseText.includes('built as the byte 0xFF')) writeFileSync(filePath, new Uint8Array([0xff]));
  else mkdirSync(filePath);
}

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

test.each(FROZEN_ROWS.filter((row) => row.record === undefined))('$case', ({ case: caseText, stored, sentence }) => {
  scratchDirectory = createScratchDirectory('frozen-pipeline-problems');
  const filePath = join(scratchDirectory, 'pipeline.json');
  writeStored(filePath, caseText, stored);

  const reading = PipelineFile.read(filePath);

  if (reading.verdict !== 'malformed') throw new Error(`expected a malformed reading, read ${reading.verdict}`);
  expect(PipelineProblemWording.sentenceOf(reading.problem)).toBe(sentence.replace('{systemError}', systemErrorOf(filePath)));
});
