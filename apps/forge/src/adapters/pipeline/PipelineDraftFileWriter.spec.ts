/** The draft's writer writes what its ingestion reads back unchanged, the format versions first. */
import { describe, expect, test } from 'bun:test';

import { pipelineDraftFixture }       from '../../testing/BoardFixtures.ts';
import { PipelineDraftFileIngestion } from './PipelineDraftFileIngestion.ts';
import { PipelineDraftFileWriter }    from './PipelineDraftFileWriter.ts';

function documentOf(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

describe('PipelineDraftFileWriter', () => {
  test('writes a draft its ingestion reads back unchanged, with no base on a board with no version', () => {
    const draft = pipelineDraftFixture({ baseVersionNumber: null, purpose: 'setup', revision: 2 });
    const text = PipelineDraftFileWriter.contentsOf(draft);
    expect(PipelineDraftFileIngestion.readingOfDocument(documentOf(text), 'the draft')).toEqual({ verdict: 'readable', draft });
    expect(text.startsWith('{\n  "formatVersion": 2,\n  "definitionFormatVersion": 10,')).toBe(true);
  });
});
