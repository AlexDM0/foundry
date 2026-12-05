/**
 * An approval dialog's model, pure: the form an approval opens with, the edits its Save sends, where a refusal of the forge falls in it,
 * why its primary waits, its subtitle, and what its lists' menus offer: the files delivered before the approval, and after it.
 */
import type {
  BoardApprovalEntryDocument,
  BoardApprovalStepDocument,
  BoardApprovalStepKeyDocument,
  BoardHookPointNameDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardSwitchableApprovalStepKeyDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { SignOffLists, SignOffOffers } from '../parts/SignOffListsModel.ts';
import { HookDialogModel }                  from './HookDialogModel.ts';

export interface ApprovalForm extends SignOffLists {
  readonly name:           string;
  /** "Ask for this approval"; Approve the code has no switch of its own. */
  readonly isOn:           boolean;
  readonly thresholdLines: number;
}

/** The parts of the dialog a refusal falls under; `approval` is the approval as a whole. */
export type ApprovalFormField = 'name' | 'mustSignOff' | 'alsoSee' | 'showMe' | 'threshold' | 'approval';

export interface ApprovalFieldRefusal {
  readonly field: ApprovalFormField;
  readonly text:  string;
}

export const APPROVE_THE_CODE = 'approve-the-code';

/** The hook point each approval follows, whose hooks deliver before it. */
const HOOK_POINT_BEFORE: Readonly<Record<BoardApprovalStepKeyDocument, BoardHookPointNameDocument>> = {
  'approve-the-spec':                   'after-the-spec-or-ticket-step',
  'approve-the-ticket':                 'after-the-spec-or-ticket-step',
  'approve-the-plan-and-test-criteria': 'after-the-plan',
  'approve-the-code':                   'after-the-review',
};

const SUBTITLES: Readonly<Record<BoardApprovalStepKeyDocument, string>> = {
  'approve-the-spec':                   'Ticket phase, after the spec',
  'approve-the-ticket':                 'Ticket phase',
  'approve-the-plan-and-test-criteria': 'Ticket phase, after the plan',
  'approve-the-code':                   'Merge phase',
};

const FORGE_FIELDS: Readonly<Record<string, ApprovalFormField>> = {
  name:                               'name',
  mustSignOff:                        'mustSignOff',
  alsoSee:                            'alsoSee',
  showMe:                             'showMe',
  askedAgainAfterMergeThresholdLines: 'threshold',
};

const REFUSED_FIELD_REASONS: Readonly<Record<ApprovalFormField, string>> = {
  name:        'Change the refused name to save',
  mustSignOff: 'Change the refused file to save',
  alsoSee:     'Change the refused file to save',
  showMe:      'Change the refused choice to save',
  threshold:   'Change the refused threshold to save',
  approval:    'Change the approval to save',
};

const APPROVAL_STEP_KEYS: readonly string[] = Object.keys(HOOK_POINT_BEFORE);

function isApprovalStepKey(rowKey: string): rowKey is BoardApprovalStepKeyDocument {
  return APPROVAL_STEP_KEYS.includes(rowKey);
}

function switchableStepOf(stepKey: BoardSwitchableApprovalStepKeyDocument, definition: BoardPipelineRecordDefinitionDocument) {
  const { ticketPhase } = definition;
  if (stepKey === 'approve-the-spec') return ticketPhase.specApproval;
  return stepKey === 'approve-the-ticket' ? ticketPhase.ticketApproval : ticketPhase.planApproval;
}

function stepOf(stepKey: BoardApprovalStepKeyDocument, definition: BoardPipelineRecordDefinitionDocument): BoardApprovalStepDocument & { readonly enabled?: boolean } {
  return stepKey === APPROVE_THE_CODE ? definition.mergePhase.codeApproval : switchableStepOf(stepKey, definition);
}

function formOf(stepKey: BoardApprovalStepKeyDocument, definition: BoardPipelineRecordDefinitionDocument): ApprovalForm {
  const step = stepOf(stepKey, definition);
  return {
    name:           step.name,
    isOn:           step.enabled ?? true,
    mustSignOff:    step.mustSignOff,
    alsoSee:        step.alsoSee,
    showMe:         step.showMe,
    thresholdLines: definition.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines,
  };
}

/** An approval's lists hold no code, which only a hook done by User names; its fixed row stands for it at Approve the code. */
function approvalEntriesOf(entries: ApprovalForm['mustSignOff']): BoardApprovalEntryDocument[] {
  return entries.flatMap((entry) => (entry.kind === 'the-code' ? [] : [entry]));
}

/** The approval saved whole, and its switch where it changed; one command, so they count as one change. */
function editsOf(stepKey: BoardApprovalStepKeyDocument, form: ApprovalForm, definition: BoardPipelineRecordDefinitionDocument): BoardPipelineDraftEditDocument[] {
  const save: BoardPipelineDraftEditDocument = {
    kind:                               'save-approval-step',
    stepKey,
    name:                               form.name.trim(),
    mustSignOff:                        approvalEntriesOf(form.mustSignOff),
    alsoSee:                            approvalEntriesOf(form.alsoSee),
    showMe:                             form.showMe,
    askedAgainAfterMergeThresholdLines: stepKey === APPROVE_THE_CODE ? form.thresholdLines : null,
  };
  if (stepKey === APPROVE_THE_CODE || form.isOn === formOf(stepKey, definition).isOn) return [save];
  return [save, { kind: 'set-step-switch', stepKey, enabled: form.isOn }];
}

/** Where a refusal of the forge falls: `alsoSee[1]` under "You also see", `null` or an unknown field at the approval itself. */
function fieldRefusalOf(text: string, forgeField: string | null): ApprovalFieldRefusal {
  const [, fieldName = ''] = /^([A-Za-z]+)(?:\[\d+\])?$/.exec(forgeField ?? '') ?? [];
  const field = Object.hasOwn(FORGE_FIELDS, fieldName) ? FORGE_FIELDS[fieldName] ?? 'approval' : 'approval';
  return { field, text };
}

/** Why the primary waits, in the words before "Cancel"; `undefined` while it may save. Approve the code's fixed row is a file to sign off. */
function primaryReasonOf(stepKey: BoardApprovalStepKeyDocument, form: ApprovalForm, forgeRefusal: ApprovalFieldRefusal | null): string | undefined {
  if (form.name.trim() === '') return 'Give it a name';
  if (stepKey !== APPROVE_THE_CODE && form.mustSignOff.length === 0) return 'Choose at least one file to sign off';
  return forgeRefusal === null ? undefined : REFUSED_FIELD_REASONS[forgeRefusal.field];
}

function subtitleOf(stepKey: BoardApprovalStepKeyDocument): string {
  return SUBTITLES[stepKey];
}

/** The menus' files: those delivered on this route before the approval, and those after it, shown and not offered. */
function offersOf(stepKey: BoardApprovalStepKeyDocument, definition: BoardPipelineRecordDefinitionDocument): SignOffOffers {
  const listed = HookDialogModel.listedFilesOf(definition, HOOK_POINT_BEFORE[stepKey], null);
  return { before: listed.before, after: listed.after, offersTheCode: false };
}

export const ApprovalDialogModel = Object.freeze({
  isApprovalStepKey,
  formOf,
  editsOf,
  fieldRefusalOf,
  primaryReasonOf,
  subtitleOf,
  offersOf,
});
