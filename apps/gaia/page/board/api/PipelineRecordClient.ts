/**
 * Reads the pipeline's record through Gaia's relay with the page's session: every applied version (`.../pipeline/versions`), one version
 * with its definition (`.../pipeline/versions/<versionNumber>`) and the one draft (`.../pipeline/draft`). The board's `pipeline.record` says
 * when to read them again. A refusal reads as its sentence, the forge's own, such as a version it holds no file of, or Gaia's.
 */
import { PAGE_CONTRACT_VERSIONS }                                                                                     from '../../../src/shared/constants/PageContractVersions.ts';
import { ContractVersionUtil }                                                                                        from '../../../src/shared/utils/ContractVersionUtil.ts';
import type { BoardPipelineDraftReadingDocument, BoardPipelineVersionReadingDocument, BoardPipelineVersionsDocument } from '../../@types/board/BoardPipelineRecordDocuments.ts';
import { BoardApiPaths }                                                                                              from './BoardApiPaths.ts';
import { refusalTextOf }                                                                                              from './RefusalOf.ts';
import {
  BROWSER_RELAY_REQUEST_SENDER,
  jsonBodyOf,
  relayResponseOf,
  type RelayRequestSender
} from './RelayRequest.ts';
import { HTTP_STATUS } from './constants/HttpStatus.ts';

export type PipelineRecordRead<Reading> =
  | { readonly verdict: 'read'; readonly reading: Reading }
  | { readonly verdict: 'refused'; readonly refusal: string }
  | { readonly verdict: 'unreadable' }
  | { readonly verdict: 'unreachable' }
  | { readonly verdict: 'no-session' };

export interface PipelineRecordClient {
  readonly readVersions: () => Promise<PipelineRecordRead<BoardPipelineVersionsDocument>>;
  readonly readVersion:  (versionNumber: number) => Promise<PipelineRecordRead<BoardPipelineVersionReadingDocument>>;
  readonly readDraft:    () => Promise<PipelineRecordRead<BoardPipelineDraftReadingDocument>>;
}

const RECORD_VERSION_KEYS = { majorKey: 'pipelineRecordVersion' } as const;

/** The refusal's sentence, the forge's or Gaia's, bare or under `refusal`. */
function refusalOf(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  return refusalTextOf(body) ?? refusalTextOf((body as Readonly<Record<string, unknown>>)['refusal']);
}

/** The answer's part under `key`, at the known contract version, or `null` for anything else. */
function partOf(body: unknown, key: string): unknown {
  if (ContractVersionUtil.readMajorOf(body, RECORD_VERSION_KEYS, PAGE_CONTRACT_VERSIONS.gaiaPipelineRecord) === null) return null;
  const part = (body as Readonly<Record<string, unknown>>)[key];
  return typeof part === 'object' && part !== null && typeof (part as Readonly<Record<string, unknown>>)['readingVerdict'] === 'string' ? part : null;
}

function create(trackerId: string, sendRequest: RelayRequestSender = BROWSER_RELAY_REQUEST_SENDER): PipelineRecordClient {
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
    readVersions: () => readOf(BoardApiPaths.pipelineVersionsPathOf(trackerId), 'versions'),
    readVersion:  (versionNumber) => readOf(BoardApiPaths.pipelineVersionPathOf(trackerId, versionNumber), 'version'),
    readDraft:    () => readOf(BoardApiPaths.pipelineDraftPathOf(trackerId), 'draft'),
  };
}

export const PipelineRecordClient = Object.freeze({ create });
