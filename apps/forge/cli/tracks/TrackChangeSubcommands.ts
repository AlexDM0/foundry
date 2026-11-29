/** `track merge`, `track bring-main-in`, `track kind` and `track cancel-switch`: User's own track commands, each one write, never relayed. */
import type { ControlCommandOf }                          from '../../src/shared/@types/ControlCommand.ts';
import { OperationRefusal }                               from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                                  from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerb }                             from '../ApplyCommandOfVerb.ts';
import type { CommandContext }                            from '../CommandContext.ts';
import type { ArgumentParser }                            from '../arguments/ArgumentParser.ts';
import { SUBCOMMAND_WITH_TWO_ARGUMENTS_POSITIONAL_COUNT } from '../arguments/constants/SubcommandPositionalCounts.ts';
import { OptionValueUtil }                                from '../utils/OptionValueUtil.ts';
import { OutputUtil }                                     from '../utils/OutputUtil.ts';
import { TRACK_USAGE }                                    from './constants/TrackUsage.ts';

const CHANGE_OPTION_NAMES = ['at', 'json'];
const KIND_OPTION_NAMES   = ['after', 'at', 'json'];

function requireTrackKey(commandArguments: ArgumentParser, subcommand: string): string {
  commandArguments.rejectExtraPositionals(2, TRACK_USAGE);
  const epicKey = commandArguments.positionals()[1];
  if (epicKey === undefined) throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} track ${subcommand} needs a track key.\n  Usage: ${TRACK_USAGE}`);
  return epicKey;
}

/** Both commands file one ticket, committed at once; the command prints its id, which `--json` gives as `{ticketId}`. */
async function fileTrackMergeTicket(
  commandArguments: ArgumentParser, context: CommandContext, command: ControlCommandOf<'track-merge-to-main' | 'track-bring-main-in'>
): Promise<void> {
  const filed = (await applyCommandOfVerb(commandArguments, context, command)).result;
  OutputUtil.printEntity(commandArguments, context, { ticketId: filed.ticketId }, OutputUtil.loggedSentencesOf(filed.logged));
}

async function mergeToMain(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(CHANGE_OPTION_NAMES, TRACK_USAGE);
  const epicKey = requireTrackKey(commandArguments, 'merge');
  return fileTrackMergeTicket(commandArguments, context, { kind: 'track-merge-to-main', epicKey });
}

async function bringMainIn(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(CHANGE_OPTION_NAMES, TRACK_USAGE);
  const epicKey = requireTrackKey(commandArguments, 'bring-main-in');
  return fileTrackMergeTicket(commandArguments, context, { kind: 'track-bring-main-in', epicKey });
}

/** Without `--after` the kind switches now; with it, inside the hold that lands that ticket on the track. */
async function setTrackKind(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(KIND_OPTION_NAMES, TRACK_USAGE);
  commandArguments.rejectExtraPositionals(SUBCOMMAND_WITH_TWO_ARGUMENTS_POSITIONAL_COUNT, TRACK_USAGE);
  const [, epicKey, writtenKind] = commandArguments.positionals();
  if (epicKey === undefined || writtenKind === undefined) {
    throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} track kind needs a track key and a kind.\n  Usage: ${TRACK_USAGE}`);
  }
  const command: ControlCommandOf<'track-kind-set'> = {
    kind: 'track-kind-set', epicKey, trackKind: OptionValueUtil.trackKindFrom(writtenKind), afterTicketReference: commandArguments.option('after') ?? null
  };
  const changed = (await applyCommandOfVerb(commandArguments, context, command)).result;
  OutputUtil.printEntity(commandArguments, context, { epicKey, logged: changed.logged.map((record) => record.kind) }, OutputUtil.loggedSentencesOf(changed.logged));
}

async function cancelKindSwitch(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(CHANGE_OPTION_NAMES, TRACK_USAGE);
  const epicKey = requireTrackKey(commandArguments, 'cancel-switch');
  const command: ControlCommandOf<'track-kind-switch-cancel'> = { kind: 'track-kind-switch-cancel', epicKey };
  const changed = (await applyCommandOfVerb(commandArguments, context, command)).result;
  OutputUtil.printEntity(commandArguments, context, { epicKey, logged: changed.logged.map((record) => record.kind) }, OutputUtil.loggedSentencesOf(changed.logged));
}

export const TRACK_CHANGE_SUBCOMMANDS: Readonly<Record<string, (commandArguments: ArgumentParser, context: CommandContext) => Promise<void>>> = Object.freeze({
  'merge':         mergeToMain,
  'bring-main-in': bringMainIn,
  'kind':          setTrackKind,
  'cancel-switch': cancelKindSwitch,
});
