/** How an epic prints: its JSON document, its one-line listing entry and its `epic show` summary, all with its roll-up. */
import type { Epic, EpicRollup } from '../../src/domain/tracker-model/@types/Epic.ts';
import { TICKET_STATUSES }       from '../../src/domain/tracker-model/constants/Statuses.ts';
import { TokenCountUtil }        from '../../src/lib/token-count/TokenCountUtil.ts';

export function epicDocumentOf(rollup: EpicRollup): Record<string, unknown> {
  return { ...rollup };
}

export function epicDocumentWithBodyOf(epic: Readonly<Epic>, rollup: EpicRollup): Record<string, unknown> {
  return { ...epicDocumentOf(rollup), body: epic.body };
}

function ticketCountsText(rollup: EpicRollup): string {
  const counted = TICKET_STATUSES.filter((status) => rollup.ticketCountByStatus[status] > 0).map((status) => `${rollup.ticketCountByStatus[status]} ${status}`);
  const total   = rollup.ticketIds.length;
  return `${total} ${total === 1 ? 'ticket' : 'tickets'}${counted.length === 0 ? '' : ` (${counted.join(', ')})`}`;
}

/** A track's kind, a former track's merge, or nothing for a plain epic. */
function trackText(rollup: EpicRollup): string | null {
  if (rollup.track !== null) return rollup.track.kind === 'proto' ? 'proto-track' : 'track';
  return rollup.mergedToMainAt === null ? null : `was a track, merged to main ${rollup.mergedToMainAt}`;
}

export function epicListingLineOf(rollup: EpicRollup): string {
  const track = trackText(rollup);
  return `${rollup.key}  ${rollup.title}${track === null ? '' : `  [${track}]`}  ${ticketCountsText(rollup)}`;
}

export function epicSummaryOf(rollup: EpicRollup): string {
  return [
    `Epic ${rollup.key}: ${rollup.title}`,
    `  slot:     ${rollup.slot}`,
    `  track:    ${trackText(rollup) ?? '-'}`,
    `  tickets:  ${rollup.ticketIds.length === 0 ? '-' : rollup.ticketIds.map((ticketId) => `#${ticketId}`).join(', ')}`,
    `  status:   ${ticketCountsText(rollup)}`,
    `  tokens:   ${TokenCountUtil.formatTokenCount(rollup.tokens)}`,
    `  span:     ${rollup.span === null ? '-' : `${rollup.span.start} → ${rollup.span.end ?? 'open'}`}`,
  ].join('\n');
}
