/**
 * The board settings file: read whole, a lower or missing format `older`, its text parsed here and its fields judged by the board
 * settings' validation, every unreadable verdict naming the file. Never a throw.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterAll,
  describe,
  expect,
  test
} from 'bun:test';

import { boardSettingsFixture }                           from '../../testing/BoardFixtures.ts';
import { EXAMPLE_PIPELINE_AGENT }                         from '../../testing/ExamplePipelineAgent.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { BoardSettingsFileIngestion }                     from './BoardSettingsFileIngestion.ts';

const scratchDirectory = createScratchDirectory('board-settings-ingestion');
afterAll(() => { removeScratchDirectory(scratchDirectory); });

let fileCount = 0;

function filePathOfText(text: string): string {
  fileCount += 1;
  const folder = join(scratchDirectory, String(fileCount));
  mkdirSync(folder, { recursive: true });
  const filePath = join(folder, 'board-settings.json');
  writeFileSync(filePath, text);
  return filePath;
}

describe('the board settings file', () => {
  test('reads back as the settings it holds', () => {
    const settings = boardSettingsFixture({ agent: EXAMPLE_PIPELINE_AGENT, assistant: true, reach: ['/packages/example'] });
    expect(new BoardSettingsFileIngestion(filePathOfText(`${JSON.stringify(settings)}\n`)).read()).toEqual({ verdict: 'readable', boardSettings: settings });
  });

  test('no file is absent', () => {
    expect(new BoardSettingsFileIngestion(join(scratchDirectory, 'nowhere.json')).read()).toEqual({ verdict: 'absent' });
  });

  test('a file of no format version is older, naming the file', () => {
    const filePath = filePathOfText('{ "assistant": true }\n');
    expect(new BoardSettingsFileIngestion(filePath).read()).toEqual({ verdict: 'older', location: filePath });
  });

  test.each<[string, string, unknown]>([
    ['text that is no JSON', '{', { code: 'not-json' }],
    ['a higher format', '{ "formatVersion": 2 }', {
      code: 'newer-format', field: 'formatVersion', storedVersion: 2, readVersion: 1
    }],
    ['a key of the pipeline', '{ "formatVersion": 1, "gates": [] }', { code: 'unknown-board-settings-key', key: 'gates' }],
  ])('%s is malformed, naming the file', (_case, text, problem) => {
    const filePath = filePathOfText(text);
    expect(new BoardSettingsFileIngestion(filePath).read()).toMatchObject({ verdict: 'malformed', location: filePath, problem });
  });
});
