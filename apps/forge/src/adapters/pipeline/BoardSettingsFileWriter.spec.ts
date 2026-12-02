/** The board settings' writer writes what its ingestion reads back unchanged, and an unset setting not at all. */
import { describe, expect, test } from 'bun:test';

import { boardSettingsFixture }       from '../../testing/BoardFixtures.ts';
import { EXAMPLE_PIPELINE_AGENT }     from '../../testing/ExamplePipelineAgent.ts';
import { BoardSettingsFileIngestion } from './BoardSettingsFileIngestion.ts';
import { BoardSettingsFileWriter }    from './BoardSettingsFileWriter.ts';

function documentOf(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

describe('BoardSettingsFileWriter', () => {
  test('writes settings their ingestion reads back unchanged', () => {
    const boardSettings = boardSettingsFixture({
      billing: { mode: 'api', maxBudgetUsd: 5 }, agent: EXAMPLE_PIPELINE_AGENT, tools: [], reach: ['/docs']
    });
    const text = BoardSettingsFileWriter.contentsOf(boardSettings);
    expect(BoardSettingsFileIngestion.readingOfDocument(documentOf(text), 'the board settings')).toEqual({ verdict: 'readable', boardSettings });
  });

  test('writes the format version alone for settings nothing set', () => {
    expect(BoardSettingsFileWriter.contentsOf(boardSettingsFixture())).toBe('{\n  "formatVersion": 1\n}\n');
  });
});
