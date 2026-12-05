/**
 * The setup agent panel's composer: the chip that names what the next message is about with its remove button, the textarea and "Send".
 * It is closed while the agent has not started or has ended; a sent message clears the text and the chip.
 */
import { useState } from 'react';

import {
  Button,
  IconButton,
  Row,
  Tag
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { useControlCommand }                            from '../../../shared/commands/ControlCommandSender.ts';
import { SetupAgentPanelModel }                         from './SetupAgentPanelModel.ts';
import { type SetupComposerChip, useSetupComposerChip } from './SetupComposerChip.ts';

export interface SetupAgentComposerProps {
  readonly agentJobId:  string | null;
  readonly isOpen:      boolean;
  /** Told of a message sent with its chip, as Research marks the finding a correction is about. */
  readonly onChipSent?: (chip: SetupComposerChip) => void;
}

export function SetupAgentComposer({ agentJobId, isOpen, onChipSent }: SetupAgentComposerProps) {
  const [text, setText] = useState('');
  const { chip, setChip } = useSetupComposerChip();
  const command = isOpen ? SetupAgentPanelModel.messageCommandOf(agentJobId, chip, text) : null;
  const sender = useControlCommand(command, {
    onApplied: () => {
      if (chip !== null) onChipSent?.(chip);
      setText('');
      setChip(null);
    },
  });
  return (
    <div className="board-composer">
      {chip === null ? null : (
        <Row centerY gap="four">
          <Tag text={SetupAgentPanelModel.chipTextOf(chip)} tone="neutral" chip />
          <IconButton glyph="close" accessibleName={`Remove ${SetupAgentPanelModel.chipTextOf(chip)}`} onPress={() => setChip(null)} />
        </Row>
      )}
      <div className="board-composer-entry">
        <textarea
          className="board-textarea board-composer-input"
          aria-label="Message the pipeline agent"
          placeholder={SetupAgentPanelModel.composerPlaceholder}
          value={text}
          disabled={!isOpen}
          onChange={(event) => setText(event.target.value)}
        />
        <Button label="Send" disabled={!sender.enabled} onPress={() => void sender.send()} />
      </div>
      {sender.refusal === null ? null : <span className="board-refusal" role="status">{sender.refusal}</span>}
    </div>
  );
}
