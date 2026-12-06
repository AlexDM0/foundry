/**
 * `GET /api/v1/forges/<trackerId>/pipeline/versions`, `.../<versionNumber>`, `.../draft`, `.../board-documents` and a board document's
 * versions and text: the pipeline's record read afresh from the forge on each ask, never held, mapped to the page's answers. A forge's
 * refusal reaches the page as its own sentence, Gaia's as its code and sentence, which the page shows alike.
 */
import { PipelineRecordIngestion, type PipelineRecordReading } from '../../../adapters/forge-api/PipelineRecordIngestion.ts';
import { BoardArtifactsDocumentMapUtil }                       from '../../../adapters/page-api/BoardArtifactsDocumentMapUtil.ts';
import { PipelineRecordDocumentMapUtil }                       from '../../../adapters/page-api/PipelineRecordDocumentMapUtil.ts';
import type { ForgePipelineRecordAnswer, HephaestusAccess }    from '../../../lib/forge-client/@types/ForgeClientAnswer.ts';
import type { BoardRefusal }                                   from '../../../shared/@types/board/BoardRefusal.ts';
import type { BoardRelayRefusal }                              from '../../../shared/@types/board/BoardRelayVerdict.ts';
import type { BoardRelayLog, PipelineRecordPart }              from '../@types/BoardRelayLogEntry.ts';
import { BoardRelayAnswers }                                   from '../BoardRelayAnswers.ts';
import { forgeAccessVerdictFor, type ForgeAccessSources }      from '../ForgeAccess.ts';

export type PipelineRecordRead =
  | { readonly verdict: 'read'; readonly answerDocument: unknown }
  | { readonly verdict: 'refused-by-forge'; readonly refusal: BoardRefusal }
  | { readonly verdict: 'refused-by-gaia'; readonly refusal: BoardRelayRefusal };

export interface PipelineRecordRoutes {
  readonly versionsAnswerFor:              (trackerId: string) => Promise<Response>;
  /** The version as the path names it; a segment that is no whole number from 1 is Gaia's `not-found`, never asked of the forge. */
  readonly versionAnswerFor:               (trackerId: string, versionSegment: string) => Promise<Response>;
  readonly draftAnswerFor:                 (trackerId: string) => Promise<Response>;
  readonly boardDocumentsAnswerFor:        (trackerId: string) => Promise<Response>;
  /** A board document by the segment its path names, which the forge judges: an unknown one is the forge's `not-found`. */
  readonly boardDocumentVersionsAnswerFor: (trackerId: string, boardDocument: string) => Promise<Response>;
  readonly boardDocumentVersionAnswerFor:  (trackerId: string, boardDocument: string, commit: string) => Promise<Response>;
}

const ANSWER_HEADERS = { 'content-type': 'application/json;charset=utf-8', ...BoardRelayAnswers.NO_STORE } as const;
const VERSION_NUMBER = /^[1-9][0-9]*$/;

interface PartRead<Reading> {
  readonly part:     PipelineRecordPart;
  readonly fetch:    (access: HephaestusAccess) => Promise<ForgePipelineRecordAnswer>;
  readonly ingest:   (status: number, body: unknown) => PipelineRecordReading<Reading>;
  readonly answerOf: (reading: Reading) => unknown;
}

function answerOf(read: PipelineRecordRead): Response {
  switch (read.verdict) {
    case 'refused-by-gaia':
      return BoardRelayAnswers.gaiaRefusalAnswerOf(read.refusal);
    case 'refused-by-forge':
      return BoardRelayAnswers.forgeRefusalAnswerOf(read.refusal);
    case 'read':
      return new Response(JSON.stringify(read.answerDocument), { headers: ANSWER_HEADERS });
  }
}

/** The six routes, each reading through the forge client; a document that does not ingest is logged with its keys and refused. */
export function createPipelineRecordRoutes(sources: ForgeAccessSources, log: BoardRelayLog): PipelineRecordRoutes {
  const ingestion = new PipelineRecordIngestion();

  async function readOf<Reading>(trackerId: string, partRead: PartRead<Reading>): Promise<PipelineRecordRead> {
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
      case 'not-found':
        return { verdict: 'refused-by-gaia', refusal: 'not-found' };
      case 'unreadable':
        log({
          kind: 'pipeline-record-unreadable', trackerId, part: partRead.part, invalidKeys: reading.invalidKeys
        });
        return { verdict: 'refused-by-gaia', refusal: 'forge-document-unreadable' };
    }
  }

  async function versionsAnswerFor(trackerId: string): Promise<Response> {
    return answerOf(await readOf(trackerId, {
      part:     'versions',
      fetch:    (access) => sources.forgeClient.pipelineVersionsOf(access),
      ingest:   (status, body) => ingestion.versionsOf(status, body),
      answerOf: PipelineRecordDocumentMapUtil.versionsAnswerOf,
    }));
  }

  async function versionAnswerFor(trackerId: string, versionSegment: string): Promise<Response> {
    if (!VERSION_NUMBER.test(versionSegment)) return BoardRelayAnswers.gaiaRefusalAnswerOf('not-found');
    const versionNumber = Number(versionSegment);
    return answerOf(await readOf(trackerId, {
      part:     'version',
      fetch:    (access) => sources.forgeClient.pipelineVersionOf(access, versionNumber),
      ingest:   (status, body) => ingestion.versionOf(status, body),
      answerOf: PipelineRecordDocumentMapUtil.versionAnswerOf,
    }));
  }

  async function draftAnswerFor(trackerId: string): Promise<Response> {
    return answerOf(await readOf(trackerId, {
      part:     'draft',
      fetch:    (access) => sources.forgeClient.pipelineDraftOf(access),
      ingest:   (status, body) => ingestion.draftOf(status, body),
      answerOf: PipelineRecordDocumentMapUtil.draftAnswerOf,
    }));
  }

  async function boardDocumentsAnswerFor(trackerId: string): Promise<Response> {
    return answerOf(await readOf(trackerId, {
      part:     'board-documents',
      fetch:    (access) => sources.forgeClient.boardDocumentsOf(access),
      ingest:   (status, body) => ingestion.artifactsOf(status, body),
      answerOf: BoardArtifactsDocumentMapUtil.artifactsAnswerOf,
    }));
  }

  async function boardDocumentVersionsAnswerFor(trackerId: string, boardDocument: string): Promise<Response> {
    return answerOf(await readOf(trackerId, {
      part:     'board-document-versions',
      fetch:    (access) => sources.forgeClient.boardDocumentVersionsOf(access, boardDocument),
      ingest:   (status, body) => ingestion.artifactVersionsOf(status, body),
      answerOf: BoardArtifactsDocumentMapUtil.versionsAnswerOf,
    }));
  }

  async function boardDocumentVersionAnswerFor(trackerId: string, boardDocument: string, commit: string): Promise<Response> {
    return answerOf(await readOf(trackerId, {
      part:     'board-document-version',
      fetch:    (access) => sources.forgeClient.boardDocumentVersionOf(access, boardDocument, commit),
      ingest:   (status, body) => ingestion.artifactVersionOf(status, body),
      answerOf: BoardArtifactsDocumentMapUtil.versionAnswerOf,
    }));
  }

  return {
    versionsAnswerFor, versionAnswerFor, draftAnswerFor, boardDocumentsAnswerFor, boardDocumentVersionsAnswerFor, boardDocumentVersionAnswerFor
  };
}
