/** The track vocabularies as runtime tuples, and the review and status sets the track rules single out. */
import type { PipelineReview }                                   from '../@types/Pipeline.ts';
import type { TicketStatus }                                     from '../@types/Ticket.ts';
import type { TrackKind, TrackKindPendingCause, TrackMergeKind } from '../@types/Track.ts';

export const TRACK_KINDS                = ['normal', 'proto'] as const satisfies readonly TrackKind[];
export const TRACK_MERGE_KINDS          = ['merge-to-main', 'bring-main-in'] as const satisfies readonly TrackMergeKind[];
export const TRACK_KIND_PENDING_CAUSES  = [
  'user', 'ticket-left-the-track', 'ticket-abandoned', 'ticket-settled-by-hand', 'proto-track-beside-entities', 'track-merged'
] as const satisfies readonly TrackKindPendingCause[];
/** The review a track-merge ticket reads when its pipeline has none: a merge of a track is always reviewed. */
export const TRACK_MERGE_REVIEW: Readonly<PipelineReview> = Object.freeze({ name: 'Track merge review' });
/** The statuses of a track's tickets that do not hold back its Merge to main. */
export const TICKET_STATUSES_SETTLED_ON_A_TRACK: readonly TicketStatus[] = ['reviewed', 'delivered', 'abandoned'];
/** The statuses an epic's other tickets may have when the epic gets its track mark. */
export const TICKET_STATUSES_A_TRACK_MARK_SWEEPS_ALONG: readonly TicketStatus[] = ['draft', 'ready-for-review', 'delivered', 'abandoned'];
