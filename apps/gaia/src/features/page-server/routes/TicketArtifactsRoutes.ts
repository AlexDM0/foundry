/**
 * A ticket's artifacts, a file's bytes, its code change and the installed storages, read afresh from the forge at each ask and never held:
 * each document mapped to the page's, a file's bytes passed on unchanged, never sniffed, sandboxed and never stored. A forge's refusal
 * reaches the page as its own sentence.
 */
import { TicketArtifactsIngestion, type TicketArtifactsReading } from '../../../adapters/forge-api/TicketArtifactsIngestion.ts';
import { TicketArtifactsDocumentMapUtil }                        from '../../../adapters/page-api/TicketArtifactsDocumentMapUtil.ts';
import { TicketCodeChangeDocumentMapUtil }                       from '../../../adapters/page-api/TicketCodeChangeDocumentMapUtil.ts';
import type { ForgeTicketArtifactsAnswer, HephaestusAccess }     from '../../../lib/forge-client/@types/ForgeClientAnswer.ts';
import type { BoardRefusal }                                     from '../../../shared/@types/board/BoardRefusal.ts';
import type { BoardRelayRefusal }                                from '../../../shared/@types/board/BoardRelayVerdict.ts';
import type { BoardRelayLog, BoardRelayLogEntry }                from '../@types/BoardRelayLogEntry.ts';
import { BoardRelayAnswers }                                     from '../BoardRelayAnswers.ts';
import { forgeAccessVerdictFor, type ForgeAccessSources }        from '../ForgeAccess.ts';

export type TicketArtifactsRead =
  | { readonly verdict: 'read'; readonly answerDocument: unknown }
  | { readonly verdict: 'refused-by-forge'; readonly refusal: BoardRefusal }
  | { readonly verdict: 'refused-by-gaia'; readonly refusal: BoardRelayRefusal };

export interface TicketArtifactsRoutes {
  readonly artifactsAnswerFor:  (trackerId: string, ticketId: string) => Promise<Response>;
  /** `version` as the query names it; one that is no SHA-256 is Gaia's `not-found`, never asked of the forge. */
  readonly fileAnswerFor:       (trackerId: string, ticketId: string, fileName: string, version: string | null) => Promise<Response>;
  readonly storagesAnswerFor:   (trackerId: string) => Promise<Response>;
  readonly codeChangeAnswerFor: (trackerId: string, ticketId: string) => Promise<Response>;
}

const ANSWER_HEADERS = { 'content-type': 'application/json;charset=utf-8', ...BoardRelayAnswers.NO_STORE } as const;

/** The forge's bytes go to the page as they came; the page decides how to show a file by its name, never by its type. */
const FILE_HEADERS = {
  'content-type':            'application/octet-stream',
  'x-content-type-options':  'nosniff',
  'content-security-policy': 'sandbox',
  ...BoardRelayAnswers.NO_STORE,
} as const;

const FILE_SERVED_STATUS = 200;
const ARTIFACT_VERSION = /^[0-9a-f]{64}$/;

interface PartRead<Reading> {
  readonly fetch:           (access: HephaestusAccess) => Promise<ForgeTicketArtifactsAnswer>;
  readonly ingest:          (status: number, body: unknown) => TicketArtifactsReading<Reading>;
  readonly answerOf:        (reading: Reading) => unknown;
  readonly unreadableLogOf: (invalidKeys: readonly string[]) => BoardRelayLogEntry;
}

function answerOf(read: TicketArtifactsRead): Response {
  switch (read.verdict) {
    case 'refused-by-gaia':
      return BoardRelayAnswers.gaiaRefusalAnswerOf(read.refusal);
    case 'refused-by-forge':
      return BoardRelayAnswers.forgeRefusalAnswerOf(read.refusal);
    case 'read':
      return new Response(JSON.stringify(read.answerDocument), { headers: ANSWER_HEADERS });
  }
}

/** The three routes, each reading through the forge client; a document that does not ingest is logged with its keys and refused. */
export function createTicketArtifactsRoutes(sources: ForgeAccessSources, log: BoardRelayLog): TicketArtifactsRoutes {
  const ingestion = new TicketArtifactsIngestion();

  async function readOf<Reading>(trackerId: string, partRead: PartRead<Reading>): Promise<TicketArtifactsRead> {
    const accessVerdict = await forgeAccessVerdictFor(trackerId, sources);
    if (accessVerdict.verdict === 'refused') return { verdict: 'refused-by-gaia', refusal: BoardRelayAnswers.relayRefusalOfAccess(accessVerdict.refusal) };
    const answer = await partRead.fetch(accessVerdict.access);
    switch (answer.verdict) {
      case 'unreachable':
        return { verdict: 'refused-by-gaia', refusal: 'forge-unreachable' };
      case 'unauthorized':
        return { verdict: 'refused-by-gaia', refusal: 'token-rejected' };
      case 'refused':
      case 'malformed':
        return { verdict: 'refused-by-gaia', refusal: 'forge-document-unreadable' };
      case 'answered':
        break;
    }
    const reading = partRead.ingest(answer.status, answer.body);
    switch (reading.verdict) {
      case 'read':
        return { verdict: 'read', answerDocument: partRead.answerOf(reading.reading) };
      case 'refused':
        return { verdict: 'refused-by-forge', refusal: reading.refusal };
      case 'unreadable':
        log(partRead.unreadableLogOf(reading.invalidKeys));
        return { verdict: 'refused-by-gaia', refusal: 'forge-document-unreadable' };
    }
  }

  async function artifactsAnswerFor(trackerId: string, ticketId: string): Promise<Response> {
    return answerOf(await readOf(trackerId, {
      fetch:           (access) => sources.forgeClient.ticketArtifactsOf(access, ticketId),
      ingest:          (status, body) => ingestion.ticketArtifactsOf(status, body),
      answerOf:        TicketArtifactsDocumentMapUtil.ticketArtifactsDocumentOf,
      unreadableLogOf: (invalidKeys) => ({
        kind: 'ticket-artifacts-unreadable', trackerId, ticketId, invalidKeys
      }),
    }));
  }

  async function codeChangeAnswerFor(trackerId: string, ticketId: string): Promise<Response> {
    return answerOf(await readOf(trackerId, {
      fetch:           (access) => sources.forgeClient.ticketCodeChangeOf(access, ticketId),
      ingest:          (status, body) => ingestion.ticketCodeChangeOf(status, body),
      answerOf:        TicketCodeChangeDocumentMapUtil.ticketCodeChangeDocumentOf,
      unreadableLogOf: (invalidKeys) => ({
        kind: 'ticket-code-change-unreadable', trackerId, ticketId, invalidKeys
      }),
    }));
  }

  async function storagesAnswerFor(trackerId: string): Promise<Response> {
    return answerOf(await readOf(trackerId, {
      fetch:           (access) => sources.forgeClient.artifactStoragesOf(access),
      ingest:          (status, body) => ingestion.artifactStoragesOf(status, body),
      answerOf:        TicketArtifactsDocumentMapUtil.artifactStoragesDocumentOf,
      unreadableLogOf: (invalidKeys) => ({ kind: 'artifact-storages-unreadable', trackerId, invalidKeys }),
    }));
  }

  /** A file the forge does not serve, under any status of its own, is one Gaia has nothing at: the ticket's list says why. */
  async function fileAnswerFor(trackerId: string, ticketId: string, fileName: string, version: string | null): Promise<Response> {
    if (version !== null && !ARTIFACT_VERSION.test(version)) return BoardRelayAnswers.relayRefusalAnswerOf('not-found');
    const accessVerdict = await forgeAccessVerdictFor(trackerId, sources);
    if (accessVerdict.verdict === 'refused') return BoardRelayAnswers.relayRefusalAnswerOf(BoardRelayAnswers.relayRefusalOfAccess(accessVerdict.refusal));
    const answer = await sources.forgeClient.ticketArtifactFileOf(accessVerdict.access, ticketId, fileName, version);
    switch (answer.verdict) {
      case 'answered':
        if (answer.status !== FILE_SERVED_STATUS) return BoardRelayAnswers.relayRefusalAnswerOf('not-found');
        return new Response(answer.bytes, { headers: FILE_HEADERS });
      case 'unreachable':
        return BoardRelayAnswers.relayRefusalAnswerOf('forge-unreachable');
      case 'unauthorized':
        return BoardRelayAnswers.relayRefusalAnswerOf('token-rejected');
      case 'refused':
      case 'malformed':
        return BoardRelayAnswers.relayRefusalAnswerOf('forge-document-unreadable');
    }
  }

  return {
    artifactsAnswerFor, fileAnswerFor, storagesAnswerFor, codeChangeAnswerFor
  };
}
