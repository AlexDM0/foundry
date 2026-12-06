/**
 * The ingestion of a forge's pipeline record and board documents, versioned by its endpoint. 200 is the document, checked by the shape of
 * its reading verdict; 404 the forge's refusal kept unchanged, or `not-found` where it names none; any other status, or a body that does
 * not fit, is `unreadable` and names its keys.
 */
import type { BoardDocumentsReadingDocument, BoardDocumentVersionReadingDocument, BoardDocumentVersionsReadingDocument } from 'forge-contracts/BoardDocumentsDocuments';
import type { PipelineDraftReadingDocument, PipelineVersionReadingDocument, PipelineVersionsDocument }                   from 'forge-contracts/PipelineRecordDocuments';

import { DocumentShapeUtil, type DocumentShape }                                                                         from '../../lib/json-value/DocumentShapeUtil.ts';
import { JsonValueUtil }                                                                                                 from '../../lib/json-value/JsonValueUtil.ts';
import type { BoardArtifactsReading, BoardArtifactVersionReading, BoardArtifactVersionsReading }                         from '../../shared/@types/board/BoardArtifacts.ts';
import type { BoardPipelineDraftReading, BoardPipelineVersionReading, BoardPipelineVersions }                            from '../../shared/@types/board/BoardPipelineRecord.ts';
import type { BoardRefusal }                                                                                             from '../../shared/@types/board/BoardRefusal.ts';
import { BOARD_DOCUMENT_VERSION_READING_SHAPES, BOARD_DOCUMENT_VERSIONS_READING_SHAPES, BOARD_DOCUMENTS_READING_SHAPES } from './constants/BoardArtifactsShapes.ts';
import { PIPELINE_DRAFT_READING_SHAPES, PIPELINE_VERSION_READING_SHAPES, PIPELINE_VERSIONS_SHAPES }                      from './constants/PipelineRecordShapes.ts';
import { ROUTE_REFUSAL_SHAPE, type ForgeRouteRefusalAnswer }                                                             from './constants/RouteRefusalShape.ts';
import { BoardArtifactsMapUtil }                                                                                         from './utils/BoardArtifactsMapUtil.ts';
import { PipelineRecordMapUtil }                                                                                         from './utils/PipelineRecordMapUtil.ts';

export type PipelineRecordReading<Reading> =
  | { readonly verdict: 'read'; readonly reading: Reading }
  | { readonly verdict: 'refused'; readonly refusal: BoardRefusal }
  /** The forge's bare 404, which names no refusal of its own: a board document the forge holds no such thing of; a commit of none is refused. */
  | { readonly verdict: 'not-found' }
  | { readonly verdict: 'unreadable'; readonly invalidKeys: readonly string[] };

const DOCUMENT_STATUS = 200;
const REFUSAL_STATUS = 404;
const STATUS_KEY = 'status';
const READING_VERDICT_KEY = 'readingVerdict';
const BARE_NOT_FOUND_SHAPE = { refusal: { oneOf: ['not-found'] } } as const;

/** The keys of a body that does not fit the shape of the reading verdict it names; a verdict with no shape is named itself. */
function invalidKeysByVerdictOf(body: unknown, shapesByVerdict: Readonly<Record<string, DocumentShape>>): readonly string[] {
  const record = JsonValueUtil.jsonObjectOf(body);
  const verdict = record === null ? undefined : JsonValueUtil.ownValueOf(record, READING_VERDICT_KEY);
  if (typeof verdict !== 'string' || !Object.hasOwn(shapesByVerdict, verdict)) return [READING_VERDICT_KEY];
  return DocumentShapeUtil.invalidKeysOf(body, shapesByVerdict[verdict] ?? {});
}

function readingOf<Document, Reading>(
  status: number,
  body: unknown,
  shapesByVerdict: Readonly<Record<string, DocumentShape>>,
  mapIn: (document: Document) => Reading,
): PipelineRecordReading<Reading> {
  if (status === DOCUMENT_STATUS) {
    const invalidKeys = invalidKeysByVerdictOf(body, shapesByVerdict);
    return invalidKeys.length > 0 ? { verdict: 'unreadable', invalidKeys } : { verdict: 'read', reading: mapIn(body as Document) };
  }
  if (status !== REFUSAL_STATUS) return { verdict: 'unreadable', invalidKeys: [STATUS_KEY] };
  if (DocumentShapeUtil.invalidKeysOf(body, BARE_NOT_FOUND_SHAPE).length === 0) return { verdict: 'not-found' };
  const invalidKeys = DocumentShapeUtil.invalidKeysOf(body, ROUTE_REFUSAL_SHAPE);
  if (invalidKeys.length > 0) return { verdict: 'unreadable', invalidKeys };
  const refusal = body as ForgeRouteRefusalAnswer;
  return { verdict: 'refused', refusal: { code: refusal.refusal, fields: refusal.fields, sentence: refusal.text } };
}

export class PipelineRecordIngestion {
  public versionsOf(status: number, body: unknown): PipelineRecordReading<BoardPipelineVersions> {
    return readingOf<PipelineVersionsDocument, BoardPipelineVersions>(status, body, PIPELINE_VERSIONS_SHAPES, PipelineRecordMapUtil.versionsOf);
  }

  public versionOf(status: number, body: unknown): PipelineRecordReading<BoardPipelineVersionReading> {
    return readingOf<PipelineVersionReadingDocument, BoardPipelineVersionReading>(status, body, PIPELINE_VERSION_READING_SHAPES, PipelineRecordMapUtil.versionReadingOf);
  }

  public draftOf(status: number, body: unknown): PipelineRecordReading<BoardPipelineDraftReading> {
    return readingOf<PipelineDraftReadingDocument, BoardPipelineDraftReading>(status, body, PIPELINE_DRAFT_READING_SHAPES, PipelineRecordMapUtil.draftReadingOf);
  }

  public artifactsOf(status: number, body: unknown): PipelineRecordReading<BoardArtifactsReading> {
    return readingOf<BoardDocumentsReadingDocument, BoardArtifactsReading>(status, body, BOARD_DOCUMENTS_READING_SHAPES, BoardArtifactsMapUtil.artifactsReadingOf);
  }

  public artifactVersionsOf(status: number, body: unknown): PipelineRecordReading<BoardArtifactVersionsReading> {
    const shapes = BOARD_DOCUMENT_VERSIONS_READING_SHAPES;
    return readingOf<BoardDocumentVersionsReadingDocument, BoardArtifactVersionsReading>(status, body, shapes, BoardArtifactsMapUtil.versionsReadingOf);
  }

  public artifactVersionOf(status: number, body: unknown): PipelineRecordReading<BoardArtifactVersionReading> {
    return readingOf<BoardDocumentVersionReadingDocument, BoardArtifactVersionReading>(status, body, BOARD_DOCUMENT_VERSION_READING_SHAPES, BoardArtifactsMapUtil.versionReadingOf);
  }
}
