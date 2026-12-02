/** `board-settings.json` read whole: the stored text parsed here, its format and fields judged by the board settings' validation. */
import type { BoardSettingsFileReading } from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { PipelineFile }                  from './PipelineFile.ts';
import { PipelineRecordFileUtil }        from './utils/PipelineRecordFileUtil.ts';

function boardSettingsReadingOf(document: unknown, location: string): BoardSettingsFileReading {
  const reading = PipelineFile.boardSettingsReadingOf(document);
  switch (reading.verdict) {
    case 'readable':  return reading;
    case 'older':     return { verdict: 'older', location };
    case 'malformed': return { verdict: 'malformed', location, problem: reading.problem };
  }
}

export class BoardSettingsFileIngestion {
  constructor(private readonly boardSettingsFilePath: string) {}

  read(): BoardSettingsFileReading {
    const stored = PipelineRecordFileUtil.storedDocumentOf(this.boardSettingsFilePath);
    if (stored.verdict === 'absent') return stored;
    if (stored.verdict === 'malformed') return { verdict: 'malformed', location: this.boardSettingsFilePath, problem: stored.problem };
    return boardSettingsReadingOf(stored.document, this.boardSettingsFilePath);
  }

  static readingOfDocument(document: unknown, location: string): BoardSettingsFileReading {
    return boardSettingsReadingOf(document, location);
  }
}
