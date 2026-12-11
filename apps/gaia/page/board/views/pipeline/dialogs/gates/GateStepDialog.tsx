/**
 * "Edit step" of Build gates, Review gates and Airlock merge: "Run <phase> gates", the name, the gates placed here in their own order with
 * their typical time here, "Add a gate", what a red does, and Airlock merge's re-review after a conflict. Save sends one command of the
 * draft; a refusal of the forge stands under the part it falls at, and the dialog stays open.
 */
import { useId, useState } from 'react';

import type {
  BoardGateIdDocument,
  BoardGateStepKeyDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordDefinitionDocument
} from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Icon,
  IconButton,
  Menu,
  MenuGroup,
  MenuItem,
  NumberStepper,
  ReorderableList,
  Switch,
  Text,
  TextField,
  Toggletip,
  View
} from '../../../../../lib/design-system/DesignSystemInterface.ts';
import type { GateFigureSources } from '../../gates/GateFiguresModel.ts';
import { PipelineDialogFrame }    from '../../parts/PipelineDialogFrame.tsx';
import { WhenItSaysNo }           from '../../parts/WhenItSaysNo.tsx';
import {
  type GateStepField,
  type GateStepFieldRefusal,
  GateStepDialogModel,
  type GateStepReconciliation,
  type PlacedGateRow
} from './GateStepDialogModel.ts';

/** How the forge answered the dialog's edits: applied, refused with its sentence and the field it names, or not sent. */
export type GateStepEditAnswer =
  | { readonly verdict: 'applied' }
  | { readonly verdict: 'refused'; readonly refusal: string; readonly field: string | null }
  | { readonly verdict: 'not-sent' };

export interface GateStepDialogProps {
  readonly stepKey:            BoardGateStepKeyDocument;
  readonly definition:         BoardPipelineRecordDefinitionDocument;
  readonly figureSources:      GateFigureSources;
  readonly onSend:             (edits: readonly BoardPipelineDraftEditDocument[]) => Promise<GateStepEditAnswer>;
  readonly onClose:            () => void;
  /** The pencil of a placed gate: "Edit gate" over this dialog, which stays as it was left. */
  readonly onEditGate:         (gateId: BoardGateIdDocument) => void;
  /** "Define a new gate": "New gate", which places the gate in this step on "Add gate". */
  readonly onDefineGate:       (stepKey: BoardGateStepKeyDocument) => void;
  /** "Add a gate" is open as the dialog mounts, as a painted screen draws it. */
  readonly menuIsOpenAtMount?: boolean;
}

const ABOUT_THE_ORDER_OF_THE_GATES = 'The gates run in this order; each must pass.';

const PENCIL = <Icon name="pencil" label={null} />;

function FieldRefusal({ refusal, elementId }: { readonly refusal: string | undefined; readonly elementId?: string }) {
  return refusal === undefined ? null : <p id={elementId} className="board-pipeline-delivers-refusal" role="alert">{refusal}</p>;
}

interface PlacedGateProps {
  readonly row:        PlacedGateRow;
  readonly onEditGate: () => void;
  readonly onRemove:   () => void;
}

function PlacedGate({ row, onEditGate, onRemove }: PlacedGateProps) {
  return (
    <span className="board-pipeline-gate-placed">
      <span className="board-pipeline-gate-placed-name">{row.name}</span>
      <code className="board-pipeline-gate-placed-command">{row.command}</code>
      <span className="board-pipeline-gate-placed-time">{`Typical time here: ${row.timeText}`}</span>
      <IconButton drawing={PENCIL} accessibleName={`Edit gate ${row.name}`} onPress={onEditGate} />
      <IconButton glyph="close" accessibleName={`Remove ${row.name} from this step`} onPress={onRemove} />
    </span>
  );
}

export function GateStepDialog({
  stepKey, definition, figureSources, onSend, onClose, onEditGate, onDefineGate, menuIsOpenAtMount = false
}: GateStepDialogProps) {
  const shape = GateStepDialogModel.shapeOf(stepKey);
  const [reconciled, setReconciled] = useState<GateStepReconciliation>(() => GateStepDialogModel.openingReconciliationOf(definition, stepKey));
  const reconciledNow = GateStepDialogModel.reconciliationOf(reconciled, definition, stepKey);
  if (reconciledNow !== reconciled) setReconciled(reconciledNow);
  const { form } = reconciledNow;
  const [menuIsOpen, setMenuIsOpen] = useState(menuIsOpenAtMount);
  const [forgeRefusal, setForgeRefusal] = useState<GateStepFieldRefusal | null>(null);
  const [isSending, setIsSending] = useState(false);
  const nameRefusalId = useId();
  const refusalAt = (field: GateStepField): string | undefined => (forgeRefusal?.field === field ? forgeRefusal.text : undefined);
  const change = (field: GateStepField, changed: Partial<GateStepReconciliation['form']>): void => {
    setReconciled((before) => ({ ...before, form: { ...before.form, ...changed } }));
    if (forgeRefusal !== null && (forgeRefusal.field === field || forgeRefusal.field === 'step')) setForgeRefusal(null);
  };
  const rows = GateStepDialogModel.placedRowsOf(form, definition, figureSources);
  const offered = GateStepDialogModel.offeredGatesOf(form, definition);
  const reReviewOffLine = GateStepDialogModel.reReviewOffLineOf(definition);
  const reason = isSending ? 'Saving' : GateStepDialogModel.primaryReasonOf(form, forgeRefusal);
  const nameRefusal = form.name.trim() === '' ? 'A name is needed.' : refusalAt('name');
  const save = (): void => {
    if (reason !== undefined) return;
    setIsSending(true);
    void onSend(GateStepDialogModel.editsOf(stepKey, form, definition)).then((answer) => {
      setIsSending(false);
      if (answer.verdict === 'applied') onClose();
      if (answer.verdict === 'refused') setForgeRefusal(GateStepDialogModel.fieldRefusalOf(answer.refusal, answer.field));
    });
  };
  return (
    <PipelineDialogFrame
      title="Edit step"
      subtitle={shape.subtitle}
      isOpen
      onDismiss={onClose}
      width="wide"
      primary={{ label: 'Save', onPress: save, ...(reason === undefined ? {} : { disabledReason: reason }) }}
    >
      <View gap="sixteen">
        <span className="board-pipeline-network-switch-line">
          <Switch accessibleName={shape.switchName} checked={form.isOn} onToggle={() => change('switch', { isOn: !form.isOn })} />
          <span className="board-pipeline-network-switch-label">{shape.switchName}</span>
        </span>
        <FieldRefusal refusal={refusalAt('switch')} />
        <TextField
          label="Name"
          value={form.name}
          onChange={(name) => change('name', { name })}
          {...(nameRefusal === undefined ? {} : { invalid: true, describedBy: nameRefusalId })}
        />
        <FieldRefusal refusal={nameRefusal} elementId={nameRefusalId} />
        <div className="board-pipeline-hook-dialog-field">
          <span className="board-pipeline-delivers-label">Work done by</span>
          <Text>Hephaestus</Text>
        </div>
        <div className="board-pipeline-hook-dialog-field">
          <span className="board-pipeline-delivers-head">
            <span className="board-pipeline-delivers-label">Gates</span>
            <Toggletip label="About the order of the gates">{ABOUT_THE_ORDER_OF_THE_GATES}</Toggletip>
            <Text typeRole="small" muted>{`Typical time, last ${String(figureSources.statistics.runsCountedAtMost)} runs`}</Text>
          </span>
          {shape.gatesNote === null ? null : <Text typeRole="small" muted>{shape.gatesNote}</Text>}
          {rows.length === 0
            ? <Text muted>No gate placed</Text>
            : (
              <ReorderableList
                label="Gates"
                announce={(fromIndex, toIndex) => GateStepDialogModel.announcementOf(rows, fromIndex, toIndex)}
                onReorder={(fromIndex, toIndex) => change('gates', { placedGateIds: GateStepDialogModel.movedGateIdsOf(form.placedGateIds, fromIndex, toIndex) })}
                items={rows.map((row) => ({
                  key:       row.gateId,
                  grabLabel: `Move ${row.name}`,
                  content:   (
                    <PlacedGate
                      row={row}
                      onEditGate={() => onEditGate(row.gateId)}
                      onRemove={() => change('gates', { placedGateIds: form.placedGateIds.filter((gateId) => gateId !== row.gateId) })}
                    />
                  ),
                }))}
              />
            )}
          <Menu
            label="Add a gate"
            trigger="outlined"
            align="start"
            overlays
            isOpen={menuIsOpen}
            onOpenChange={setMenuIsOpen}
            triggerContent={(
              <>
                Add a gate
                <span className="board-pipeline-list-control-chevron"><Icon name="chevron-down" label={null} /></span>
              </>
            )}
          >
            <MenuGroup heading="Not in this step">
              {offered.length === 0
                ? <span className="board-pipeline-list-control-empty">Every gate runs here</span>
                : offered.map((gate) => (
                  <MenuItem
                    key={gate.gateId}
                    label={gate.name}
                    hint={gate.command}
                    closing="return-focus"
                    onChoose={() => change('gates', { placedGateIds: [...form.placedGateIds, gate.gateId] })}
                  />
                ))}
            </MenuGroup>
            <MenuItem label="Define a new gate" closing="keep-focus" onChoose={() => onDefineGate(stepKey)} />
          </Menu>
          <FieldRefusal refusal={refusalAt('gates')} />
        </div>
        <WhenItSaysNo
          variant="gate-step"
          choice={form.failure}
          returnCount={form.returnCount}
          onChoose={(choice) => change('failure', { failure: choice === 'halts-for-you' ? 'halts-for-you' : 'returns-the-work' })}
          onReturnCount={(returnCount) => change('failure', { returnCount })}
          {...(refusalAt('failure') === undefined ? {} : { returnCountRefusal: refusalAt('failure') ?? '' })}
        />
        {shape.hasReReview
          ? (
            <div className="board-pipeline-hook-dialog-field">
              <span className="board-pipeline-delivers-label">Re-review after a conflict</span>
              <span className="board-pipeline-stepper-line">
                <Text>when the conflict fix is over</Text>
                <NumberStepper
                  accessibleName="Re-review after a conflict, in lines"
                  value={form.reReviewThresholdLines}
                  step={1}
                  minimum={1}
                  unitText="lines"
                  lowerLabel="Lower the threshold"
                  raiseLabel="Raise the threshold"
                  disabled={reReviewOffLine !== null}
                  onChange={(reReviewThresholdLines) => change('reReview', { reReviewThresholdLines })}
                />
                <Text>lines</Text>
              </span>
              {reReviewOffLine === null ? null : <p className="board-pipeline-when-it-says-no-line">{reReviewOffLine}</p>}
              <FieldRefusal refusal={refusalAt('reReview')} />
            </div>
          )
          : null}
        {forgeRefusal?.field === 'step'
          ? <p className="board-pipeline-failure-box" role="alert"><span className="board-pipeline-failure-box-words">{forgeRefusal.text}</span></p>
          : null}
      </View>
    </PipelineDialogFrame>
  );
}
