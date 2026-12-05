/**
 * The address of each route of Gaia's relay of one forge's board, at its version: the board and its streams, the pictures, the commands,
 * a ticket's documents, the pipeline's versions, draft and board artifacts, a ticket's artifacts with a file's bytes and its code change,
 * and the installed storages. Each tracker id and item id is encoded once.
 */
import { ApiPathUtil }            from '../../../src/lib/api-paths/ApiPathUtil.ts';
import { GAIA_ENDPOINT_VERSIONS } from '../../../src/shared/constants/GaiaSystemVersions.ts';

const AFTER_QUERY_PARAMETER = 'after';

const VERSION_QUERY_PARAMETER = 'version';

function forgeEndpointOf(trackerId: string, below: string): string {
  return `forges/${encodeURIComponent(trackerId)}${below}`;
}

function withAfter(path: string, after: string | null): string {
  return after === null ? path : `${path}?${new URLSearchParams({ [AFTER_QUERY_PARAMETER]: after }).toString()}`;
}

function boardPathOf(trackerId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, '/board'), GAIA_ENDPOINT_VERSIONS.forgeBoard);
}

function boardEventsPathOf(trackerId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, '/board/events'), GAIA_ENDPOINT_VERSIONS.forgeBoardEvents);
}

/** `after` is the last transcript cursor received; `null` asks for the whole history. */
function jobStreamPathOf(trackerId: string, jobId: string, after: string | null): string {
  const path = ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, `/jobs/${encodeURIComponent(jobId)}/stream`), GAIA_ENDPOINT_VERSIONS.forgeJobStream);
  return withAfter(path, after);
}

/** `afterLineNumber` is the last output line received; 0 asks for every line. */
function profileStreamPathOf(trackerId: string, profileRunId: string, afterLineNumber: number): string {
  const endpoint = forgeEndpointOf(trackerId, `/profiles/${encodeURIComponent(profileRunId)}/stream`);
  const path = ApiPathUtil.versionedPathOf(endpoint, GAIA_ENDPOINT_VERSIONS.forgeProfileStream);
  return withAfter(path, afterLineNumber === 0 ? null : String(afterLineNumber));
}

function picturesPathOf(trackerId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, '/pictures'), GAIA_ENDPOINT_VERSIONS.forgePictureUpload);
}

function picturePathOf(trackerId: string, pictureId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, `/pictures/${encodeURIComponent(pictureId)}`), GAIA_ENDPOINT_VERSIONS.forgePicture);
}

function commandsPathOf(trackerId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, '/commands'), GAIA_ENDPOINT_VERSIONS.forgeCommands);
}

function ticketDocumentsPathOf(trackerId: string, ticketId: string): string {
  const endpoint = forgeEndpointOf(trackerId, `/tickets/${encodeURIComponent(ticketId)}/documents`);
  return ApiPathUtil.versionedPathOf(endpoint, GAIA_ENDPOINT_VERSIONS.forgeTicketDocuments);
}

function pipelineVersionsPathOf(trackerId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, '/pipeline/versions'), GAIA_ENDPOINT_VERSIONS.forgePipelineVersions);
}

function pipelineVersionPathOf(trackerId: string, versionNumber: number): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, `/pipeline/versions/${versionNumber}`), GAIA_ENDPOINT_VERSIONS.forgePipelineVersion);
}

function pipelineDraftPathOf(trackerId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, '/pipeline/draft'), GAIA_ENDPOINT_VERSIONS.forgePipelineDraft);
}

function boardDocumentsPathOf(trackerId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, '/pipeline/board-documents'), GAIA_ENDPOINT_VERSIONS.forgeBoardDocuments);
}

/** `boardDocument` is `constitution`, a copyable step's key, or a hook's id. */
function boardDocumentVersionsPathOf(trackerId: string, boardDocument: string): string {
  const endpoint = forgeEndpointOf(trackerId, `/pipeline/board-documents/${encodeURIComponent(boardDocument)}/versions`);
  return ApiPathUtil.versionedPathOf(endpoint, GAIA_ENDPOINT_VERSIONS.forgeBoardDocumentVersions);
}

function boardDocumentVersionPathOf(trackerId: string, boardDocument: string, commit: string): string {
  const endpoint = forgeEndpointOf(trackerId, `/pipeline/board-documents/${encodeURIComponent(boardDocument)}/versions/${encodeURIComponent(commit)}`);
  return ApiPathUtil.versionedPathOf(endpoint, GAIA_ENDPOINT_VERSIONS.forgeBoardDocumentVersion);
}

function ticketArtifactsPathOf(trackerId: string, ticketId: string): string {
  const endpoint = forgeEndpointOf(trackerId, `/tickets/${encodeURIComponent(ticketId)}/artifacts`);
  return ApiPathUtil.versionedPathOf(endpoint, GAIA_ENDPOINT_VERSIONS.forgeTicketArtifacts);
}

/** `version` is a version the ticket's list names; `null` asks for the current one. */
function ticketArtifactFilePathOf(trackerId: string, ticketId: string, fileName: string, version: string | null): string {
  const endpoint = forgeEndpointOf(trackerId, `/tickets/${encodeURIComponent(ticketId)}/artifacts/${encodeURIComponent(fileName)}`);
  const path = ApiPathUtil.versionedPathOf(endpoint, GAIA_ENDPOINT_VERSIONS.forgeTicketArtifactFile);
  return version === null ? path : `${path}?${new URLSearchParams({ [VERSION_QUERY_PARAMETER]: version }).toString()}`;
}

function ticketCodeChangePathOf(trackerId: string, ticketId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, `/tickets/${encodeURIComponent(ticketId)}/code-change`), GAIA_ENDPOINT_VERSIONS.forgeTicketCodeChange);
}

function artifactStoragesPathOf(trackerId: string): string {
  return ApiPathUtil.versionedPathOf(forgeEndpointOf(trackerId, '/artifact-storages'), GAIA_ENDPOINT_VERSIONS.forgeArtifactStorages);
}

export const BoardApiPaths = {
  boardPathOf,
  boardEventsPathOf,
  jobStreamPathOf,
  profileStreamPathOf,
  picturesPathOf,
  picturePathOf,
  commandsPathOf,
  ticketDocumentsPathOf,
  pipelineVersionsPathOf,
  pipelineVersionPathOf,
  pipelineDraftPathOf,
  boardDocumentsPathOf,
  boardDocumentVersionsPathOf,
  boardDocumentVersionPathOf,
  ticketArtifactsPathOf,
  ticketArtifactFilePathOf,
  artifactStoragesPathOf,
  ticketCodeChangePathOf,
} as const;
