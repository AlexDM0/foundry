/** The bytes of a ticket's record, sealed, with every key in the one order its ingestion reads, so a read and a write back are byte identical. */
import type { TicketNumber, TicketRecordEntry } from '../../domain/tracker-model/@types/TicketRecord.ts';
import { TICKET_RECORD_FORMAT }                 from './constants/TicketRecordFormat.ts';
import { TicketRecordTextUtil }                 from './utils/TicketRecordTextUtil.ts';

function contentsOf(ticketNumber: TicketNumber, entries: readonly TicketRecordEntry[]): Uint8Array {
  return new TextEncoder().encode(TicketRecordTextUtil.storedTextOf({ formatVersion: TICKET_RECORD_FORMAT.VERSION, ticketNumber, entries: [...entries] }));
}

export const TicketRecordWriter = Object.freeze({ contentsOf });
