/**
 * Gaia's compatibility registry toward its page and launcher: one entry per route kept for clients of its versions, with the Gaia version that
 * introduced it and the last whose clients need it. `bun run versions:raise-minimum <major.minor>` lists what a raise makes removable; `GET
 * /api/versions` is in no entry, since it is never removed.
 */
import type { CompatibilityEntry } from 'system-versions/CompatibilityEntry';
import type { SystemVersion }      from 'system-versions/VersionsDocument';

import { GAIA_ENDPOINT_VERSIONS } from './GaiaSystemVersions.ts';

const FIRST_VERSIONED_GAIA: SystemVersion = { major: 1, minor: 0 };
const BOARD_RELAY_ADDED_IN: SystemVersion = { major: 1, minor: 2 };
const CRASH_LOG_ADDED_IN: SystemVersion = { major: 1, minor: 3 };
/** Gaia 2.0 took Flint's brain out of the commands. */
const COMMANDS_WITHOUT_FLINT_BRAIN_IN: SystemVersion = { major: 2, minor: 0 };
/** Gaia 4.0 names a restarting forge's condition `restarting` and the look of a failed restart `restart-failed` in the fleet document. */
const FLEET_NAMING_THE_RESTART_IN: SystemVersion = { major: 4, minor: 0 };
/** Gaia 4.2 relays a ticket's spec and plan. */
const TICKET_DOCUMENTS_ADDED_IN: SystemVersion = { major: 4, minor: 2 };
/** Gaia 4.8 relays the pipeline's versions and its draft. */
const PIPELINE_RECORD_ADDED_IN: SystemVersion = { major: 4, minor: 8 };
/** Gaia 4.9 relays a ticket's artifacts, a file's bytes and the storages installed on a forge's machine. */
const TICKET_ARTIFACTS_ADDED_IN: SystemVersion = { major: 4, minor: 9 };
/** Gaia 4.18 relays a forge's board documents, a board document's versions and its text at one of them. */
const BOARD_DOCUMENTS_ADDED_IN: SystemVersion = { major: 4, minor: 18 };
/** Gaia 4.19 relays a ticket's code change with its diff and who made each commit. */
const TICKET_CODE_CHANGE_ADDED_IN: SystemVersion = { major: 4, minor: 19 };

/** Each route below `/api/`, without its version; a tracker id and an item id are placeholders. */
export const GAIA_ENDPOINTS = {
  health:                     'health',
  sessionCodes:               'session-codes',
  session:                    'session',
  fleet:                      'fleet',
  events:                     'events',
  commands:                   'commands',
  forgeBoard:                 'forges/<trackerId>/board',
  forgeBoardEvents:           'forges/<trackerId>/board/events',
  forgeJobStream:             'forges/<trackerId>/jobs/<jobId>/stream',
  forgeProfileStream:         'forges/<trackerId>/profiles/<profileRunId>/stream',
  forgePictureUpload:         'forges/<trackerId>/pictures',
  forgePicture:               'forges/<trackerId>/pictures/<pictureId>',
  forgeCommands:              'forges/<trackerId>/commands',
  forgeCrashLog:              'forges/<trackerId>/crash-logs/<number>',
  forgeTicketDocuments:       'forges/<trackerId>/tickets/<ticketId>/documents',
  forgePipelineVersions:      'forges/<trackerId>/pipeline/versions',
  forgePipelineVersion:       'forges/<trackerId>/pipeline/versions/<versionNumber>',
  forgePipelineDraft:         'forges/<trackerId>/pipeline/draft',
  forgeTicketArtifacts:       'forges/<trackerId>/tickets/<ticketId>/artifacts',
  forgeTicketArtifactFile:    'forges/<trackerId>/tickets/<ticketId>/artifacts/<fileName>',
  forgeArtifactStorages:      'forges/<trackerId>/artifact-storages',
  forgeBoardDocuments:        'forges/<trackerId>/pipeline/board-documents',
  forgeBoardDocumentVersions: 'forges/<trackerId>/pipeline/board-documents/<boardDocument>/versions',
  forgeBoardDocumentVersion:  'forges/<trackerId>/pipeline/board-documents/<boardDocument>/versions/<commit>',
  forgeTicketCodeChange:      'forges/<trackerId>/tickets/<ticketId>/code-change',
} as const satisfies Readonly<Record<keyof typeof GAIA_ENDPOINT_VERSIONS, string>>;

function currentEndpointOf(endpointName: keyof typeof GAIA_ENDPOINT_VERSIONS, introducedIn: SystemVersion = FIRST_VERSIONED_GAIA): CompatibilityEntry {
  return {
    kind:         'endpoint',
    endpoint:     GAIA_ENDPOINTS[endpointName],
    version:      GAIA_ENDPOINT_VERSIONS[endpointName],
    introducedIn,
    lastNeededBy: null,
  };
}

export const GAIA_COMPATIBILITY_REGISTRY: readonly CompatibilityEntry[] = [
  currentEndpointOf('health'),
  currentEndpointOf('sessionCodes'),
  currentEndpointOf('session'),
  currentEndpointOf('fleet', FLEET_NAMING_THE_RESTART_IN),
  currentEndpointOf('events', FLEET_NAMING_THE_RESTART_IN),
  currentEndpointOf('commands', COMMANDS_WITHOUT_FLINT_BRAIN_IN),
  currentEndpointOf('forgeBoard', BOARD_RELAY_ADDED_IN),
  currentEndpointOf('forgeBoardEvents', BOARD_RELAY_ADDED_IN),
  currentEndpointOf('forgeJobStream', BOARD_RELAY_ADDED_IN),
  currentEndpointOf('forgeProfileStream', BOARD_RELAY_ADDED_IN),
  currentEndpointOf('forgePictureUpload', BOARD_RELAY_ADDED_IN),
  currentEndpointOf('forgePicture', BOARD_RELAY_ADDED_IN),
  currentEndpointOf('forgeCommands', BOARD_RELAY_ADDED_IN),
  currentEndpointOf('forgeCrashLog', CRASH_LOG_ADDED_IN),
  currentEndpointOf('forgeTicketDocuments', TICKET_DOCUMENTS_ADDED_IN),
  currentEndpointOf('forgePipelineVersions', PIPELINE_RECORD_ADDED_IN),
  currentEndpointOf('forgePipelineVersion', PIPELINE_RECORD_ADDED_IN),
  currentEndpointOf('forgePipelineDraft', PIPELINE_RECORD_ADDED_IN),
  currentEndpointOf('forgeTicketArtifacts', TICKET_ARTIFACTS_ADDED_IN),
  currentEndpointOf('forgeTicketArtifactFile', TICKET_ARTIFACTS_ADDED_IN),
  currentEndpointOf('forgeArtifactStorages', TICKET_ARTIFACTS_ADDED_IN),
  currentEndpointOf('forgeBoardDocuments', BOARD_DOCUMENTS_ADDED_IN),
  currentEndpointOf('forgeBoardDocumentVersions', BOARD_DOCUMENTS_ADDED_IN),
  currentEndpointOf('forgeBoardDocumentVersion', BOARD_DOCUMENTS_ADDED_IN),
  currentEndpointOf('forgeTicketCodeChange', TICKET_CODE_CHANGE_ADDED_IN),
];
