/**
 * "Change the agent" over Billing: the vendors forge runs, the chosen one checked, and the program this forge starts, each change kept
 * on the setup record as it is made. "Done" keeps the choice shown: this machine's program, shown chosen while the record names none.
 */
import { useId }                         from 'react';
import type { BoardAgentDocument }       from '../../../../@types/board/BoardAgentDocuments.ts';
import type { BoardSetupRecordDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  Button,
  ChoiceInput,
  ChoiceOption,
  Dialog,
  Tag,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { CommandWaitShown }                    from '../../../shared/commands/CommandWaitPanel.tsx';
import { useControlCommandSequence }           from '../../../shared/commands/ControlCommandSender.ts';
import { AgentChoiceModel }                    from './AgentChoiceModel.ts';
import { AgentProgramPanel, useProgramChoice } from './AgentProgramPanel.tsx';

export interface AgentChangeDialogProps {
  readonly agent:     BoardAgentDocument;
  readonly record:    Pick<BoardSetupRecordDocument, 'setupId' | 'agent'>;
  readonly project:   string;
  readonly isOpen:    boolean;
  readonly onDismiss: () => void;
}

function VendorChoice({ agent, chosenVendor }: { readonly agent: BoardAgentDocument; readonly chosenVendor: string | null }) {
  const groupName = useId();
  const laterVendorsText = AgentChoiceModel.laterVendorsTextOf(agent);
  return (
    <section className="board-agent-vendors" aria-label="The agent's vendor">
      {AgentChoiceModel.vendorCardsOf(agent).map((card) => (
        <ChoiceOption
          key={card.vendor}
          label={card.label}
          description={card.description}
          chosen={card.vendor === chosenVendor}
          variant="card"
          tone="question"
          marks={card.programIsFound ? <Tag text="Found" tone="neutral" /> : <Tag text="Not found" tone="warn" />}
          input={(
            <ChoiceInput type="radio" name={groupName} checked={card.vendor === chosenVendor} accessibleName={card.label} onChange={() => undefined} />
          )}
        />
      ))}
      {laterVendorsText === null ? null : <Text typeRole="small" muted element="p">{laterVendorsText}</Text>}
    </section>
  );
}

export function AgentChangeDialog({
  agent, record, project, isOpen, onDismiss
}: AgentChangeDialogProps) {
  const programChoice = useProgramChoice(agent);
  const sender = useControlCommandSequence();
  const target = { kind: 'setup', setupId: record.setupId } as const;
  const shownChoice = AgentChoiceModel.shownChoiceOf(agent, record.agent);
  const shownChoiceCommands = AgentChoiceModel.shownChoiceCommandsOf(agent, record.agent, target);
  const displayName = AgentChoiceModel.displayNameOf(agent, shownChoice?.vendor ?? null);
  const done = async (): Promise<void> => {
    if (shownChoiceCommands.length === 0 || await sender.sendCommands(shownChoiceCommands)) onDismiss();
  };
  const foot = (
    <span className="board-control">
      <Button label="Done" disabled={shownChoiceCommands.length > 0 && !sender.canSend} onPress={() => void done()} />
      <CommandWaitShown
        isSending={sender.isSending}
        controlName="Done"
        wait={AgentChoiceModel.programCheckWaitOf(displayName, `saves it as the setup's ${displayName}`)}
      />
      {sender.refusal === null ? null : <span className="board-refusal" role="status">{sender.refusal}</span>}
    </span>
  );
  return (
    <Dialog
      title="Change the agent"
      isOpen={isOpen}
      onDismiss={onDismiss}
      closeLabel="Close"
      width="wide"
      foot={foot}
    >
      <VendorChoice agent={agent} chosenVendor={AgentChoiceModel.chosenVendorOf(agent, shownChoice)} />
      <AgentProgramPanel
        agent={agent}
        choice={shownChoice}
        target={target}
        project={project}
        programChoice={programChoice}
        foldsWhereForgeLooked
        choiceIsShownOnly={record.agent === null}
      />
    </Dialog>
  );
}
