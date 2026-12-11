/**
 * Reads a ticket's artifacts, a file's bytes, its code change and the installed storages through Gaia's relay with the page's session, and
 * asks Gaia to open the ticket's folder in the Finder. A file's bytes come
 * as they were stored; the page decides by the file's name how to show them. A refusal reads as its sentence, the forge's own, such as a
 * reference that names no ticket, or Gaia's.
 */
import { PAGE_CONTRACT_VERSIONS }                                         from '../../../src/shared/constants/PageContractVersions.ts';
import { ContractVersionUtil }                                            from '../../../src/shared/utils/ContractVersionUtil.ts';
import type { GaiaArtifactStoragesDocument, GaiaTicketArtifactsDocument } from '../../@types/board/TicketArtifactsDocuments.ts';
import type { GaiaTicketCodeChangeDocument }                              from '../../@types/board/TicketCodeChangeDocuments.ts';
import { BoardApiPaths }                                                  from './BoardApiPaths.ts';
import { refusalTextOf }                                                  from './RefusalOf.ts';
import {
  BROWSER_RELAY_REQUEST_SENDER,
  jsonBodyOf,
  relayResponseOf,
  type RelayRequestSender
} from './RelayRequest.ts';
import { HTTP_STATUS } from './constants/HttpStatus.ts';

export type TicketArtifactsRead<Reading> =
  | { readonly verdict: 'read'; readonly reading: Reading }
  | { readonly verdict: 'refused'; readonly refusal: string }
  | { readonly verdict: 'unreadable' }
  | { readonly verdict: 'unreachable' }
  | { readonly verdict: 'no-session' };

/** `not-opened`: Gaia answered, and the Finder did not open the folder the forge names, or the forge names none. */
export type TicketFolderOpening = 'opened' | 'not-opened' | 'unreachable' | 'no-session';

export interface TicketArtifactsClient {
  readonly readArtifacts:  (ticketId: string) => Promise<TicketArtifactsRead<GaiaTicketArtifactsDocument>>;
  /** `version` is one the ticket's list names; `null` reads the current one. */
  readonly readFile:       (ticketId: string, fileName: string, version: string | null) => Promise<TicketArtifactsRead<Uint8Array>>;
  readonly readStorages:   () => Promise<TicketArtifactsRead<GaiaArtifactStoragesDocument>>;
  /** The change of the ticket's branch since it left its line, with who made each commit and git's diff, for "Open the diff". */
  readonly readCodeChange: (ticketId: string) => Promise<TicketArtifactsRead<GaiaTicketCodeChangeDocument>>;
  /** Gaia opens the folder its forge names for the ticket; the page names no path. */
  readonly openFolder:     (ticketId: string) => Promise<TicketFolderOpening>;
}

const ARTIFACTS_VERSION_KEYS = { majorKey: 'ticketArtifactsVersion' } as const;
const CODE_CHANGE_VERSION_KEYS = { majorKey: 'ticketCodeChangeVersion' } as const;

/** The refusal's sentence, the forge's or Gaia's, bare or under `refusal`. */
function refusalOf(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  return refusalTextOf(body) ?? refusalTextOf((body as Readonly<Record<string, unknown>>)['refusal']);
}

function create(trackerId: string, sendRequest: RelayRequestSender = BROWSER_RELAY_REQUEST_SENDER): TicketArtifactsClient {
  async function answeredOf(path: string): Promise<{ readonly verdict: 'answered'; readonly response: Response } | TicketArtifactsRead<never>> {
    const answered = await relayResponseOf(sendRequest, path, { method: 'GET' });
    if (answered.verdict === 'unreachable') return { verdict: 'unreachable' };
    const { response } = answered;
    if (response.status === HTTP_STATUS.UNAUTHORIZED) return { verdict: 'no-session' };
    if (response.status === HTTP_STATUS.OK) return { verdict: 'answered', response };
    const refusal = refusalOf(await jsonBodyOf(response));
    return refusal === null ? { verdict: 'unreadable' } : { verdict: 'refused', refusal };
  }

  async function documentOf<Document>(path: string): Promise<TicketArtifactsRead<Document>> {
    const answered = await answeredOf(path);
    if (answered.verdict !== 'answered') return answered;
    const body = await jsonBodyOf(answered.response);
    return ContractVersionUtil.readMajorOf(body, ARTIFACTS_VERSION_KEYS, PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts) === null
      ? { verdict: 'unreadable' }
      : { verdict: 'read', reading: body as Document };
  }

  async function readCodeChange(ticketId: string): Promise<TicketArtifactsRead<GaiaTicketCodeChangeDocument>> {
    const answered = await answeredOf(BoardApiPaths.ticketCodeChangePathOf(trackerId, ticketId));
    if (answered.verdict !== 'answered') return answered;
    const body = await jsonBodyOf(answered.response);
    return ContractVersionUtil.readMajorOf(body, CODE_CHANGE_VERSION_KEYS, PAGE_CONTRACT_VERSIONS.gaiaTicketCodeChange) === null
      ? { verdict: 'unreadable' }
      : { verdict: 'read', reading: body as GaiaTicketCodeChangeDocument };
  }

  async function readFile(ticketId: string, fileName: string, version: string | null): Promise<TicketArtifactsRead<Uint8Array>> {
    const answered = await answeredOf(BoardApiPaths.ticketArtifactFilePathOf(trackerId, ticketId, fileName, version));
    if (answered.verdict !== 'answered') return answered;
    return { verdict: 'read', reading: new Uint8Array(await answered.response.arrayBuffer()) };
  }

  async function openFolder(ticketId: string): Promise<TicketFolderOpening> {
    const answered = await relayResponseOf(sendRequest, BoardApiPaths.ticketFolderOpeningPathOf(trackerId, ticketId), { method: 'POST' });
    if (answered.verdict === 'unreachable') return 'unreachable';
    if (answered.response.status === HTTP_STATUS.UNAUTHORIZED) return 'no-session';
    return answered.response.status === HTTP_STATUS.NO_CONTENT ? 'opened' : 'not-opened';
  }

  return {
    readArtifacts: (ticketId) => documentOf(BoardApiPaths.ticketArtifactsPathOf(trackerId, ticketId)),
    readFile,
    readStorages:  () => documentOf(BoardApiPaths.artifactStoragesPathOf(trackerId)),
    readCodeChange,
    openFolder,
  };
}

export const TicketArtifactsClient = Object.freeze({ create });
