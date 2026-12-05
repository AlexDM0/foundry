/**
 * Edit mode's agent steps: the pencil of each, which opens "Edit step", the ring of the step it edits, and the dialog itself. Its Save is one
 * command of the draft, sent through the caller; a refusal at the step's own row falls at its field, one at another row at the step whole.
 */
import { type ReactNode, useState } from 'react';

import type { BoardPipelineChoicesDocument } from '../../../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardAgentStepKeyDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { PipelineRowParts }           from '../../PipelinePhases.tsx';
import { usePaintedPipelineScreen }        from '../../PipelineRecordReading.ts';
import type { DraftEditAnswer }            from '../../hooks/HookEditing.tsx';
import type { ViewRow }                    from '../../view/ViewModeModel.ts';
import { StepDialog, type StepEditAnswer } from './StepDialog.tsx';
import { StepDialogModel }                 from './StepDialogModel.ts';

export interface StepEditingOptions {
  readonly definition:     BoardPipelineRecordDefinitionDocument;
  readonly choices:        BoardPipelineChoicesDocument;
  readonly draftCanChange: boolean;
  /** Sends the edits as one command; a refusal is drawn in the dialog, not in the footer. */
  readonly sendEdits:      (edits: readonly BoardPipelineDraftEditDocument[]) => Promise<DraftEditAnswer>;
  /** Called as a dialog opens, which is the next action that takes a refused move's notice away. */
  readonly onOpen:         () => void;
}

export interface StepEditing {
  /** The row's parts with an agent step's pencil and ring added. */
  readonly rowPartsOf:   (row: ViewRow, parts: PipelineRowParts | undefined) => PipelineRowParts | undefined;
  readonly dialog:       ReactNode;
  readonly dialogIsOpen: boolean;
  /** Opens a step's dialog by its row's key, as a name in the Artifacts panel does; `false` for any other row. */
  readonly openStep:     (rowKey: string) => boolean;
}

/** A refusal at no row, or at this step's own row, falls at the field it names; one at another row stands at the step whole. */
function refusalFallsAtStep(place: BoardPipelineDraftRefusalPlaceDocument | null, stepKey: BoardAgentStepKeyDocument): boolean {
  const row = place?.row ?? null;
  return row === null || (row.kind === 'step' && row.stepKey === stepKey);
}

export function useStepEditing({
  definition, choices, draftCanChange, sendEdits, onOpen
}: StepEditingOptions): StepEditing {
  const painted = usePaintedPipelineScreen().stepDialog;
  const [stepKey, setStepKey] = useState<BoardAgentStepKeyDocument | null>(painted?.stepKey ?? null);

  const open = (rowKey: BoardAgentStepKeyDocument): void => {
    onOpen();
    setStepKey(rowKey);
  };

  const openStep = (rowKey: string): boolean => {
    if (!draftCanChange || !StepDialogModel.isAgentStepKey(rowKey)) return false;
    open(rowKey);
    return true;
  };

  const rowPartsOf = (row: ViewRow, parts: PipelineRowParts | undefined): PipelineRowParts | undefined => {
    const { rowKey } = row;
    if (!draftCanChange || row.isOff || !StepDialogModel.isAgentStepKey(rowKey)) return parts;
    return { ...parts, onEdit: () => open(rowKey), ...(stepKey === rowKey ? { ring: 'editing' as const } : {}) };
  };

  const sendFromDialog = async (edit: BoardPipelineDraftEditDocument): Promise<StepEditAnswer> => {
    const answer = await sendEdits([edit]);
    if (answer.verdict !== 'refused') return answer;
    const fallsHere = stepKey !== null && refusalFallsAtStep(answer.place, stepKey);
    return { verdict: 'refused', refusal: answer.refusal, field: fallsHere ? answer.place?.field ?? null : null };
  };

  const paintedDialog = painted?.stepKey === stepKey ? painted : undefined;
  const dialog = stepKey === null
    ? null
    : (
      <StepDialog
        key={stepKey}
        stepKey={stepKey}
        definition={definition}
        choices={choices}
        onSend={sendFromDialog}
        onClose={() => setStepKey(null)}
        {...(paintedDialog === undefined ? {} : { painted: paintedDialog })}
      />
    );

  return {
    rowPartsOf, dialog, dialogIsOpen: stepKey !== null, openStep,
  };
}
