/**
 * The texts the Board's document moves and readiness judge, read through the storage port and handed to the Board before it is used; a
 * Board that only reads takes the records and texts of the tickets it is asked about.
 */
import type { TicketRecordReading } from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { Board }               from '../../domain/tracker-model/Board.ts';
import type { TicketArtifacts }     from '../artifact-storage/TicketArtifacts.ts';
import type { BoardContents }       from './@types/BoardRecords.ts';
import { readingBoardOfContents }   from './BoardOfContents.ts';

/** Keeps a byte order mark, so a text read and hashed again is the version it was read as. */
const TEXT_DECODER = new TextDecoder('utf-8', { ignoreBOM: true });

/** A text that cannot be read is handed in as `null`, which leaves that ticket's documents unreadable. */
export async function holdDocumentTextsOf(board: Board, ticketArtifacts: TicketArtifacts): Promise<void> {
  const readings = await Promise.all(board.documentTextsToRead().map(async (wanted) => {
    const reading = await ticketArtifacts.readArtifact({ ticketNumber: wanted.ticketId, fileName: wanted.fileName, version: wanted.version });
    return { ticketId: wanted.ticketId, version: wanted.version, text: reading.verdict === 'read' ? TEXT_DECODER.decode(reading.content) : null };
  }));
  board.holdDocumentTexts(readings);
}

/** A Board that only reads, holding the named tickets' records and their documents' texts as the storage holds them now. */
export async function readingBoardWithTicketsOf(contents: BoardContents, ticketArtifacts: TicketArtifacts, ticketIds: readonly string[]): Promise<Board> {
  const readings = await Promise.all(ticketIds.map(async (ticketId) => [ticketId, await ticketArtifacts.readTicketRecord(ticketId)] as const));
  const board = readingBoardOfContents(contents, new Map<string, TicketRecordReading>(readings));
  await holdDocumentTextsOf(board, ticketArtifacts);
  return board;
}
