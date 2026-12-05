/**
 * For specs that describe a board's pipeline in the shape a setup's draft keeps: the records the store would hand a board on which Apply
 * stored it, that pipeline as version 1 and its settings as the board settings.
 */
import {
  type AppliedPipeline,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  type Pipeline,
  type PipelineVersionRecord
} from '../domain/tracker-model/@types/Pipeline.ts';
import type { StoredPipelineRecords }       from '../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { Board }                       from '../domain/tracker-model/Board.ts';
import { noStoredPipelineRecords }          from '../domain/tracker-model/BoardRecords.ts';
import { NO_IDENTIFIERS_ISSUED }            from '../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionOfPipelineUtil } from '../domain/tracker-model/utils/PipelineDefinitionOfPipelineUtil.ts';
import { PipelineDefinitionUtil }           from '../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }       from '../domain/tracker-model/utils/PipelineFromDefinitionUtil.ts';

/** The version a first Apply of `pipeline` stores, numbered and timed as asked. */
export function firstVersionOf(pipeline: Readonly<Pipeline>, versionNumber = 1, appliedAt = ''): PipelineVersionRecord {
  const firstSetupBase = { definition: PipelineDefinitionUtil.defaultDefinitionOf(), identifiersIssued: { ...NO_IDENTIFIERS_ISSUED } };
  const { definition, identifiersIssued } = PipelineDefinitionOfPipelineUtil.definitionOf(pipeline, firstSetupBase);
  return {
    formatVersion:        PIPELINE_DEFINITION_FORMAT_VERSION,
    versionNumber,
    appliedAt,
    appliedBy:            'USER',
    application:          'apply-pipeline',
    appliedThrough:       'command-line',
    identifiersIssued,
    definition,
    boardDocumentsCommit: null,
  };
}

/** `null` is no version applied. */
export function pipelineRecordsOf(pipeline: Readonly<Pipeline> | null): StoredPipelineRecords {
  if (pipeline === null) return noStoredPipelineRecords();
  return {
    versionsReading:      { verdict: 'readable', versions: [firstVersionOf(pipeline)] },
    draftReading:         { verdict: 'absent' },
    boardSettingsReading: { verdict: 'readable', boardSettings: PipelineDefinitionOfPipelineUtil.boardSettingsOf(pipeline) },
  };
}

/** The pipeline a board runs once Apply stored `pipeline`: its first version's definition with its settings. */
export function appliedPipelineOf(pipeline: Readonly<Pipeline>): AppliedPipeline {
  return { definition: firstVersionOf(pipeline).definition, boardSettings: PipelineDefinitionOfPipelineUtil.boardSettingsOf(pipeline) };
}

/** The pipeline a board runs, in the shape a setup's draft keeps, as a spec compares it with one; `null` while none is applied. */
export function appliedPipelineShapeOf(board: Pick<Board, 'appliedPipeline'>): Pipeline | null {
  return PipelineFromDefinitionUtil.setupShapeOf(board.appliedPipeline());
}

/** Whether a hold applies a version or writes the board settings. */
export function pipelineRecordsChanged(board: Pick<Board, 'pipelineRecordWrites'>): boolean {
  const writes = board.pipelineRecordWrites();
  return writes.appliedVersion !== null || writes.boardSettings !== null;
}

/** `pipeline` as a board reads it back once Apply stored it: every default named, the keys no version holds left out. */
export function storedShapeOf(pipeline: Readonly<Pipeline>): Pipeline {
  return PipelineFromDefinitionUtil.pipelineOf(firstVersionOf(pipeline).definition, PipelineDefinitionOfPipelineUtil.boardSettingsOf(pipeline));
}
