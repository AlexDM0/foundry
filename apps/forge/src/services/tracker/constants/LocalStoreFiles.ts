/** The names of the local store's records and folders, each a bare name joined onto the tracker directory by `LocalStoreLayout.ts`. */
export const LOCAL_STORE_FILES = {
  PROGRESS_FILE_NAME:                     'progress.json',
  /** No longer written: a board that holds it is refused as an older pipeline, and an Apply over it removes it. */
  PIPELINE_FILE_NAME:                     'pipeline.json',
  PIPELINE_VERSIONS_DIRECTORY_NAME:       'pipeline-versions',
  PIPELINE_DRAFT_FILE_NAME:               'pipeline-draft.json',
  BOARD_SETTINGS_FILE_NAME:               'board-settings.json',
  PIPELINE_SETUP_FILE_NAME:               'pipeline-setup.json',
  GATE_PROFILES_FILE_NAME:                'gate-profiles.json',
  CONSTITUTION_SOURCES_FILE_NAME:         'constitution-sources.json',
  LOG_FILE_NAME:                          'log.jsonl',
  TICKET_STATES_DIRECTORY_NAME:           'ticket-states',
  /** The ticket files of the format before the ticket states; a board that holds one is refused as older and set up again. */
  OLDER_TICKET_FILES_DIRECTORY_NAME:      'tickets',
  EPICS_DIRECTORY_NAME:                   'epics',
  DRAFTS_DIRECTORY_NAME:                  'filing-cabinet',
  /** The kept content of the format before the ticket states, refused as `tickets` is. */
  OLDER_COMMITTED_CONTENT_DIRECTORY_NAME: 'committed-content',
  /** The spec and plan records of the format before the session records; refused as `tickets` is. */
  OLDER_TICKET_DOCUMENTS_DIRECTORY_NAME:  'ticket-documents',
  ARTIFACT_SESSIONS_DIRECTORY_NAME:       'artifact-sessions',
  LOCK_DIRECTORY_NAME:                    '.lock',
  HOLD_JOURNAL_FILE_NAME:                 'hold-journal.json',
} as const;
