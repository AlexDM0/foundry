/**
 * "Where it lands" on a ticket no agent has picked up: Main line or Track; for a track, a new one (its name, kind and the branch it will
 * get) or an open one; the product owner's proposal above. Save sends the line; Make ready sends it and then the ready.
 */
import { useId, useState } from 'react';

import type { BoardTicketLineChoiceDocument }       from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardTrackKind }                      from '../../../@types/board/BoardVocabulary.ts';
import { SegmentedControl, TextField, TitledBlock } from '../../../lib/design-system/DesignSystemInterface.ts';
import { CommandButton }                            from '../../shared/commands/CommandButton.tsx';
import { TrackProposalBox }                         from './TrackProposalBox.tsx';
import {
  NEW_TRACK_CHOICE,
  WhereItLandsModelUtil,
  type LineKind,
  type WhereItLandsModel
} from './WhereItLandsModel.ts';

export interface WhereItLandsProps {
  readonly ticketId: string;
  readonly model:    WhereItLandsModel;
}

const LINE_OPTIONS = [{ value: 'main-line', label: 'Main line' }, { value: 'track', label: 'Track' }] as const;

function NewTrackFields({ choice, model, onChange }: {
  readonly choice:   Extract<BoardTicketLineChoiceDocument, { kind: 'new-track' }>;
  readonly model:    WhereItLandsModel;
  readonly onChange: (choice: BoardTicketLineChoiceDocument) => void;
}) {
  const kindOptions = [
    { value: 'normal', label: 'Track' },
    { value: 'proto', label: 'Proto-track', disabled: !model.protoIsOffered },
  ] as const;
  return (
    <div className="board-where-it-lands-new">
      <TextField label="Key" value={choice.epicKey} mono placeholder="checkout-redesign" onChange={(epicKey) => onChange({ ...choice, epicKey })} />
      <TextField label="Name" value={choice.title} placeholder="Checkout redesign" onChange={(title) => onChange({ ...choice, title })} />
      <SegmentedControl<BoardTrackKind>
        accessibleName="Kind"
        options={kindOptions}
        selected={choice.trackKind}
        onSelect={(trackKind) => onChange({ ...choice, trackKind })}
        size="compact"
      />
      {choice.epicKey.trim() === ''
        ? null
        : <p className="board-where-it-lands-branch">{`Its branch: ${WhereItLandsModelUtil.branchNameOf(choice.epicKey.trim(), model.existingTracks)}`}</p>}
    </div>
  );
}

export function WhereItLands({ ticketId, model }: WhereItLandsProps) {
  const [choice, setChoice] = useState<BoardTicketLineChoiceDocument>(model.choice);
  const trackSelectId = useId();
  const shown = { ...model, choice };
  const commandsOf = (withReady: boolean) => (WhereItLandsModelUtil.choiceIsComplete(choice) ? WhereItLandsModelUtil.commandsOf(ticketId, choice, withReady) : null);
  return (
    <TitledBlock title="Where it lands" rule="above">
      {model.proposal === null ? null : <TrackProposalBox proposal={model.proposal} />}
      <SegmentedControl<LineKind>
        accessibleName="Where it lands"
        options={LINE_OPTIONS}
        selected={WhereItLandsModelUtil.lineKindOf(choice)}
        onSelect={(lineKind) => setChoice(WhereItLandsModelUtil.choiceWithLineKind(shown, lineKind))}
        size="compact"
      />
      {choice.kind === 'main-line'
        ? null
        : (
          <span className="board-where-it-lands-track">
            <label className="board-where-it-lands-label" htmlFor={trackSelectId}>Track</label>
            <select
              id={trackSelectId}
              className="board-where-it-lands-select"
              value={choice.kind === 'track' ? choice.epicKey : NEW_TRACK_CHOICE}
              onChange={(event) => setChoice(WhereItLandsModelUtil.choiceWithTrack(shown, event.target.value))}
            >
              <option value={NEW_TRACK_CHOICE}>New track</option>
              {model.existingTracks.map((track) => <option key={track.epicKey} value={track.epicKey}>{`${track.title} · ${track.branch}`}</option>)}
            </select>
          </span>
        )}
      {choice.kind === 'new-track' ? <NewTrackFields choice={choice} model={model} onChange={setChoice} /> : null}
      <div className="board-where-it-lands-actions">
        <CommandButton label="Save" command={commandsOf(false)} />
        {model.readies ? <CommandButton label="Make ready" command={commandsOf(true)} primary /> : null}
      </div>
    </TitledBlock>
  );
}
