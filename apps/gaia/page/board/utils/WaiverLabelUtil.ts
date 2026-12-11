/** How a waiver User granted names the ticket's Acceptance item it waives: `A<n>`, as the ticket's own list labels its items. */
import type { BoardTicketWaiverDocument } from '../../@types/board/BoardTicketDocuments.ts';

function labelOf(waiver: BoardTicketWaiverDocument): string {
  return `A${String(waiver.acceptanceItem)}`;
}

/** The labels of every item a granted waiver waives. */
function grantedLabelsOf(waivers: readonly BoardTicketWaiverDocument[]): ReadonlySet<string> {
  return new Set(waivers.map(labelOf));
}

export const WaiverLabelUtil = Object.freeze({ labelOf, grantedLabelsOf });
