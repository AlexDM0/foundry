/**
 * The pipeline record as a store: one file per applied version under `pipeline-versions/`, the one draft and the board settings. Nothing
 * here throws because a stored file is bad; a board that still holds `pipeline.json` reads as an older pipeline.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join }                    from 'node:path';

import { BoardSettingsFileIngestion }   from '../../adapters/pipeline/BoardSettingsFileIngestion.ts';
import { PipelineDraftFileIngestion }   from '../../adapters/pipeline/PipelineDraftFileIngestion.ts';
import type { PipelineReading }         from '../../adapters/pipeline/PipelineFile.ts';
import { PipelineVersionFileIngestion } from '../../adapters/pipeline/PipelineVersionFileIngestion.ts';
import type { PipelineVersionRecord }   from '../../domain/tracker-model/@types/Pipeline.ts';
import type {
  BoardSettingsFileReading,
  PipelineDraftReading,
  PipelineVersionReading,
  PipelineVersionsReading,
  StoredPipelineRecords
} from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { PipelineFromDefinitionUtil } from '../../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import { localStoreLayoutOf }         from './LocalStoreLayout.ts';
import { storeFolderFileNamesIn }     from './StoreFolderListing.ts';
import type { Workspace }             from './Workspace.ts';

const VERSION_FILE_EXTENSION = '.json';
const VERSION_FILE_NAME_PATTERN = /^([1-9][0-9]*)\.json$/;

export function pipelineVersionFilePathOf(workspace: Workspace, versionNumber: number): string {
  return join(localStoreLayoutOf(workspace).pipelineVersionRecordsFolder, `${versionNumber}${VERSION_FILE_EXTENSION}`);
}

/** The numbers the version files' names hold, lowest first; a file named by no number is no version. */
function storedVersionNumbersOf(workspace: Workspace): number[] {
  return storeFolderFileNamesIn(localStoreLayoutOf(workspace).pipelineVersionRecordsFolder, VERSION_FILE_EXTENSION)
    .flatMap((fileName) => {
      const numberInName = VERSION_FILE_NAME_PATTERN.exec(fileName)?.[1];
      return numberInName === undefined ? [] : [Number(numberInName)];
    })
    .sort((a, b) => a - b);
}

export function readPipelineVersion(workspace: Workspace, versionNumber: number): PipelineVersionReading {
  return new PipelineVersionFileIngestion(pipelineVersionFilePathOf(workspace, versionNumber), versionNumber).read();
}

/**
 * The applied version, the highest number, judges the pipeline; an earlier version of a lower format makes it older too. A damaged earlier
 * version leaves the list and reads as malformed by its number, for the ticket that names it.
 */
export function readPipelineVersions(workspace: Workspace): PipelineVersionsReading {
  const { pipelineRecordPath } = localStoreLayoutOf(workspace);
  if (existsSync(pipelineRecordPath)) return { verdict: 'older', location: pipelineRecordPath };
  const versionNumbers = storedVersionNumbersOf(workspace);
  const appliedVersionNumber = versionNumbers.at(-1);
  const versions: PipelineVersionRecord[] = [];
  for (const versionNumber of versionNumbers) {
    const reading = readPipelineVersion(workspace, versionNumber);
    if (reading.verdict === 'older') return reading;
    if (reading.verdict === 'malformed' && versionNumber === appliedVersionNumber) return reading;
    if (reading.verdict === 'readable') versions.push(reading.version);
  }
  return versions.length === 0 ? { verdict: 'absent' } : { verdict: 'readable', versions };
}

export function readPipelineDraft(workspace: Workspace): PipelineDraftReading {
  return new PipelineDraftFileIngestion(localStoreLayoutOf(workspace).pipelineDraftRecordPath).read();
}

export function readBoardSettings(workspace: Workspace): BoardSettingsFileReading {
  return new BoardSettingsFileIngestion(localStoreLayoutOf(workspace).boardSettingsRecordPath).read();
}

export function storedPipelineRecordsOf(workspace: Workspace): StoredPipelineRecords {
  return { versionsReading: readPipelineVersions(workspace), draftReading: readPipelineDraft(workspace), boardSettingsReading: readBoardSettings(workspace) };
}

/** The highest number among the version files' names, read or not; 0 where none is a number. */
export function highestStoredVersionNumberOf(workspace: Workspace): number {
  return storedVersionNumbersOf(workspace).at(-1) ?? 0;
}

/** Every entry of the versions' folder, of any name or format: an Apply over an unreadable pipeline removes them all. */
export function everyPipelineVersionFilePathIn(workspace: Workspace): string[] {
  const folder = localStoreLayoutOf(workspace).pipelineVersionRecordsFolder;
  try {
    return readdirSync(folder, { withFileTypes: true }).filter((entry) => !entry.isDirectory()).map((entry) => join(folder, entry.name)).sort();
  } catch {
    return [];
  }
}

/**
 * Today's reading of the pipeline, for the readers that have not moved to the record: the applied version with the board settings, through
 * the bridge. Unreadable settings make it unreadable too, since they were part of `pipeline.json`.
 */
export function bridgedPipelineReadingOf(records: StoredPipelineRecords): PipelineReading {
  const { versionsReading, boardSettingsReading } = records;
  if (versionsReading.verdict === 'older' || boardSettingsReading.verdict === 'older') return { verdict: 'older' };
  if (versionsReading.verdict === 'malformed') return { verdict: 'malformed', problem: versionsReading.problem };
  if (boardSettingsReading.verdict === 'malformed') return { verdict: 'malformed', problem: boardSettingsReading.problem };
  if (versionsReading.verdict === 'absent') return { verdict: 'absent' };
  const appliedVersion = versionsReading.versions.at(-1) ?? null;
  const boardSettings  = boardSettingsReading.verdict === 'readable' ? boardSettingsReading.boardSettings : null;
  const pipeline       = PipelineFromDefinitionUtil.appliedPipelineOf(appliedVersion, boardSettings);
  return pipeline === null ? { verdict: 'absent' } : { verdict: 'readable', pipeline };
}
