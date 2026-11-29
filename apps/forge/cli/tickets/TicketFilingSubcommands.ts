import { TicketJsonUtil }                     from '../../src/adapters/utils/TicketJsonUtil.ts';
import { TICKET_TYPES }                       from '../../src/domain/tracker-model/constants/TicketFields.ts';
import { requireWorkspace }                   from '../../src/services/tracker/Workspace.ts';
import type { ControlCommandOf }              from '../../src/shared/@types/ControlCommand.ts';
import { OperationRefusal }                   from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                      from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerbThenReadNextLine } from '../ApplyCommandOfVerb.ts';
import type { CommandContext }                from '../CommandContext.ts';
import { hatchWhenUnderJob }                  from '../HatchUnderJob.ts';
import { suppliedMarkdownBodyOf }             from '../SuppliedMarkdownBody.ts';
import type { ArgumentParser }                from '../arguments/ArgumentParser.ts';
import { OptionValueUtil }                    from '../utils/OptionValueUtil.ts';
import { OutputUtil }                         from '../utils/OutputUtil.ts';
import type { TicketSubcommandHandler }       from './@types/TicketSubcommandHandler.ts';
import { TICKET_USAGE }                       from './constants/TicketUsage.ts';
import { TicketArgumentUtil }                 from './utils/TicketArgumentUtil.ts';

const ADD_OPTION_NAMES = [
  'type',
  'priority',
  'size',
  'model',
  'effort',
  'track',
  'new-track',
  'track-title',
  'track-kind',
  'track-reason',
  'depends-on',
  'epic',
  'network',
  'entity',
  'introduced-by',
  'found-in-review',
  'body',
  'body-file',
  'at',
  'json',
];

const PROPOSAL_ONLY_OPTION_NAMES = ['track-title', 'track-kind', 'track-reason'];

/** `--track` joins an existing track, `--new-track` proposes one with its title; the two together, or a proposal's flag alone, are refused. */
function filingLineOf(commandArguments: ArgumentParser): Pick<ControlCommandOf<'ticket-add'>, 'track' | 'trackProposal'> {
  const track      = commandArguments.option('track');
  const newTrack   = commandArguments.option('new-track');
  const title      = commandArguments.option('track-title');
  const kindText   = commandArguments.option('track-kind');
  const reason     = commandArguments.option('track-reason');
  if (track !== undefined && newTrack !== undefined) {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket add takes --track or --new-track, not both.\n  Usage: ${TICKET_USAGE}`);
  }
  if (newTrack === undefined) {
    const strayOption = PROPOSAL_ONLY_OPTION_NAMES.find((optionName) => commandArguments.option(optionName) !== undefined);
    if (strayOption !== undefined) {
      throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket add takes --${strayOption} only with --new-track.\n  Usage: ${TICKET_USAGE}`);
    }
    return track === undefined ? {} : { track };
  }
  if (title === undefined || title.trim() === '') {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket add --new-track needs --track-title.\n  Usage: ${TICKET_USAGE}`);
  }
  const kind = kindText === undefined ? 'normal' : OptionValueUtil.trackKindFrom(kindText);
  return {
    trackProposal: {
      epicKey: newTrack, title, kind, ...(reason === undefined ? {} : { reason })
    }
  };
}

function draftFilingNoteOf(ticketId: string): string {
  return `\nIt is a draft ticket, with no row: \`${PRODUCT_NAMES.PROGRAM} ticket ready ${ticketId}\` readies it to build.`;
}

async function addOneTicket(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(ADD_OPTION_NAMES, TICKET_USAGE);
  commandArguments.rejectExtraPositionals(2, TICKET_USAGE);

  const title = commandArguments.positionals()[1];
  if (title === undefined || title.trim() === '') {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket add needs a title.\n  Usage: ${TICKET_USAGE}`);
  }
  if (commandArguments.option('body') !== undefined && commandArguments.option('body-file') !== undefined) {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket add takes --body or --body-file, not both.\n  Usage: ${TICKET_USAGE}`);
  }
  const type      = TicketArgumentUtil.ticketTypeFrom(commandArguments.option('type'));
  if (type === undefined) {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} ticket add needs --type ${TICKET_TYPES.join('|')}.\n  Usage: ${TICKET_USAGE}`);
  }
  const priority  = TicketArgumentUtil.priorityFrom(commandArguments.option('priority'));
  const size      = TicketArgumentUtil.sizeFrom(commandArguments.option('size'));
  const model     = TicketArgumentUtil.agentModelFrom(commandArguments.option('model'));
  const effort    = TicketArgumentUtil.agentEffortFrom(commandArguments.option('effort'));
  const line      = filingLineOf(commandArguments);
  const dependsOn = TicketArgumentUtil.dependencyListFrom([commandArguments.option('depends-on') ?? '']);
  const epics     = TicketArgumentUtil.epicKeyListFrom([commandArguments.option('epic') ?? '']);
  const network   = TicketArgumentUtil.networkDomainListFrom([commandArguments.option('network') ?? '']);
  const entity    = commandArguments.option('entity');
  const introducedBy  = TicketArgumentUtil.linkedTicketIdFrom(commandArguments.option('introduced-by'));
  const foundInReview = TicketArgumentUtil.linkedTicketIdFrom(commandArguments.option('found-in-review'));

  // Read before the lock: `--body-file -` waits on a pipe the caller may hold open indefinitely. The id is not: only the lock hold makes it this ticket's.
  requireWorkspace(context.currentDirectory);
  const suppliedBody = await suppliedMarkdownBodyOf(commandArguments, context);

  const command: ControlCommandOf<'ticket-add'> = {
    kind:     'ticket-add',
    title,
    type,
    ...(priority === undefined ? {} : { priority }),
    ...(size === undefined ? {} : { size }),
    ...(model === undefined ? {} : { model }),
    ...(effort === undefined ? {} : { effort }),
    ...line,
    dependsOn,
    epics,
    network,
    introducedBy,
    foundInReview,
    ...(entity === undefined ? {} : { entity }),
    bodyText: suppliedBody ?? null,
  };
  await hatchWhenUnderJob(context, command);
  const { written: { result: filed }, nextLine } = await applyCommandOfVerbThenReadNextLine(commandArguments, context, command);

  OutputUtil.printEntityThenNextLine(
    commandArguments,
    context,
    TicketJsonUtil.ticketAsJson(filed.ticket),
    `${OutputUtil.loggedSentencesOf(filed.logged)}${draftFilingNoteOf(filed.ticket.frontmatter.id)}`,
    nextLine,
  );
}

export const TICKET_FILING_SUBCOMMANDS: Readonly<Record<string, TicketSubcommandHandler>> = { add: addOneTicket };
