/**
 * Edit mode's gates: each gate step's switch, pencil and ring, "Edit step" with "Edit gate" or "New gate" over it, and the Gates panel's
 * gate and prepare step dialogs. Each Save is one command of the draft through the caller; a refusal at the dialog's own row falls at its
 * field, one at another row at the dialog as a whole.
 */
import { type ReactNode, useState } from 'react';

import type {
  BoardGateIdDocument,
  BoardGateStepKeyDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPrepareStepIdDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { PipelineRowParts }                               from '../../PipelinePhases.tsx';
import type { GateFigureSources }                              from '../../gates/GateFiguresModel.ts';
import type { GatesPanelEditing }                              from '../../gates/GatesPanel.tsx';
import type { DraftEditAnswer }                                from '../../hooks/HookEditing.tsx';
import type { PipelineRowSwitch }                              from '../../parts/PipelineRow.tsx';
import type { ViewRow }                                        from '../../view/ViewModeModel.ts';
import { GateDefinitionDialog, type GateDefinitionEditAnswer } from './GateDefinitionDialog.tsx';
import type { GateDefinitionForm, GateDefinitionTarget }       from './GateDefinitionDialogModel.ts';
import { GateStepDialog, type GateStepEditAnswer }             from './GateStepDialog.tsx';
import { GateStepDialogModel }                                 from './GateStepDialogModel.ts';

/** What a painted screen draws open at mount. */
export interface PaintedGateDialogs {
  readonly stepKey?:           BoardGateStepKeyDocument;
  readonly addGateMenuIsOpen?: boolean;
  readonly definition?:        GateDefinitionTarget;
  readonly definitionForm?:    Partial<GateDefinitionForm>;
}

export interface GateEditingOptions {
  readonly definition:     BoardPipelineRecordDefinitionDocument;
  readonly figureSources:  GateFigureSources;
  readonly draftCanChange: boolean;
  /** Sends the edits as one command; a refusal is drawn in the dialog, not in the footer. */
  readonly sendEdits:      (edits: readonly BoardPipelineDraftEditDocument[]) => Promise<DraftEditAnswer>;
  /** Called as a dialog opens, which is the next action that takes a refused move's notice away. */
  readonly onOpen:         () => void;
  readonly painted?:       PaintedGateDialogs;
}

export interface GateEditing {
  /** The row's parts with a gate step's pencil and ring added. */
  readonly rowPartsOf:   (row: ViewRow, parts: PipelineRowParts | undefined) => PipelineRowParts | undefined;
  /** A gate step's switch, "Run build gates", "Run review gates" or "Run merge gates"; `undefined` for any other row. */
  readonly switchOf:     (row: ViewRow) => PipelineRowSwitch | undefined;
  readonly dialog:       ReactNode;
  readonly dialogIsOpen: boolean;
  /** Opens a gate step's dialog by its row's key; `false` for any other row. */
  readonly openGateStep: (rowKey: string) => boolean;
  /** What the Gates panel's edit controls open; absent while the draft cannot change. */
  readonly panelEditing: GatesPanelEditing | undefined;
}

type RowOfADialog =
  | { readonly kind: 'step'; readonly stepKey: BoardGateStepKeyDocument }
  | { readonly kind: 'gate'; readonly gateId: BoardGateIdDocument }
  | { readonly kind: 'prepare-step'; readonly prepareStepId: BoardPrepareStepIdDocument };

/** A refusal at no row, or at the dialog's own row, falls at the field it names; one at another row stands at the dialog whole. */
function refusalFallsAt(place: BoardPipelineDraftRefusalPlaceDocument | null, own: RowOfADialog | null): boolean {
  const row = place?.row ?? null;
  if (row === null) return true;
  if (own === null) return false;
  if (row.kind === 'step' && own.kind === 'step') return row.stepKey === own.stepKey;
  if (row.kind === 'gate' && own.kind === 'gate') return row.gateId === own.gateId;
  return row.kind === 'prepare-step' && own.kind === 'prepare-step' && row.prepareStepId === own.prepareStepId;
}

function rowOfTarget(target: GateDefinitionTarget): RowOfADialog | null {
  if (target.kind === 'edit-gate') return { kind: 'gate', gateId: target.gateId };
  if (target.kind === 'edit-prepare-step') return { kind: 'prepare-step', prepareStepId: target.prepareStepId };
  return null;
}

export function useGateEditing({
  definition, figureSources, draftCanChange, sendEdits, onOpen, painted
}: GateEditingOptions): GateEditing {
  const [stepKey, setStepKey] = useState<BoardGateStepKeyDocument | null>(painted?.stepKey ?? null);
  const [definitionTarget, setDefinitionTarget] = useState<GateDefinitionTarget | null>(painted?.definition ?? null);

  const openStep = (rowKey: BoardGateStepKeyDocument): void => {
    onOpen();
    setDefinitionTarget(null);
    setStepKey(rowKey);
  };

  const openDefinition = (target: GateDefinitionTarget): void => {
    onOpen();
    setDefinitionTarget(target);
  };

  const openGateStep = (rowKey: string): boolean => {
    if (!draftCanChange || !GateStepDialogModel.isGateStepKey(rowKey)) return false;
    openStep(rowKey);
    return true;
  };

  const rowPartsOf = (row: ViewRow, parts: PipelineRowParts | undefined): PipelineRowParts | undefined => {
    const { rowKey } = row;
    if (!draftCanChange || row.isOff || !GateStepDialogModel.isGateStepKey(rowKey)) return parts;
    return { ...parts, onEdit: () => openStep(rowKey), ...(stepKey === rowKey ? { ring: 'editing' as const } : {}) };
  };

  const switchOf = (row: ViewRow): PipelineRowSwitch | undefined => {
    const { rowKey } = row;
    if (!draftCanChange || !GateStepDialogModel.isGateStepKey(rowKey)) return undefined;
    const isOn = GateStepDialogModel.switchIsOnOf(definition, rowKey);
    return {
      isOn,
      accessibleName: GateStepDialogModel.shapeOf(rowKey).switchName,
      onToggle:       () => {
        void sendEdits([{ kind: 'set-step-switch', stepKey: rowKey, enabled: !isOn }]);
      },
    };
  };

  const answerOf = async (edits: readonly BoardPipelineDraftEditDocument[], own: RowOfADialog | null): Promise<GateStepEditAnswer & GateDefinitionEditAnswer> => {
    const answer = await sendEdits(edits);
    if (answer.verdict !== 'refused') return answer;
    return { verdict: 'refused', refusal: answer.refusal, field: refusalFallsAt(answer.place, own) ? answer.place?.field ?? null : null };
  };

  const stepDialog = stepKey === null
    ? null
    : (
      <GateStepDialog
        key={stepKey}
        stepKey={stepKey}
        definition={definition}
        figureSources={figureSources}
        onSend={(edits) => answerOf(edits, { kind: 'step', stepKey })}
        onClose={() => setStepKey(null)}
        onEditGate={(gateId) => openDefinition({ kind: 'edit-gate', gateId })}
        onDefineGate={(placeInGateStep) => openDefinition({ kind: 'new-gate', placeInGateStep })}
        {...(painted?.stepKey === stepKey && painted.addGateMenuIsOpen === true ? { menuIsOpenAtMount: true } : {})}
      />
    );
  const paintedForm = painted?.definitionForm;
  const definitionDialog = definitionTarget === null
    ? null
    : (
      <GateDefinitionDialog
        key={JSON.stringify(definitionTarget)}
        target={definitionTarget}
        definition={definition}
        onSend={(edit) => answerOf([edit], rowOfTarget(definitionTarget))}
        onClose={() => setDefinitionTarget(null)}
        onOpenStep={openStep}
        {...(paintedForm === undefined || definitionTarget !== painted?.definition ? {} : { paintedForm })}
      />
    );
  const panelEditing: GatesPanelEditing | undefined = draftCanChange
    ? {
      onEditGate:        (gateId) => openDefinition({ kind: 'edit-gate', gateId }),
      onDefineGate:      () => openDefinition({ kind: 'new-gate', placeInGateStep: null }),
      onEditPrepareStep: (prepareStepId) => openDefinition({ kind: 'edit-prepare-step', prepareStepId }),
      onAddPrepareStep:  () => openDefinition({ kind: 'new-prepare-step' }),
    }
    : undefined;

  return {
    rowPartsOf,
    switchOf,
    dialog: (
      <>
        {stepDialog}
        {definitionDialog}
      </>
    ),
    dialogIsOpen: stepKey !== null || definitionTarget !== null,
    openGateStep,
    panelEditing,
  };
}
