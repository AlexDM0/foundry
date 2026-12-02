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
import { Board }                                from '../domain/tracker-model/Board.ts';
import { noStoredPipelineRecords }              from '../domain/tracker-model/BoardRecords.ts';
import { createLogger }                         from '../domain/tracker-model/Logger.ts';
import { PipelineFromDefinitionUtil }           from '../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';
import { pipelineVersionOf }                    from './StoredPipelineRecords.ts';

const APPLIED_BOARD_STARTED_AT = '2026-11-20T09:00:00+01:00';

export interface AppliedPipelineBoard {
  board:   Board;
  records: LogRecord[];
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
}

export function boardWithAppliedVersions(versions: readonly PipelineVersionRecord[], contents: AppliedPipelineBoardContents = {}): AppliedPipelineBoard {
  const records: LogRecord[] = [];
  const pipelineRecords = contents.pipelineRecords ?? storedRecordsOfVersions(versions);
  const board = new Board({
    progress: {
      trackerId:  'example-tracker-id',
      project:    'Example Agency',
      startedAt:  APPLIED_BOARD_STARTED_AT,
      view:       { kind: 'auto' },
      nextTaskId: 1,
      tasks:      [],
      ...(contents.jobs === undefined ? {} : { jobs: contents.jobs }),
    },
    tickets: contents.tickets ?? [],
    epics:   [],
    logger:  createLogger((record) => records.push(record)),
    pipelineRecords,
    ...(contents.ticketRecordReadings === undefined ? {} : { ticketRecordReadings: contents.ticketRecordReadings }),
    ...(contents.storedLogRecords === undefined ? {} : { storedLogRecords: contents.storedLogRecords }),
  });
  return { board, records };
}

export function boardWithAppliedPipeline(pipeline: Readonly<Pipeline>): AppliedPipelineBoard {
  return boardWithAppliedVersions([pipelineVersionOf(pipeline)]);
}

/** A pipeline of the setup's draft shape as a board reads it once Apply stored it as a version: every default named. */
export function storedFormOf(pipeline: Readonly<Pipeline>): Pipeline {
  return PipelineFromDefinitionUtil.pipelineOf(pipelineVersionOf(pipeline).definition, null);
}
