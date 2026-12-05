/**
 * `GET /api/v1/forges/<trackerId>/tickets/<ticketId>/documents`: a ticket's spec and plan read afresh from the forge's artifacts of the
 * ticket and the current text of each, mapped to the page's `GaiaTicketDocumentsDocument` with the Markdown left as source. A forge's
 * refusal reaches the page as its own sentence, Gaia's as its code and sentence, which the page shows alike.
 */
import { TicketArtifactsIngestion }                       from '../../../adapters/forge-api/TicketArtifactsIngestion.ts';
import { TicketDocumentsMapUtil }                         from '../../../adapters/forge-api/utils/TicketDocumentsMapUtil.ts';
import { TicketDocumentsDocumentMapUtil }                 from '../../../adapters/page-api/TicketDocumentsDocumentMapUtil.ts';
import type { HephaestusAccess }                          from '../../../lib/forge-client/@types/ForgeClientAnswer.ts';
import type { BoardRefusal }                              from '../../../shared/@types/board/BoardRefusal.ts';
import type { BoardRelayRefusal }                         from '../../../shared/@types/board/BoardRelayVerdict.ts';
import type { BoardTicketDocuments }                      from '../../../shared/@types/board/TicketDocuments.ts';
import type { BoardRelayLog }                             from '../@types/BoardRelayLogEntry.ts';
import { BoardRelayAnswers }                              from '../BoardRelayAnswers.ts';
import { forgeAccessVerdictFor, type ForgeAccessSources } from '../ForgeAccess.ts';

export type TicketDocumentsRead =
  | { readonly verdict: 'read'; readonly ticketDocuments: BoardTicketDocuments }
  | { readonly verdict: 'refused-by-forge'; readonly refusal: BoardRefusal }
  | { readonly verdict: 'refused-by-gaia'; readonly refusal: BoardRelayRefusal };

export type TicketDocumentsReader = (trackerId: string, ticketId: string) => Promise<TicketDocumentsRead>;

const ANSWER_HEADERS = { 'content-type': 'application/json;charset=utf-8', ...BoardRelayAnswers.NO_STORE } as const;

const FILE_SERVED_STATUS = 200;

/**
 * The current text of each document's file, read as UTF-8; a file the forge does not serve reads as none, so the document shows no text
 * rather than failing the page.
 */
async function currentTextsOf(sources: ForgeAccessSources, access: HephaestusAccess, ticketId: string, fileNames: readonly string[]): Promise<ReadonlyMap<string, string>> {
  const texts = new Map<string, string>();
  for (const fileName of fileNames) {
    const answer = await sources.forgeClient.ticketArtifactFileOf(access, ticketId, fileName, null);
    if (answer.verdict === 'answered' && answer.status === FILE_SERVED_STATUS) texts.set(fileName, new TextDecoder().decode(answer.bytes));
  }
  return texts;
}

/** Reads a ticket's artifacts through the forge client, then each document's text; a document that does not ingest is logged and refused. */
export function ticketDocumentsReaderOf(sources: ForgeAccessSources, log: BoardRelayLog): TicketDocumentsReader {
  const ingestion = new TicketArtifactsIngestion();
  return async (trackerId, ticketId) => {
    const accessVerdict = await forgeAccessVerdictFor(trackerId, sources);
    if (accessVerdict.verdict === 'refused') return { verdict: 'refused-by-gaia', refusal: BoardRelayAnswers.relayRefusalOfAccess(accessVerdict.refusal) };
    const answer = await sources.forgeClient.ticketArtifactsOf(accessVerdict.access, ticketId);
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
    const reading = ingestion.ticketArtifactsOf(answer.status, answer.body);
    switch (reading.verdict) {
      case 'read': {
        const texts = await currentTextsOf(sources, accessVerdict.access, ticketId, TicketDocumentsMapUtil.documentFileNamesOf(reading.reading));
        return { verdict: 'read', ticketDocuments: TicketDocumentsMapUtil.ticketDocumentsOf(reading.reading, (fileName) => texts.get(fileName) ?? null) };
      }
      case 'refused':
        return { verdict: 'refused-by-forge', refusal: reading.refusal };
      case 'unreadable':
        log({
          kind: 'ticket-documents-unreadable', trackerId, ticketId, invalidKeys: reading.invalidKeys
        });
        return { verdict: 'refused-by-gaia', refusal: 'forge-document-unreadable' };
    }
  };
}

export async function ticketDocumentsAnswerFor(trackerId: string, ticketId: string, readTicketDocuments: TicketDocumentsReader): Promise<Response> {
  const read = await readTicketDocuments(trackerId, ticketId);
  switch (read.verdict) {
    case 'refused-by-gaia':
      return BoardRelayAnswers.gaiaRefusalAnswerOf(read.refusal);
    case 'refused-by-forge':
      return BoardRelayAnswers.forgeRefusalAnswerOf(read.refusal);
    case 'read':
      return new Response(JSON.stringify(TicketDocumentsDocumentMapUtil.ticketDocumentsDocumentOf(read.ticketDocuments)), { headers: ANSWER_HEADERS });
  }
}
