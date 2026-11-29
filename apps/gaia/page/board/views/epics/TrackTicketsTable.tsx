/** A track's tickets as a table: each one's state, and whether its newest green ran the gate set the track runs now. */
import { StateBadge, TitledBlock } from '../../../lib/design-system/DesignSystemInterface.ts';

import { TicketIdMark }         from '../../chips/TicketMarks.tsx';
import { useDetailRouting }     from '../../shared/routing/DetailRouting.ts';
import { StateToneUtil }        from '../../utils/StateToneUtil.ts';
import type { TrackTicketLine } from './TrackPageModel.ts';

export function TrackTicketsTable({ tickets }: { readonly tickets: readonly TrackTicketLine[] }) {
  const routing = useDetailRouting();
  return (
    <TitledBlock title="Tickets" rule="above">
      {tickets.length === 0
        ? <p className="board-track-page-empty">No ticket is on this track yet.</p>
        : (
          <table className="board-track-tickets">
            <thead>
              <tr>
                <th scope="col">Id</th>
                <th scope="col">Ticket</th>
                <th scope="col">State</th>
                <th scope="col">Gate set</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => (
                <tr key={ticket.ticketId} data-gate-set={ticket.gateSet}>
                  <td><a href={routing.openerHrefOf({ form: 'ticket', ticketId: ticket.ticketId })}><TicketIdMark ticketId={ticket.ticketId} /></a></td>
                  <td>
                    {ticket.title}
                    {ticket.mergeText === null ? null : <span className="board-track-tickets-merge">{ticket.mergeText}</span>}
                  </td>
                  <td><StateBadge {...StateToneUtil.lookOf(ticket.stateToken)} label={ticket.stateLabel} fitted /></td>
                  <td className="board-track-tickets-gate-set">{ticket.gateSetText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </TitledBlock>
  );
}
