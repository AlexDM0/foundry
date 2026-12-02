/**
 * The contract's edit of the pipeline's one draft mapped into forge's `DraftEdit` of the same kind, field by field, each readonly array
 * copied; an optional field the document leaves out stays out.
 */
import type {
  DeliversEntryDocument,
  DraftEditDocument,
  GateFieldsDocument,
  NetworkReachDocument,
  PrepareStepFieldsDocument
} from 'forge-contracts/PipelineRecordDocuments';

import type { DeliversEntry, NetworkReach }              from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit, GateFields, PrepareStepFields } from '../../../domain/tracker-model/@types/PipelineDraftEdit.ts';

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

function saveAgentStepOf(edit: DraftEditDocumentOf<'save-agent-step'>): DraftEdit {
  return {
    kind:    'save-agent-step',
    stepKey: edit.stepKey,
    name:    edit.name,
    ...(edit.model === undefined ? {} : { model: edit.model }),
    ...(edit.effort === undefined ? {} : { effort: edit.effort }),
    ...(edit.thresholdLines === undefined ? {} : { thresholdLines: edit.thresholdLines }),
    ...(edit.delivers === undefined ? {} : { delivers: edit.delivers.map(deliversEntryOf) }),
  };
}

function saveGateStepOf(edit: DraftEditDocumentOf<'save-gate-step'>): DraftEdit {
  return {
    kind:          'save-gate-step',
    stepKey:       edit.stepKey,
    name:          edit.name,
    placedGateIds: [...edit.placedGateIds],
    ...(edit.reReviewAfterConflictThresholdLines === undefined ? {} : { reReviewAfterConflictThresholdLines: edit.reReviewAfterConflictThresholdLines }),
  };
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
      return { kind: 'save-approval-step', stepKey: edit.stepKey, name: edit.name };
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
  }
}

/** A command's edits, in the order sent. */
function draftEditsOf(edits: readonly DraftEditDocument[]): DraftEdit[] {
  return edits.map(draftEditOf);
}

export const DraftEditMappingUtil = Object.freeze({ draftEditOf, draftEditsOf });
