/**
 * The intake aside's proposed track: On a track, a switch moving every draft of the session at once, with the track's name and kind, which
 * Save sends while the switch stands on; the drafts on it, and each main-line draft with Move to track. Proto-track is offered only where
 * the forge runs one. The forge refuses in its own words what it does not take.
 */
import { useId, useState } from 'react';

import type { BoardTrackKind } from '../../../@types/board/BoardVocabulary.ts';
import {
  MonoId,
  SegmentedControl,
  Switch,
  Text,
  TextField
} from '../../../lib/design-system/DesignSystemInterface.ts';
import { CommandButton }                                                                      from '../../shared/commands/CommandButton.tsx';
import { useControlCommand }                                                                  from '../../shared/commands/ControlCommandSender.ts';
import { ProposedTrackAsideModelUtil, type ProposedTrackAsideModel, type ProposedTrackWords } from './ProposedTrackAsideModel.ts';

export function ProposedTrackAside({ model }: { readonly model: ProposedTrackAsideModel }) {
  const [words, setWords] = useState<ProposedTrackWords>(() => ProposedTrackAsideModelUtil.wordsOf(model));
  const kindOptions = [
    { value: 'normal', label: 'Track' },
    { value: 'proto', label: 'Proto-track', disabled: !model.protoIsOffered },
  ] as const;
  const switchLabelId = useId();
  const switchSender = useControlCommand(ProposedTrackAsideModelUtil.switchCommandOf(model, !model.isOnTrack, words));
  return (
    <div className="board-intake-aside-block board-intake-proposed-track" aria-label="Proposed track" role="group">
      <Text typeRole="small" element="h3" subtle>Proposed track</Text>
      <span className="board-intake-proposed-track-switch">
        <Switch labelledBy={switchLabelId} accessibleName="On a track" checked={model.isOnTrack} disabled={!switchSender.enabled} onToggle={() => void switchSender.send()} />
        <span id={switchLabelId}>On a track</span>
        <MonoId text={model.proposal.epicKey} />
      </span>
      {switchSender.refusal === null ? null : <span className="board-refusal" role="status">{switchSender.refusal}</span>}
      <TextField label="Name" value={words.title} onChange={(title) => setWords({ ...words, title })} />
      <SegmentedControl<BoardTrackKind>
        accessibleName="Kind"
        options={kindOptions}
        selected={words.kind}
        onSelect={(kind) => setWords({ ...words, kind })}
        size="compact"
      />
      {model.isOnTrack ? <CommandButton label="Save" accessibleName="Save the track's name and kind" command={ProposedTrackAsideModelUtil.saveCommandOf(model, words)} /> : null}
      {model.proposal.reason === null ? null : <p className="board-card-meta">{model.proposal.reason}</p>}
      <ul className="board-intake-drafts" aria-label="Drafts on the track">
        {model.onTrackDrafts.map((draft) => <li key={draft.ticketId} className="board-intake-draft"><MonoId text={`#${draft.ticketId}`} />{` ${draft.title}`}</li>)}
      </ul>
      {model.mainLineDrafts.length === 0
        ? null
        : (
          <ul className="board-intake-drafts" aria-label="Drafts on the main line">
            {model.mainLineDrafts.map((draft) => (
              <li key={draft.ticketId} className="board-intake-draft">
                <MonoId text={`#${draft.ticketId}`} />
                <span className="board-intake-draft-title">{draft.title}</span>
                <CommandButton
                  label="Move to track"
                  accessibleName={`Move #${draft.ticketId} to the track`}
                  command={ProposedTrackAsideModelUtil.moveToTrackCommandOf(model, draft.ticketId, words)}
                />
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
