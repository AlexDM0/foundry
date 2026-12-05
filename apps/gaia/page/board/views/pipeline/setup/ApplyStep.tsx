/**
 * The setup's Apply step in its frame, with no agent panel: the facts open, the one commit's files, the version, where tickets are kept and
 * "Stored in" with "Change", which opens the storage dialog. While a pipeline is applied the primary reads "Applying" and "Back" and
 * "Change" wait; a refusal stands above the footer with forge's sentence.
 */
import { useState } from 'react';

import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  BusyIndicator,
  Button,
  FactList,
  type Fact
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { useControlCommandSequence }                                    from '../../../shared/commands/ControlCommandSender.ts';
import { usePaintedPipelineScreen, useVersionsReading }                 from '../PipelineRecordReading.ts';
import { StorageDialog }                                                from '../storage/StorageDialog.tsx';
import { useArtifactStorages }                                          from '../storage/StorageReading.ts';
import { ApplyStepModel, CHANGE_TAKES_EFFECT_AT_APPLY, MAIN_LINE_NAME } from './ApplyStepModel.ts';
import { SetupFrame, type SetupFrameSurroundings }                      from './SetupFrame.tsx';

export interface ApplyStepProps {
  readonly setup:       BoardPipelineSetupDocument;
  readonly frame:       SetupFrameSurroundings;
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

function RefusalBox({ refusalText }: { readonly refusalText: string }) {
  return (
    <div className="board-pipeline-failure-box" role="alert">
      <span className="board-pipeline-failure-box-words">
        <span className="board-pipeline-failure-box-title">{refusalText}</span>
      </span>
    </div>
  );
}

export function ApplyStep({ setup, frame, ticketCount }: ApplyStepProps) {
  const { setupId } = setup.record;
  const versions = useVersionsReading(`setup:${setupId}`);
  const storages = useArtifactStorages();
  const storageDialogIsPainted = usePaintedPipelineScreen().storageDialog !== undefined;
  const [storageDialogIsOpen, setStorageDialogIsOpen] = useState(storageDialogIsPainted);
  const apply = useControlCommandSequence();
  const storageChange = useControlCommandSequence();
  const isApplying = ApplyStepModel.isApplyingOf(setup, apply.isSending);
  const refusalText = isApplying ? null : ApplyStepModel.refusalTextOf(setup, apply.refusal);
  const heldLine = ApplyStepModel.heldLineOf(setup);
  const { storageAdapterId, committedPaths } = setup.apply;
  const storage = ApplyStepModel.storageFactsOf(storageAdapterId, storages);
  const facts: Fact[] = [
    { label: 'Commits', value: <CommittedFiles committedPaths={committedPaths} /> },
    { label: 'Pipeline', value: ApplyStepModel.versionTextOf(versions.state === 'read' ? versions.reading : null) },
    { label: 'Tickets', value: storage.description },
    {
      label: 'Stored in',
      value: (
        <span className="board-pipeline-artifacts-foot">
          <span>{storage.name}</span>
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
  const primary = isApplying
    ? <Button label="Applying" leading={<BusyIndicator shape="spinner" accessibleName="Applying" />} emphasis="primary" busy />
    : (
      <Button
        label="Apply pipeline"
        emphasis="primary"
        disabled={!apply.canSend}
        onPress={() => void apply.sendCommands([ApplyStepModel.applyCommandOf(setup)])}
      />
    );
  return (
    <SetupFrame
      {...frame}
      setup={setup}
      step="apply"
      panel={null}
      primary={primary}
      backIsHeld={isApplying}
      aboveFooter={refusalText === null ? null : <RefusalBox refusalText={refusalText} />}
    >
      <FactList layout="table" facts={facts} />
      {heldLine === null ? null : <p className="board-pipeline-edit-waiting" role="status">{heldLine}</p>}
      {storageChange.refusal === null ? null : <p className="board-pipeline-edit-failure" role="status">{`Not changed: ${storageChange.refusal}`}</p>}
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
    </SetupFrame>
  );
}
