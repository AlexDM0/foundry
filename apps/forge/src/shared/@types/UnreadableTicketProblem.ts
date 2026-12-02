import type { StoredRecordProblem } from '../../domain/tracker-model/@types/StoredRecordProblem.ts';

/** Why the store lists a ticket's state as unreadable: a field of its record, a file named for another ticket, or an older format. */
export type UnreadableTicketProblem =
  | StoredRecordProblem
  | { readonly code: 'names-another-ticket'; readonly field: 'ticketNumber'; readonly numberInFileName: string; readonly storedTicketNumber: string }
  | { readonly code: 'older-format'; readonly field: 'formatVersion'; readonly storedVersion: number };
