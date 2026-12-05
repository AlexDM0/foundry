/**
 * Reads a forge's board artifacts through Gaia's relay with the page's session: the constitution, each step's instructions and each agent
 * hook's own with the Board artifacts of the applied version and the draft (`.../pipeline/board-documents`), a board artifact's versions
 * (`.../<boardDocument>/versions`) and its text at one of them (`.../versions/<commit>`). A refusal reads as its sentence.
 */
import { PAGE_CONTRACT_VERSIONS }              from '../../../src/shared/constants/PageContractVersions.ts';
import { ContractVersionUtil }                 from '../../../src/shared/utils/ContractVersionUtil.ts';
import type * as Artifacts                     from '../../@types/board/BoardArtifactsDocuments.ts';
import type { BoardArtifactReferenceDocument } from '../../@types/board/BoardPipelineRecordDocuments.ts';
import { BoardApiPaths }                       from './BoardApiPaths.ts';
import type { PipelineRecordRead }             from './PipelineRecordClient.ts';
import { refusalTextOf }                       from './RefusalOf.ts';
import {
  BROWSER_RELAY_REQUEST_SENDER,
  jsonBodyOf,
  relayResponseOf,
  type RelayRequestSender
} from './RelayRequest.ts';
import { HTTP_STATUS } from './constants/HttpStatus.ts';

export interface BoardArtifactsClient {
  readonly readArtifacts: () => Promise<PipelineRecordRead<Artifacts.BoardArtifactsReadingDocument>>;
  readonly readVersions:  (artifact: BoardArtifactReferenceDocument) => Promise<PipelineRecordRead<Artifacts.BoardArtifactVersionsReadingDocument>>;
  readonly readVersion:   (artifact: BoardArtifactReferenceDocument, commit: string) => Promise<PipelineRecordRead<Artifacts.BoardArtifactVersionReadingDocument>>;
}

const ARTIFACTS_VERSION_KEYS = { majorKey: 'boardArtifactsVersion' } as const;

/** The segment the relay names a board artifact by. */
function segmentOf(artifact: BoardArtifactReferenceDocument): string {
  switch (artifact.kind) {
    case 'constitution':      return 'constitution';
    case 'instructions-copy': return artifact.agentStep;
    case 'hook-instructions': return artifact.hookId;
  }
}

/** The refusal's sentence, the forge's or Gaia's, bare or under `refusal`. */
function refusalOf(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  return refusalTextOf(body) ?? refusalTextOf((body as Readonly<Record<string, unknown>>)['refusal']);
}

/** The answer's part under `key`, at the known contract version, or `null` for anything else. */
function partOf(body: unknown, key: string): unknown {
  if (ContractVersionUtil.readMajorOf(body, ARTIFACTS_VERSION_KEYS, PAGE_CONTRACT_VERSIONS.gaiaBoardArtifacts) === null) return null;
  const part = (body as Readonly<Record<string, unknown>>)[key];
  return typeof part === 'object' && part !== null && typeof (part as Readonly<Record<string, unknown>>)['readingVerdict'] === 'string' ? part : null;
}

function create(trackerId: string, sendRequest: RelayRequestSender = BROWSER_RELAY_REQUEST_SENDER): BoardArtifactsClient {
  async function readOf<Reading>(path: string, key: string): Promise<PipelineRecordRead<Reading>> {
    const answered = await relayResponseOf(sendRequest, path, { method: 'GET' });
    if (answered.verdict === 'unreachable') return { verdict: 'unreachable' };
    const { response } = answered;
    if (response.status === HTTP_STATUS.UNAUTHORIZED) return { verdict: 'no-session' };
    const body = await jsonBodyOf(response);
    if (response.status !== HTTP_STATUS.OK) {
      const refusal = refusalOf(body);
      return refusal === null ? { verdict: 'unreadable' } : { verdict: 'refused', refusal };
    }
    const part = partOf(body, key);
    return part === null ? { verdict: 'unreadable' } : { verdict: 'read', reading: part as Reading };
  }

  return {
    readArtifacts: () => readOf(BoardApiPaths.boardDocumentsPathOf(trackerId), 'artifacts'),
    readVersions:  (artifact) => readOf(BoardApiPaths.boardDocumentVersionsPathOf(trackerId, segmentOf(artifact)), 'versions'),
    readVersion:   (artifact, commit) => readOf(BoardApiPaths.boardDocumentVersionPathOf(trackerId, segmentOf(artifact), commit), 'version'),
  };
}

export const BoardArtifactsClient = Object.freeze({ create });
