/**
 * An in-memory Board whose pipeline is applied as the store hands it: version 1 made from today's `Pipeline`, and that pipeline as every
 * reader still reads it, made back from the version. A spec of the `gate` verbs and the draft's moves needs both.
 */
import type { LogRecord }                       from '../domain/tracker-model/@types/LogRecord.ts';
import type { Pipeline, PipelineVersionRecord } from '../domain/tracker-model/@types/Pipeline.ts';
import type { StoredPipelineRecords }           from '../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { Ticket }                          from '../domain/tracker-model/@types/Ticket.ts';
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
  tickets?:         Ticket[];
  pipelineRecords?: StoredPipelineRecords;
}

export function boardWithAppliedVersions(versions: readonly PipelineVersionRecord[], contents: AppliedPipelineBoardContents = {}): AppliedPipelineBoard {
  const records: LogRecord[] = [];
  const pipelineRecords = contents.pipelineRecords ?? storedRecordsOfVersions(versions);
  const board = new Board({
    progress: {
      trackerId: 'example-tracker-id', project: 'Example Agency', startedAt: APPLIED_BOARD_STARTED_AT, view: { kind: 'auto' }, nextTaskId: 1, tasks: []
    },
    tickets:  contents.tickets ?? [],
    epics:    [],
    logger:   createLogger((record) => records.push(record)),
    pipeline: PipelineFromDefinitionUtil.appliedPipelineOf(versions.at(-1) ?? null, null),
    pipelineRecords,
  });
  return { board, records };
}

export function boardWithAppliedPipeline(pipeline: Readonly<Pipeline>): AppliedPipelineBoard {
  return boardWithAppliedVersions([pipelineVersionOf(pipeline)]);
}

/** Today's `Pipeline` as a board reads it once it is stored as a version: every default named. */
export function storedFormOf(pipeline: Readonly<Pipeline>): Pipeline | null {
  return PipelineFromDefinitionUtil.appliedPipelineOf(pipelineVersionOf(pipeline), null);
}
