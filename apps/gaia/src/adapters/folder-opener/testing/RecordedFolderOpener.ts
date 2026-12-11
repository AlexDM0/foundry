/** The folder-opener recording as a process-run mock: one answer set per situation, a folder opened and a folder that is gone. Test-only. */
import { recordedProcessRun, recordedSituationRunsOf, type RecordedProcessRun } from '../../../testing/RecordedRuns.ts';

export const RECORDING_NAME_OF_FOLDER_OPENER = 'folder-opener';

export type FolderOpenerSituation = 'opened' | 'folder-gone';

export function recordedFolderOpenerRun(situation: FolderOpenerSituation): RecordedProcessRun {
  return recordedProcessRun(recordedSituationRunsOf(RECORDING_NAME_OF_FOLDER_OPENER, situation));
}
