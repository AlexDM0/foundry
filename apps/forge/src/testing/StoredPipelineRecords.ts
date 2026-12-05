/**
 * For specs that set a board's pipeline up by hand: a pipeline of the setup's draft shape stored as version 1 and the board settings, as
 * Apply stores it, a version file of any text at a number, the next version after an edit, and the board settings changed by hand.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname }                  from 'node:path';

import { BoardSettingsFileWriter }   from '../adapters/pipeline/BoardSettingsFileWriter.ts';
import { PipelineVersionFileWriter } from '../adapters/pipeline/PipelineVersionFileWriter.ts';
import {
  type AgentStep,
  BOARD_SETTINGS_FORMAT_VERSION,
  type BoardSettingsRecord,
  type Pipeline,
  type PipelineVersionRecord
} from '../domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit }                                                           from '../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { type AgentStepKey, DEFAULT_STEP_NAME_OF_STEP }                             from '../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionEditUtil }                                               from '../domain/tracker-model/utils/PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionOfPipelineUtil }                                         from '../domain/tracker-model/utils/PipelineDefinitionOfPipelineUtil.ts';
import { definitionProblemOf }                                                      from '../services/control/SettingControls.ts';
import { localStoreLayoutOf }                                                       from '../services/tracker/LocalStoreLayout.ts';
import { pipelineVersionFilePathOf, readPipelineVersions, storedPipelineRecordsOf } from '../services/tracker/PipelineRecordStore.ts';
import type { Workspace }                                                           from '../services/tracker/Workspace.ts';
import { firstVersionOf }                                                           from './PipelineRecordsOfPipeline.ts';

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
  return firstVersionOf(pipeline, versionNumber, EXAMPLE_APPLIED_AT);
}

/** The pipeline as Apply stores it: version 1, and its settings as the board settings. */
export function writeAppliedPipeline(workspace: Workspace, pipeline: Readonly<Pipeline>): void {
  writePipelineVersion(workspace, pipelineVersionOf(pipeline));
  writeStoredFile(localStoreLayoutOf(workspace).boardSettingsRecordPath, BoardSettingsFileWriter.contentsOf(PipelineDefinitionOfPipelineUtil.boardSettingsOf(pipeline)));
}

/** The name the applied version gives an agent step, which a change of the step's pair keeps; forge's default while none is applied. */
export function appliedAgentStepNameOf(workspace: Workspace, stepKey: AgentStepKey): string {
  const { versionsReading } = storedPipelineRecordsOf(workspace);
  const definition = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1)?.definition : undefined;
  if (definition === undefined) return DEFAULT_STEP_NAME_OF_STEP[stepKey];
  const { ticketPhase, buildPhase, reviewPhase } = definition;
  const stepOfKey: Readonly<Record<AgentStepKey, Readonly<AgentStep>>> = {
    spec: ticketPhase.spec, plan: ticketPhase.plan, ticket: ticketPhase.ticket, builder: buildPhase.builder, reviewer: reviewPhase.reviewer, 're-review': reviewPhase.reReview,
  };
  return stepOfKey[stepKey].name;
}

/**
 * The next version after the applied one with `edit` made and checked, as `pipeline update` would store it; for a change while a pass holds
 * the board.
 */
export function writeNextPipelineVersion(workspace: Workspace, edit: DraftEdit): void {
  const { versionsReading } = storedPipelineRecordsOf(workspace);
  const applied = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1) : undefined;
  if (applied === undefined) throw new Error('No version is applied to edit.');
  const edited = PipelineDefinitionEditUtil.definitionAfterEdit(applied.definition, applied.identifiersIssued, edit);
  const problem = edited.problem ?? definitionProblemOf(edited.definition);
  if (problem !== null) throw new Error(`pipeline update would refuse this version: ${JSON.stringify(problem)}`);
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

/**
 * A board whose tickets filed from now on start with a spec and a plan: the applied version again, the route switched, as one more version,
 * each document's approval as given.
 */
export function applySpecThenPlanRoute(workspace: Workspace, approvals: { spec?: boolean; plan?: boolean } = {}): void {
  const reading = readPipelineVersions(workspace);
  const applied = reading.verdict === 'readable' ? reading.versions.at(-1) : undefined;
  if (applied === undefined) throw new Error('No version is applied to switch the route of.');
  const { ticketPhase } = applied.definition;
  const switched = {
    ...ticketPhase,
    route:        'spec-then-plan' as const,
    specApproval: { ...ticketPhase.specApproval, enabled: approvals.spec ?? true },
    planApproval: { ...ticketPhase.planApproval, enabled: approvals.plan ?? true },
  };
  writePipelineVersion(workspace, { ...applied, versionNumber: applied.versionNumber + 1, definition: { ...applied.definition, ticketPhase: switched } });
}
