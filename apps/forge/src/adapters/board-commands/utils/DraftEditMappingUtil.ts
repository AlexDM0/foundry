/**
 * The contract's edit of the pipeline's one draft mapped into forge's `DraftEdit` of the same kind, field by field, each readonly array
 * copied; an optional field the document leaves out stays out.
 */
import type {
  ApprovalEntryDocument,
  BoardDocumentDocument,
  ContextEntryDocument,
  DeliversEntryDocument,
  DraftEditDocument,
  GateFailureActionDocument,
  GateFieldsDocument,
  HookFieldsDocument,
  LeftDialogLeaveDocument,
  LeftDialogOriginDocument,
  NetworkReachDocument,
  PrepareStepFieldsDocument,
  RowReferenceDocument,
  SignOffHookEntryDocument,
  SignOffHookFieldsDocument,
  StepContextEntryDocument,
  WhenItSaysNoDocument
} from 'forge-contracts/PipelineRecordDocuments';

import type {
  ApprovalEntry,
  BoardDocument,
  ContextEntry,
  DeliversEntry,
  GateFailureAction,
  LeftDialogOrigin,
  NetworkReach,
  DefinitionRowReference,
  SignOffHook,
  StepApprovalEntry,
  StepContextEntry,
  WhenItSaysNo
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import type {
  DraftEdit,
  GateFields,
  HookFields,
  LeftDialogMove,
  PrepareStepFields
} from '../../../domain/tracker-model/@types/PipelineDraftEdit.ts';

type DraftEditDocumentOf<Kind extends DraftEditDocument['kind']> = Extract<DraftEditDocument, { kind: Kind }>;

function networkOf(network: NetworkReachDocument): NetworkReach {
  return network.kind === 'reaches' ? { kind: 'reaches', domains: [...network.domains] } : { kind: 'does-not-reach' };
}

function gateFieldsOf(gate: GateFieldsDocument): GateFields {
  return {
    name:                  gate.name,
    folder:                gate.folder,
    command:               gate.command,
    fixCommand:            gate.fixCommand,
    network:               networkOf(gate.network),
    writesOutsideWorktree: [...gate.writesOutsideWorktree],
    definedBy:             [...gate.definedBy],
  };
}

function prepareStepFieldsOf(prepareStep: PrepareStepFieldsDocument): PrepareStepFields {
  return {
    name: prepareStep.name, folder: prepareStep.folder, command: prepareStep.command, network: networkOf(prepareStep.network)
  };
}

function forgeOnlyOf(edit: DraftEditDocumentOf<'define-gate' | 'save-gate'>): { forgeOnly?: boolean } {
  return edit.forgeOnly === undefined ? {} : { forgeOnly: edit.forgeOnly };
}

function deliversEntryOf(entry: DeliversEntryDocument): DeliversEntry {
  const { expects } = entry;
  return { fileName: entry.fileName, expects: expects.kind === 'exactly-one' ? { kind: 'exactly-one' } : { kind: expects.kind, atMost: expects.atMost } };
}

function contextEntryOf(entry: ContextEntryDocument): ContextEntry {
  switch (entry.kind) {
    case 'delivered-file':
      return { kind: 'delivered-file', fileName: entry.fileName };
    case 'constitution':
      return { kind: 'constitution' };
    case 'kept-by-forge':
      return { kind: 'kept-by-forge', file: entry.file };
  }
}

function stepApprovalEntryOf(entry: ApprovalEntryDocument): StepApprovalEntry {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function signOffHookEntryOf(entry: SignOffHookEntryDocument): ApprovalEntry {
  return entry.kind === 'the-code' ? { kind: 'the-code' } : stepApprovalEntryOf(entry);
}

function signOffHookFieldsOf(hook: SignOffHookFieldsDocument): Omit<SignOffHook, 'hookId'> {
  return {
    name:        hook.name,
    workDoneBy:  'you',
    mustSignOff: hook.mustSignOff.map(signOffHookEntryOf),
    alsoSee:     hook.alsoSee.map(signOffHookEntryOf),
    showMe:      hook.showMe,
  };
}

function stepContextEntryOf(entry: StepContextEntryDocument): StepContextEntry {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function gateFailureActionOf(action: GateFailureActionDocument): GateFailureAction {
  return action.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: action.atMostTimes } : { kind: 'halts-for-you' };
}

function whenItSaysNoOf(whenItSaysNo: WhenItSaysNoDocument): WhenItSaysNo {
  return whenItSaysNo.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: whenItSaysNo.atMostTimes } : { kind: whenItSaysNo.kind };
}

function hookFieldsOf(hook: HookFieldsDocument): HookFields {
  if (hook.workDoneBy === 'you') return signOffHookFieldsOf(hook);
  const shared = {
    name: hook.name, delivers: hook.delivers.map(deliversEntryOf), network: networkOf(hook.network), whenItSaysNo: whenItSaysNoOf(hook.whenItSaysNo),
  };
  if (hook.workDoneBy === 'agent') {
    return {
      ...shared,
      workDoneBy: 'agent',
      model:      hook.model,
      effort:     hook.effort,
      context:    hook.context.map(contextEntryOf),
      codeAccess: hook.codeAccess,
      boundTurns: hook.boundTurns,
    };
  }
  return {
    ...shared,
    workDoneBy:   'script',
    command:      hook.command,
    reads:        hook.reads.map(contextEntryOf),
    codeAccess:   hook.codeAccess,
    boundMinutes: hook.boundMinutes,
    secrets:      [...hook.secrets],
  };
}

function saveAgentStepOf(edit: DraftEditDocumentOf<'save-agent-step'>): DraftEdit {
  return {
    kind:    'save-agent-step',
    stepKey: edit.stepKey,
    name:    edit.name,
    ...(edit.model === undefined ? {} : { model: edit.model }),
    ...(edit.effort === undefined ? {} : { effort: edit.effort }),
    ...(edit.thresholdLines === undefined ? {} : { thresholdLines: edit.thresholdLines }),
    ...(edit.context === undefined ? {} : { context: edit.context.map(stepContextEntryOf) }),
    ...(edit.delivers === undefined ? {} : { delivers: edit.delivers.map(deliversEntryOf) }),
    ...(edit.turnsUntilFirstDelivery === undefined ? {} : { turnsUntilFirstDelivery: edit.turnsUntilFirstDelivery }),
    ...(edit.howThePlanIsMade === undefined ? {} : { howThePlanIsMade: edit.howThePlanIsMade }),
    ...(edit.boundTurns === undefined ? {} : { boundTurns: edit.boundTurns }),
    ...(edit.readsTheCode === undefined ? {} : { readsTheCode: edit.readsTheCode }),
  };
}

function saveGateStepOf(edit: DraftEditDocumentOf<'save-gate-step'>): DraftEdit {
  return {
    kind:          'save-gate-step',
    stepKey:       edit.stepKey,
    name:          edit.name,
    placedGateIds: [...edit.placedGateIds],
    ...(edit.reReviewAfterConflictThresholdLines === undefined ? {} : { reReviewAfterConflictThresholdLines: edit.reReviewAfterConflictThresholdLines }),
    ...(edit.whenAGateFails === undefined ? {} : { whenAGateFails: gateFailureActionOf(edit.whenAGateFails) }),
  };
}

function saveApprovalStepOf(edit: DraftEditDocumentOf<'save-approval-step'>): DraftEdit {
  return {
    kind:    'save-approval-step',
    stepKey: edit.stepKey,
    name:    edit.name,
    ...(edit.mustSignOff === undefined ? {} : { mustSignOff: edit.mustSignOff.map(stepApprovalEntryOf) }),
    ...(edit.alsoSee === undefined ? {} : { alsoSee: edit.alsoSee.map(stepApprovalEntryOf) }),
    ...(edit.showMe === undefined ? {} : { showMe: edit.showMe }),
    ...(edit.askedAgainAfterMergeThresholdLines === undefined ? {} : { askedAgainAfterMergeThresholdLines: edit.askedAgainAfterMergeThresholdLines }),
  };
}

function boardDocumentOf(document: BoardDocumentDocument): BoardDocument {
  switch (document.kind) {
    case 'constitution':      return { kind: 'constitution' };
    case 'instructions-copy': return { kind: 'instructions-copy', agentStep: document.agentStep };
    case 'hook-instructions': return { kind: 'hook-instructions', hookId: document.hookId };
  }
}

function draftEditOf(edit: DraftEditDocument): DraftEdit {
  switch (edit.kind) {
    case 'set-ticket-route':
      return { kind: 'set-ticket-route', route: edit.route };
    case 'set-review-phase':
      return { kind: 'set-review-phase', enabled: edit.enabled };
    case 'set-code-approver':
      return { kind: 'set-code-approver', codeApprover: edit.codeApprover };
    case 'set-step-switch':
      return { kind: 'set-step-switch', stepKey: edit.stepKey, enabled: edit.enabled };
    case 'save-agent-step':
      return saveAgentStepOf(edit);
    case 'save-gate-step':
      return saveGateStepOf(edit);
    case 'save-approval-step':
      return saveApprovalStepOf(edit);
    case 'define-gate':
      return {
        kind: 'define-gate', gate: gateFieldsOf(edit.gate), placeInGateStep: edit.placeInGateStep, ...forgeOnlyOf(edit)
      };
    case 'save-gate':
      return {
        kind: 'save-gate', gateId: edit.gateId, gate: gateFieldsOf(edit.gate), ...forgeOnlyOf(edit)
      };
    case 'remove-gate':
      return { kind: 'remove-gate', gateId: edit.gateId };
    case 'add-prepare-step':
      return { kind: 'add-prepare-step', prepareStep: prepareStepFieldsOf(edit.prepareStep) };
    case 'save-prepare-step':
      return { kind: 'save-prepare-step', prepareStepId: edit.prepareStepId, prepareStep: prepareStepFieldsOf(edit.prepareStep) };
    case 'remove-prepare-step':
      return { kind: 'remove-prepare-step', prepareStepId: edit.prepareStepId };
    case 'order-prepare-steps':
      return { kind: 'order-prepare-steps', prepareStepIds: [...edit.prepareStepIds] };
    case 'set-ticket-artifact-storage':
      return { kind: 'set-ticket-artifact-storage', adapterId: edit.adapterId };
    case 'add-hook':
      return {
        kind: 'add-hook', hookPoint: edit.hookPoint, hook: hookFieldsOf(edit.hook), ...(edit.reservedHookId === undefined ? {} : { reservedHookId: edit.reservedHookId })
      };
    case 'save-hook':
      return { kind: 'save-hook', hookId: edit.hookId, hook: hookFieldsOf(edit.hook) };
    case 'move-hook':
      return { kind: 'move-hook', hookId: edit.hookId, toHookPoint: edit.toHookPoint };
    case 'remove-hook':
      return { kind: 'remove-hook', hookId: edit.hookId };
    case 'write-board-document':
      return { kind: 'write-board-document', document: boardDocumentOf(edit.document), markdown: edit.markdown };
    case 'copy-instructions':
    case 'return-instructions-to-default':
      return { kind: edit.kind, agentStep: edit.agentStep };
  }
}

function rowOf(row: RowReferenceDocument): DefinitionRowReference {
  switch (row.kind) {
    case 'step':         return { kind: 'step', stepKey: row.stepKey };
    case 'hook':         return { kind: 'hook', hookId: row.hookId };
    case 'gate':         return { kind: 'gate', gateId: row.gateId };
    case 'prepare-step': return { kind: 'prepare-step', prepareStepId: row.prepareStepId };
    case 'phase':        return { kind: 'phase', phase: row.phase };
  }
}

function leftDialogOriginOf(dialog: LeftDialogOriginDocument): LeftDialogOrigin {
  switch (dialog.kind) {
    case 'row':                return { kind: 'row', row: rowOf(dialog.row) };
    case 'add-a-hook':         return { kind: 'add-a-hook', hookPoint: dialog.hookPoint, reservedHookId: dialog.reservedHookId };
    case 'new-gate':           return { kind: 'new-gate', placeInGateStep: dialog.placeInGateStep };
    case 'add-a-prepare-step': return { kind: 'add-a-prepare-step' };
  }
}

/** A dialog left: "Add a hook" left the first time names no reserved id yet. */
function leftDialogLeaveOf(move: LeftDialogLeaveDocument): Extract<LeftDialogMove, { kind: 'leave' }> {
  const { dialog } = move;
  const origin = dialog.kind === 'add-a-hook' && !('reservedHookId' in dialog) ? { kind: 'add-a-hook' as const, hookPoint: dialog.hookPoint } : leftDialogOriginOf(dialog);
  return { kind: 'leave', dialog: origin, unsavedEdit: { ...move.unsavedEdit } };
}

/** A command's edits, in the order sent. */
function draftEditsOf(edits: readonly DraftEditDocument[]): DraftEdit[] {
  return edits.map(draftEditOf);
}

export const DraftEditMappingUtil = Object.freeze({
  boardDocumentOf, draftEditOf, draftEditsOf, leftDialogLeaveOf, leftDialogOriginOf
});
