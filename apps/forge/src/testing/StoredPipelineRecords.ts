/**
 * For specs that set a board's pipeline up by hand: a pipeline of the setup's draft shape stored as version 1 and the board settings, as
 * Apply stores it, a version file of any text at a number, the next version after an edit, and the board settings changed by hand.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname }                  from 'node:path';

import { BoardSettingsFileWriter }   from '../adapters/pipeline/BoardSettingsFileWriter.ts';
import { PipelineVersionFileWriter } from '../adapters/pipeline/PipelineVersionFileWriter.ts';
import {
  BOARD_SETTINGS_FORMAT_VERSION,
  type BoardSettingsRecord,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  type Pipeline,
  type PipelineVersionRecord
} from '../domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit }                                     from '../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { NO_IDENTIFIERS_ISSUED }                              from '../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionEditUtil }                         from '../domain/tracker-model/utils/PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionOfPipelineUtil }                   from '../domain/tracker-model/utils/PipelineDefinitionOfPipelineUtil.ts';
import { PipelineDefinitionUtil }                             from '../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { localStoreLayoutOf }                                 from '../services/tracker/LocalStoreLayout.ts';
import { pipelineVersionFilePathOf, storedPipelineRecordsOf } from '../services/tracker/PipelineRecordStore.ts';
import type { Workspace }                                     from '../services/tracker/Workspace.ts';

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
  const { definition, identifiersIssued } = PipelineDefinitionOfPipelineUtil.definitionOf(pipeline, firstSetupBase);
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
  writeStoredFile(localStoreLayoutOf(workspace).boardSettingsRecordPath, BoardSettingsFileWriter.contentsOf(PipelineDefinitionOfPipelineUtil.boardSettingsOf(pipeline)));
}

/** The next version after the applied one with `edit` made, as `pipeline update` would store it; for a change while a pass holds the board. */
export function writeNextPipelineVersion(workspace: Workspace, edit: DraftEdit): void {
  const { versionsReading } = storedPipelineRecordsOf(workspace);
  const applied = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1) : undefined;
  if (applied === undefined) throw new Error('No version is applied to edit.');
  const edited = PipelineDefinitionEditUtil.definitionAfterEdit(applied.definition, applied.identifiersIssued, edit);
  writePipelineVersion(workspace, {
    ...applied,
    versionNumber:     applied.versionNumber + 1,
    application:       'update-pipeline',
    identifiersIssued: edited.identifiersIssued,
    definition:        edited.definition,
  });
}

/** The board settings as stored, changed by hand as User edits the file; a board with none starts from an empty record. */
export function writeBoardSettingsChangedBy(workspace: Workspace, change: (boardSettings: BoardSettingsRecord) => BoardSettingsRecord): void {
  const reading = storedPipelineRecordsOf(workspace).boardSettingsReading;
  const stored: BoardSettingsRecord = reading.verdict === 'readable' ? reading.boardSettings : { formatVersion: BOARD_SETTINGS_FORMAT_VERSION };
  writeStoredFile(localStoreLayoutOf(workspace).boardSettingsRecordPath, BoardSettingsFileWriter.contentsOf(change(structuredClone(stored))));
}
