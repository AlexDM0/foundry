/**
 * The setup's Apply step: "Apply this pipeline?" with its facts open, what the one commit holds, the version, where tickets are kept and
 * "Stored in" with "Change", which opens the storage dialog over the step. While a pipeline is applied the primary reads "Applying" and
 * "Back" and "Change" wait; a refusal stands above the footer with forge's sentence, and the step stays as it was. No agent panel.
 */
import { useState } from 'react';

import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  ActionBar,
  BusyIndicator,
  Button,
  FactList,
  Text,
  Toggletip,
  type Fact
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { useControlCommand, useControlCommandSequence } from '../../../shared/commands/ControlCommandSender.ts';
import { useVersionsReading }                           from '../PipelineRecordReading.ts';
import { StorageDialog }                                from '../storage/StorageDialog.tsx';
import { useArtifactStorages }                          from '../storage/StorageReading.ts';
import {
  ABOUT_APPLYING,
  APPLY_STEP_TITLE,
  ApplyStepModel,
  CHANGE_TAKES_EFFECT_AT_APPLY,
  MAIN_LINE_NAME
} from './ApplyStepModel.ts';
import { PipelineStepModel } from './PipelineStepModel.ts';

export interface ApplyStepProps {
  readonly setup:       BoardPipelineSetupDocument;
  /** How many tickets the board has: a board that has any asks once before another storage goes into the draft. */
  readonly ticketCount: number;
}

function CommittedFiles({ committedPaths }: { readonly committedPaths: readonly string[] }) {
  const countText = ApplyStepModel.committedCountTextOf(committedPaths);
  if (countText === null) return <span>Nothing: no board artifact changes</span>;
  return (
    <span className="board-pipeline-view-detail-lines">
      <span>
        {`${countText}, as one commit to `}
        <code className="board-pipeline-view-chip">{MAIN_LINE_NAME}</code>
      </span>
      <span className="board-pipeline-view-chips">
        {committedPaths.map((path) => <code key={path} className="board-pipeline-view-chip">{path}</code>)}
      </span>
    </span>
  );
}

export function ApplyStep({ setup, ticketCount }: ApplyStepProps) {
  const { setupId } = setup.record;
  const versions = useVersionsReading(`setup:${setupId}`);
  const storages = useArtifactStorages();
  const [storageDialogIsOpen, setStorageDialogIsOpen] = useState(false);
  const apply = useControlCommandSequence();
  const storageChange = useControlCommandSequence();
  const back = useControlCommand(PipelineStepModel.openStepCommandOf(setupId, 'pipeline'));
  const isApplying = ApplyStepModel.isApplyingOf(setup, apply.isSending);
  const refusalText = isApplying ? null : ApplyStepModel.refusalTextOf(setup, apply.refusal);
  const heldLine = ApplyStepModel.heldLineOf(setup);
  const { storageAdapterId, committedPaths } = setup.apply;
  const storage = storageAdapterId === null ? null : ApplyStepModel.storageFactsOf(storageAdapterId, storages.state === 'read' ? storages.storages : null);
  const facts: Fact[] = [
    { label: 'Commits', value: <CommittedFiles committedPaths={committedPaths} /> },
    { label: 'Pipeline', value: ApplyStepModel.versionTextOf(versions.state === 'read' ? versions.reading : null) },
    { label: 'Tickets', value: storage?.description ?? 'Reading where they are kept…' },
    {
      label: 'Stored in',
      value: (
        <span className="board-pipeline-artifacts-foot">
          <span>{storage?.name ?? 'Not chosen yet'}</span>
          <Button
            label="Change"
            accessibleName="Change where artifacts are stored"
            compact
            disabled={isApplying || storageAdapterId === null || !storageChange.canSend}
            onPress={() => setStorageDialogIsOpen(true)}
          />
        </span>
      ),
    },
  ];
  return (
    <div className="board-pipeline-view" data-setup-step="apply">
      <div className="board-pipeline-view-main">
        <div className="board-pipeline-edit-head">
          <Text typeRole="display" element="h2">{APPLY_STEP_TITLE}</Text>
          <Toggletip label="About applying">{ABOUT_APPLYING}</Toggletip>
        </div>
        <FactList layout="table" facts={facts} />
        {heldLine === null ? null : <p className="board-pipeline-edit-waiting" role="status">{heldLine}</p>}
        {storageChange.refusal === null ? null : <p className="board-pipeline-edit-failure" role="status">{`Not changed: ${storageChange.refusal}`}</p>}
      </div>
      <div className="board-pipeline-view-footer">
        {refusalText === null
          ? null
          : (
            <div className="board-pipeline-failure-box" role="alert">
              <span className="board-pipeline-failure-box-words">
                <span className="board-pipeline-failure-box-title">{refusalText}</span>
              </span>
            </div>
          )}
        <ActionBar
          label="The setup's step"
          start={(
            <>
              <Button label="Back" disabled={isApplying || !back.enabled} busy={back.isSending} onPress={() => void back.send()} />
              {back.refusal === null ? null : <span className="board-pipeline-edit-failure" role="status">{back.refusal}</span>}
            </>
          )}
          end={isApplying
            ? <Button label="Applying" leading={<BusyIndicator shape="spinner" accessibleName="Applying" />} emphasis="primary" busy />
            : (
              <Button
                label="Apply pipeline"
                emphasis="primary"
                disabled={!apply.canSend}
                onPress={() => void apply.sendCommands([ApplyStepModel.applyCommandOf(setup)])}
              />
            )}
        />
      </div>
      {storageDialogIsOpen && storageAdapterId !== null
        ? (
          <StorageDialog
            inUseAdapterId={storageAdapterId}
            ticketCount={ticketCount}
            takesEffectLine={CHANGE_TAKES_EFFECT_AT_APPLY}
            onClose={() => setStorageDialogIsOpen(false)}
            onStore={(adapterId) => {
              setStorageDialogIsOpen(false);
              void storageChange.sendCommands([ApplyStepModel.storageEditCommandOf(setup, adapterId)]);
            }}
          />
        )
        : null}
    </div>
  );
}
