/**
 * Every reason a ticket's session record gives is frozen: a row's stored text reads as its sentence, whatever moves the wording. The table
 * was taken from the first ingestion of the record; to take it again, write each row's `sentence` as `ArtifactSessionProblemWording` words
 * its `stored` text read as `004.json`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join }                                   from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { ArtifactSessionIngestion }                       from './ArtifactSessionIngestion.ts';
import { ArtifactSessionProblemWording }                  from './ArtifactSessionProblemWording.ts';
import FROZEN_ARTIFACT_SESSION_PROBLEMS                   from './FrozenArtifactSessionProblems.json';

const NOT_UTF8_BYTES = Uint8Array.of(0x63, 0x61, 0x66, 0xe9, 0x0a);

/** The rows whose `stored` is `null`, since no stored text builds them. */
const UNSTORABLE_CASE_BUILDERS: Readonly<Record<string, (filePath: string) => void>> = {
  'the file is absent (built in the spec: nothing is written)':                                     () => undefined,
  'a directory stands where the file belongs (built in the spec; {systemError} is the OS message)': (filePath) => mkdirSync(filePath),
  'the bytes are not UTF-8 text (built in the spec)':                                               (filePath) => writeFileSync(filePath, NOT_UTF8_BYTES),
};

let scratchDirectory = '';

const filePath = (): string => join(scratchDirectory, '004.json');

function systemErrorAt(storedFilePath: string): string {
  try {
    readFileSync(storedFilePath);
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : '';
  }
}

/** The parser's own message for the text of `stored` that is no JSON, since it is the runtime's words, not forge's. */
function parserErrorOf(stored: string | null): string {
  for (const text of stored === null ? [] : [stored]) {
    try {
      JSON.parse(text);
    } catch (error) {
      return error instanceof Error ? error.message : '';
    }
  }
  return '';
}

function sentenceAt(): string | null {
  const reading = new ArtifactSessionIngestion(filePath(), '004').read();
  return reading.verdict === 'malformed' ? ArtifactSessionProblemWording.sentenceOf(reading.problem) : null;
}

beforeEach(() => {
  scratchDirectory = createScratchDirectory('frozen-artifact-session-problems');
});

afterEach(() => {
  removeScratchDirectory(scratchDirectory);
});

test.each(FROZEN_ARTIFACT_SESSION_PROBLEMS)('$case', (frozenProblem) => {
  const unstorableCaseBuilder = UNSTORABLE_CASE_BUILDERS[frozenProblem.case];
  if (frozenProblem.stored === null) unstorableCaseBuilder?.(filePath());
  else writeFileSync(filePath(), frozenProblem.stored);

  expect(frozenProblem.stored !== null || unstorableCaseBuilder !== undefined).toBe(true);
  expect(sentenceAt()).toBe(frozenProblem.sentence
    .replace('{systemError}', systemErrorAt(filePath()))
    .replace('{parserError}', parserErrorOf(frozenProblem.stored)));
});
