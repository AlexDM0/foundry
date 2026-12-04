/** User's two moves on a hook a ticket waits on: run it again, or move the ticket past it, each logged with who and why. */
import type { HookId }                        from '../../domain/tracker-model/@types/Pipeline.ts';
import { BoardRefusal }                       from '../../domain/tracker-model/BoardRefusal.ts';
import { NumberedIdUtil }                     from '../../domain/tracker-model/utils/NumberedIdUtil.ts';
import type { ControlCommandOf as CommandOf } from '../../shared/@types/ControlCommand.ts';
import type { BoardTransaction }              from '../tracker/BoardTransaction.ts';
import { ticketIdOfReference }                from './ControlTicketLookup.ts';

/** A hook's id is `hook-<n>`. */
const HOOK_ID_PREFIX = 'hook-';

type HookMoveCommand = CommandOf<'ticket-hook-run-again'> | CommandOf<'ticket-hook-move-past'>;

/** A hook id is outside text: one that is no `hook-<n>` names no hook the ticket could wait on, wherever the ticket waits. */
function hookIdOf(command: HookMoveCommand, change: BoardTransaction, ticketId: string): HookId {
  if (NumberedIdUtil.numberOf(command.hookId, HOOK_ID_PREFIX) !== null) return command.hookId as HookId;
  throw new BoardRefusal({
    reason:    'hook-not-waiting',
    ticketId,
    hookId:    command.hookId,
    move:      command.kind === 'ticket-hook-run-again' ? 'run-again' : 'move-past',
    hookPoint: change.board.hookPointOfTicket(ticketId)?.hookPoint ?? null,
  });
}

function runHookAgain(command: CommandOf<'ticket-hook-run-again'>, change: BoardTransaction) {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  return change.board.askToRunHookAgain(ticketId, hookIdOf(command, change, ticketId), command.reason, change.at);
}

function moveTicketPastHook(command: CommandOf<'ticket-hook-move-past'>, change: BoardTransaction) {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  return change.board.moveTicketPastHook(ticketId, hookIdOf(command, change, ticketId), command.reason, change.at);
}

export const HOOK_CONTROLS = {
  'ticket-hook-run-again': runHookAgain,
  'ticket-hook-move-past': moveTicketPastHook,
};
