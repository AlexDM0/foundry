/**
 * The draft is read whole or judged: a draft of another definition format holds a definition forge cannot read, so it is `older` as a
 * lower draft format is, and each damaged field of the envelope or a change is malformed with the field named. Never a throw.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterAll,
  describe,
  expect,
  test
} from 'bun:test';

import type { DraftChange }                               from '../../domain/tracker-model/@types/Pipeline.ts';
import { pipelineDraftFixture }                           from '../../testing/BoardFixtures.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { PipelineDraftFileIngestion }                     from './PipelineDraftFileIngestion.ts';

const scratchDirectory = createScratchDirectory('pipeline-draft-ingestion');
afterAll(() => { removeScratchDirectory(scratchDirectory); });

let fileCount = 0;

function readingOfText(text: string): ReturnType<PipelineDraftFileIngestion['read']> {
  fileCount += 1;
  const folder = join(scratchDirectory, String(fileCount));
  mkdirSync(folder, { recursive: true });
  const filePath = join(folder, 'pipeline-draft.json');
  writeFileSync(filePath, text);
  return new PipelineDraftFileIngestion(filePath).read();
}

const EXAMPLE_CHANGE: DraftChange = {
  changeNumber: 1,
  by:           'user',
  through:      'api',
  editKinds:    ['set-review-phase', 'save-gate-step'],
  rows:         [
    { kind: 'phase', phase: 'review' },
    { kind: 'step', stepKey: 'review-gates' },
    { kind: 'gate', gateId: 'gate-2' },
    { kind: 'prepare-step', prepareStepId: 'prepare-1' },
  ],
  at: '2026-11-20T10:00:00+01:00',
};

const STORED_DRAFT = JSON.parse(JSON.stringify(pipelineDraftFixture({ revision: 3, changes: [EXAMPLE_CHANGE] }))) as Record<string, unknown>;

function storedText(overrides: Record<string, unknown>): string {
  return `${JSON.stringify({ ...STORED_DRAFT, ...overrides })}\n`;
}

describe('a readable draft', () => {
  test('reads back as the record it holds, its changes with it', () => {
    expect(readingOfText(storedText({}))).toEqual({ verdict: 'readable', draft: pipelineDraftFixture({ revision: 3, changes: [EXAMPLE_CHANGE] }) });
  });

  test('a draft of a board with no version reads with no base', () => {
    expect(readingOfText(storedText({ baseVersionNumber: null }))).toMatchObject({ verdict: 'readable', draft: { baseVersionNumber: null } });
  });

  test('no draft is absent', () => {
    expect(new PipelineDraftFileIngestion(join(scratchDirectory, 'nowhere.json')).read()).toEqual({ verdict: 'absent' });
  });
});

describe('an older draft', () => {
  test.each([
    ['no format version', { formatVersion: undefined }],
    ['a definition of the format of pipeline.json', { definitionFormatVersion: 5 }],
    ['a definition of the format before Delivers', { definitionFormatVersion: 6 }],
    ['a definition of the format before hooks', { definitionFormatVersion: 7 }],
    ['a definition of the format before the approvals\' lists', { definitionFormatVersion: 8 }],
    ['a definition of a later format', { definitionFormatVersion: 10 }],
    ['no definition format', { definitionFormatVersion: undefined }],
  ])('%s is older', (_case, overrides) => {
    expect(readingOfText(storedText(overrides))).toMatchObject({ verdict: 'older' });
  });
});

const GATE_ROW_BY_NAME         = { kind: 'gate', gateId: 'Example lint' };
const GATE_ROW_BY_NAME_PROBLEM = { code: 'not-an-identifier', field: 'changes[0].rows[0].gateId', form: 'gate-<number>' };

describe('a malformed draft', () => {
  test.each<[string, Record<string, unknown>, unknown]>([
    ['a higher draft format', { formatVersion: 2 }, { code: 'newer-format', field: 'formatVersion', storedVersion: 2 }],
    ['a definition format that is no number', { definitionFormatVersion: 'six' }, { code: 'not-a-whole-number', field: 'definitionFormatVersion' }],
    ['an unknown key', { leftDialogs: [] }, { code: 'unknown-pipeline-key', key: 'leftDialogs' }],
    ['an unknown purpose', { purpose: 'review' }, { code: 'not-one-of', field: 'purpose' }],
    ['a base under one', { baseVersionNumber: 0 }, { code: 'not-a-whole-number-of-at-least', field: 'baseVersionNumber', lowest: 1 }],
    ['a negative revision', { revision: -1 }, { code: 'not-a-whole-number-of-at-least', field: 'revision', lowest: 0 }],
    ['no changes', { changes: undefined }, { code: 'missing', field: 'changes' }],
    ['changes that are no list', { changes: {} }, { code: 'not-a-list', field: 'changes' }],
    ['a change by someone unknown', { changes: [{ ...EXAMPLE_CHANGE, by: 'assistant' }] }, { code: 'not-one-of', field: 'changes[0].by' }],
    ['a change of an unknown kind', { changes: [{ ...EXAMPLE_CHANGE, editKinds: ['add-entity'] }] }, { code: 'not-one-of', field: 'changes[0].editKinds[0]' }],
    ['a row of an unknown step', { changes: [{ ...EXAMPLE_CHANGE, rows: [{ kind: 'step', stepKey: 'tester' }] }] }, { code: 'not-one-of', field: 'changes[0].rows[0].stepKey' }],
    ['a row naming a gate by its name', { changes: [{ ...EXAMPLE_CHANGE, rows: [GATE_ROW_BY_NAME] }] }, GATE_ROW_BY_NAME_PROBLEM],
    ['a change with an unknown key', { changes: [{ ...EXAMPLE_CHANGE, undone: true }] }, { code: 'unknown-pipeline-key', field: 'changes[0]', key: 'undone' }],
  ])('%s is malformed, never a throw', (_case, overrides, problem) => {
    expect(readingOfText(storedText(overrides))).toMatchObject({ verdict: 'malformed', problem });
  });
});
