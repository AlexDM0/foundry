/**
 * A track's card in the Tracks section: its title linking to the track's page, its kind and branch, the roll-up of its tickets, how far it
 * stands from main and when main last came in, and its two merge commands. A command the forge refuses stays disabled, the forge's own
 * sentence beside it.
 */
import { PAGE_CONTRACT_VERSIONS }    from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument } from '../../../@types/board/BoardCommandDocument.ts';
import {
  Icon,
  SegmentMeter,
  StateDot,
  TextButton
} from '../../../lib/design-system/DesignSystemInterface.ts';
import { CommandButton }                        from '../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf }                       from '../../shared/routing/BoardRouteLinks.ts';
import { StateToneUtil }                        from '../../utils/StateToneUtil.ts';
import type { TrackCardModel, TrackOfferModel } from './TrackCardModel.ts';

const COMMAND_VERSION = PAGE_CONTRACT_VERSIONS.gaiaBoardCommand;

export interface TrackOfferButtonProps {
  readonly offer:    TrackOfferModel;
  readonly label:    string;
  readonly command:  BoardCommandDocument;
  readonly primary?: boolean;
}

/** A track command: sent while the forge offers it, else disabled with the forge's sentence beside it, shown verbatim. */
export function TrackOfferButton({
  offer, label, command, primary = false
}: TrackOfferButtonProps) {
  return (
    <span className="board-track-offer">
      <CommandButton label={label} command={offer.offered ? command : null} primary={primary} />
      {offer.offered || offer.refusalText === null ? null : <span className="board-track-offer-refusal">{offer.refusalText}</span>}
    </span>
  );
}

export function TrackCard({ card }: { readonly card: TrackCardModel }) {
  const hrefOf = useBoardHrefOf();
  return (
    <article className="board-track-card" data-epic-slot={String(card.slot)} data-track-kind={card.kind} aria-label={card.title}>
      <div className="board-track-card-head">
        <a className="board-track-card-title" href={hrefOf(card.pageRoute)}>
          <span className="board-track-chip-mark"><Icon name="merge" label={null} /></span>
          {card.title}
        </a>
        <span className="board-track-card-kind" data-track-kind={card.kind}>{card.kindWord}</span>
        <span className="board-track-card-landed">{card.landedText}</span>
      </div>
      <div className="board-track-card-body">
        <span className="board-track-card-branch">{card.branch}</span>
        <div>
          <SegmentMeter label={card.rollupLabel} segments={card.segments} />
          <ul className="board-epic-legend">
            {card.segments.map((segment) => (
              <li key={segment.state}>
                <StateDot {...StateToneUtil.dotOf(segment.state)} />
                {`${segment.label} `}
                <b>{segment.count}</b>
              </li>
            ))}
          </ul>
        </div>
        <p className="board-track-card-facts">{`${card.distanceText} · ${card.mainLastInText}`}</p>
        {card.mergingText === null ? null : <p className="board-track-card-note" data-merging="">{card.mergingText}</p>}
        {card.pendingSwitchText === null ? null : <p className="board-track-card-note">{card.pendingSwitchText}</p>}
        <div className="board-track-card-actions">
          <TrackOfferButton
            offer={card.mergeToMain}
            label="Merge to main"
            command={{ boardCommandVersion: COMMAND_VERSION, kind: 'track-merge-to-main', epicKey: card.key }}
            primary
          />
          <TrackOfferButton
            offer={card.bringMainIn}
            label="Bring main in"
            command={{ boardCommandVersion: COMMAND_VERSION, kind: 'track-bring-main-in', epicKey: card.key }}
          />
          {card.gatesRoute === null ? null : <TextButton label="Gates" href={hrefOf(card.gatesRoute)} />}
        </div>
      </div>
    </article>
  );
}
