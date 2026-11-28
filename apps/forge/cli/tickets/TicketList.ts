/** `ticket list`: the ticket files as a table, narrowed by status and priority, read with no lock and no Board. */
import { TicketJsonUtil }   from '../../src/adapters/utils/TicketJsonUtil.ts';
import { TicketPhraseUtil } from '../../src/adapters/utils/TicketPhraseUtil.ts';
import type {
  AgentEffort,
  AgentModel,
  Ticket,
  TicketStatus
} from '../../src/domain/tracker-model/@types/Ticket.ts';
import { TicketDefaultsUtil }   from '../../src/domain/tracker-model/utils/TicketDefaultsUtil.ts';
import { TicketDependencyUtil } from '../../src/domain/tracker-model/utils/TicketDependencyUtil.ts';
import { TicketLineUtil }       from '../../src/domain/tracker-model/utils/TicketLineUtil.ts';
import { VocabularyUtil }       from '../../src/domain/tracker-model/utils/VocabularyUtil.ts';
import type { TicketListing }   from '../../src/services/tracker/@types/BoardRecords.ts';
import { boardReadsOf }         from '../BoardStoreOf.ts';
import type { CommandContext }  from '../CommandContext.ts';
import type { ArgumentParser }  from '../arguments/ArgumentParser.ts';
import { OutputUtil }           from '../utils/OutputUtil.ts';
import { TICKET_USAGE }         from './constants/TicketUsage.ts';
import { TicketArgumentUtil }   from './utils/TicketArgumentUtil.ts';

const LIST_OPTION_NAMES = ['status', 'priority', 'json'];

const LIST_COLUMN_WIDTHS_CHARACTERS = {
  identifier: 6,
  status:     12,
  priority:   8,
  type:       8,
  task:       6,
};

export interface ListedTickets {
  tickets:       readonly Ticket[];
  trackEpicKeys: ReadonlySet<string>;
}

/** Each dependency settles by its line and the dependent's, as the Board judges a claim. */
function waitingOnFor(ticket: Ticket, listed: ListedTickets): string[] {
  const lineOf       = (candidate: Ticket) => TicketLineUtil.lineOfTicket(candidate.frontmatter, listed.trackEpicKeys);
  const standingById = new Map(listed.tickets.map((candidate) => [candidate.frontmatter.id, { status: candidate.frontmatter.status, line: lineOf(candidate) }]));
  return TicketDependencyUtil.waitingOnOf(ticket.frontmatter, standingById, lineOf(ticket));
}

/** A board that cannot be read whole still lists its ticket files; its epics are then unknown, so every ticket reads as on the main line. */
export function listedTicketsOf(context: CommandContext): ListedTickets & { unreadable: TicketListing['unreadable'] } {
  const reads   = boardReadsOf(context);
  const reading = reads.readBoard();
  if (reading.verdict !== 'readable') return { ...reads.listTickets(), trackEpicKeys: new Set() };
  const trackEpics = reading.contents.epicListing.epics.filter((epic) => epic.frontmatter.track !== undefined);
  return { ...reading.contents.listing, trackEpicKeys: new Set(trackEpics.map((epic) => epic.frontmatter.key)) };
}

/** Only what the file names: a ticket left to the defaults prints nothing extra, so a listing of old tickets looks as it did. */
function namedAgentText(ticket: { model?: AgentModel; effort?: AgentEffort }): string {
  const named = [ticket.model, ticket.effort === undefined ? undefined : `${ticket.effort} effort`].filter((part) => part !== undefined);
  return named.length === 0 ? '' : `  [${named.join(', ')}]`;
}

function listedStatusFrom(writtenStatus: string | undefined): TicketStatus | undefined {
  if (writtenStatus === undefined || VocabularyUtil.ticketStatusIsKnown(writtenStatus)) return writtenStatus;
  return TicketArgumentUtil.refuseAnUnknownTicketStatus(writtenStatus);
}

function tableOf(shown: readonly Ticket[], listed: ListedTickets): string {
  const header = [
    OutputUtil.padColumn('id', LIST_COLUMN_WIDTHS_CHARACTERS.identifier),
    OutputUtil.padColumn('status', LIST_COLUMN_WIDTHS_CHARACTERS.status),
    OutputUtil.padColumn('priority', LIST_COLUMN_WIDTHS_CHARACTERS.priority),
    OutputUtil.padColumn('type', LIST_COLUMN_WIDTHS_CHARACTERS.type),
    OutputUtil.padColumn('task', LIST_COLUMN_WIDTHS_CHARACTERS.task),
    'title',
  ].join('');
  const rows = shown.map((ticket) => {
    const waitingOn = waitingOnFor(ticket, listed);
    return [
      OutputUtil.padColumn(`#${ticket.frontmatter.id}`, LIST_COLUMN_WIDTHS_CHARACTERS.identifier),
      OutputUtil.padColumn(ticket.frontmatter.status, LIST_COLUMN_WIDTHS_CHARACTERS.status),
      OutputUtil.padColumn(TicketDefaultsUtil.ticketPriorityOf(ticket.frontmatter), LIST_COLUMN_WIDTHS_CHARACTERS.priority),
      OutputUtil.padColumn(ticket.frontmatter.type, LIST_COLUMN_WIDTHS_CHARACTERS.type),
      OutputUtil.padColumn(ticket.frontmatter.task === null ? '-' : `#${ticket.frontmatter.task}`, LIST_COLUMN_WIDTHS_CHARACTERS.task),
      ticket.frontmatter.title,
      namedAgentText(ticket.frontmatter),
      waitingOn.length > 0 ? `  (${TicketPhraseUtil.waitingOnText(waitingOn)})` : '',
    ].join('');
  });
  return [header, ...rows].join('\n');
}

export async function listAllTickets(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(LIST_OPTION_NAMES, TICKET_USAGE);
  commandArguments.rejectExtraPositionals(1, TICKET_USAGE);

  const listedStatus    = listedStatusFrom(commandArguments.option('status'));
  const writtenPriority = TicketArgumentUtil.priorityFrom(commandArguments.option('priority'));

  const listing = listedTicketsOf(context);
  const shown   = listing.tickets
    .filter((ticket) => listedStatus === undefined || ticket.frontmatter.status === listedStatus)
    .filter((ticket) => writtenPriority === undefined || TicketDefaultsUtil.ticketPriorityOf(ticket.frontmatter) === writtenPriority);

  // Before the listing, so a reader piping the table still sees what was left out of it.
  OutputUtil.reportIgnoredTicketFiles(context, listing.unreadable);

  if (shown.length === 0) {
    const narrowing = [listedStatus, writtenPriority === undefined ? undefined : `${writtenPriority} priority`].filter((part) => part !== undefined);
    const emptyText = narrowing.length === 0 ? 'No tickets have been filed yet.' : `No tickets are ${narrowing.join(' and ')}.`;
    OutputUtil.printEntity(commandArguments, context, [], emptyText);
    return;
  }
  OutputUtil.printEntity(commandArguments, context, shown.map(TicketJsonUtil.ticketDocumentOf), tableOf(shown, listing));
}
