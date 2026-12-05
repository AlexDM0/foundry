/**
 * The setup's own items in the forge bar's "More for this forge": "Stop the setup", which stops the pipeline agent while it runs, and
 * "Start over", which asks in the danger strip in its place before forge drops the setup's answers and drafts.
 */
import { useState } from 'react';

import { PAGE_CONTRACT_VERSIONS }          from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }       from '../../@types/board/BoardCommandDocument.ts';
import type { BoardPipelineSetupDocument } from '../../@types/board/BoardPipelineDocuments.ts';
import { ConfirmStrip, MenuItem }          from '../../lib/design-system/DesignSystemInterface.ts';
import { CommandButton }                   from '../shared/commands/CommandButton.tsx';
import { useControlCommand }               from '../shared/commands/ControlCommandSender.ts';

export interface SetupForgeMenuItemsProps {
  readonly setup: Pick<BoardPipelineSetupDocument, 'record' | 'agentJobState'>;
}

/** The pipeline agent's job while it is on the board; nothing to stop once it ended or before it started. */
function stopCommandOf(setup: SetupForgeMenuItemsProps['setup']): BoardCommandDocument | null {
  const { agentJobId } = setup.record;
  if (agentJobId === null || setup.agentJobState === null) return null;
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'job-stop', jobId: agentJobId, mode: 'stop'
  };
}

function startOverCommandOf(setupId: string): BoardCommandDocument {
  return { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-start-over', setupId };
}

export function SetupForgeMenuItems({ setup }: SetupForgeMenuItemsProps) {
  const [startOverIsAsked, setStartOverIsAsked] = useState(false);
  const stopSender = useControlCommand(stopCommandOf(setup));
  return (
    <>
      <MenuItem label="Stop the setup" disabled={!stopSender.enabled} closing="return-focus" onChoose={() => void stopSender.send()} />
      {startOverIsAsked
        ? (
          <ConfirmStrip
            label="Confirm starting over"
            question="Start the setup over?"
            consequence="Its answers, research and drafts are dropped; nothing in the repository changes."
            tone="danger"
            confirm={<CommandButton label="Start over" command={startOverCommandOf(setup.record.setupId)} danger compact />}
            cancelLabel="Cancel"
            onCancel={() => setStartOverIsAsked(false)}
          />
        )
        : <MenuItem label="Start over" closing="stays-open" onChoose={() => setStartOverIsAsked(true)} />}
    </>
  );
}
