/**
 * "Edit step" of a gate step, pure: Build gates, Review gates and Airlock merge. Its switch "Run <phase> gates", its gates placed in their
 * own order with each one's typical time here, the gates "Add a gate" offers, what a red does, and on Airlock merge the re-review after a
 * conflict, which stands disabled while Review is off. The edits its Save sends and where a refusal of the forge falls.
 */
import type {
  BoardGateFailureActionDocument,
  BoardGateIdDocument,
  BoardGateStepDocument,
  BoardGateStepKeyDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { GateFiguresModel, type GateFigureSources } from '../../gates/GateFiguresModel.ts';

export type GateFailureChoice = BoardGateFailureActionDocument['kind'];

export interface GateStepForm {
  readonly isOn:                   boolean;
  readonly name:                   string;
  readonly placedGateIds:          readonly BoardGateIdDocument[];
  readonly failure:                GateFailureChoice;
  readonly returnCount:            number;
  readonly reReviewThresholdLines: number;
}

export interface GateStepShape {
  readonly subtitle:    string;
  readonly switchName:  string;
  /** Airlock merge's gates run on the merged tree, said under the list's label. */
  readonly gatesNote:   string | null;
  readonly hasReReview: boolean;
}

/** A gate placed in the step: its name and command, and its typical time here. */
export interface PlacedGateRow {
  readonly gateId:   BoardGateIdDocument;
  readonly name:     string;
  readonly command:  string;
  readonly timeText: string;
}

/** A defined gate the step does not place, which "Add a gate" offers. */
export interface OfferedGate {
  readonly gateId:  BoardGateIdDocument;
  readonly name:    string;
  readonly command: string;
}

export type GateStepField = 'switch' | 'name' | 'gates' | 'failure' | 'reReview' | 'step';

export interface GateStepFieldRefusal {
  readonly field: GateStepField;
  readonly text:  string;
}

/** The stored placement the form has met, so a gate placed here by "New gate" while the dialog is open joins its list. */
export interface GateStepReconciliation {
  readonly form:           GateStepForm;
  readonly knownStoredIds: readonly BoardGateIdDocument[];
}

export const GATE_STEP_KEYS: readonly BoardGateStepKeyDocument[] = ['build-gates', 'review-gates', 'airlock-merge'];

const SHAPES: Readonly<Record<BoardGateStepKeyDocument, GateStepShape>> = {
  'build-gates': {
    subtitle: 'Build phase, after the merge is fixed', switchName: 'Run build gates', gatesNote: null, hasReReview: false,
  },
  'review-gates': {
    subtitle: 'Review phase', switchName: 'Run review gates', gatesNote: null, hasReReview: false,
  },
  'airlock-merge': {
    subtitle: 'Merge phase', switchName: 'Run merge gates', gatesNote: 'They run on the merged tree', hasReReview: true,
  },
};

const DEFAULT_RETURN_COUNT = 2;

const FORGE_FIELDS: Readonly<Record<string, GateStepField>> = {
  enabled:                             'switch',
  runMergeGates:                       'switch',
  name:                                'name',
  placedGateIds:                       'gates',
  whenAGateFails:                      'failure',
  reReviewAfterConflictThresholdLines: 'reReview',
};

function isGateStepKey(rowKey: string): rowKey is BoardGateStepKeyDocument {
  return GATE_STEP_KEYS.some((stepKey) => stepKey === rowKey);
}

function shapeOf(stepKey: BoardGateStepKeyDocument): GateStepShape {
  return SHAPES[stepKey];
}

function stepOf(definition: BoardPipelineRecordDefinitionDocument, stepKey: BoardGateStepKeyDocument): BoardGateStepDocument {
  if (stepKey === 'build-gates') return definition.buildPhase.buildGates;
  if (stepKey === 'review-gates') return definition.reviewPhase.reviewGates;
  return definition.mergePhase.airlockMerge;
}

/** Build gates and Review gates switch on and off; Airlock merge never does, and its switch runs its merge gates. */
function switchIsOnOf(definition: BoardPipelineRecordDefinitionDocument, stepKey: BoardGateStepKeyDocument): boolean {
  if (stepKey === 'build-gates') return definition.buildPhase.buildGates.enabled;
  if (stepKey === 'review-gates') return definition.reviewPhase.reviewGates.enabled;
  return definition.mergePhase.airlockMerge.runMergeGates;
}

function formOf(definition: BoardPipelineRecordDefinitionDocument, stepKey: BoardGateStepKeyDocument): GateStepForm {
  const step = stepOf(definition, stepKey);
  const failure = step.whenAGateFails;
  return {
    isOn:                   switchIsOnOf(definition, stepKey),
    name:                   step.name,
    placedGateIds:          step.placedGateIds,
    failure:                failure.kind,
    returnCount:            failure.kind === 'returns-the-work' ? failure.atMostTimes : DEFAULT_RETURN_COUNT,
    reReviewThresholdLines: definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines,
  };
}

function openingReconciliationOf(definition: BoardPipelineRecordDefinitionDocument, stepKey: BoardGateStepKeyDocument): GateStepReconciliation {
  return { form: formOf(definition, stepKey), knownStoredIds: stepOf(definition, stepKey).placedGateIds };
}

/**
 * Appends a gate the stored step now places that the form has not met yet, as "New gate" placed from this dialog, and drops a gate the
 * draft no longer defines, as "Remove gate" took out.
 */
function reconciliationOf(
  reconciled: GateStepReconciliation,
  definition: BoardPipelineRecordDefinitionDocument,
  stepKey: BoardGateStepKeyDocument,
): GateStepReconciliation {
  const storedIds = stepOf(definition, stepKey).placedGateIds;
  const newlyStored = storedIds.filter((gateId) => !reconciled.knownStoredIds.includes(gateId) && !reconciled.form.placedGateIds.includes(gateId));
  const definedIds = new Set(definition.gates.map((gate) => gate.gateId));
  const placedGateIds = [...reconciled.form.placedGateIds, ...newlyStored].filter((gateId) => definedIds.has(gateId));
  const knownStoredIds = [...new Set([...reconciled.knownStoredIds, ...storedIds])];
  const placementChanged = placedGateIds.length !== reconciled.form.placedGateIds.length
    || placedGateIds.some((gateId, i) => gateId !== reconciled.form.placedGateIds[i]);
  if (!placementChanged && knownStoredIds.length === reconciled.knownStoredIds.length) return reconciled;
  return { form: placementChanged ? { ...reconciled.form, placedGateIds } : reconciled.form, knownStoredIds };
}

/** "9 s", "9 s, benchmark", "120 s, stopped", or "No runs yet". */
function typicalTimeTextOf(figureSources: GateFigureSources, gate: BoardPipelineRecordDefinitionDocument['gates'][number]): string {
  const figure = GateFiguresModel.figureOf(gate, figureSources);
  const timeText = GateFiguresModel.figureTimeTextOf(figure);
  if (timeText === null) return 'No runs yet';
  if (figure.kind === 'benchmark') return `${timeText}, benchmark`;
  if (figure.kind === 'stopped') return `${timeText}, stopped`;
  return timeText;
}

function placedRowsOf(form: GateStepForm, definition: BoardPipelineRecordDefinitionDocument, figureSources: GateFigureSources): PlacedGateRow[] {
  return form.placedGateIds.flatMap((gateId) => definition.gates.filter((gate) => gate.gateId === gateId).map((gate) => ({
    gateId, name: gate.name, command: gate.command, timeText: typicalTimeTextOf(figureSources, gate),
  })));
}

function offeredGatesOf(form: GateStepForm, definition: BoardPipelineRecordDefinitionDocument): OfferedGate[] {
  return definition.gates
    .filter((gate) => !form.placedGateIds.includes(gate.gateId))
    .map((gate) => ({ gateId: gate.gateId, name: gate.name, command: gate.command }));
}

/** The gate at `fromIndex` placed at `toIndex`, the others keeping their order. */
function movedGateIdsOf(placedGateIds: readonly BoardGateIdDocument[], fromIndex: number, toIndex: number): BoardGateIdDocument[] {
  const moved = [...placedGateIds];
  const [gateId] = moved.splice(fromIndex, 1);
  if (gateId !== undefined) moved.splice(toIndex, 0, gateId);
  return moved;
}

function announcementOf(rows: readonly PlacedGateRow[], fromIndex: number, toIndex: number): string {
  const name = rows[fromIndex]?.name ?? '';
  return `${name}, position ${String(toIndex + 1)} of ${String(rows.length)}`;
}

/** "Review is off for this board" under a disabled re-review; nothing while Review is on. */
function reReviewOffLineOf(definition: BoardPipelineRecordDefinitionDocument): string | null {
  return definition.reviewPhase.enabled ? null : 'Review is off for this board';
}

/** Airlock merge always carries its threshold, as the forge refuses its Save without one; while Review is off the stored one is kept. */
function reReviewThresholdToSendOf(stepKey: BoardGateStepKeyDocument, form: GateStepForm, definition: BoardPipelineRecordDefinitionDocument): number | null {
  if (!SHAPES[stepKey].hasReReview) return null;
  return definition.reviewPhase.enabled ? form.reReviewThresholdLines : definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines;
}

function editsOf(stepKey: BoardGateStepKeyDocument, form: GateStepForm, definition: BoardPipelineRecordDefinitionDocument): BoardPipelineDraftEditDocument[] {
  const whenAGateFails: BoardGateFailureActionDocument = form.failure === 'returns-the-work'
    ? { kind: 'returns-the-work', atMostTimes: form.returnCount }
    : { kind: 'halts-for-you' };
  const save: BoardPipelineDraftEditDocument = {
    kind:                                'save-gate-step',
    stepKey,
    name:                                form.name.trim(),
    placedGateIds:                       form.placedGateIds,
    reReviewAfterConflictThresholdLines: reReviewThresholdToSendOf(stepKey, form, definition),
    whenAGateFails,
  };
  const switchChanged = form.isOn !== switchIsOnOf(definition, stepKey);
  return switchChanged ? [save, { kind: 'set-step-switch', stepKey, enabled: form.isOn }] : [save];
}

function primaryReasonOf(form: GateStepForm, forgeRefusal: GateStepFieldRefusal | null): string | undefined {
  if (form.name.trim() === '') return 'Give it a name';
  return forgeRefusal === null ? undefined : 'Change what was refused to save';
}

/** A refusal's field path, such as `placedGateIds[2]`, names the part it falls under; any other falls at the step as a whole. */
function fieldRefusalOf(text: string, forgeField: string | null): GateStepFieldRefusal {
  const [, fieldName = ''] = /^([A-Za-z]+)/u.exec(forgeField ?? '') ?? [];
  const field = Object.hasOwn(FORGE_FIELDS, fieldName) ? FORGE_FIELDS[fieldName] ?? 'step' : 'step';
  return { field, text };
}

export const GateStepDialogModel = Object.freeze({
  announcementOf,
  editsOf,
  fieldRefusalOf,
  formOf,
  isGateStepKey,
  movedGateIdsOf,
  offeredGatesOf,
  openingReconciliationOf,
  placedRowsOf,
  primaryReasonOf,
  reReviewOffLineOf,
  reconciliationOf,
  shapeOf,
  stepOf,
  switchIsOnOf,
});
