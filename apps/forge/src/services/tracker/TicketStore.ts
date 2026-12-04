/**
 * The tickets' states as a store: one `ticket-states/<number>.json` per ticket. Nothing here throws because a stored state is bad: a
 * malformed one is a listing entry, so one broken record cannot take down `status` or `render`.
 */
import { existsSync } from 'node:fs';
import { join }       from 'node:path';

import { ProgressFileIngestion }                                         from '../../adapters/progress/ProgressFileIngestion.ts';
import { TicketStateFile }                                               from '../../adapters/ticket-states/TicketStateFile.ts';
import { TICKET_STATE_FORMAT }                                           from '../../adapters/ticket-states/constants/TicketStateFormat.ts';
import type { LogRecord }                                                from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Ticket, TicketFrontmatter }                                from '../../domain/tracker-model/@types/Ticket.ts';
import { FIRST_TICKET_NUMBER }                                           from '../../domain/tracker-model/constants/TicketFields.ts';
import { TicketIdUtil }                                                  from '../../domain/tracker-model/utils/TicketIdUtil.ts';
import type { CreateTicketInput, TicketListing, UnreadableTicketRecord } from './@types/BoardRecords.ts';
import { localStoreLayoutOf }                                            from './LocalStoreLayout.ts';
import { storeFolderFileNamesIn }                                        from './StoreFolderListing.ts';
import type { Workspace }                                                from './Workspace.ts';

/**
 * What a hold has spent beyond the disk: the Board's tickets, a filed one not yet written among them, and every ticket its log names as
 * filed, a ticket deleted by hand among them. A Board satisfies it.
 */
export interface TicketsSpentInHold {
  tickets():         readonly Readonly<Pick<Ticket, 'frontmatter'>>[];
  logRecordsSoFar(): readonly LogRecord[];
}

const TICKET_STATE_FILE_NAME_PATTERN = /^(\d+)\.json$/;

/** The record of a ticket's state, named by its number. */
export function ticketStateFilePathOf(workspace: Workspace, ticketNumber: string): string {
  return join(localStoreLayoutOf(workspace).ticketStateRecordsFolder, `${ticketNumber}${TICKET_STATE_FORMAT.FILE_EXTENSION}`);
}

function numberOfFileName(fileName: string): string | null {
  return TICKET_STATE_FILE_NAME_PATTERN.exec(fileName)?.[1] ?? null;
}

function ticketStateFileNamesIn(workspace: Workspace): string[] {
  return storeFolderFileNamesIn(localStoreLayoutOf(workspace).ticketStateRecordsFolder, TICKET_STATE_FORMAT.FILE_EXTENSION);
}

/** A ticket is its file's number; a file whose record names another, or that is no number, is listed as unreadable. Ordered by number. */
export function listTickets(workspace: Workspace): TicketListing {
  const tickets: Ticket[] = [];
  const unreadable: UnreadableTicketRecord[] = [];
  for (const fileName of ticketStateFileNamesIn(workspace)) {
    const location = join(localStoreLayoutOf(workspace).ticketStateRecordsFolder, fileName);
    const numberInFileName = numberOfFileName(fileName);
    if (numberInFileName === null) {
      unreadable.push({
        record:  'ticket',
        key:     null,
        location,
        line:    0,
        problem: {
          code: 'not-a-word-of', field: 'ticketNumber', storedValue: fileName, vocabulary: ['<number>.json']
        },
      });
      continue;
    }
    const reading = TicketStateFile.read(location, numberInFileName);
    if (reading.verdict === 'read') tickets.push(reading.ticket);
    else unreadable.push({
      record: 'ticket', key: numberInFileName, location, line: 0, problem: reading.problem
    });
  }
  tickets.sort((first, second) => Number(first.frontmatter.id) - Number(second.frontmatter.id));
  return { tickets, unreadable };
}

/** Looked up by number; a ticket `listTickets` reports as unreadable answers for no number. */
export function readTicket(workspace: Workspace, reference: string): Ticket | null {
  const identifier = TicketIdUtil.parseTicketReference(reference);
  if (identifier === null) return null;
  return listTickets(workspace).tickets.find((ticket) => ticket.frontmatter.id === identifier) ?? null;
}

/** A progress file that is absent or unreadable names nothing: every command that files a ticket has already refused an unreadable one. */
function ticketIdsNamedByTaskRows(workspace: Workspace): string[] {
  const reading = new ProgressFileIngestion(localStoreLayoutOf(workspace).progressRecordPath).read();
  if (reading.verdict !== 'readable') return [];
  return reading.progress.tasks.flatMap((task) => {
    const identifier = task.ticket === null ? null : TicketIdUtil.parseTicketReference(task.ticket);
    return identifier === null ? [] : [identifier];
  });
}

/**
 * One past the highest of every stored state's number, every `ticket` a row in the progress file names and every ticket the hold spent,
 * so neither a malformed record, a record deleted by hand nor a ticket filed earlier in the same hold has its number issued again.
 */
export function nextTicketId(workspace: Workspace, spentInHold: TicketsSpentInHold): string {
  let highest = 0;
  const markSpent = (identifier: string | null): void => {
    if (identifier !== null) highest = Math.max(highest, Number(identifier));
  };
  for (const fileName of ticketStateFileNamesIn(workspace)) markSpent(numberOfFileName(fileName));
  for (const identifier of ticketIdsNamedByTaskRows(workspace)) markSpent(identifier);
  for (const ticket of spentInHold.tickets()) markSpent(ticket.frontmatter.id);
  for (const record of spentInHold.logRecordsSoFar()) {
    if (record.kind === 'ticket-filed') markSpent(TicketIdUtil.parseTicketReference(record.ticketId));
  }
  return TicketIdUtil.padTicketId(Math.max(highest + 1, FIRST_TICKET_NUMBER));
}

/** Writes nothing: the caller holds the lock and writes the ticket in its hold, so the number it assigns is only safe inside that hold. */
export function createTicket(workspace: Workspace, spentInHold: TicketsSpentInHold, input: CreateTicketInput): Ticket {
  const identifier = nextTicketId(workspace, spentInHold);
  const frontmatter: TicketFrontmatter = {
    id:          identifier,
    title:       input.title,
    type:        input.type,
    ...(input.priority === undefined ? {} : { priority: input.priority }),
    status:      'draft',
    filed:       input.at,
    updated:     input.at,
    started:     null,
    finished:    null,
    delivered:   null,
    abandonedAt: null,
    task:        null,
  };
  return { frontmatter, request: input.requestFor(identifier) };
}

/** Every ticket state `clear --all` removes, whether or not it reads. */
export function everyTicketStateFilePathIn(workspace: Workspace): string[] {
  const { ticketStateRecordsFolder } = localStoreLayoutOf(workspace);
  return ticketStateFileNamesIn(workspace).map((fileName) => join(ticketStateRecordsFolder, fileName));
}

/** A ticket file, kept content or documents folder of an older format: its board is set up again, never read half. */
export function olderTicketStoreFilePathOf(workspace: Workspace): string | null {
  const { olderTicketFilesFolder, olderCommittedContentFolder, olderTicketDocumentsFolder } = localStoreLayoutOf(workspace);
  const olderTicketFile = storeFolderFileNamesIn(olderTicketFilesFolder, '.md')[0];
  if (olderTicketFile !== undefined) return join(olderTicketFilesFolder, olderTicketFile);
  const olderKeptContent = storeFolderFileNamesIn(olderCommittedContentFolder, '.json')[0];
  if (olderKeptContent !== undefined) return join(olderCommittedContentFolder, olderKeptContent);
  return existsSync(olderTicketDocumentsFolder) ? olderTicketDocumentsFolder : null;
}
