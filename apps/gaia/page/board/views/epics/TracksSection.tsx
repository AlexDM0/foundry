/** The Epics tab's first section, its tracks: one card each, before the plain epics; absent on a board with no track. */
import { SectionHead } from '../../../lib/design-system/DesignSystemInterface.ts';

import { TrackCard }           from './TrackCard.tsx';
import type { TrackCardModel } from './TrackCardModel.ts';

export function TracksSection({ cards }: { readonly cards: readonly TrackCardModel[] }) {
  if (cards.length === 0) return null;
  return (
    <section className="board-tracks" aria-label="Tracks">
      <SectionHead title="Tracks" titleElement="h3" count={cards.length} />
      <div className="board-epic-grid">
        {cards.map((card) => <TrackCard key={card.key} card={card} />)}
      </div>
    </section>
  );
}
