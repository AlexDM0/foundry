/** The text of `pipeline-draft.json`, mapped through the ingestion, so its keys are written in the order the read lists them. */
import type { PipelineDraftRecord }   from '../../domain/tracker-model/@types/Pipeline.ts';
import { JsonTextUtil }               from '../../shared/utils/JsonTextUtil.ts';
import { PipelineDraftFileIngestion } from './PipelineDraftFileIngestion.ts';

function contentsOf(draft: Readonly<PipelineDraftRecord>): string {
  const document = JSON.parse(JSON.stringify(draft)) as Record<string, unknown>;
  const reading  = PipelineDraftFileIngestion.readingOfDocument(document, 'the draft');
  return JsonTextUtil.storedFileTextOf(reading.verdict === 'readable' ? reading.draft : document);
}

export const PipelineDraftFileWriter = Object.freeze({ contentsOf });
