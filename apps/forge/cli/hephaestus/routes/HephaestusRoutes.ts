/**
 * The routes Hephaestus's API serves: the state, summary, monitor snapshot, presence and crash logs read fresh each request, the commands
 * with each refusal's sentence, a job's transcript and files, a gate profile's output, the pipeline's versions and draft, a ticket's
 * artifacts with the installed storages, and the pictures User uploads and a transcript names. Hephaestus serves no page.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join }                     from 'node:path';

import type { HephaestusLog }        from '../../../src/adapters/@types/HephaestusLogRecord.ts';
import { PipelineRecordMappingUtil } from '../../../src/adapters/board-document/utils/PipelineRecordMappingUtil.ts';
import { RefusalDocumentUtil }       from '../../../src/adapters/utils/RefusalDocumentUtil.ts';
import type { LogRecord }            from '../../../src/domain/tracker-model/@types/LogRecord.ts';
import type { BoardRefusalDetail }   from '../../../src/domain/tracker-model/BoardRefusal.ts';
import { BoardDocumentAssembly }     from '../../../src/services/hephaestus/BoardDocumentAssembly.ts';
import { BoardStateAssembly }        from '../../../src/services/hephaestus/BoardState.ts';
import type { EventBroker }          from '../../../src/services/hephaestus/EventBroker.ts';
import { GateProfiling }             from '../../../src/services/hephaestus/GateProfiling.ts';
import { hephaestusFilesIn }         from '../../../src/services/hephaestus/HephaestusFiles.ts';
import {
  HephaestusServer,
  type AnswerKind,
  type PipelineRecordRequest,
  type HephaestusRoutes,
  type RouteAnswer,
  type ServerRefusal,
  type TicketArtifactFileAnswer,
  type TranscriptFollower
} from '../../../src/services/hephaestus/HephaestusServer.ts';
import { InstructionFiles }                                                    from '../../../src/services/hephaestus/InstructionFiles.ts';
import { JobTranscript }                                                       from '../../../src/services/hephaestus/JobTranscript.ts';
import { MonitorSnapshotAssembly, type MonitorHephaestusFacts }                from '../../../src/services/hephaestus/MonitorSnapshotAssembly.ts';
import type { MonitorStream }                                                  from '../../../src/services/hephaestus/MonitorStream.ts';
import { TicketArtifactsAssembly }                                             from '../../../src/services/hephaestus/TicketArtifactsAssembly.ts';
import { TicketDocumentsAssembly, type ConstitutionNumbers }                   from '../../../src/services/hephaestus/TicketDocumentsAssembly.ts';
import type { UnreadableBoardFiles }                                           from '../../../src/services/hephaestus/UnreadableBoardFiles.ts';
import type { StoreReadFace }                                                  from '../../../src/services/store/BoardStore.ts';
import { readingBoardOfContents }                                              from '../../../src/services/tracker/BoardOfContents.ts';
import { readingBoardWithTicketsOf }                                           from '../../../src/services/tracker/DocumentTextReads.ts';
import { PictureStore, type PictureStoring }                                   from '../../../src/services/tracker/PictureStore.ts';
import type { EffectReadingSource }                                            from '../../../src/shared/@types/EffectReading.ts';
import { OperationRefusal, type OperationRefusalDetail }                       from '../../../src/shared/OperationRefusal.ts';
import { ACCEPTED_PICTURE_MEDIA_TYPES, PICTURE_SIZE_LIMIT_BYTES }              from '../../../src/shared/constants/HephaestusLimits.ts';
import { JOB_ID_PATTERN }                                                      from '../../constants/RecordIdPatterns.ts';
import { readBoardState, type BoardStateSource }                               from './BoardStateReader.ts';
import { MALFORMED_BODY_TEXT, answerControlCommand, type CommandRouteRequest } from './CommandRoute.ts';
import { PresenceReader }                                                      from './PresenceReader.ts';

export interface HephaestusRouteRequest extends Omit<BoardStateSource, 'boardReads'>, Omit<CommandRouteRequest, 'context'> {
  token:                () => string | null;
  started:              () => boolean;
  broker:               () => EventBroker | null;
  monitorStream:        () => MonitorStream | null;
  /** `null` until Hephaestus took its generation. */
  monitorFacts:         () => MonitorHephaestusFacts | null;
  /** Hephaestus's log, for what a route skips while it reads. */
  log:                  HephaestusLog;
  /** The board header's warnings, for a board-wide file a route finds unreadable. */
  unreadableBoardFiles: UnreadableBoardFiles;
}

const SERVER_REFUSAL_TEXT: Readonly<Record<ServerRefusal, string>> = {
  'unauthorized':   'This needs Hephaestus\'s token. Hephaestus may have restarted, and a restart makes a new token.',
  'forbidden':      'Hephaestus answers only programs on this machine that name it by 127.0.0.1 or localhost.',
  'read-failed':    'Hephaestus could not read the board\'s files: one of them is missing or cannot be read.',
  'malformed-body': MALFORMED_BODY_TEXT,
  'body-too-large': 'The command body is larger than Hephaestus reads, so nothing was done.',
};

const WHOLE_VERSION_NUMBER = /^[1-9]\d*$/;

/** No cursor, or empty text, starts at the first line; any text but a whole line number is no cursor. */
function profileOutputCursorOf(after: string | null): number | null {
  if (after === null || after === '') return 0;
  return /^\d+$/.test(after) ? Number(after) : null;
}

/** A run the board's gate profiles hold now; unreadable gate profiles hold none. */
function boardHoldsProfileRun(boardReads: StoreReadFace, profileRunId: string): boolean {
  const reading = boardReads.readGateProfiles();
  return reading.verdict === 'readable' && reading.profiles.runs.some((run) => run.profileRunId === profileRunId);
}

/** An unreadable log names no sender, so every client line of the job reads as Hephaestus's. */
function logRecordsOf(boardReads: StoreReadFace): readonly LogRecord[] {
  const reading = boardReads.readLogRecords();
  return reading.verdict === 'readable' ? reading.records : [];
}

function pictureRefusalOf(answerKind: AnswerKind, detail: OperationRefusalDetail): RouteAnswer {
  const { code, fields, sentence } = RefusalDocumentUtil.refusalDocumentOf(new OperationRefusal('refused', detail));
  return HephaestusServer.routeAnswerOf(answerKind, { refusal: code, fields, text: sentence });
}

/** `POST /api/pictures`: the picture stored owner-only by its hash, or its refusal as its code, its fields and the command line's sentence. */
function pictureUploadAnswerOf(storing: PictureStoring): RouteAnswer {
  if (storing.verdict === 'too-large') {
    return pictureRefusalOf('body-too-large', { kind: 'picture-too-large', bytes: storing.bytes, sizeLimitBytes: PICTURE_SIZE_LIMIT_BYTES });
  }
  if (storing.verdict === 'type-unsupported') {
    return pictureRefusalOf('type-unsupported', { kind: 'picture-type-unsupported', mediaTypes: ACCEPTED_PICTURE_MEDIA_TYPES });
  }
  return HephaestusServer.routeAnswerOf('answered', { pictureId: storing.pictureId, bytes: storing.bytes, mediaType: storing.mediaType });
}

/** What a ticket's documents are read from beside the board: the effect readings and the constitution numbers counted so far. */
interface TicketDocumentsReads {
  effectReadings:      () => EffectReadingSource | null;
  constitutionNumbers: ConstitutionNumbers;
}

/**
 * `GET /api/tickets/<ticket>/documents`: the document, or 404 worded for a reference that names no ticket, a ticket with no documents, or
 * one whose session record cannot be read, which is named as unreadable, never as absent. The ticket's record and texts are read fresh.
 */
async function ticketDocumentsAnswerOf(boardReads: StoreReadFace, reads: TicketDocumentsReads, ticketReference: string): Promise<RouteAnswer> {
  const contents = boardReads.requireBoard();
  const ticket   = readingBoardOfContents(contents).ticketByReference(ticketReference);
  try {
    if (ticket === undefined) throw new OperationRefusal('refused', { kind: 'no-readable-ticket', reference: ticketReference });
    const ticketId = ticket.frontmatter.id;
    const unreadableRecord = contents.artifactSessionListing.unreadable.find((unreadable) => unreadable.key === ticketId);
    if (unreadableRecord !== undefined) {
      throw new OperationRefusal('refused', { kind: 'unreadable-file-in-the-way', filePath: unreadableRecord.location, record: 'artifact-session' });
    }
    const board = await readingBoardWithTicketsOf(contents, boardReads.ticketArtifacts(), [ticketId]);
    const document = TicketDocumentsAssembly.ticketDocumentsOf({
      ticket,
      documents:               board.editedDocumentsOf(ticketId),
      logRecords:              board.logRecordsSoFar(),
      pipeline:                board.pipelineOfTicket(ticketId),
      trackedConstitutionPath: InstructionFiles.trackedConstitutionPathOf(board),
      jobs:                    board.jobs(),
      effectReadings:          reads.effectReadings()?.readingsOf(ticketId) ?? [],
      constitutionNumbers:     reads.constitutionNumbers,
    });
    return HephaestusServer.routeAnswerOf('answered', document);
  } catch (thrown) {
    if (!(thrown instanceof OperationRefusal)) throw thrown;
    const { code, fields, sentence } = RefusalDocumentUtil.refusalDocumentOf(thrown);
    return HephaestusServer.routeAnswerOf('not-found', { refusal: code, fields, text: sentence });
  }
}

function noTicketAnswerOf(ticketReference: string): RouteAnswer {
  const { code, fields, sentence } = RefusalDocumentUtil.refusalDocumentOf(new OperationRefusal('refused', { kind: 'no-readable-ticket', reference: ticketReference }));
  return HephaestusServer.routeAnswerOf('not-found', { refusal: code, fields, text: sentence });
}

/** `GET /api/tickets/<ticket>/artifacts`: the document, a held ticket's included, or 404 worded for a reference that names no ticket. */
async function ticketArtifactsAnswerOf(boardReads: StoreReadFace, ticketReference: string): Promise<RouteAnswer> {
  const document = await TicketArtifactsAssembly.ticketArtifactsOf(boardReads, ticketReference);
  return document === null ? noTicketAnswerOf(ticketReference) : HephaestusServer.routeAnswerOf('answered', document);
}

/**
 * `GET /api/tickets/<ticket>/artifacts/<name>`: the bytes, or 404 with the verdict that keeps them back: not delivered, withdrawn without a
 * version asked, damaged, unreachable or a record that cannot be used. The ticket's list says the same of every file.
 */
async function ticketArtifactFileAnswerOf(boardReads: StoreReadFace, ticketReference: string, fileName: string, version: string | null): Promise<TicketArtifactFileAnswer> {
  const reading = await TicketArtifactsAssembly.ticketArtifactFileOf(boardReads, ticketReference, fileName, version);
  if (reading.verdict === 'read') return { verdict: 'read', content: reading.content };
  if (reading.verdict === 'no-ticket') return { verdict: 'refused', answer: noTicketAnswerOf(ticketReference) };
  if (reading.verdict === 'not-a-version') return { verdict: 'refused', answer: HephaestusServer.routeAnswerOf('not-found', { refusal: 'not-found' }) };
  return { verdict: 'refused', answer: HephaestusServer.routeAnswerOf('not-found', { refusal: 'artifact-not-served', verdict: reading.verdict }) };
}

function boardRefusalAnswerOf(boardRefusal: BoardRefusalDetail): RouteAnswer {
  const { code, fields, sentence } = RefusalDocumentUtil.refusalDocumentOf(new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal }));
  return HephaestusServer.routeAnswerOf('not-found', { refusal: code, fields, text: sentence });
}

/**
 * One applied version by the number its path names, or the verdict on versions forge cannot read, as the sibling routes answer it; 404
 * worded for a number no readable list holds.
 */
function pipelineVersionAnswerOf(boardReads: StoreReadFace, versionNumberText: string): RouteAnswer {
  if (!WHOLE_VERSION_NUMBER.test(versionNumberText)) return HephaestusServer.routeAnswerOf('not-found', { refusal: 'not-found' });
  const versionNumber = Number(versionNumberText);
  const reading = boardReads.readPipelineVersion(versionNumber);
  if (reading.verdict !== 'absent') return HephaestusServer.routeAnswerOf('answered', PipelineRecordMappingUtil.versionReadingOf(reading));
  const versions = boardReads.readPipelineVersions();
  if (versions.verdict === 'older' || versions.verdict === 'malformed') {
    return HephaestusServer.routeAnswerOf('answered', PipelineRecordMappingUtil.versionReadingOf(versions));
  }
  const versionNumbers = versions.verdict === 'readable' ? versions.versions.map((version) => version.versionNumber) : [];
  return boardRefusalAnswerOf({ reason: 'unknown-pipeline-version', versionNumber, versionNumbers });
}

/** The pipeline's versions, one version, or the one draft with whether it differs from its base, read fresh for the request. */
function pipelineRecordAnswerOf(boardReads: StoreReadFace, request: PipelineRecordRequest): RouteAnswer {
  switch (request.kind) {
    case 'versions':
      return HephaestusServer.routeAnswerOf('answered', PipelineRecordMappingUtil.versionsOf(boardReads.readPipelineVersions()));
    case 'version':
      return pipelineVersionAnswerOf(boardReads, request.versionNumber);
    case 'draft': {
      const board = readingBoardOfContents(boardReads.requireBoard());
      return HephaestusServer.routeAnswerOf('answered', PipelineRecordMappingUtil.draftReadingOf(boardReads.readPipelineDraft(), (draft) => board.pipelineDraftDiffers(draft)));
    }
  }
}

export function hephaestusRoutesOf(request: HephaestusRouteRequest): HephaestusRoutes {
  const { context, workspace } = request;
  const boardReads = request.boardStore.reads;
  const boardStateSource: BoardStateSource = { ...request, boardReads };
  const presenceSource = {
    ports: context.platformPorts, workspace, boardReads, files: hephaestusFilesIn(workspace.trackerDirectory), unreadableBoardFiles: request.unreadableBoardFiles
  };
  const ticketDocumentsReads: TicketDocumentsReads = {
    effectReadings:      () => request.effectReadings?.() ?? null,
    constitutionNumbers: TicketDocumentsAssembly.constitutionNumbersIn(workspace.rootDirectory),
  };
  const jobFolderOf = (jobId: string): string | null => {
    if (!JOB_ID_PATTERN.test(jobId)) return null;
    const jobFolder = request.boardChildren.jobFolderOf(jobId);
    return existsSync(jobFolder) ? jobFolder : null;
  };
  return {
    token:              request.token,
    started:            request.started,
    command:            (body) => answerControlCommand(body, { ...request, context }),
    ticketDocuments:    (ticketReference) => ticketDocumentsAnswerOf(boardReads, ticketDocumentsReads, ticketReference),
    pipelineRecord:     (pipelineRecordRequest) => pipelineRecordAnswerOf(boardReads, pipelineRecordRequest),
    ticketArtifacts:    (ticketReference) => ticketArtifactsAnswerOf(boardReads, ticketReference),
    ticketArtifactFile: (ticketReference, fileName, version) => ticketArtifactFileAnswerOf(boardReads, ticketReference, fileName, version),
    artifactStorages:   async () => HephaestusServer.routeAnswerOf('answered', await TicketArtifactsAssembly.artifactStoragesOf(boardReads)),
    onNudge:            request.wake,
    state:              () => readBoardState(boardStateSource).state,
    board:              () => BoardDocumentAssembly.boardDocumentOf({ ...readBoardState(boardStateSource), now: context.now() }),
    summary:            () => {
      const { state, project, readyTicketIds } = readBoardState(boardStateSource);
      return BoardStateAssembly.summaryOf(state, project, readyTicketIds);
    },
    monitor: (): RouteAnswer => {
      const hephaestus = request.monitorFacts();
      if (hephaestus === null) return HephaestusServer.routeAnswerOf('starting', { refusal: 'starting' });
      return HephaestusServer.routeAnswerOf('answered', MonitorSnapshotAssembly.monitorSnapshotOf({ ...readBoardState(boardStateSource), hephaestus, now: context.now() }));
    },
    presence:      () => PresenceReader.presenceAnswerOf(presenceSource, request.monitorFacts()?.generation ?? null),
    crashLog:      (writtenNumber) => PresenceReader.crashLogAnswerOf(presenceSource.files, writtenNumber),
    monitorStream: request.monitorStream,
    refusalTextOf: (refusal) => SERVER_REFUSAL_TEXT[refusal],
    events:        request.broker,
    transcriptOf:  (jobId, after): TranscriptFollower | null => {
      const jobFolder = jobFolderOf(jobId);
      const startCursor = JobTranscript.cursorOf(after);
      if (jobFolder === null || startCursor === null) return null;
      let cursor = startCursor;
      return () => {
        const read = JobTranscript.entriesAfter(jobFolder, request.boardChildren.newestInstanceIn(jobFolder) ?? 0, cursor, {
          eventsAfter:   request.boardChildren.eventsAfter,
          eventsOf:      (line) => context.agentAdapter.eventsOf(line),
          sentLineOf:    (line) => context.agentAdapter.sentLineOf(line),
          senderFactsOf: () => JobTranscript.senderFactsOf(logRecordsOf(boardReads), workspace.trackerDirectory, jobId),
        });
        ({ cursor } = read);
        return read.entries;
      };
    },
    profileOutputOf: (profileRunId, after) => {
      const afterLineNumber = profileOutputCursorOf(after);
      if (afterLineNumber === null || !boardHoldsProfileRun(boardReads, profileRunId)) return null;
      return GateProfiling.outputFollowerOf(workspace.trackerDirectory, profileRunId, afterLineNumber, request.log);
    },
    jobFileText: (jobId, fileName) => {
      const jobFolder = jobFolderOf(jobId);
      if (jobFolder === null) return null;
      try {
        return readFileSync(join(jobFolder, fileName), 'utf8');
      } catch {
        return null;
      }
    },
    storePicture: (upload) => pictureUploadAnswerOf(upload.verdict === 'over-limit'
      ? { verdict: 'too-large', bytes: upload.bytes }
      : PictureStore.storePicture(context.platformPorts.ownerOnlyFiles, workspace.trackerDirectory, upload.bytes)),
    picture: (pictureId) => PictureStore.storedPictureOf(workspace.trackerDirectory, pictureId),
  };
}
