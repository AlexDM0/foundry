/** The text of `board-settings.json`, mapped through the ingestion, so its keys are written in the order the read lists them. */
import type { BoardSettingsRecord }   from '../../domain/tracker-model/@types/Pipeline.ts';
import { JsonTextUtil }               from '../../shared/utils/JsonTextUtil.ts';
import { BoardSettingsFileIngestion } from './BoardSettingsFileIngestion.ts';

function contentsOf(boardSettings: Readonly<BoardSettingsRecord>): string {
  const document = JSON.parse(JSON.stringify(boardSettings)) as unknown;
  const reading  = BoardSettingsFileIngestion.readingOfDocument(document, 'the board settings');
  return JsonTextUtil.storedFileTextOf(reading.verdict === 'readable' ? reading.boardSettings : document);
}

export const BoardSettingsFileWriter = Object.freeze({ contentsOf });
