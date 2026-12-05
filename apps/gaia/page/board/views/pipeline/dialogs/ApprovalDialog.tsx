/**
 * "Edit approval": its switch, its name, who does its work, its two lists and "Show me", and at Approve the code the threshold for asking
 * again after the merge. Save sends one command of the draft; a refusal of the forge is drawn under the field it falls at, and the dialog
 * stays open.
 */
import { useState } from 'react';

import type { BoardApprovalStepKeyDocument, BoardPipelineDraftEditDocument, BoardPipelineRecordDefinitionDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  NumberStepper,
  Switch,
  Text,
  TextField,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { PipelineDialogFrame }                                                    from '../parts/PipelineDialogFrame.tsx';
import { SignOffLists }                                                           from '../parts/SignOffLists.tsx';
import { NOTES_OF_EARLIER_REVIEWS, THE_CODE_OF_THE_TICKET, type SignOffListName } from '../parts/SignOffListsModel.ts';
import {
  APPROVE_THE_CODE,
  type ApprovalFieldRefusal,
  type ApprovalForm,
  ApprovalDialogModel
} from './ApprovalDialogModel.ts';

/** How the forge answered the dialog's edits: applied, refused with its sentence and the field it names, or not sent. */
export type ApprovalEditAnswer =
  | { readonly verdict: 'applied' }
  | { readonly verdict: 'refused'; readonly refusal: string; readonly field: string | null }
  | { readonly verdict: 'not-sent' };

export interface ApprovalDialogProps {
  readonly stepKey:            BoardApprovalStepKeyDocument;
  readonly definition:         BoardPipelineRecordDefinitionDocument;
  readonly onSend:             (edits: readonly BoardPipelineDraftEditDocument[]) => Promise<ApprovalEditAnswer>;
  readonly onClose:            () => void;
  /** The list whose menu a painted screen draws open. */
  readonly menuIsOpenAtMount?: SignOffListName;
}

const APPROVE_THE_CODE_FIXED_ROWS: Readonly<Record<SignOffListName, string>> = {
  mustSignOff: THE_CODE_OF_THE_TICKET,
  alsoSee:     NOTES_OF_EARLIER_REVIEWS,
};

const LIST_FIELDS: readonly ApprovalFieldRefusal['field'][] = ['mustSignOff', 'alsoSee', 'showMe'];

function FieldRefusal({ refusal }: { readonly refusal: string | undefined }) {
  return refusal === undefined ? null : <p className="board-pipeline-delivers-refusal" role="alert">{refusal}</p>;
}

export function ApprovalDialog({
  stepKey, definition, onSend, onClose, menuIsOpenAtMount
}: ApprovalDialogProps) {
  const [form, setForm] = useState<ApprovalForm>(() => ApprovalDialogModel.formOf(stepKey, definition));
  const [forgeRefusal, setForgeRefusal] = useState<ApprovalFieldRefusal | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isCodeApproval = stepKey === APPROVE_THE_CODE;
  const refusalAt = (field: ApprovalFieldRefusal['field']): string | undefined => (forgeRefusal?.field === field ? forgeRefusal.text : undefined);
  const change = (changed: Partial<ApprovalForm>): void => {
    setForm((before) => ({ ...before, ...changed }));
    setForgeRefusal(null);
  };
  const listRefusals = forgeRefusal !== null && LIST_FIELDS.includes(forgeRefusal.field) ? { [forgeRefusal.field]: forgeRefusal.text } : {};
  const reason = isSending ? 'Saving' : ApprovalDialogModel.primaryReasonOf(stepKey, form, forgeRefusal);
  const save = (): void => {
    if (reason !== undefined) return;
    setIsSending(true);
    void onSend(ApprovalDialogModel.editsOf(stepKey, form, definition)).then((answer) => {
      setIsSending(false);
      if (answer.verdict === 'applied') onClose();
      if (answer.verdict === 'refused') setForgeRefusal(ApprovalDialogModel.fieldRefusalOf(answer.refusal, answer.field));
    });
  };
  const threshold = isCodeApproval
    ? (
      <div className="board-pipeline-hook-dialog-field">
        <span className="board-pipeline-delivers-label">Asked again after the merge</span>
        <span className="board-pipeline-approval-threshold">
          <Text>when an agent&apos;s change at the merge is over</Text>
          <NumberStepper
            accessibleName="Asked again after the merge, in lines"
            value={form.thresholdLines}
            step={1}
            minimum={1}
            unitText="lines"
            lowerLabel="Lower the threshold"
            raiseLabel="Raise the threshold"
            onChange={(thresholdLines) => change({ thresholdLines })}
          />
          <Text>lines</Text>
        </span>
        <FieldRefusal refusal={refusalAt('threshold')} />
      </div>
    )
    : null;
  return (
    <PipelineDialogFrame
      title="Edit approval"
      subtitle={ApprovalDialogModel.subtitleOf(stepKey)}
      isOpen
      onDismiss={onClose}
      width="wide"
      primary={{ label: 'Save', onPress: save, ...(reason === undefined ? {} : { disabledReason: reason }) }}
    >
      <View gap="sixteen">
        {isCodeApproval
          ? null
          : (
            <span className="board-pipeline-network-switch-line">
              <Switch accessibleName="Ask for this approval" checked={form.isOn} onToggle={() => change({ isOn: !form.isOn })} />
              <span className="board-pipeline-network-switch-label">Ask for this approval</span>
            </span>
          )}
        <TextField label="Name" value={form.name} onChange={(name) => change({ name })} />
        <FieldRefusal refusal={refusalAt('name')} />
        <div className="board-pipeline-hook-dialog-field">
          <span className="board-pipeline-delivers-label">Work done by</span>
          <Text>You</Text>
        </div>
        <SignOffLists
          lists={form}
          offers={ApprovalDialogModel.offersOf(stepKey, definition)}
          onChange={(lists) => change(lists)}
          {...(isCodeApproval ? { fixedRows: APPROVE_THE_CODE_FIXED_ROWS, showMeHint: 'For the artifacts only' } : {})}
          underMustSignOff={threshold}
          refusals={listRefusals}
          {...(menuIsOpenAtMount === undefined ? {} : { menuIsOpenAtMount })}
        />
        {forgeRefusal?.field === 'approval'
          ? <p className="board-pipeline-failure-box" role="alert"><span className="board-pipeline-failure-box-words">{forgeRefusal.text}</span></p>
          : null}
      </View>
    </PipelineDialogFrame>
  );
}
