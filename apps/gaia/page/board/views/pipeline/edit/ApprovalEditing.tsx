/**
 * Edit mode's approvals: the pencil of each approval that is on, which opens "Edit approval", the ring of the approval it edits, and the
 * dialog itself. Its Save is one command of the draft, sent through the caller; a refusal at the approval's own row falls at its field.
 */
import { type ReactNode, useState } from 'react';

import type {
  BoardApprovalStepKeyDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { PipelineRowParts }                   from '../PipelinePhases.tsx';
import { usePaintedPipelineScreen }                from '../PipelineRecordReading.ts';
import { ApprovalDialog, type ApprovalEditAnswer } from '../dialogs/ApprovalDialog.tsx';
import { ApprovalDialogModel }                     from '../dialogs/ApprovalDialogModel.ts';
import type { DraftEditAnswer }                    from '../hooks/HookEditing.tsx';
import type { ViewRow }                            from '../view/ViewModeModel.ts';

export interface ApprovalEditingOptions {
  readonly definition:     BoardPipelineRecordDefinitionDocument;
  readonly draftCanChange: boolean;
  /** Sends the edits as one command; a refusal is drawn in the dialog, not in the footer. */
  readonly sendEdits:      (edits: readonly BoardPipelineDraftEditDocument[]) => Promise<DraftEditAnswer>;
  /** Called as a dialog opens, which is the next action that takes a refused move's notice away. */
  readonly onOpen:         () => void;
}

export interface ApprovalEditing {
  /** The row's parts with an approval's pencil and ring added. */
  readonly rowPartsOf:   (row: ViewRow, parts: PipelineRowParts | undefined) => PipelineRowParts | undefined;
  readonly dialog:       ReactNode;
  readonly dialogIsOpen: boolean;
  /** Opens an approval's dialog by its row's key, as a name in the Artifacts panel does; `false` for any other row. */
  readonly openApproval: (rowKey: string) => boolean;
}

/** A refusal at no row, or at this approval's own row, falls at the field it names; one at another row stands at the approval whole. */
function refusalFallsAtApproval(place: BoardPipelineDraftRefusalPlaceDocument | null, stepKey: BoardApprovalStepKeyDocument): boolean {
  const row = place?.row ?? null;
  return row === null || (row.kind === 'step' && row.stepKey === stepKey);
}

export function useApprovalEditing({
  definition, draftCanChange, sendEdits, onOpen
}: ApprovalEditingOptions): ApprovalEditing {
  const painted = usePaintedPipelineScreen();
  const [stepKey, setStepKey] = useState<BoardApprovalStepKeyDocument | null>(painted.approvalDialog?.stepKey ?? null);

  const open = (rowKey: BoardApprovalStepKeyDocument): void => {
    onOpen();
    setStepKey(rowKey);
  };

  const openApproval = (rowKey: string): boolean => {
    if (!draftCanChange || !ApprovalDialogModel.isApprovalStepKey(rowKey)) return false;
    open(rowKey);
    return true;
  };

  const rowPartsOf = (row: ViewRow, parts: PipelineRowParts | undefined): PipelineRowParts | undefined => {
    const { rowKey } = row;
    if (!draftCanChange || row.isOff || !ApprovalDialogModel.isApprovalStepKey(rowKey)) return parts;
    const isEdited = stepKey === rowKey;
    return { ...parts, onEdit: () => open(rowKey), ...(isEdited ? { ring: 'editing' as const } : {}) };
  };

  const sendFromDialog = async (edits: readonly BoardPipelineDraftEditDocument[]): Promise<ApprovalEditAnswer> => {
    const answer = await sendEdits(edits);
    if (answer.verdict !== 'refused') return answer;
    const fallsHere = stepKey !== null && refusalFallsAtApproval(answer.place, stepKey);
    return { verdict: 'refused', refusal: answer.refusal, field: fallsHere ? answer.place?.field ?? null : null };
  };

  const paintedMenu = painted.approvalDialog?.stepKey === stepKey ? painted.approvalDialog?.menuIsOpen : undefined;
  const dialog = stepKey === null
    ? null
    : (
      <ApprovalDialog
        key={stepKey}
        stepKey={stepKey}
        definition={definition}
        onSend={sendFromDialog}
        onClose={() => setStepKey(null)}
        {...(paintedMenu === undefined ? {} : { menuIsOpenAtMount: paintedMenu })}
      />
    );

  return {
    rowPartsOf, dialog, dialogIsOpen: stepKey !== null, openApproval,
  };
}
