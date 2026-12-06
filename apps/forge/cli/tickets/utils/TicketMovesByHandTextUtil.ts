/** The lines `ticket show` prints of a ticket's moves by hand: each one User made, and each one the Board takes now with its command. */
import type { TicketMoveByHand }      from '../../../src/domain/tracker-model/ApprovalMovesByHand.ts';
import type { TicketMoveByHandOffer } from '../../../src/domain/tracker-model/MoveOffers.ts';
import { PRODUCT_NAMES }              from '../../../src/shared/constants/ProductNames.ts';

function movedByHandLinesOf(movesByHand: readonly TicketMoveByHand[], stampText: (stamp: string) => string): string[] {
  if (movesByHand.length === 0) return [];
  return ['  moved by hand:', ...movesByHand.map((move) => {
    const passed = move.move === 'move-past-approval' ? `past ${move.approval}` : move.move === 'move-past-hook' ? `past ${move.hookId}` : `red of ${move.hookId} accepted`;
    return `    ${stampText(move.at)} ${passed} by ${move.by}: ${move.reason}`;
  })];
}

/** The move and the command that makes it; the reason is User's to write. */
function offeredMoveLineOf(ticketId: string, offer: TicketMoveByHandOffer): string {
  const command = `${PRODUCT_NAMES.PROGRAM} ticket`;
  switch (offer.move) {
    case 'move-past-approval': return `    past ${offer.approval}: ${command} move-past-approval ${ticketId} --reason "<why>"`;
    case 'run-hook-again':     return `    run ${offer.hookId} again: ${command} rerun-hook ${ticketId} ${offer.hookId} --reason "<why>"`;
    case 'move-past-hook':     return `    past ${offer.hookId}: ${command} move-past-hook ${ticketId} ${offer.hookId} --reason "<why>"`;
    case 'accept-red':         return `    red of ${offer.hookId} accepted: ${command} accept-red ${ticketId} ${offer.hookId} --reason "<why>"`;
  }
}

function offeredMoveLinesOf(ticketId: string, offers: readonly TicketMoveByHandOffer[]): string[] {
  return offers.length === 0 ? [] : ['  moves by hand offered:', ...offers.map((offer) => offeredMoveLineOf(ticketId, offer))];
}

export const TicketMovesByHandTextUtil = Object.freeze({ movedByHandLinesOf, offeredMoveLinesOf });
