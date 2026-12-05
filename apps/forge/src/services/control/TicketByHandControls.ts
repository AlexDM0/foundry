/**
 * The by-hand ticket kinds: the settings and moves User sets on a ticket outside a job, as the `ticket` verbs did in place, and User's move by
 * hand past the approval a ticket waits at.
 */
import { TicketAcceptanceUtil }                   from '../../adapters/tickets/utils/TicketAcceptanceUtil.ts';
import type { AgentAssignment, ReviewBarStarted } from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { Ticket, TicketStatus }              from '../../domain/tracker-model/@types/Ticket.ts';
import type { HookPointClearing }                 from '../../domain/tracker-model/HookPointMoves.ts';
import { Playbook }                               from '../../domain/tracker-model/Playbook.ts';
import type { ControlCommandOf as CommandOf }     from '../../shared/@types/ControlCommand.ts';
import type { BoardTransaction }                  from '../tracker/BoardTransaction.ts';
import { codeHandOverOf }                         from './AirlockControls.ts';
import { ticketIdOfReference }                    from './ControlTicketLookup.ts';

/**
 * A reviewer's `rereview` hands the ticket's slot to the next reviewer. The round is read from the log, past Hephaestus's count and every
 * round already recorded, the re-review just logged counting as one.
 */
export function reviewBarStartedFor(change: BoardTransaction, ticket: Readonly<Ticket>, request: AgentAssignment | null): ReviewBarStarted | null {
  if (request === null) return null;
  const round = Playbook.nextReviewRoundByHandOf(ticket.frontmatter.id, change.board.logRecordsSoFar());
  return change.board.startReviewBar(ticket.frontmatter.id, { round, ...request }, change.at);
}

function linkTicket(command: CommandOf<'ticket-link'>, change: BoardTransaction) {
  return change.board.linkTicketToTask(ticketIdOfReference(change, command.ticketReference), command.taskId, { movesTheLink: command.movesTheLink });
}

function setAgents(command: CommandOf<'ticket-agent'>, change: BoardTransaction) {
  const { model, effort } = command;
  return change.board.setTicketAgents(ticketIdOfReference(change, command.ticketReference), {
    ...(model === undefined ? {} : { model }),
    ...(effort === undefined ? {} : { effort }),
  }, change.at);
}

function rereview(command: CommandOf<'ticket-rereview'>, change: BoardTransaction) {
  const rereviewed = change.board.rereviewTicket(ticketIdOfReference(change, command.ticketReference), change.at);
  return { rereview: rereviewed, startedReviewBar: reviewBarStartedFor(change, rereviewed.ticket, command.reviewBar) };
}

type TicketMoveCommand = CommandOf<'ticket-reopen'> | CommandOf<'ticket-status-set'>;

/**
 * A move by hand back out of the flow: the hook point the ticket waits at is cleared first, with its record; a reopened ticket then enters
 * the hook point after the ticket, as every commit does.
 */
function moveTicket(command: TicketMoveCommand, targetStatus: TicketStatus, checksLegality: boolean, change: BoardTransaction) {
  const {
    branch, commit, reason, tokens
  } = command;
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  const reopens  = command.kind === 'ticket-reopen';
  const clearing: HookPointClearing = reopens ? { how: 'reopened' } : { how: 'set-by-hand', status: targetStatus, ...(reason === undefined ? {} : { reason }) };
  const cleared  = change.board.clearHookPoint(ticketId, clearing, change.at).logged;
  const moved    = change.board.moveTicket(ticketId, targetStatus, {
    checksLegality,
    ...(branch === undefined ? {} : { branch }),
    ...(commit === undefined ? {} : { commit }),
    ...(reason === undefined ? {} : { reason }),
    ...(tokens === undefined ? {} : { tokens }),
  }, change.at);
  const entered = reopens ? change.board.enterHookPoint(ticketId, { hookPoint: 'after-the-ticket', entry: 'reopened', handedOver: null }, change.at).logged : [];
  return { ...moved, logged: [...cleared, ...moved.logged, ...entered] };
}

function unreadyTicket(command: CommandOf<'ticket-unready'>, change: BoardTransaction) {
  const ticketId  = ticketIdOfReference(change, command.ticketReference);
  const cleared   = change.board.clearHookPoint(ticketId, { how: 'unreadied' }, change.at).logged;
  const unreadied = change.board.unreadyTicket(ticketId, change.at);
  return { ...unreadied, logged: [...cleared, ...unreadied.logged] };
}

/** Git is read only where Approve the code holds the ticket, whose move by hand hands over the branch's commit. */
function moveTicketPastApproval(command: CommandOf<'ticket-approval-move-past'>, change: BoardTransaction) {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  const codeHandOver = change.board.ticketIsAtApproveTheCode(ticketId) ? codeHandOverOf(change, command.ticketReference) : null;
  return change.board.moveTicketPastApproval(ticketId, command.reason, codeHandOver, TicketAcceptanceUtil.readinessGapsOf, change.at);
}

export const TICKET_BY_HAND_CONTROLS = {
  'ticket-link': linkTicket,
  'ticket-size': (command: CommandOf<'ticket-size'>, change: BoardTransaction) => change.board.setTicketSize(
    ticketIdOfReference(change, command.ticketReference),
    command.size,
    change.at,
  ),
  'ticket-agent':         setAgents,
  'ticket-introduced-by': (command: CommandOf<'ticket-introduced-by'>, change: BoardTransaction) => change.board.setTicketIntroducedBy(
    ticketIdOfReference(change, command.ticketReference),
    command.causeTicketId,
    change.at,
  ),
  'ticket-rereview':           rereview,
  'ticket-reopen':             (command: CommandOf<'ticket-reopen'>, change: BoardTransaction) => moveTicket(command, 'committed', true, change),
  'ticket-status-set':         (command: CommandOf<'ticket-status-set'>, change: BoardTransaction) => moveTicket(command, command.status, false, change),
  'ticket-unready':            unreadyTicket,
  'ticket-approval-move-past': moveTicketPastApproval,
} as const;
