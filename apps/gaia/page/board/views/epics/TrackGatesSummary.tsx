/** The gates a track's tickets run, phase by phase, and the way to edit them: a proto-track's own level of the pipeline, else the board's. */
import { TextButton, TitledBlock } from '../../../lib/design-system/DesignSystemInterface.ts';

import { useBoardHrefOf }              from '../../shared/routing/BoardRouteLinks.ts';
import type { TrackGatesSummaryModel } from './TrackPageModel.ts';

const PHASE_WORDS = { build: 'Build', review: 'Review', merge: 'Merge' } as const;

export function TrackGatesSummary({ gates }: { readonly gates: TrackGatesSummaryModel }) {
  const hrefOf = useBoardHrefOf();
  return (
    <TitledBlock title="Gates" rule="above">
      <p className="board-track-page-note">{gates.text}</p>
      <dl className="board-track-gates">
        {gates.phases.map(({ phase, gateNames }) => (
          <div key={phase} className="board-track-gates-phase">
            <dt>{PHASE_WORDS[phase]}</dt>
            <dd>{gateNames.length === 0 ? 'no gates' : gateNames.join(', ')}</dd>
          </div>
        ))}
      </dl>
      {gates.editRoute === null ? null : <TextButton label="Edit gates" href={hrefOf(gates.editRoute)} />}
    </TitledBlock>
  );
}
