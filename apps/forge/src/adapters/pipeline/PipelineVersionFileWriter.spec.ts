/** The version file's writer writes what its ingestion reads back unchanged, the format version first and an optional key only once set. */
import { describe, expect, test } from 'bun:test';

import { pipelineVersionFixture }       from '../../testing/BoardFixtures.ts';
import { PipelineVersionFileIngestion } from './PipelineVersionFileIngestion.ts';
import { PipelineVersionFileWriter }    from './PipelineVersionFileWriter.ts';

function documentOf(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

describe('PipelineVersionFileWriter', () => {
  test('writes a version its ingestion reads back unchanged, the format version first', () => {
    const version = pipelineVersionFixture({ versionNumber: 4, application: 'rollback', rolledBackTo: 2 });
    const text = PipelineVersionFileWriter.contentsOf(version);
    expect(PipelineVersionFileIngestion.readingOfDocument(documentOf(text), 4, 'version 4')).toEqual({ verdict: 'readable', version });
    expect(text.startsWith('{\n  "formatVersion": 10,\n  "versionNumber": 4,')).toBe(true);
    expect(text.endsWith('}\n')).toBe(true);
  });

  test('writes no `rolledBackTo` on a version that copies none', () => {
    expect(documentOf(PipelineVersionFileWriter.contentsOf(pipelineVersionFixture()))).not.toHaveProperty('rolledBackTo');
  });

  test('writes the keys in the order the read lists them, whatever order the record held them in', () => {
    const { definition, ...envelope } = pipelineVersionFixture();
    const text = PipelineVersionFileWriter.contentsOf({ definition, ...envelope });
    expect(Object.keys(documentOf(text))).toEqual([
      'formatVersion', 'versionNumber', 'appliedAt', 'appliedBy', 'application', 'appliedThrough', 'identifiersIssued', 'definition', 'boardDocumentsCommit',
    ]);
  });
});
