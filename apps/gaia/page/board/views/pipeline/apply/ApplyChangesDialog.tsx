/**
 * Apply changes on a running board: the changes as rows, the version line and the tickets in flight; Apply sends `pipeline-apply` without
 * resuming the board, and a refusal shows verbatim with nothing else offered.
 */
import type { BoardAppliedPipelineDocument, BoardPipelineFlowDocument, BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { ChangeRow, Dialog, View }                                                                  from '../../../../lib/design-system/DesignSystemInterface.ts';
import { ApplyChangesDialogModel }                                                                  from './ApplyChangesDialogModel.ts';
import { ApplyFoot, ApplyPendingState }                                                             from './ApplyPendingState.tsx';
import { InFlightNote }                                                                             from './InFlightNote.tsx';

export interface ApplyChangesDialogProps {
  readonly setup:        BoardPipelineSetupDocument;
  readonly flow:         BoardPipelineFlowDocument;
  readonly pipeline:     BoardAppliedPipelineDocument | undefined;
  readonly onClose:      () => void;
  /** Called once Hephaestus took the Apply, which never resumes the board. */
  readonly onApplySent?: () => void;
}

export function ApplyChangesDialog({
  setup, flow, pipeline, onClose, onApplySent
}: ApplyChangesDialogProps) {
  const { record, applyState } = setup;
  const rows = ApplyChangesDialogModel.changeRowsOf(flow.changeList, flow);
  const appliedRevision = ApplyChangesDialogModel.appliedRevisionOf(pipeline);
  return (
    <Dialog
      title={ApplyChangesDialogModel.titleOf(rows.length)}
      description={ApplyChangesDialogModel.versionLineOf(appliedRevision)}
      isOpen
      onDismiss={onClose}
      closeLabel="Close"
      width="standard"
      foot={(
        <ApplyFoot
          setupId={record.setupId}
          applyState={applyState}
          closeLabel="Back"
          onClose={onClose}
          applyLabel={ApplyChangesDialogModel.applyLabelOf(rows.length)}
          applyCommand={ApplyChangesDialogModel.applyCommandOf(record)}
          {...(onApplySent === undefined ? {} : { onApplySent })}
        />
      )}
    >
      <View gap="eighteen">
        <ul className="board-pipeline-apply-changes-rows" aria-label="Changes to apply">
          {rows.map((row) => (
            <li key={row.field} className="board-pipeline-apply-changes-row">
              <ChangeRow change={row.change} title={row.title} location={row.location} density="row" />
            </li>
          ))}
        </ul>
        <InFlightNote
          ticketIds={flow.ticketIdsInFlight}
          lead={ApplyChangesDialogModel.inFlightLeadOf(flow.ticketIdsInFlight.length)}
          text={ApplyChangesDialogModel.inFlightTextOf(appliedRevision)}
        />
        {applyState === null ? null : <ApplyPendingState applyState={applyState} constitutionMarkdown={record.constitution?.markdown ?? null} />}
      </View>
    </Dialog>
  );
}
