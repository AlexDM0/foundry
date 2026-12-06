/** User's accept of the red of a hook whose no halts for User: the flow goes on past the no, logged with who accepted which run's no and why. */
import type { ControlCommandOf as CommandOf } from '../../shared/@types/ControlCommand.ts';
import type { BoardTransaction }              from '../tracker/BoardTransaction.ts';
import { ticketIdOfReference }                from './ControlTicketLookup.ts';
import { waitingHookIdOf }                    from './HookControls.ts';

function acceptHookRed(command: CommandOf<'ticket-hook-red-accept'>, change: BoardTransaction) {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  return change.board.acceptHookRed(ticketId, waitingHookIdOf(command.hookId, 'accept-red', change, ticketId), command.reason, change.at);
}

export const HOOK_RED_ACCEPT_CONTROLS = { 'ticket-hook-red-accept': acceptHookRed, };
