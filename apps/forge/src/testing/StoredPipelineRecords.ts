/**
 * For specs that set a board's pipeline up by hand: today's `Pipeline` stored as version 1 and the board settings, as the hold stores a
 * changed pipeline, and a version file of any text at a number.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname }                  from 'node:path';

import { BoardSettingsFileWriter }                                                       from '../adapters/pipeline/BoardSettingsFileWriter.ts';
import { PipelineVersionFileWriter }                                                     from '../adapters/pipeline/PipelineVersionFileWriter.ts';
import { PipelineRecordsOfPipelineUtil }                                                 from '../adapters/pipeline/utils/PipelineRecordsOfPipelineUtil.ts';
import { PIPELINE_DEFINITION_FORMAT_VERSION, type Pipeline, type PipelineVersionRecord } from '../domain/tracker-model/@types/Pipeline.ts';
import { NO_IDENTIFIERS_ISSUED }                                                         from '../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionUtil }                                                        from '../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { localStoreLayoutOf }                                                            from '../services/tracker/LocalStoreLayout.ts';
import { pipelineVersionFilePathOf }                                                     from '../services/tracker/PipelineRecordStore.ts';
import type { Workspace }                                                                from '../services/tracker/Workspace.ts';

const EXAMPLE_APPLIED_AT = '2026-11-20T09:00:00+01:00';

export function writeStoredFile(filePath: string, text: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, text);
}

export function writePipelineVersionText(workspace: Workspace, versionNumber: number, text: string): void {
  writeStoredFile(pipelineVersionFilePathOf(workspace, versionNumber), text);
}

export function writePipelineVersion(workspace: Workspace, version: Readonly<PipelineVersionRecord>): void {
  writePipelineVersionText(workspace, version.versionNumber, PipelineVersionFileWriter.contentsOf(version));
}

/** The version a first Apply of `pipeline` would store, numbered as asked. */
export function pipelineVersionOf(pipeline: Readonly<Pipeline>, versionNumber = 1): PipelineVersionRecord {
  const firstSetupBase = { definition: PipelineDefinitionUtil.defaultDefinitionOf(), identifiersIssued: { ...NO_IDENTIFIERS_ISSUED } };
  const { definition, identifiersIssued } = PipelineRecordsOfPipelineUtil.definitionOf(pipeline, firstSetupBase);
  return {
    formatVersion:  PIPELINE_DEFINITION_FORMAT_VERSION,
    versionNumber,
    appliedAt:      EXAMPLE_APPLIED_AT,
    appliedBy:      'USER',
    application:    'apply-pipeline',
    appliedThrough: 'command-line',
    identifiersIssued,
    definition,
  };
}

/** What a spec once wrote as `pipeline.json`: the pipeline as version 1, and its settings as the board settings. */
export function writeAppliedPipeline(workspace: Workspace, pipeline: Readonly<Pipeline>): void {
  writePipelineVersion(workspace, pipelineVersionOf(pipeline));
  writeStoredFile(localStoreLayoutOf(workspace).boardSettingsRecordPath, BoardSettingsFileWriter.contentsOf(PipelineRecordsOfPipelineUtil.boardSettingsOf(pipeline)));
}
