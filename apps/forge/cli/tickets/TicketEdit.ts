/**
 * `ticket edit` changes what the filer wrote: the title and the request, while the ticket is a draft or ready for review. The ticket's own
 * files are edited with `artifact edit`.
 */
import { readFileSync } from 'node:fs';
import { resolve }      from 'node:path';

import { TicketJsonUtil }                                   from '../../src/adapters/utils/TicketJsonUtil.ts';
import { requireWorkspace }                                 from '../../src/services/tracker/Workspace.ts';
import type { ControlCommandOf }                            from '../../src/shared/@types/ControlCommand.ts';
import { OperationRefusal }                                 from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                                    from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerb }                               from '../ApplyCommandOfVerb.ts';
import type { CommandContext }                              from '../CommandContext.ts';
import { hatchWhenUnderJob }                                from '../HatchUnderJob.ts';
import { requirePipedStandardInput, STANDARD_INPUT_MARKER } from '../PipedStandardInput.ts';
import { suppliedTextOf }                                   from '../SuppliedText.ts';
import type { ArgumentParser }                              from '../arguments/ArgumentParser.ts';
import { OutputUtil }                                       from '../utils/OutputUtil.ts';
import { TICKET_USAGE }                                     from './constants/TicketUsage.ts';

const EDIT_OPTION_NAMES = ['title', 'request', 'request-file', 'at', 'json'];

function refuseUsage(problem: string): never {
  throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket edit ${problem}\n  Usage: ${TICKET_USAGE}`);
}

/** The text of `--request`, or of the file `--request-file` names (`-` for standard input); undefined when neither is given. */
async function suppliedRequestOf(commandArguments: ArgumentParser, context: CommandContext): Promise<string | undefined> {
  const written = commandArguments.option('request');
  if (written !== undefined) return written;
  const requestFile = commandArguments.option('request-file');
  if (requestFile === undefined) return undefined;
  if (requestFile === STANDARD_INPUT_MARKER) {
    requirePipedStandardInput(context, 'request-file');
    return suppliedTextOf(await context.readStandardInputBytes(), 'Standard input for --request-file -');
  }
  let bytes: Uint8Array;
  try {
    bytes = readFileSync(resolve(context.currentDirectory, requestFile));
  } catch (problem) {
    throw new OperationRefusal('refused', `--request-file ${requestFile} could not be read: ${problem instanceof Error ? problem.message : String(problem)}`);
  }
  return suppliedTextOf(bytes, `--request-file ${requestFile}`);
}

export async function editTicket(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(EDIT_OPTION_NAMES, TICKET_USAGE);
  commandArguments.rejectExtraPositionals(2, TICKET_USAGE);

  const reference = commandArguments.positionals()[1];
  if (reference === undefined) refuseUsage('needs a ticket id.');
  if (commandArguments.option('request') !== undefined && commandArguments.option('request-file') !== undefined) {
    refuseUsage('takes --request or --request-file, not both.');
  }
  const title = commandArguments.option('title');
  if (title?.trim() === '') refuseUsage('was given an empty --title.');

  // Read before the lock: `--request-file -` waits on a pipe the caller may hold open indefinitely.
  requireWorkspace(context.currentDirectory);
  const text = await suppliedRequestOf(commandArguments, context);
  if (title === undefined && text === undefined) refuseUsage('needs --title, --request or --request-file.');
  if (text !== undefined && text.trim() === '') {
    throw new OperationRefusal('refused', 'An empty request would erase what the filer wrote, so it is refused.');
  }

  const command: ControlCommandOf<'ticket-edit'> = {
    kind:            'ticket-edit',
    ticketReference: reference,
    ...(title === undefined ? {} : { title }),
    requestText:     text ?? null,
  };
  await hatchWhenUnderJob(context, command);
  const edited = (await applyCommandOfVerb(commandArguments, context, command)).result;

  const ticketId = edited.ticket.frontmatter.id;
  const sentences = edited.changed
    ? [
      ...(edited.logged.length === 0 ? [] : [OutputUtil.loggedSentencesOf(edited.logged)]),
      ...(text === undefined ? [] : [`Ticket #${ticketId} request replaced`]),
    ]
    : [`Ticket #${ticketId} ${title === undefined ? 'request ' : ''}unchanged: nothing to write`];
  OutputUtil.printEntity(commandArguments, context, TicketJsonUtil.ticketAsJson(edited.ticket), sentences.join('\n'));
}
