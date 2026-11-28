/** `ticket track`: sets the line of tickets no agent has picked up, the main line, an existing track or a proposed new track. */
import { TicketJsonUtil }        from '../../src/adapters/utils/TicketJsonUtil.ts';
import type { TicketLineChoice } from '../../src/domain/tracker-model/@types/Track.ts';
import type { ControlCommandOf } from '../../src/shared/@types/ControlCommand.ts';
import { OperationRefusal }      from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }         from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerb }    from '../ApplyCommandOfVerb.ts';
import type { CommandContext }   from '../CommandContext.ts';
import { hatchWhenUnderJob }     from '../HatchUnderJob.ts';
import type { ArgumentParser }   from '../arguments/ArgumentParser.ts';
import { OptionValueUtil }       from '../utils/OptionValueUtil.ts';
import { OutputUtil }            from '../utils/OutputUtil.ts';
import { TICKET_USAGE }          from './constants/TicketUsage.ts';

const TRACK_OPTION_NAMES = ['main-line', 'on', 'new', 'title', 'kind', 'reason', 'at', 'json'];

const NEW_TRACK_ONLY_OPTION_NAMES = ['title', 'kind', 'reason'];

function refusedUsage(sentence: string): never {
  throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket track ${sentence}\n  Usage: ${TICKET_USAGE}`);
}

/** Exactly one of `--main-line`, `--on` and `--new`; the title, kind and reason belong to `--new` alone. */
function lineChoiceOf(commandArguments: ArgumentParser): TicketLineChoice {
  const toTheMainLine = commandArguments.flag('main-line');
  const onTrack       = commandArguments.option('on');
  const newTrack      = commandArguments.option('new');
  const choiceCount   = [toTheMainLine, onTrack !== undefined, newTrack !== undefined].filter((chosen) => chosen).length;
  if (choiceCount !== 1) refusedUsage('needs one of --main-line, --on <key> and --new <key>.');
  if (newTrack === undefined) {
    const strayOption = NEW_TRACK_ONLY_OPTION_NAMES.find((optionName) => commandArguments.option(optionName) !== undefined);
    if (strayOption !== undefined) refusedUsage(`takes --${strayOption} only with --new.`);
    return onTrack === undefined ? { kind: 'main-line' } : { kind: 'track', epicKey: onTrack };
  }
  const title  = commandArguments.option('title');
  const kind   = commandArguments.option('kind');
  const reason = commandArguments.option('reason');
  if (title === undefined || title.trim() === '') refusedUsage('--new needs --title.');
  return {
    kind:     'new-track',
    proposal: {
      epicKey: newTrack, title, kind: kind === undefined ? 'normal' : OptionValueUtil.trackKindFrom(kind), ...(reason === undefined ? {} : { reason })
    },
  };
}

export async function setTicketTrack(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(TRACK_OPTION_NAMES, TICKET_USAGE);
  const ticketReferences = commandArguments.positionals().slice(1);
  if (ticketReferences.length === 0) refusedUsage('needs a ticket id.');

  const command: ControlCommandOf<'ticket-track-set'> = { kind: 'ticket-track-set', ticketReferences, line: lineChoiceOf(commandArguments) };
  await hatchWhenUnderJob(context, command);
  const changed = (await applyCommandOfVerb(commandArguments, context, command)).result;

  const [onlyTicket] = changed.tickets;
  const document     = changed.tickets.length === 1 && onlyTicket !== undefined
    ? TicketJsonUtil.ticketAsJson(onlyTicket)
    : changed.tickets.map(TicketJsonUtil.ticketAsJson);
  OutputUtil.printEntity(commandArguments, context, document, OutputUtil.loggedSentencesOf(changed.logged));
}
