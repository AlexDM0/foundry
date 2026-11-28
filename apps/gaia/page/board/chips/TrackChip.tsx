/**
 * A ticket's or an epic's track as a chip: solid with the branch mark for a track, linking to the track's page; dashed for a proposed
 * track, which has no page yet. A link inside a clickable card or row is its own click, never the card's.
 */
import { Icon }                               from '../../lib/design-system/DesignSystemInterface.ts';
import { BoardRouteLinks, useBoardHrefOf }    from '../shared/routing/BoardRouteLinks.ts';
import { TrackChipUtil, type TrackChipModel } from './TrackChipUtil.ts';

export function TrackChip({ chip }: { readonly chip: TrackChipModel }) {
  const hrefOf = useBoardHrefOf();
  const slot = chip.slot === null ? undefined : String(chip.slot);
  const content = (
    <>
      {chip.form === 'track' ? <span className="board-track-chip-mark"><Icon name="merge" label={null} /></span> : null}
      <span className="board-track-chip-text">{chip.title}</span>
    </>
  );
  if (chip.form === 'proposed') {
    return <span className="board-track-chip" data-form="proposed" data-track-kind={chip.kind} data-epic-slot={slot} title={TrackChipUtil.chipTitleOf(chip)}>{content}</span>;
  }
  return (
    <a
      className="board-track-chip"
      data-form="track"
      data-track-kind={chip.kind}
      data-epic-slot={slot}
      href={hrefOf(BoardRouteLinks.trackPageRouteOf(chip.epicKey))}
      title={TrackChipUtil.chipTitleOf(chip)}
      onClick={(event) => event.stopPropagation()}
    >
      {content}
    </a>
  );
}
