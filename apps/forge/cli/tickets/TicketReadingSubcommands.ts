import { TicketJsonUtil }                                      from '../../src/adapters/utils/TicketJsonUtil.ts';
import type { Ticket, TicketStatus }                           from '../../src/domain/tracker-model/@types/Ticket.ts';
import type { TicketRecordEntry }                              from '../../src/domain/tracker-model/@types/TicketRecord.ts';
import { type TicketMoveByHand, movesByHandIn }                from '../../src/domain/tracker-model/ApprovalMovesByHand.ts';
import { RecordedCommitUtil }                                  from '../../src/domain/tracker-model/utils/RecordedCommitUtil.ts';
import { TicketDefaultsUtil }                                  from '../../src/domain/tracker-model/utils/TicketDefaultsUtil.ts';
import { TicketIdUtil }                                        from '../../src/domain/tracker-model/utils/TicketIdUtil.ts';
import { TicketLineUtil }                                      from '../../src/domain/tracker-model/utils/TicketLineUtil.ts';
import type { TicketListing }                                  from '../../src/services/tracker/@types/BoardRecords.ts';
import { OperationRefusal }                                    from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                                       from '../../src/shared/constants/ProductNames.ts';
import { TIMESTAMP_SLICES }                                    from '../../src/shared/constants/TimestampSlices.ts';
import { boardReadsOf }                                        from '../BoardStoreOf.ts';
import type { CommandContext }                                 from '../CommandContext.ts';
import type { ArgumentParser }                                 from '../arguments/ArgumentParser.ts';
import { OutputUtil }                                          from '../utils/OutputUtil.ts';
import type { TicketSubcommandHandler }                        from './@types/TicketSubcommandHandler.ts';
import { type ListedTickets, listAllTickets, listedTicketsOf } from './TicketList.ts';
import { TICKET_USAGE }                                        from './constants/TicketUsage.ts';
import { TicketLookupUtil }                                    from './utils/TicketLookupUtil.ts';

const SHOW_OPTION_NAMES = ['json'];

/** `ticket show` changes nothing, so it reads the tickets as they are, with no lock and no Board; found by frontmatter `id`, never by storage. */
function requireTicketToShow(listing: Pick<ListedTickets, 'tickets'> & Pick<TicketListing, 'unreadable'>, reference: string): Ticket {
  const identifier = TicketIdUtil.parseTicketReference(reference);
  const ticket     = identifier === null ? undefined : listing.tickets.find((candidate) => candidate.frontmatter.id === identifier);
  return ticket ?? TicketLookupUtil.refuseAMissingTicket(reference, listing.unreadable);
}

function stampText(stamp: string): string {
  return stamp.slice(0, TIMESTAMP_SLICES.DATE_AND_CLOCK_LENGTH_CHARACTERS).replace('T', ' ');
}

function trackLinesOf(ticket: Ticket, trackEpicKeys: ReadonlySet<string>): string[] {
  const { frontmatter } = ticket;
  const line            = TicketLineUtil.lineOfTicket(frontmatter, trackEpicKeys);
  const proposal        = frontmatter.trackProposal;
  const reasonText      = proposal?.reason === undefined ? '' : `: ${proposal.reason}`;
  return [
    `  track:    ${line.kind === 'track' ? line.epicKey : '-'}`,
    ...(proposal === undefined ? [] : [`  proposed track: ${proposal.epicKey} (${proposal.kind}) "${proposal.title}"${reasonText}`]),
    ...(frontmatter.trackMerge === undefined ? [] : [`  track merge: ${frontmatter.trackMerge}`]),
  ];
}

function summaryOf(ticket: Ticket, statusById: ReadonlyMap<string, TicketStatus>, trackEpicKeys: ReadonlySet<string>, shown: ShownFacts): string {
  const { frontmatter } = ticket;
  const dependencies    = (frontmatter.dependsOn ?? []).map((identifier) => `#${identifier} (${statusById.get(identifier) ?? 'missing'})`);
  return [
    `Ticket #${frontmatter.id}: ${frontmatter.title}`,
    `  status:   ${frontmatter.status}`,
    `  priority: ${TicketDefaultsUtil.ticketPriorityOf(frontmatter)}`,
    ...(frontmatter.model === undefined ? [] : [`  model:    ${frontmatter.model}`]),
    ...(frontmatter.effort === undefined ? [] : [`  effort:   ${frontmatter.effort}`]),
    ...(frontmatter.hold === undefined ? [] : [`  held:     ${frontmatter.hold === '' ? 'yes' : frontmatter.hold}`]),
    `  type:     ${frontmatter.type}`,
    ...trackLinesOf(ticket, trackEpicKeys),
    ...(frontmatter.epics === undefined ? [] : [`  epics:    ${frontmatter.epics.join(', ')}`]),
    `  task:     ${frontmatter.task === null ? '-' : `#${frontmatter.task}`}`,
    `  waits on: ${dependencies.length === 0 ? '-' : dependencies.join(', ')}`,
    `  filed:    ${stampText(frontmatter.filed)}`,
    `  updated:  ${stampText(frontmatter.updated)}`,
    `  branch:   ${frontmatter.branch ?? '-'}`,
    `  commit:   ${shown.lastRecordedCommit ?? frontmatter.commit ?? '-'}`,
    `  reason:   ${frontmatter.reason ?? '-'}`,
    ...movedByHandLinesOf(shown.movesByHand),
  ].join('\n');
}

function movedByHandLinesOf(movesByHand: readonly TicketMoveByHand[]): string[] {
  if (movesByHand.length === 0) return [];
  return ['  moved by hand:', ...movesByHand.map((move) => {
    const passed = move.move === 'move-past-approval' ? `past ${move.approval}` : move.move === 'move-past-hook' ? `past ${move.hookId}` : `red of ${move.hookId} accepted`;
    return `    ${stampText(move.at)} ${passed} by ${move.by}: ${move.reason}`;
  })];
}

/** What `ticket show` reads beside the ticket's state: its text, its last recorded commit and its moves by hand. */
interface ShownFacts {
  text:               string | null;
  lastRecordedCommit: string | null;
  movesByHand:        readonly TicketMoveByHand[];
}

/** The last commit the record names: the last commit entry with a commit, or the last sign-off of the code where that is later. */
function lastRecordedCommitOf(entries: readonly TicketRecordEntry[]): string | null {
  return RecordedCommitUtil.commitsNamedBy(entries.toReversed()).at(0) ?? null;
}

/** The ticket's own document, the first Delivers entry of its route's first step in the version it was filed under, once one is delivered. */
async function ownDocumentTextOf(context: CommandContext, ticket: Ticket): Promise<string | null> {
  const reads = boardReadsOf(context);
  const { pipelineVersion } = ticket.frontmatter;
  const versionReading = pipelineVersion === undefined || pipelineVersion === null ? null : reads.readPipelineVersion(pipelineVersion);
  if (versionReading?.verdict !== 'readable') return null;
  const { ticketPhase } = versionReading.version.definition;
  const fileName = (ticketPhase.route === 'single-ticket' ? ticketPhase.ticket : ticketPhase.spec).delivers[0]?.fileName;
  if (fileName === undefined) return null;
  const reading = await reads.ticketArtifacts().readArtifact({ ticketNumber: ticket.frontmatter.id, fileName });
  return reading.verdict === 'read' ? new TextDecoder().decode(reading.content) : null;
}

async function shownFactsOf(context: CommandContext, ticket: Ticket): Promise<ShownFacts> {
  const reads = boardReadsOf(context);
  const recordReading = await reads.ticketArtifacts().readTicketRecord(ticket.frontmatter.id);
  const logReading = reads.readLogRecords();
  return {
    text:               await ownDocumentTextOf(context, ticket),
    lastRecordedCommit: recordReading.verdict === 'read' ? lastRecordedCommitOf(recordReading.record.entries) : null,
    movesByHand:        logReading.verdict === 'readable' ? movesByHandIn(logReading.records, ticket.frontmatter.id) : [],
  };
}

async function showOneTicket(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(SHOW_OPTION_NAMES, TICKET_USAGE);
  commandArguments.rejectExtraPositionals(2, TICKET_USAGE);

  const reference = commandArguments.positionals()[1];
  if (reference === undefined) {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket show needs a ticket id.\n  Usage: ${TICKET_USAGE}`);
  }

  const listing    = listedTicketsOf(context);
  const ticket     = requireTicketToShow(listing, reference);
  const statusById = new Map(listing.tickets.map((candidate) => [candidate.frontmatter.id, candidate.frontmatter.status]));
  const shown      = await shownFactsOf(context, ticket);
  const summary    = summaryOf(ticket, statusById, listing.trackEpicKeys, shown);
  const ownText    = shown.text === null ? '' : `\n\n${shown.text}`;
  OutputUtil.printEntity(commandArguments, context, TicketJsonUtil.ticketAsJson(ticket), `${summary}${ownText}\n\n${ticket.request}`);
}

export const TICKET_READING_SUBCOMMANDS: Readonly<Record<string, TicketSubcommandHandler>> = { list: listAllTickets, show: showOneTicket };
