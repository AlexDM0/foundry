/**
 * An in-memory Board whose pipeline is applied as the store hands it: its versions, or version 1 as Apply stores a pipeline of the setup's
 * draft shape, for the specs of the `gate` verbs and the draft's moves.
 */
import type { Job }                             from '../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                       from '../domain/tracker-model/@types/LogRecord.ts';
import type { Pipeline, PipelineVersionRecord } from '../domain/tracker-model/@types/Pipeline.ts';
import type { StoredPipelineRecords }           from '../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { Ticket }                          from '../domain/tracker-model/@types/Ticket.ts';
import type { TicketRecordReading }             from '../domain/tracker-model/@types/TicketRecord.ts';
import type { TrackerProgress }                 from '../domain/tracker-model/@types/TrackerProgress.ts';
import { Board }                                from '../domain/tracker-model/Board.ts';
import { noStoredPipelineRecords }              from '../domain/tracker-model/BoardRecords.ts';
import { createLogger }                         from '../domain/tracker-model/Logger.ts';
import { PipelineFromDefinitionUtil }           from '../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import { pipelineVersionOf }                    from './StoredPipelineRecords.ts';
import type { TicketDocumentsFixture }          from './TicketDocumentFixtures.ts';

const APPLIED_BOARD_STARTED_AT = '2026-11-20T09:00:00+01:00';

export interface AppliedPipelineBoard {
  board:    Board;
  records:  LogRecord[];
  progress: TrackerProgress;
}

/** The versions as the store reads them, the applied one last; none applied reads as no pipeline. */
export function storedRecordsOfVersions(versions: readonly PipelineVersionRecord[]): StoredPipelineRecords {
  return versions.length === 0 ? noStoredPipelineRecords() : { ...noStoredPipelineRecords(), versionsReading: { verdict: 'readable', versions } };
}

export interface AppliedPipelineBoardContents {
  tickets?:              Ticket[];
  pipelineRecords?:      StoredPipelineRecords;
  ticketRecordReadings?: ReadonlyMap<string, TicketRecordReading>;
  jobs?:                 Job[];
  storedLogRecords?:     LogRecord[];
  /** Tickets whose documents are opened, each with its session, its record and the texts the Board holds. */
  ticketDocuments?:      readonly TicketDocumentsFixture[];
}

export function boardWithAppliedVersions(versions: readonly PipelineVersionRecord[], contents: AppliedPipelineBoardContents = {}): AppliedPipelineBoard {
  const records: LogRecord[] = [];
  const pipelineRecords = contents.pipelineRecords ?? storedRecordsOfVersions(versions);
  const progress: TrackerProgress = {
    trackerId:  'example-tracker-id',
    project:    'Example Agency',
    startedAt:  APPLIED_BOARD_STARTED_AT,
    view:       { kind: 'auto' },
    nextTaskId: 1,
    tasks:      [],
    ...(contents.jobs === undefined ? {} : { jobs: contents.jobs }),
  };
  const board = new Board({
    progress,
    tickets:              contents.tickets ?? [],
    epics:                [],
    logger:               createLogger((record) => records.push(record)),
    pipelineRecords,
    ticketRecordReadings: new Map([
      ...(contents.ticketDocuments ?? []).map((fixture) => [fixture.sessionRecord.ticketNumber, fixture.ticketRecordReading] as const),
      ...(contents.ticketRecordReadings ?? new Map<string, TicketRecordReading>()),
    ]),
    artifactSessionRecords: (contents.ticketDocuments ?? []).map((fixture) => fixture.sessionRecord),
    ...(contents.storedLogRecords === undefined ? {} : { storedLogRecords: contents.storedLogRecords }),
  });
  board.holdDocumentTexts((contents.ticketDocuments ?? []).flatMap((fixture) => fixture.texts));
  return { board, records, progress };
}

export function boardWithAppliedPipeline(pipeline: Readonly<Pipeline>): AppliedPipelineBoard {
  return boardWithAppliedVersions([pipelineVersionOf(pipeline)]);
}

/** A pipeline of the setup's draft shape as a board reads it once Apply stored it as a version: every default named. */
export function storedFormOf(pipeline: Readonly<Pipeline>): Pipeline {
  return PipelineFromDefinitionUtil.pipelineOf(pipelineVersionOf(pipeline).definition, null);
}
