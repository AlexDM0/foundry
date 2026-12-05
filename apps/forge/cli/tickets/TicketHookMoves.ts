/**
 * `ticket rerun-hook`, `ticket move-past-hook` and `ticket accept-red`, each `<id> <hook-id> --reason <text>`, and `ticket move-past-approval
 * <id> --reason <text>`: User's run again of a hook a ticket waits on, move past it, accept of its red, and move by hand past an approval.
 * The log keeps who and why.
 */
import type { ControlCommandOf }        from '../../src/shared/@types/ControlCommand.ts';
import { OperationRefusal }             from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerb }           from '../ApplyCommandOfVerb.ts';
import { hatchWhenUnderJob }            from '../HatchUnderJob.ts';
import type { ArgumentParser }          from '../arguments/ArgumentParser.ts';
import { OutputUtil }                   from '../utils/OutputUtil.ts';
import type { TicketSubcommandHandler } from './@types/TicketSubcommandHandler.ts';
import { TICKET_USAGE }                 from './constants/TicketUsage.ts';

/** The subcommand, the ticket and the hook. */
const HOOK_MOVE_POSITIONALS = 3;

/** The subcommand and the ticket. */
const APPROVAL_MOVE_POSITIONALS = 2;

const MOVE_OPTION_NAMES = ['reason', 'at', 'json'];

type HookMoveKind = 'ticket-hook-run-again' | 'ticket-hook-move-past' | 'ticket-hook-red-accept';

type MoveKind = HookMoveKind | 'ticket-approval-move-past';

function hookMoveCommandOf(kind: HookMoveKind, commandArguments: ArgumentParser, verb: string): ControlCommandOf<HookMoveKind> {
  commandArguments.rejectUnknownOptions(MOVE_OPTION_NAMES, TICKET_USAGE);
  commandArguments.rejectExtraPositionals(HOOK_MOVE_POSITIONALS, TICKET_USAGE);
  const [, ticketReference, hookId] = commandArguments.positionals();
  const reason = commandArguments.option('reason') ?? '';
  if (ticketReference === undefined || hookId === undefined || reason.trim() === '') {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket ${verb} needs a ticket id, a hook id and --reason with why.\n  Usage: ${TICKET_USAGE}`);
  }
  return {
    kind, ticketReference, hookId, reason
  };
}

function approvalMoveCommandOf(commandArguments: ArgumentParser, verb: string): ControlCommandOf<'ticket-approval-move-past'> {
  commandArguments.rejectUnknownOptions(MOVE_OPTION_NAMES, TICKET_USAGE);
  commandArguments.rejectExtraPositionals(APPROVAL_MOVE_POSITIONALS, TICKET_USAGE);
  const [, ticketReference] = commandArguments.positionals();
  const reason = commandArguments.option('reason') ?? '';
  if (ticketReference === undefined || reason.trim() === '') {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket ${verb} needs a ticket id and --reason with why.\n  Usage: ${TICKET_USAGE}`);
  }
  return { kind: 'ticket-approval-move-past', ticketReference, reason };
}

function moveHandlerOf(commandOf: (commandArguments: ArgumentParser, verb: string) => ControlCommandOf<MoveKind>): TicketSubcommandHandler {
  return async (commandArguments, context, verb) => {
    const command = commandOf(commandArguments, verb);
    await hatchWhenUnderJob(context, command);
    const { logged } = (await applyCommandOfVerb(commandArguments, context, command)).result;
    OutputUtil.printEntity(commandArguments, context, { command, logged }, OutputUtil.loggedSentencesOf(logged));
  };
}

function hookMoveHandlerOf(kind: HookMoveKind): TicketSubcommandHandler {
  return moveHandlerOf((commandArguments, verb) => hookMoveCommandOf(kind, commandArguments, verb));
}

export const TICKET_HOOK_SUBCOMMANDS: Readonly<Record<string, TicketSubcommandHandler>> = {
  'rerun-hook':         hookMoveHandlerOf('ticket-hook-run-again'),
  'move-past-hook':     hookMoveHandlerOf('ticket-hook-move-past'),
  'accept-red':         hookMoveHandlerOf('ticket-hook-red-accept'),
  'move-past-approval': moveHandlerOf(approvalMoveCommandOf),
};
