/**
 * The ingestion of a forge's answers for a ticket's artifacts, for its code change and for the storages installed on its machine. The
 * bodies carry no version key: their version is the endpoint's, derived from the forge's registry. 200 is the document, 404 the forge's
 * refusal kept unchanged; any other status, or a body that does not fit, is `unreadable` and names its keys.
 */
import type { ForgeArtifactStoragesDocument, ForgeTicketArtifactsDocument } from 'forge-contracts/TicketArtifactsDocuments';
import type { ForgeTicketCodeChangeDocument }                               from 'forge-contracts/TicketCodeChangeDocuments';

import { DocumentShapeUtil, type DocumentShape }             from '../../lib/json-value/DocumentShapeUtil.ts';
import type { BoardRefusal }                                 from '../../shared/@types/board/BoardRefusal.ts';
import type { BoardArtifactStorages, BoardTicketArtifacts }  from '../../shared/@types/board/TicketArtifacts.ts';
import type { BoardTicketCodeChange }                        from '../../shared/@types/board/TicketCodeChange.ts';
import { ROUTE_REFUSAL_SHAPE, type ForgeRouteRefusalAnswer } from './constants/RouteRefusalShape.ts';
import { ARTIFACT_STORAGES_SHAPE, TICKET_ARTIFACTS_SHAPE }   from './constants/TicketArtifactsShapes.ts';
import { TICKET_CODE_CHANGE_SHAPE }                          from './constants/TicketCodeChangeShapes.ts';
import { TicketArtifactsMapUtil }                            from './utils/TicketArtifactsMapUtil.ts';
import { TicketCodeChangeMapUtil }                           from './utils/TicketCodeChangeMapUtil.ts';

export type TicketArtifactsReading<Reading> =
  | { readonly verdict: 'read'; readonly reading: Reading }
  | { readonly verdict: 'refused'; readonly refusal: BoardRefusal }
  | { readonly verdict: 'unreadable'; readonly invalidKeys: readonly string[] };

const ANSWERED_STATUS = 200;
const REFUSED_STATUS = 404;
const STATUS_KEY = 'status';

function readingOf<Document, Reading>(status: number, body: unknown, shape: DocumentShape, mapOf: (document: Document) => Reading): TicketArtifactsReading<Reading> {
  if (status === ANSWERED_STATUS) {
    const invalidKeys = DocumentShapeUtil.invalidKeysOf(body, shape);
    return invalidKeys.length > 0 ? { verdict: 'unreadable', invalidKeys } : { verdict: 'read', reading: mapOf(body as Document) };
  }
  if (status !== REFUSED_STATUS) return { verdict: 'unreadable', invalidKeys: [STATUS_KEY] };
  const invalidKeys = DocumentShapeUtil.invalidKeysOf(body, ROUTE_REFUSAL_SHAPE);
  if (invalidKeys.length > 0) return { verdict: 'unreadable', invalidKeys };
  const refusal = body as ForgeRouteRefusalAnswer;
  return { verdict: 'refused', refusal: { code: refusal.refusal, fields: refusal.fields, sentence: refusal.text } };
}

export class TicketArtifactsIngestion {
  public ticketArtifactsOf(status: number, body: unknown): TicketArtifactsReading<BoardTicketArtifacts> {
    return readingOf<ForgeTicketArtifactsDocument, BoardTicketArtifacts>(status, body, TICKET_ARTIFACTS_SHAPE, TicketArtifactsMapUtil.ticketArtifactsOf);
  }

  public ticketCodeChangeOf(status: number, body: unknown): TicketArtifactsReading<BoardTicketCodeChange> {
    return readingOf<ForgeTicketCodeChangeDocument, BoardTicketCodeChange>(status, body, TICKET_CODE_CHANGE_SHAPE, TicketCodeChangeMapUtil.ticketCodeChangeOf);
  }

  /** The route answers no refusal of its own, so a 404 is one only from a forge that serves it not. */
  public artifactStoragesOf(status: number, body: unknown): TicketArtifactsReading<BoardArtifactStorages> {
    return readingOf<ForgeArtifactStoragesDocument, BoardArtifactStorages>(status, body, ARTIFACT_STORAGES_SHAPE, TicketArtifactsMapUtil.artifactStoragesOf);
  }
}
