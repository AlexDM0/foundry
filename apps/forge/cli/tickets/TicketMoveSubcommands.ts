/**
 * The named verbs enforce the legality matrix of `src/domain/tracker-model/constants/TicketMoveLegality.ts`; `ticket status` is the
 * documented override that skips it.
 */
import { TicketJsonUtil }                                                     from '../../src/adapters/utils/TicketJsonUtil.ts';
import type { IncompleteTicket, TicketStatus }                                from '../../src/domain/tracker-model/@types/Ticket.ts';
import { VocabularyUtil }                                                     from '../../src/domain/tracker-model/utils/VocabularyUtil.ts';
import type { ControlCommandOf }                                              from '../../src/shared/@types/ControlCommand.ts';
import { OperationRefusal }                                                   from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                                                      from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerb, applyCommandOfVerbThenReadNextLine }             from '../ApplyCommandOfVerb.ts';
import type { CommandContext }                                                from '../CommandContext.ts';
import { hatchWhenUnderJob }                                                  from '../HatchUnderJob.ts';
import type { ArgumentParser }                                                from '../arguments/ArgumentParser.ts';
import { SUBCOMMAND_WITH_TWO_ARGUMENTS_POSITIONAL_COUNT }                     from '../arguments/constants/SubcommandPositionalCounts.ts';
import { OutputUtil }                                                         from '../utils/OutputUtil.ts';
import type { TicketSubcommandHandler }                                       from './@types/TicketSubcommandHandler.ts';
import { REVIEW_BAR_OPTION_NAMES, reviewBarRequestFrom }                      from './ReviewBarRequest.ts';
import { parkTicket }                                                         from './TicketPark.ts';
import { ABANDON_OPTION_NAMES, TRANSITION_OPTION_NAMES, transitionOneTicket } from './TicketTransition.ts';
import { TICKET_USAGE }                                                       from './constants/TicketUsage.ts';
import { ReviewBarOutputUtil }                                                from './utils/ReviewBarOutputUtil.ts';
import { TicketArgumentUtil }                                                 from './utils/TicketArgumentUtil.ts';

const TRANSITION_VERBS: readonly (readonly [string, TicketStatus])[] = [
  ['abandon', 'abandoned'],
  ['reopen', 'committed'],
];

const REREVIEW_OPTION_NAMES = ['at', 'json', ...REVIEW_BAR_OPTION_NAMES];
const READY_OPTION_NAMES    = ['at', 'json'];
const UNREADY_OPTION_NAMES  = ['at', 'json'];
const SUBMIT_OPTION_NAMES   = ['at', 'json'];
const BY_HAND_FLAG          = 'by-hand';
const BY_HAND_OPTION_NAMES  = [BY_HAND_FLAG, 'branch', 'commit', 'at', 'json'];

function requireTicketReference(commandArguments: ArgumentParser, subcommand: string): string {
  commandArguments.rejectExtraPositionals(2, TICKET_USAGE);
  const reference = commandArguments.positionals()[1];
  if (reference === undefined) throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket ${subcommand} needs a ticket id.\n  Usage: ${TICKET_USAGE}`);
  return reference;
}

/**
 * The one record-only lifecycle verb: a ticket User finished and landed outside Hephaestus is recorded delivered in one hold, merging,
 * landing and spawning nothing. A live Hephaestus refuses it, judged inside the hold by the applier, so a Hephaestus starting meanwhile reads
 * the ticket delivered or not at all; on a live board a client sends the same command to Hephaestus, which records it in its own hold.
 */
async function deliverByHand(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(BY_HAND_OPTION_NAMES, TICKET_USAGE);
  if (!commandArguments.flag(BY_HAND_FLAG)) {
    throw new OperationRefusal('refused', `"deliver" without --by-hand is not a ${PRODUCT_NAMES.PROGRAM} ticket subcommand.\n  Usage: ${TICKET_USAGE}`);
  }
  const reference = requireTicketReference(commandArguments, 'deliver');
  const branch    = commandArguments.option('branch');
  const commit    = commandArguments.option('commit');
  const command: ControlCommandOf<'ticket-deliver-by-hand'> = {
    kind:            'ticket-deliver-by-hand',
    ticketReference: reference,
    ...(branch === undefined ? {} : { branch }),
    ...(commit === undefined ? {} : { commit }),
  };
  const { written: { result: move }, nextLine } = await applyCommandOfVerbThenReadNextLine(commandArguments, context, command);
  const humanText = `${OutputUtil.loggedSentencesOf(move.logged.filter(ReviewBarOutputUtil.recordClosesNoBar))}${ReviewBarOutputUtil.closedReviewBarsText(move.closedReviewBars)}`;
  OutputUtil.printEntityThenNextLine(commandArguments, context, ReviewBarOutputUtil.ticketWithReviewBarAsJson(move.ticket, null, move.closedReviewBars), humanText, nextLine);
}

function transitionHandlerFor(targetStatus: TicketStatus): TicketSubcommandHandler {
  return async (commandArguments, context, subcommand) => {
    commandArguments.rejectUnknownOptions(targetStatus === 'abandoned' ? ABANDON_OPTION_NAMES : TRANSITION_OPTION_NAMES, TICKET_USAGE);
    const reference = requireTicketReference(commandArguments, subcommand);
    return transitionOneTicket(targetStatus, reference, commandArguments, context, true);
  };
}

async function setTicketStatus(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(TRANSITION_OPTION_NAMES, TICKET_USAGE);
  commandArguments.rejectExtraPositionals(SUBCOMMAND_WITH_TWO_ARGUMENTS_POSITIONAL_COUNT, TICKET_USAGE);

  const [, reference, writtenStatus] = commandArguments.positionals();
  if (reference === undefined || writtenStatus === undefined) {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket status needs a ticket id and a status.\n  Usage: ${TICKET_USAGE}`);
  }
  if (!VocabularyUtil.ticketStatusIsKnown(writtenStatus)) {
    return TicketArgumentUtil.refuseAnUnknownTicketStatus(writtenStatus);
  }
  return transitionOneTicket(writtenStatus, reference, commandArguments, context, false);
}

/** The one verb that may be run on the status the ticket already has: a further review pass is still review. */
async function rereviewOneTicket(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(REREVIEW_OPTION_NAMES, TICKET_USAGE);
  const reference        = requireTicketReference(commandArguments, 'rereview');
  const reviewBarRequest = reviewBarRequestFrom(commandArguments, 'rereview');

  const command: ControlCommandOf<'ticket-rereview'> = { kind: 'ticket-rereview', ticketReference: reference, reviewBar: reviewBarRequest };
  const { written: { result: rereviewed }, nextLine } = await applyCommandOfVerbThenReadNextLine(commandArguments, context, command);

  const { rereview, startedReviewBar } = rereviewed;
  const humanText                      = `${OutputUtil.loggedSentencesOf(rereview.logged)}${ReviewBarOutputUtil.reviewBarText(startedReviewBar)}`;
  const document                       = ReviewBarOutputUtil.ticketWithReviewBarAsJson(rereview.ticket, startedReviewBar);
  OutputUtil.printEntityThenNextLine(commandArguments, context, document, humanText, nextLine);
}

/** Every named draft moves on in one hold or none does; `3`, `003` and `#3` ready one ticket once. */
async function readyTheNamedTickets(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(READY_OPTION_NAMES, TICKET_USAGE);
  const references = commandArguments.positionals().slice(1);
  if (references.length === 0) throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket ready needs a ticket id.\n  Usage: ${TICKET_USAGE}`);

  const command: ControlCommandOf<'ticket-ready'> = { kind: 'ticket-ready', ticketReferences: references };
  await hatchWhenUnderJob(context, command);
  const { written: { result: readied }, nextLine } = await applyCommandOfVerbThenReadNextLine(commandArguments, context, command);

  const [onlyTicket] = readied.tickets;
  const document     = readied.tickets.length === 1 && onlyTicket !== undefined
    ? TicketJsonUtil.ticketAsJson(onlyTicket)
    : readied.tickets.map(TicketJsonUtil.ticketAsJson);
  OutputUtil.printEntityThenNextLine(commandArguments, context, document, OutputUtil.loggedSentencesOf(readied.logged), nextLine);
}

/** User puts a committed ticket no job has taken back into draft, to edit it there and commit it again as any draft is. */
async function unreadyOneTicket(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(UNREADY_OPTION_NAMES, TICKET_USAGE);
  const reference = requireTicketReference(commandArguments, 'unready');

  const command: ControlCommandOf<'ticket-unready'> = { kind: 'ticket-unready', ticketReference: reference };
  const { result: unreadied } = await applyCommandOfVerb(commandArguments, context, command);

  const ticketId  = unreadied.ticket.frontmatter.id;
  const humanText = `Ticket #${ticketId} is a draft again\n`
    + `Edit it with \`${PRODUCT_NAMES.PROGRAM} ticket edit ${ticketId}\`, then commit it with \`${PRODUCT_NAMES.PROGRAM} ticket ready ${ticketId}\`.`;
  OutputUtil.printEntity(commandArguments, context, TicketJsonUtil.ticketAsJson(unreadied.ticket), humanText);
}

function incompleteDraftsText(incompleteTickets: readonly IncompleteTicket[]): string {
  if (incompleteTickets.length === 0) return '';
  const named = incompleteTickets.map(({ ticketId, gaps }) => `#${ticketId} (${gaps.join(', ')})`).join(', ');
  return `\nStill a draft: ${named}. Number every Acceptance item as \`A1.\` and write a \`## Brief\`, then submit again.`;
}

/** The filer's close: ticket review off readies each complete draft, on moves it to ready-for-review; an incomplete one stays a draft. */
async function submitTheNamedDrafts(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(SUBMIT_OPTION_NAMES, TICKET_USAGE);
  const references = commandArguments.positionals().slice(1);
  if (references.length === 0) throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket submit needs a ticket id.\n  Usage: ${TICKET_USAGE}`);

  const command: ControlCommandOf<'ticket-submit'> = { kind: 'ticket-submit', ticketReferences: references };
  await hatchWhenUnderJob(context, command);
  const { written: { result: submitted }, nextLine } = await applyCommandOfVerbThenReadNextLine(commandArguments, context, command);
  const document = { tickets: submitted.tickets.map(TicketJsonUtil.ticketAsJson), incompleteTickets: submitted.incompleteTickets };
  const humanText = `${OutputUtil.loggedSentencesOf(submitted.logged)}${incompleteDraftsText(submitted.incompleteTickets)}`;
  OutputUtil.printEntityThenNextLine(commandArguments, context, document, humanText, nextLine);
}

export const TICKET_MOVE_SUBCOMMANDS: Readonly<Record<string, TicketSubcommandHandler>> = {
  ...Object.fromEntries(TRANSITION_VERBS.map(([verb, targetStatus]) => [verb, transitionHandlerFor(targetStatus)])),
  deliver:  deliverByHand,
  status:   setTicketStatus,
  rereview: rereviewOneTicket,
  ready:    readyTheNamedTickets,
  unready:  unreadyOneTicket,
  submit:   submitTheNamedDrafts,
  park:     parkTicket,
};
