/**
 * A track's kind and the switch to the other: now, or after one of its tickets lands, which waits as "Becomes a normal track after #226
 * lands" until Change or Remove. The tickets a switch regates are listed before User switches.
 */
import { useId, useState } from 'react';

import { PAGE_CONTRACT_VERSIONS }    from '../../../../src/shared/constants/PageContractVersions.ts';
import { TitledBlock }               from '../../../lib/design-system/DesignSystemInterface.ts';
import { TrackChipUtil }             from '../../chips/TrackChipUtil.ts';
import { TrackOfferButton }          from './TrackCard.tsx';
import type { TrackKindSwitchModel } from './TrackPageModel.ts';

const COMMAND_VERSION = PAGE_CONTRACT_VERSIONS.gaiaBoardCommand;

const GATES_RUN_TEXTS = { normal: 'it runs the board\'s gates.', proto: 'it runs its own gates.' } as const;

/** The select's value for a switch applied now, which no ticket id can be. */
const NOW_CHOICE = 'now';

export interface TrackKindSwitchProps {
  readonly epicKey:    string;
  readonly kindSwitch: TrackKindSwitchModel;
}

export function TrackKindSwitch({ epicKey, kindSwitch }: TrackKindSwitchProps) {
  const [whenChoice, setWhenChoice] = useState(NOW_CHOICE);
  const whenId = useId();
  const afterTicketId = whenChoice === NOW_CHOICE || !kindSwitch.afterTicketIds.includes(whenChoice) ? null : whenChoice;
  return (
    <TitledBlock title="Kind" rule="above">
      <p className="board-track-page-note">{`A ${TrackChipUtil.kindWordOf(kindSwitch.kind).toLowerCase()}: ${GATES_RUN_TEXTS[kindSwitch.kind]}`}</p>
      {kindSwitch.pendingText === null
        ? null
        : (
          <div className="board-track-switch-pending">
            <span>{kindSwitch.pendingText}</span>
            <TrackOfferButton
              offer={kindSwitch.cancelOffer}
              label="Remove"
              command={{ boardCommandVersion: COMMAND_VERSION, kind: 'track-kind-switch-cancel', epicKey }}
            />
          </div>
        )}
      <div className="board-track-switch">
        <label className="board-track-switch-when" htmlFor={whenId}>When</label>
        <select id={whenId} className="board-track-switch-select" value={whenChoice} onChange={(event) => setWhenChoice(event.target.value)}>
          <option value={NOW_CHOICE}>now</option>
          {kindSwitch.afterTicketIds.map((ticketId) => <option key={ticketId} value={ticketId}>{`after #${ticketId} lands`}</option>)}
        </select>
        <TrackOfferButton
          offer={afterTicketId === null ? kindSwitch.switchOffer : kindSwitch.afterTicketOffer}
          label={kindSwitch.pendingText === null || afterTicketId === null ? kindSwitch.switchLabel : 'Change'}
          command={{
            boardCommandVersion: COMMAND_VERSION, kind: 'track-kind-set', epicKey, trackKind: kindSwitch.otherKind, afterTicketId
          }}
        />
      </div>
      {kindSwitch.inFlightTicketIds.length === 0
        ? null
        : <p className="board-track-page-note">{`A switch regates ${kindSwitch.inFlightTicketIds.map((ticketId) => `#${ticketId}`).join(', ')}.`}</p>}
    </TitledBlock>
  );
}
