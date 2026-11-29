/** The product owner's proposed track on a ticket in review: its name, kind and reason, and the other tickets proposing the same track. */
import { TrackChipUtil }              from '../../chips/TrackChipUtil.ts';
import type { TrackProposalBoxModel } from './WhereItLandsModel.ts';

export function TrackProposalBox({ proposal }: { readonly proposal: TrackProposalBoxModel }) {
  const siblings = proposal.siblingTicketIds.map((ticketId) => `#${ticketId}`).join(', ');
  return (
    <section className="board-track-proposal" aria-label="Proposed track">
      <p className="board-track-proposal-head">
        {`The product owner proposes a new ${TrackChipUtil.kindWordOf(proposal.kind).toLowerCase()}: `}
        <b>{proposal.title}</b>
        <span className="board-track-proposal-key">{proposal.epicKey}</span>
      </p>
      {proposal.reason === null ? null : <p className="board-track-proposal-reason">{proposal.reason}</p>}
      {siblings === '' ? null : <p className="board-track-proposal-siblings">{`Proposed for ${siblings} too.`}</p>}
    </section>
  );
}
