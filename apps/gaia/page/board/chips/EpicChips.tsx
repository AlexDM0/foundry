/** An item's epics as chips, up to a limit, then a dashed "+N" naming the rest on hover; a track epic is drawn once, as its track chip. */
import { EpicChip }                    from './EpicChip.tsx';
import { EpicChipUtil, type EpicMark } from './EpicChipUtil.ts';
import { TrackChip }                   from './TrackChip.tsx';

export interface EpicChipsProps {
  readonly epics:  readonly EpicMark[];
  /** How many chips show before "+N"; every epic by default. */
  readonly limit?: number;
}

export function EpicChips({ epics, limit }: EpicChipsProps) {
  const { shown, overflow } = EpicChipUtil.epicChipsOf(epics, limit);
  return (
    <span className="board-epic-chips">
      {shown.map((epic) => (epic.trackKind === null
        ? <EpicChip key={epic.key} epic={epic} />
        : <TrackChip key={epic.key} chip={{
          form: 'track', epicKey: epic.key, title: epic.title, kind: epic.trackKind, slot: epic.slot
        }} />))}
      {overflow === null ? null : <span className="board-epic-more" title={overflow.title}>{overflow.countText}</span>}
    </span>
  );
}
