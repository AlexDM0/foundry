/** Where the local store keeps each record of one tracker: the local adapter's own, so nothing outside the adapter imports it. */
import { statSync }      from 'node:fs';
import { join, resolve } from 'node:path';

import { PRODUCT_NAMES }     from '../../shared/constants/ProductNames.ts';
import { LOCAL_STORE_FILES } from './constants/LocalStoreFiles.ts';

/** Every path absolute: a relative one would resolve against a subagent's working directory. */
export interface LocalStoreLayout {
  progressRecordPath:             string;
  pipelineRecordPath:             string;
  /** One `<number>.json` per applied version, written once and never rewritten; the applied version is the highest number. */
  pipelineVersionRecordsFolder:   string;
  pipelineDraftRecordPath:        string;
  boardSettingsRecordPath:        string;
  pipelineSetupRecordPath:        string;
  gateProfilesRecordPath:         string;
  /** Read by nothing: an Apply removes a stored one. */
  retiredConstitutionSourcesPath: string;
  logRecordPath:                  string;
  /** One `<number>.json` per ticket: its state, never its content. */
  ticketStateRecordsFolder:       string;
  /** Where the format before the ticket states kept its ticket files; only read to refuse such a board. */
  olderTicketFilesFolder:         string;
  epicRecordsFolder:              string;
  draftRecordsFolder:             string;
  /** Where the format before the ticket states kept a committed ticket's content; only read to refuse such a board. */
  olderCommittedContentFolder:    string;
  /** Where the format before the session records kept a ticket's spec and plan; only read to refuse such a board. */
  olderTicketDocumentsFolder:     string;
  /** One `<number>.json` per ticket whose documents are opened: the edit session of each of its files. */
  artifactSessionRecordsFolder:   string;
  storeLockFolder:                string;
  holdJournalPath:                string;
}

function localStoreLayoutIn(trackerDirectory: string): LocalStoreLayout {
  return {
    progressRecordPath:             join(trackerDirectory, LOCAL_STORE_FILES.PROGRESS_FILE_NAME),
    pipelineRecordPath:             join(trackerDirectory, LOCAL_STORE_FILES.PIPELINE_FILE_NAME),
    pipelineVersionRecordsFolder:   join(trackerDirectory, LOCAL_STORE_FILES.PIPELINE_VERSIONS_DIRECTORY_NAME),
    pipelineDraftRecordPath:        join(trackerDirectory, LOCAL_STORE_FILES.PIPELINE_DRAFT_FILE_NAME),
    boardSettingsRecordPath:        join(trackerDirectory, LOCAL_STORE_FILES.BOARD_SETTINGS_FILE_NAME),
    pipelineSetupRecordPath:        join(trackerDirectory, LOCAL_STORE_FILES.PIPELINE_SETUP_FILE_NAME),
    gateProfilesRecordPath:         join(trackerDirectory, LOCAL_STORE_FILES.GATE_PROFILES_FILE_NAME),
    retiredConstitutionSourcesPath: join(trackerDirectory, LOCAL_STORE_FILES.RETIRED_CONSTITUTION_SOURCES_FILE_NAME),
    logRecordPath:                  join(trackerDirectory, LOCAL_STORE_FILES.LOG_FILE_NAME),
    ticketStateRecordsFolder:       join(trackerDirectory, LOCAL_STORE_FILES.TICKET_STATES_DIRECTORY_NAME),
    olderTicketFilesFolder:         join(trackerDirectory, LOCAL_STORE_FILES.OLDER_TICKET_FILES_DIRECTORY_NAME),
    epicRecordsFolder:              join(trackerDirectory, LOCAL_STORE_FILES.EPICS_DIRECTORY_NAME),
    draftRecordsFolder:             join(trackerDirectory, LOCAL_STORE_FILES.DRAFTS_DIRECTORY_NAME),
    olderCommittedContentFolder:    join(trackerDirectory, LOCAL_STORE_FILES.OLDER_COMMITTED_CONTENT_DIRECTORY_NAME),
    olderTicketDocumentsFolder:     join(trackerDirectory, LOCAL_STORE_FILES.OLDER_TICKET_DOCUMENTS_DIRECTORY_NAME),
    artifactSessionRecordsFolder:   join(trackerDirectory, LOCAL_STORE_FILES.ARTIFACT_SESSIONS_DIRECTORY_NAME),
    storeLockFolder:                join(trackerDirectory, LOCAL_STORE_FILES.LOCK_DIRECTORY_NAME),
    holdJournalPath:                join(trackerDirectory, LOCAL_STORE_FILES.HOLD_JOURNAL_FILE_NAME),
  };
}

/**
 * Touches no filesystem, because `init` needs the paths of a tracker it is creating. It takes a workspace's tracker directory alone, since
 * `Workspace.ts` asks `boardIsStoredAt` and an import of its type here would close a loop.
 */
export function localStoreLayoutOf(workspace: { readonly trackerDirectory: string }): LocalStoreLayout {
  return localStoreLayoutIn(workspace.trackerDirectory);
}

/** A board means its progress record, not merely the directory, which a half-finished `init` also leaves behind. */
export function boardIsStoredAt(rootDirectory: string): boolean {
  const { progressRecordPath } = localStoreLayoutIn(join(resolve(rootDirectory), PRODUCT_NAMES.DATA_FOLDER));
  try {
    return statSync(progressRecordPath).isFile();
  } catch {
    // Fail closed: a `stat` that errors reads as "no board here" rather than as a reason to stop walking.
    return false;
  }
}
