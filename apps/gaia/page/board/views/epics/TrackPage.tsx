/**
 * A track's own page on the Epics tab, `#epics/track/<key>`: its card's facts, its kind and switch, its tickets and the gate set each ran,
 * the dependencies it has not brought in, its Merge to main steps and its gates. A key that names no track says so and links back.
 */
import { PageHead, TextButton } from '../../../lib/design-system/DesignSystemInterface.ts';

import { useFinishedWorkWindow }                   from '../../shared/FinishedWorkWindow.ts';
import { useBoardHrefOf }                          from '../../shared/routing/BoardRouteLinks.ts';
import { TrackGatesSummary }                       from './TrackGatesSummary.tsx';
import { TrackKindSwitch }                         from './TrackKindSwitch.tsx';
import { TrackMergeSteps }                         from './TrackMergeSteps.tsx';
import { TrackPageModelUtil, type TrackPageBoard } from './TrackPageModel.ts';
import { TrackTicketsTable }                       from './TrackTicketsTable.tsx';

export interface TrackPageProps {
  readonly board:           TrackPageBoard;
  readonly queuedTicketIds: readonly string[];
  readonly epicKey:         string;
}

export function TrackPage({ board, queuedTicketIds, epicKey }: TrackPageProps) {
  const { nowEpochMilliseconds } = useFinishedWorkWindow();
  const hrefOf = useBoardHrefOf();
  const model = TrackPageModelUtil.trackPageModelOf(board, queuedTicketIds, epicKey, { nowEpochMilliseconds, slices: board.limits });
  if (model === null) {
    return (
      <section className="board-track-page" aria-label="Track">
        <PageHead titleElement="h2" title="No such track" lead={`${epicKey} is not a track of this board, or it merged to main.`} />
        <TextButton label="All epics" href={hrefOf({ tab: 'epics', item: null })} />
      </section>
    );
  }
  const { card } = model;
  return (
    <section className="board-track-page" aria-label={card.title} data-epic-slot={String(card.slot)} data-track-kind={card.kind}>
      <TextButton label="All epics" href={hrefOf({ tab: 'epics', item: null })} />
      <PageHead titleElement="h2" title={card.title} lead={`${card.kindWord} on ${card.branch} · ${card.landedText} · ${card.distanceText} · ${card.mainLastInText}`} />
      {card.mergingText === null ? null : <p className="board-track-card-note" data-merging="">{card.mergingText}</p>}
      <TrackKindSwitch epicKey={card.key} kindSwitch={model.kindSwitch} />
      <TrackTicketsTable tickets={model.tickets} />
      {model.dependencyNotes.map((note) => <p key={note} className="board-track-page-dependency" role="note">{note}</p>)}
      <TrackMergeSteps card={card} steps={model.mergeSteps} />
      <TrackGatesSummary gates={model.gates} />
    </section>
  );
}
