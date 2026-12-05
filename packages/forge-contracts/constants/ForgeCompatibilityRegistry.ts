/**
 * Forge's compatibility registry: one entry per thing forge keeps for clients of older versions, with the version that introduced it and the
 * last whose clients still need it. `bun run versions:raise-minimum <major.minor>` lists what a raise makes removable. `GET /api/versions`
 * is in no entry, since it is never removed; an endpoint segment `{<name>}` is a template a concrete path fills.
 */
import type { CompatibilityEntry } from 'system-versions/CompatibilityEntry';
import type { SystemVersion }      from 'system-versions/VersionsDocument';

/** `authored` for what forge has not shipped yet and the registry describes ahead of it; `shipped` for what forge serves. */
export type ForgeCompatibilityEntry = CompatibilityEntry & { readonly source: 'authored' | 'shipped' };

const FIRST_VERSIONED_FORGE: SystemVersion = { major: 1, minor: 0 };

/** The forge version that first served the endpoint at this version: `versions:raise-minimum` dates it by this, and it gates nothing. */
const PRESENCE_ADDED_IN: SystemVersion = { major: 1, minor: 20 };
const VERSIONED_STREAMS_AND_PICTURES_ADDED_IN: SystemVersion = { major: 1, minor: 22 };
/** The forge whose serving process is Hephaestus: the key `hephaestus` of the summary, the monitor and the board, and the four lifecycle command kinds. */
const HEPHAESTUS_FORGE: SystemVersion = { major: 3, minor: 0 };
/** The forge that restarts Hephaestus through a preflight: the state `restarting`, the warning kind restart-failed and the board's `restartWarning`. */
const RESTARTING_FORGE: SystemVersion = { major: 4, minor: 0 };
/** The forge with one pipeline per board, kept as versions and one draft: the board names no entity, crossing stage or proto-track gate set. */
const SINGLE_PIPELINE_FORGE: SystemVersion = { major: 6, minor: 0 };
/** The forge that keeps a ticket's artifacts in a storage: the ticket's list of files, a file's bytes at a version and the installed storages. */
const TICKET_ARTIFACTS_FORGE: SystemVersion = { major: 6, minor: 1 };
/** The forge that serves the board's documents: the constitution, the instructions and their copies, each one's versions and their text. */
const BOARD_DOCUMENTS_FORGE: SystemVersion = { major: 7, minor: 5 };
/** The forge that serves a ticket's code change with the diff and who in its runs made each commit. */
const TICKET_CODE_CHANGE_FORGE: SystemVersion = { major: 7, minor: 6 };

function endpointAddedIn(endpoint: string, version: number, introducedIn: SystemVersion): ForgeCompatibilityEntry {
  return {
    kind:         'endpoint',
    endpoint,
    version,
    introducedIn,
    lastNeededBy: null,
    source:       'shipped',
  };
}

function currentEndpointOf(endpoint: string, version: number): ForgeCompatibilityEntry {
  return endpointAddedIn(endpoint, version, FIRST_VERSIONED_FORGE);
}

export const FORGE_COMPATIBILITY_REGISTRY: readonly ForgeCompatibilityEntry[] = [
  currentEndpointOf('identity', 1),
  endpointAddedIn('summary', 3, RESTARTING_FORGE),
  endpointAddedIn('monitor', 5, RESTARTING_FORGE),
  endpointAddedIn('monitor/events', 5, RESTARTING_FORGE),
  endpointAddedIn('commands', 3, HEPHAESTUS_FORGE),
  endpointAddedIn('presence', 1, PRESENCE_ADDED_IN),
  endpointAddedIn('crash-log', 1, PRESENCE_ADDED_IN),
  endpointAddedIn('board', 6, SINGLE_PIPELINE_FORGE),
  endpointAddedIn('events', 4, RESTARTING_FORGE),
  endpointAddedIn('jobs/{jobId}/stream', 1, VERSIONED_STREAMS_AND_PICTURES_ADDED_IN),
  endpointAddedIn('profiles/{profileRunId}/stream', 1, VERSIONED_STREAMS_AND_PICTURES_ADDED_IN),
  endpointAddedIn('pictures', 1, VERSIONED_STREAMS_AND_PICTURES_ADDED_IN),
  endpointAddedIn('pictures/{pictureId}', 1, VERSIONED_STREAMS_AND_PICTURES_ADDED_IN),
  endpointAddedIn('pipeline/versions', 1, SINGLE_PIPELINE_FORGE),
  endpointAddedIn('pipeline/versions/{versionNumber}', 1, SINGLE_PIPELINE_FORGE),
  endpointAddedIn('pipeline/draft', 1, SINGLE_PIPELINE_FORGE),
  endpointAddedIn('tickets/{ticketId}/artifacts', 1, TICKET_ARTIFACTS_FORGE),
  endpointAddedIn('tickets/{ticketId}/artifacts/{fileName}', 1, TICKET_ARTIFACTS_FORGE),
  endpointAddedIn('artifact-storages', 1, TICKET_ARTIFACTS_FORGE),
  endpointAddedIn('pipeline/board-documents', 1, BOARD_DOCUMENTS_FORGE),
  endpointAddedIn('pipeline/board-documents/{boardDocument}/versions', 1, BOARD_DOCUMENTS_FORGE),
  endpointAddedIn('pipeline/board-documents/{boardDocument}/versions/{commit}', 1, BOARD_DOCUMENTS_FORGE),
  endpointAddedIn('tickets/{ticketId}/code-change', 1, TICKET_CODE_CHANGE_FORGE),
];
