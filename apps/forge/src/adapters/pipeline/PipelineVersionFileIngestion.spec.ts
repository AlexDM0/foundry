/**
 * A version file is read whole or judged: a lower or missing format is `older` so the board is set up again, a higher one and every
 * damaged envelope field are malformed with the field named, and a file whose number differs from its name is damage. Never a throw.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterAll,
  describe,
  expect,
  test
} from 'bun:test';

import { pipelineVersionFixture }                         from '../../testing/BoardFixtures.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { PipelineVersionFileIngestion }                   from './PipelineVersionFileIngestion.ts';

const scratchDirectory = createScratchDirectory('pipeline-version-ingestion');
afterAll(() => { removeScratchDirectory(scratchDirectory); });

let fileCount = 0;

function readingOfText(text: string, versionNumberOfFileName = 1): ReturnType<PipelineVersionFileIngestion['read']> {
  fileCount += 1;
  const folder = join(scratchDirectory, String(fileCount));
  mkdirSync(folder, { recursive: true });
  const filePath = join(folder, `${versionNumberOfFileName}.json`);
  writeFileSync(filePath, text);
  return new PipelineVersionFileIngestion(filePath, versionNumberOfFileName).read();
}

function readingOfDocument(document: Record<string, unknown>, versionNumberOfFileName = 1): ReturnType<PipelineVersionFileIngestion['read']> {
  return readingOfText(`${JSON.stringify(document)}\n`, versionNumberOfFileName);
}

const STORED_VERSION = JSON.parse(JSON.stringify(pipelineVersionFixture())) as Record<string, unknown>;

describe('a readable version', () => {
  test('reads back as the record it holds', () => {
    expect(readingOfDocument(STORED_VERSION)).toEqual({ verdict: 'readable', version: pipelineVersionFixture() });
  });

  test('a rollback reads with the version it copies', () => {
    const rollback = pipelineVersionFixture({ versionNumber: 3, application: 'rollback', rolledBackTo: 1 });
    expect(readingOfDocument(JSON.parse(JSON.stringify(rollback)) as Record<string, unknown>, 3)).toEqual({ verdict: 'readable', version: rollback });
  });

  test('a missing file is absent, not a verdict on the pipeline', () => {
    expect(new PipelineVersionFileIngestion(join(scratchDirectory, 'nowhere', '1.json'), 1).read()).toEqual({ verdict: 'absent' });
  });
});

describe('an older version', () => {
  test.each([
    ['no format version', { ...STORED_VERSION, formatVersion: undefined }],
    ['the format of pipeline.json', { ...STORED_VERSION, formatVersion: 5 }],
    ['the format before the approvals\' lists', { ...STORED_VERSION, formatVersion: 8 }],
    ['the format before the steps\' Context, bounds and gate steps\' switches', { ...STORED_VERSION, formatVersion: 9 }],
  ])('%s is older, naming its file', (_case, document) => {
    const reading = readingOfDocument(JSON.parse(JSON.stringify(document)) as Record<string, unknown>);
    expect(reading).toMatchObject({ verdict: 'older' });
    expect(reading.verdict === 'older' ? reading.location : '').toEndWith('1.json');
  });
});

const TOO_FEW_GATES_ISSUED = { hooks: 0, gates: 1, prepareSteps: 1 };
const NOT_ISSUED_PROBLEM   = { code: 'identifier-not-issued', field: 'identifiersIssued.gates', identifier: 'gate-2' };

describe('a malformed version', () => {
  test.each<[string, string, unknown]>([
    ['text that is no JSON', 'not json', { code: 'not-json' }],
    ['a JSON list', '[]\n', { code: 'not-a-json-object' }],
    ['a higher format', JSON.stringify({ ...STORED_VERSION, formatVersion: 11 }), {
      code: 'newer-format', field: 'formatVersion', storedVersion: 11, readVersion: 10
    }],
    ['no commit of the board documents', JSON.stringify({ ...STORED_VERSION, boardDocumentsCommit: undefined }), { code: 'missing', field: 'boardDocumentsCommit' }],
    ['a commit that is no git name', JSON.stringify({ ...STORED_VERSION, boardDocumentsCommit: 'main' }), { code: 'not-a-git-object-name', field: 'boardDocumentsCommit' }],
    ['an unknown key', JSON.stringify({ ...STORED_VERSION, note: 'Example' }), { code: 'unknown-pipeline-key', key: 'note' }],
    ['a number under one', JSON.stringify({ ...STORED_VERSION, versionNumber: 0 }), { code: 'not-a-whole-number-of-at-least', field: 'versionNumber', lowest: 1 }],
    ['a number other than its name\'s', JSON.stringify({ ...STORED_VERSION, versionNumber: 2 }), { code: 'not-one-of', field: 'versionNumber', choices: ['1'] }],
    ['a blank time', JSON.stringify({ ...STORED_VERSION, appliedAt: ' ' }), { code: 'not-a-non-blank-text', field: 'appliedAt' }],
    ['someone other than User', JSON.stringify({ ...STORED_VERSION, appliedBy: 'Alex Example' }), { code: 'not-one-of', field: 'appliedBy' }],
    ['an unknown application', JSON.stringify({ ...STORED_VERSION, application: 'import' }), { code: 'not-one-of', field: 'application' }],
    ['a client\'s name as the channel', JSON.stringify({ ...STORED_VERSION, appliedThrough: 'gaia' }), { code: 'not-one-of', field: 'appliedThrough' }],
    ['a rollback naming no version', JSON.stringify({ ...STORED_VERSION, application: 'rollback' }), { code: 'missing', field: 'rolledBackTo' }],
    ['an update naming a version it copies', JSON.stringify({ ...STORED_VERSION, rolledBackTo: 1 }), { code: 'unknown-pipeline-key', key: 'rolledBackTo' }],
    ['a damaged definition', JSON.stringify({ ...STORED_VERSION, definition: {} }), { code: 'missing' }],
    ['a counter below an id it holds', JSON.stringify({ ...STORED_VERSION, identifiersIssued: TOO_FEW_GATES_ISSUED }), NOT_ISSUED_PROBLEM],
  ])('%s is malformed, never a throw', (_case, text, problem) => {
    expect(readingOfText(text)).toMatchObject({ verdict: 'malformed', problem });
  });
});
