/**
 * Where a refused edit of the pipeline's draft, or a refused "Update pipeline", falls, as the contract serves it beside the refusal: the row
 * named by its id or step key, and the field under it. A definition problem names its field by path, so a gate's, a prepare step's or a
 * hook's index is read against the definition that was judged.
 */
import type { PipelineDraftRefusalPlaceDocument, RowReferenceDocument } from 'forge-contracts/PipelineRecordDocuments';

import type {
  GateId,
  HookId,
  PipelineDefinition,
  PrepareStepId,
  StepKey
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineProblem }    from '../../../domain/tracker-model/@types/PipelineProblem.ts';
import type { BoardRefusalDetail } from '../../../domain/tracker-model/BoardRefusal.ts';
import { HOOK_POINT_NAMES }        from '../../../domain/tracker-model/constants/HookPointVocabulary.ts';

/** The definition the problem's path indexes into, the edited draft or the stored draft an Update judged; `null` when it cannot be read. */
export type EditedDefinitionOf = () => Readonly<PipelineDefinition> | null;

const STEP_KEY_OF_PHASE_FIELD: Readonly<Record<string, StepKey>> = Object.freeze({
  'ticketPhase.spec':           'spec',
  'ticketPhase.specApproval':   'approve-the-spec',
  'ticketPhase.plan':           'plan',
  'ticketPhase.planApproval':   'approve-the-plan-and-test-criteria',
  'ticketPhase.ticket':         'ticket',
  'ticketPhase.ticketApproval': 'approve-the-ticket',
  'buildPhase.builder':         'builder',
  'buildPhase.buildGates':      'build-gates',
  'reviewPhase.reviewGates':    'review-gates',
  'reviewPhase.reviewer':       'reviewer',
  'reviewPhase.reReview':       're-review',
  'mergePhase.codeApproval':    'approve-the-code',
  'mergePhase.airlockMerge':    'airlock-merge',
});

const PHASE_OF_SWITCH_FIELD: Readonly<Record<string, RowReferenceDocument>> = Object.freeze({
  'ticketPhase.route':       { kind: 'phase', phase: 'ticket' },
  'reviewPhase.enabled':     { kind: 'phase', phase: 'review' },
  'mergePhase.codeApprover': { kind: 'phase', phase: 'merge' },
});

const LISTED_ROW_PATH = /^definition\.(gates|prepareSteps)\[(\d+)\](?:\.(\w+))?/u;

/** A hook by its hook point and index, and its field, or one entry of a list field by its index, as `context[1]`. */
const HOOK_PATH = /^definition\.hookPoints\.([\w-]+)\[(\d+)\](?:\.(\w+(?:\[\d+\])?))?/u;

/** A step's field, or one of its Delivers entries by its index, as `delivers[2]`. */
const PHASE_FIELD_PATH = /^definition\.(\w+\.\w+)(?:\.(\w+(?:\[\d+\])?))?/u;

/** "Stored in" is the board's and no row's, so its place names the field alone. */
const STORAGE_FIELD_PATH = /^definition\.ticketArtifactStorage\b/u;

const STORAGE_PLACE: PipelineDraftRefusalPlaceDocument = Object.freeze({ row: null, field: 'ticketArtifactStorage' });

function isGateId(identifier: string): identifier is GateId {
  return /^gate-\d+$/u.test(identifier);
}

function isHookId(identifier: string): identifier is HookId {
  return /^hook-\d+$/u.test(identifier);
}

function isPrepareStepId(identifier: string): identifier is PrepareStepId {
  return /^prepare-\d+$/u.test(identifier);
}

const NO_PLACE: PipelineDraftRefusalPlaceDocument = Object.freeze({ row: null, field: null });

function listedRowPlaceOf(match: RegExpExecArray, editedDefinitionOf: EditedDefinitionOf): PipelineDraftRefusalPlaceDocument {
  const [, list, indexText, field] = match;
  const definition = editedDefinitionOf();
  const index = Number(indexText);
  const row: RowReferenceDocument | null = list === 'gates'
    ? (definition?.gates[index] === undefined ? null : { kind: 'gate', gateId: definition.gates[index].gateId })
    : (definition?.prepareSteps[index] === undefined ? null : { kind: 'prepare-step', prepareStepId: definition.prepareSteps[index].prepareStepId });
  return { row, field: row === null ? null : field ?? null };
}

function hookPlaceOf(match: RegExpExecArray, editedDefinitionOf: EditedDefinitionOf): PipelineDraftRefusalPlaceDocument {
  const [, hookPoint = '', indexText, field] = match;
  const hookPointName = HOOK_POINT_NAMES.find((name) => name === hookPoint);
  const hook = hookPointName === undefined ? undefined : editedDefinitionOf()?.hookPoints[hookPointName][Number(indexText)];
  return hook === undefined ? NO_PLACE : { row: { kind: 'hook', hookId: hook.hookId }, field: field ?? null };
}

/** A path into a phase names its step or its switch; a path outside any row is a place with no row. */
function problemPlaceOf(problem: PipelineProblem, editedDefinitionOf: EditedDefinitionOf): PipelineDraftRefusalPlaceDocument {
  if (problem.code === 'names-no-hook') return { row: isHookId(problem.hookId) ? { kind: 'hook', hookId: problem.hookId } : null, field: null };
  const path = 'field' in problem && typeof problem.field === 'string' ? problem.field : null;
  if (path === null) return NO_PLACE;
  if (STORAGE_FIELD_PATH.test(path)) return STORAGE_PLACE;
  const hookPath = HOOK_PATH.exec(path);
  if (hookPath !== null) return hookPlaceOf(hookPath, editedDefinitionOf);
  const listedRow = LISTED_ROW_PATH.exec(path);
  if (listedRow !== null) return listedRowPlaceOf(listedRow, editedDefinitionOf);
  const phaseField = PHASE_FIELD_PATH.exec(path);
  if (phaseField === null) return NO_PLACE;
  const [, stepPath = '', field] = phaseField;
  const stepKey = STEP_KEY_OF_PHASE_FIELD[stepPath];
  if (stepKey !== undefined) return { row: { kind: 'step', stepKey }, field: field ?? null };
  return { row: PHASE_OF_SWITCH_FIELD[stepPath] ?? null, field: null };
}

/** `null` for a refusal of no place in the draft; one naming several rows has a place with no row. */
function placeOf(boardRefusal: BoardRefusalDetail, editedDefinitionOf: EditedDefinitionOf): PipelineDraftRefusalPlaceDocument | null {
  switch (boardRefusal.reason) {
    case 'pipeline-draft-refused':
      return problemPlaceOf(boardRefusal.problem, editedDefinitionOf);
    case 'draft-edit-field-not-of-its-step':
      return { row: { kind: 'step', stepKey: boardRefusal.stepKey }, field: boardRefusal.field };
    case 'unknown-gate-identifier':
      return { row: isGateId(boardRefusal.gateId) ? { kind: 'gate', gateId: boardRefusal.gateId } : null, field: null };
    case 'unknown-prepare-step-identifier':
      return { row: isPrepareStepId(boardRefusal.prepareStepId) ? { kind: 'prepare-step', prepareStepId: boardRefusal.prepareStepId } : null, field: null };
    case 'names-more-than-one-gate':
    case 'names-more-than-one-prepare-step':
      return NO_PLACE;
    default:
      return null;
  }
}

export const PipelineDraftRefusalMappingUtil = Object.freeze({ placeOf, problemPlaceOf });
