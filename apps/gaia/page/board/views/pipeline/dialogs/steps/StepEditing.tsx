/**
 * Edit mode's agent steps: the pencil of each, which opens "Edit step", the ring of the step it edits, and the dialog itself. Its Save is one
 * command of the draft, sent through the caller; a refusal at the step's own row falls at its field, one at another row at the step whole.
 */
import { type ReactNode, useState } from 'react';

import type { BoardCommandDocument }         from '../../../../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineChoicesDocument } from '../../../../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardAgentStepKeyDocument,
  BoardLeftDialogDocument,
  BoardLeftDialogOriginDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardDocumentTarget }                                      from '../../../../shared/routing/BoardDocumentRoute.ts';
import type { PipelineRowParts }                                         from '../../PipelinePhases.tsx';
import { usePaintedPipelineScreen }                                      from '../../PipelineRecordReading.ts';
import { EditModeModel }                                                 from '../../edit/EditModeModel.ts';
import type { DraftEditAnswer }                                          from '../../hooks/HookEditing.tsx';
import { BoardArtifactsPanelModel }                                      from '../../panels/board-artifacts/BoardArtifactsPanelModel.ts';
import type { BoardArtifactsReading }                                    from '../../panels/board-artifacts/BoardArtifactsReading.ts';
import type { ViewRow }                                                  from '../../view/ViewModeModel.ts';
import { StepDialog, type StepEditAnswer, type StepInstructionsActions } from './StepDialog.tsx';
import { StepDialogModel }                                               from './StepDialogModel.ts';

export interface StepEditingOptions {
  readonly definition:     BoardPipelineRecordDefinitionDocument;
  readonly choices:        BoardPipelineChoicesDocument;
  readonly draftCanChange: boolean;
  /** Sends the edits as one command; a refusal is drawn in the dialog, not in the footer. */
  readonly sendEdits:      (edits: readonly BoardPipelineDraftEditDocument[]) => Promise<DraftEditAnswer>;
  /** Called as a dialog opens, which is the next action that takes a refused move's notice away. */
  readonly onOpen:         () => void;
  /** The board artifacts, for the source of each step's instructions and the names they deliver. */
  readonly boardArtifacts: BoardArtifactsReading;
  /** The dialogs the draft keeps as they were left for the editor. */
  readonly leftDialogs:    readonly BoardLeftDialogDocument[];
  /** The step whose dialog the route opens again, as the editor of its instructions leads back; `null` for none. */
  readonly reopenedStep:   BoardAgentStepKeyDocument | null;
  /** Sends a command that changes no definition, such as a dialog left or dropped. */
  readonly sendCommand:    (command: BoardCommandDocument) => Promise<boolean>;
  /** Leads to the editor of a step's instructions. */
  readonly openDocument:   (document: BoardDocumentTarget, stepKey: BoardAgentStepKeyDocument) => void;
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

function stepOriginOf(stepKey: BoardAgentStepKeyDocument): BoardLeftDialogOriginDocument {
  return { kind: 'row', row: { kind: 'step', stepKey } };
}

function leftDialogOf(leftDialogs: readonly BoardLeftDialogDocument[], stepKey: BoardAgentStepKeyDocument): BoardLeftDialogDocument | null {
  return leftDialogs.find(({ dialog }) => dialog.kind === 'row' && dialog.row.kind === 'step' && dialog.row.stepKey === stepKey) ?? null;
}

export function useStepEditing({
  definition, choices, draftCanChange, sendEdits, onOpen, boardArtifacts, leftDialogs, reopenedStep, sendCommand, openDocument
}: StepEditingOptions): StepEditing {
  const painted = usePaintedPipelineScreen().stepDialog;
  const [stepKey, setStepKey] = useState<BoardAgentStepKeyDocument | null>(painted?.stepKey ?? reopenedStep);
  const leftDialog = stepKey === null ? null : leftDialogOf(leftDialogs, stepKey);

  const close = (): void => {
    if (leftDialog !== null) void sendCommand(EditModeModel.dialogDropCommandOf(leftDialog.dialog));
    setStepKey(null);
  };

  const leaveFor = async (document: BoardDocumentTarget, unsavedEdit: BoardPipelineDraftEditDocument): Promise<void> => {
    if (stepKey === null) return;
    const wasLeft = await sendCommand(EditModeModel.dialogLeaveCommandOf(stepOriginOf(stepKey), unsavedEdit));
    if (wasLeft) openDocument(document, stepKey);
  };

  const instructionsActionsOf = (shownStepKey: BoardAgentStepKeyDocument): StepInstructionsActions => {
    const artifacts = boardArtifacts.state === 'read' && boardArtifacts.reading.readingVerdict === 'readable' ? boardArtifacts.reading.artifacts : null;
    const instructions = artifacts === null ? null : BoardArtifactsPanelModel.stepInstructionsOf(artifacts, 'edit', shownStepKey);
    return {
      instructions,
      onOpen: (unsavedEdit) => {
        const document: BoardDocumentTarget = instructions?.source === 'board-copy'
          ? { kind: 'instructions-copy', agentStep: shownStepKey }
          : { kind: 'forge-default', agentStep: shownStepKey };
        void leaveFor(document, unsavedEdit);
      },
      onCopyAndChange: (unsavedEdit) => {
        void sendEdits([{ kind: 'copy-instructions', agentStep: shownStepKey }]).then((answer) => {
          if (answer.verdict === 'applied') void leaveFor({ kind: 'instructions-copy', agentStep: shownStepKey }, unsavedEdit);
        });
      },
      onBackToDefault: () => {
        void sendEdits([{ kind: 'return-instructions-to-default', agentStep: shownStepKey }]);
      },
    };
  };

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
        key={`${stepKey}:${leftDialog === null ? 'as-defined' : 'as-left'}`}
        stepKey={stepKey}
        definition={definition}
        choices={choices}
        onSend={sendFromDialog}
        onClose={close}
        instructionsActions={instructionsActionsOf(stepKey)}
        {...(leftDialog === null ? {} : { formAtMount: StepDialogModel.formOfLeftEdit(stepKey, definition, leftDialog.unsavedEdit) })}
        {...(paintedDialog === undefined ? {} : { painted: paintedDialog })}
      />
    );

  return {
    rowPartsOf, dialog, dialogIsOpen: stepKey !== null, openStep,
  };
}
