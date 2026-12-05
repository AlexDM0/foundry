/** A change of the one draft in words, pure: each row it names, as the pipeline and the Board artifacts panel name it. */
import type {
  BoardDraftChangeRowDocument,
  BoardPhaseWithASwitchDocument,
  BoardPipelineDraftChangeDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { HookPointNameUtil } from '../../../utils/HookPointNameUtil.ts';
import { ViewModeModel }     from '../view/ViewModeModel.ts';

const SWITCHED_PHASE_NAMES: Readonly<Record<BoardPhaseWithASwitchDocument, string>> = { ticket: 'Ticket', review: 'Review', merge: 'Merge' };

const CONSTITUTION_ROW_NAME = 'Constitution';

/** A step's name as the pipeline shows it, by its key. */
function stepNameOf(stepKey: string, definition: BoardPipelineRecordDefinitionDocument): string | null {
  return ViewModeModel.phasesOf(definition).flatMap((phase) => phase.rows).find((row) => row.rowKey === stepKey)?.name ?? null;
}

/**
 * A row a change of the one draft names, as the pipeline and the Board artifacts panel name it: a step, a hook, a gate, a prepare step or a
 * phase, or a board document, "Constitution" or "<name> instructions"; a row the definition no longer holds, such as a removed hook, by its id.
 */
function draftChangeRowNameOf(row: BoardDraftChangeRowDocument, definition: BoardPipelineRecordDefinitionDocument): string {
  switch (row.kind) {
    case 'step':
      return stepNameOf(row.stepKey, definition) ?? row.stepKey;
    case 'hook':
      return HookPointNameUtil.hookOf(row.hookId, definition)?.name ?? row.hookId;
    case 'gate':
      return definition.gates.find((gate) => gate.gateId === row.gateId)?.name ?? row.gateId;
    case 'prepare-step':
      return definition.prepareSteps.find((step) => step.prepareStepId === row.prepareStepId)?.name ?? row.prepareStepId;
    case 'phase':
      return SWITCHED_PHASE_NAMES[row.phase];
    case 'artifact': {
      const { artifact } = row;
      if (artifact.kind === 'constitution') return CONSTITUTION_ROW_NAME;
      const ownerName = artifact.kind === 'instructions-copy'
        ? stepNameOf(artifact.agentStep, definition) ?? artifact.agentStep
        : HookPointNameUtil.hookOf(artifact.hookId, definition)?.name ?? artifact.hookId;
      return `${ownerName} instructions`;
    }
  }
}

/** Each row a change of the one draft names, in its order. */
function draftChangeRowNamesOf(change: BoardPipelineDraftChangeDocument, definition: BoardPipelineRecordDefinitionDocument): string[] {
  return change.rows.map((row) => draftChangeRowNameOf(row, definition));
}

export const ChangeListModel = Object.freeze({ draftChangeRowNamesOf });
