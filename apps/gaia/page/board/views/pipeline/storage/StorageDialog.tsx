/**
 * "Where tickets' artifacts are stored": a radio card per storage installed on the machine. On a board that has tickets, picking another
 * storage replaces the foot with the one question, Store or Keep; on a board without any, Save puts the choice in the draft.
 */
import { useState } from 'react';

import {
  Button,
  ChoiceInput,
  ChoiceOption,
  Dialog,
  Tag,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { usePaintedPipelineScreen } from '../PipelineRecordReading.ts';
import {
  CHANGE_TAKES_EFFECT,
  SAVE_DISABLED_REASON,
  STORAGE_DIALOG_SUBTITLE,
  STORAGE_DIALOG_TITLE,
  StorageDialogModel
} from './StorageDialogModel.ts';
import { useArtifactStorages } from './StorageReading.ts';

export interface StorageDialogProps {
  readonly inUseAdapterId:   string;
  readonly ticketCount:      number;
  /** Puts the storage in the draft; the dialog closes. */
  readonly onStore:          (adapterId: string) => void;
  readonly onClose:          () => void;
  /** When the choice takes effect, said in the question a board with tickets asks; edit mode's "Update pipeline" by default. */
  readonly takesEffectLine?: string;
}

const CHOICE_GROUP_NAME = 'ticket-artifact-storage';

export function StorageDialog({
  inUseAdapterId, ticketCount, onStore, onClose, takesEffectLine = CHANGE_TAKES_EFFECT
}: StorageDialogProps) {
  const painted = usePaintedPipelineScreen().storageDialog;
  const reading = useArtifactStorages();
  const [pickedAdapterId, setPickedAdapterId] = useState(painted?.pickedAdapterId ?? inUseAdapterId);
  const asksBeforeSaving = StorageDialogModel.asksBeforeSaving(ticketCount);
  const asksNow = asksBeforeSaving && pickedAdapterId !== inUseAdapterId;
  const saveIsEnabled = StorageDialogModel.saveIsEnabled(pickedAdapterId, inUseAdapterId);
  const question = reading.state === 'read' ? StorageDialogModel.questionOf(reading.storages, pickedAdapterId, inUseAdapterId) : null;
  const foot = asksNow && question !== null
    ? (
      <div className="board-pipeline-storage-question" role="group" aria-label="Confirm the change of storage">
        <span className="board-pipeline-storage-question-words">
          <Text bold>{question.question}</Text>
          <Text typeRole="small" muted>{takesEffectLine}</Text>
        </span>
        <Button label={question.keepLabel} onPress={() => setPickedAdapterId(inUseAdapterId)} />
        <Button label={question.storeLabel} emphasis="primary" onPress={() => onStore(pickedAdapterId)} />
      </div>
    )
    : (
      <div className="board-pipeline-storage-foot">
        {saveIsEnabled ? null : <Text typeRole="small" muted>{SAVE_DISABLED_REASON}</Text>}
        <Button label="Cancel" onPress={onClose} />
        <Button label="Save" emphasis="primary" disabled={!saveIsEnabled || asksBeforeSaving} onPress={() => onStore(pickedAdapterId)} />
      </div>
    );
  return (
    <Dialog
      title={STORAGE_DIALOG_TITLE}
      description={STORAGE_DIALOG_SUBTITLE}
      isOpen
      onDismiss={onClose}
      closeLabel="Close"
      width="standard"
      foot={foot}
    >
      <fieldset className="board-pipeline-storage-choices">
        <legend className="board-pipeline-storage-legend">Stored in</legend>
        {reading.state === 'reading' ? <Text muted>Reading the storages installed on this machine…</Text> : null}
        {reading.state === 'failed' ? <p className="board-pipeline-storage-failure" role="status">{reading.sentence}</p> : null}
        {reading.state === 'read'
          ? (
            <ul className="board-pipeline-storage-list">
              {StorageDialogModel.choicesOf(reading.storages, inUseAdapterId).map((choice) => (
                <li key={choice.adapterId}>
                  <ChoiceOption
                    label={choice.label}
                    description={choice.description}
                    chosen={choice.adapterId === pickedAdapterId}
                    variant="card"
                    {...(choice.isInUse ? { marks: <Tag tone="neutral" text="In use" /> } : {})}
                    input={(
                      <ChoiceInput
                        type="radio"
                        name={CHOICE_GROUP_NAME}
                        checked={choice.adapterId === pickedAdapterId}
                        accessibleName={choice.label}
                        disabled={choice.isDisabled}
                        onChange={() => setPickedAdapterId(choice.adapterId)}
                      />
                    )}
                  />
                </li>
              ))}
            </ul>
          )
          : null}
      </fieldset>
    </Dialog>
  );
}
