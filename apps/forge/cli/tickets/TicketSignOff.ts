/**
 * `ticket sign-off <id> [<file>...] [--code] [--all]`: User's sign-off of files, or of the code, at the approval or the hook done by User the
 * ticket waits at, each at its current version. `--all` signs every file not yet signed off at its current version.
 */
import type { ControlCommandOf, TicketSignOffRequest } from '../../src/shared/@types/ControlCommand.ts';
import { OperationRefusal }                            from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                               from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerb }                          from '../ApplyCommandOfVerb.ts';
import { hatchWhenUnderJob }                           from '../HatchUnderJob.ts';
import type { ArgumentParser }                         from '../arguments/ArgumentParser.ts';
import { OutputUtil }                                  from '../utils/OutputUtil.ts';
import type { TicketSubcommandHandler }                from './@types/TicketSubcommandHandler.ts';
import { TICKET_USAGE }                                from './constants/TicketUsage.ts';

const SIGN_OFF_OPTION_NAMES = ['code', 'all', 'at', 'json'];

function signOffCommandOf(commandArguments: ArgumentParser): ControlCommandOf<'ticket-sign-off'> {
  commandArguments.rejectUnknownOptions(SIGN_OFF_OPTION_NAMES, TICKET_USAGE);
  const [, ticketReference, ...fileNames] = commandArguments.positionals();
  const signsTheCode = commandArguments.flag('code');
  const signsEveryOpenFile = commandArguments.flag('all');
  const namesNothing = fileNames.length === 0 && !signsTheCode;
  if (ticketReference === undefined || namesNothing === !signsEveryOpenFile) {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket sign-off needs a ticket id and either the files with --code, or --all.\n  Usage: ${TICKET_USAGE}`);
  }
  const signOffs: TicketSignOffRequest[] = [...fileNames.map((file) => ({ file })), ...(signsTheCode ? [{ file: null }] : [])];
  return { kind: 'ticket-sign-off', ticketReference, signOffs: signsEveryOpenFile ? 'every-open-file' : signOffs };
}

async function signOff(commandArguments: ArgumentParser, context: Parameters<TicketSubcommandHandler>[1]): Promise<void> {
  const command = signOffCommandOf(commandArguments);
  await hatchWhenUnderJob(context, command);
  const { logged } = (await applyCommandOfVerb(commandArguments, context, command)).result;
  OutputUtil.printEntity(commandArguments, context, { command, logged }, OutputUtil.loggedSentencesOf(logged));
}

export const TICKET_SIGN_OFF_SUBCOMMANDS: Readonly<Record<string, TicketSubcommandHandler>> = { 'sign-off': signOff };
