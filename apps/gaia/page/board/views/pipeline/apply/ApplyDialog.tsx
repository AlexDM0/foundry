/**
 * The first Apply: the board starts using the pipeline as the flow shows it, resuming if "Resume the board" stays on. While Apply commits
 * `forge/constitution.md` first the dialog shows the pending state. A refusal the forge serves names its tickets, each a link to its detail.
 */
import { useState }                        from 'react';
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  Callout,
  Dialog,
  Text,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { useBoardHrefOf }                          from '../../../shared/routing/BoardRouteLinks.ts';
import { ApplyDialogModel, type ApplyRefusalView } from './ApplyDialogModel.ts';
import { ApplyFoot, ApplyPendingState }            from './ApplyPendingState.tsx';

export interface ApplyDialogProps {
  readonly setup:              BoardPipelineSetupDocument;
  readonly pendingTicketCount: number;
  /** Null when the facts carry no concurrency. */
  readonly concurrencyLimit:   number | null;
  readonly onClose:            () => void;
  /** Called with the board's resume choice once Hephaestus took the Apply. */
  readonly onApplySent?:       (resumesBoard: boolean) => void;
}

function ApplyRefusal({ refusal }: { readonly refusal: ApplyRefusalView }) {
  const hrefOf = useBoardHrefOf();
  return (
    <div role="alert">
      <Callout tone="error" title={refusal.title} titleElement="h3">
        <View gap="six">
          <Text element="p">{refusal.text}</Text>
          <span className="board-pipeline-apply-ticket-links">
            {refusal.ticketLinks.map((link) => <a key={link.ticketId} href={hrefOf(link.route)}>{link.text}</a>)}
          </span>
        </View>
      </Callout>
    </div>
  );
}

export function ApplyDialog({
  setup, pendingTicketCount, concurrencyLimit, onClose, onApplySent
}: ApplyDialogProps) {
  const { record, applyState } = setup;
  const [resumesBoard, setResumesBoard] = useState(applyState?.resumesBoard ?? true);
  const constitutionNote = ApplyDialogModel.constitutionNoteOf(record);
  const choosesResume = applyState === null || applyState.state === 'refused';
  const refusal = ApplyDialogModel.applyRefusalOf(setup.applyRefusal);
  return (
    <Dialog
      title="Apply the pipeline?"
      description={ApplyDialogModel.description}
      isOpen
      onDismiss={onClose}
      closeLabel="Close"
      width="standard"
      foot={(
        <ApplyFoot
          setupId={record.setupId}
          applyState={applyState}
          closeLabel="Cancel"
          onClose={onClose}
          applyLabel="Apply"
          applyCommand={ApplyDialogModel.applyCommandOf(record, resumesBoard)}
          {...(onApplySent === undefined ? {} : { onApplySent: () => onApplySent(resumesBoard) })}
          {...(refusal === null ? {} : { applyWaitsFor: refusal.disabledReason })}
        />
      )}
    >
      <View gap="eighteen">
        {refusal === null ? null : <ApplyRefusal refusal={refusal} />}
        {constitutionNote === null ? null : <Text element="p" muted>{constitutionNote}</Text>}
        {choosesResume && refusal === null
          ? (
            <View gap="eight">
              <Text typeRole="small" subtle>What starts</Text>
              <label className="board-pipeline-apply-resume">
                <input type="checkbox" checked={resumesBoard} onChange={(event) => setResumesBoard(event.currentTarget.checked)} />
                <View>
                  <Text bold>Resume the board</Text>
                  <Text muted>{ApplyDialogModel.resumeTextOf(pendingTicketCount, concurrencyLimit)}</Text>
                </View>
              </label>
            </View>
          )
          : null}
        {applyState === null
          ? null
          : <ApplyPendingState applyState={applyState} constitutionMarkdown={record.constitution?.markdown ?? null} />}
      </View>
    </Dialog>
  );
}
