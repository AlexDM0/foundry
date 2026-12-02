/**
 * The text of one version file, `formatVersion` first and every key in the order the read lists them. It is mapped through the
 * ingestion, so a version is written as it is read.
 */
import type { PipelineVersionRecord }   from '../../domain/tracker-model/@types/Pipeline.ts';
import { JsonTextUtil }                 from '../../shared/utils/JsonTextUtil.ts';
import { PipelineVersionFileIngestion } from './PipelineVersionFileIngestion.ts';

function contentsOf(version: Readonly<PipelineVersionRecord>): string {
  const document = JSON.parse(JSON.stringify(version)) as Record<string, unknown>;
  const reading  = PipelineVersionFileIngestion.readingOfDocument(document, version.versionNumber, `version ${version.versionNumber}`);
  return JsonTextUtil.storedFileTextOf(reading.verdict === 'readable' ? reading.version : document);
}

export const PipelineVersionFileWriter = Object.freeze({ contentsOf });
