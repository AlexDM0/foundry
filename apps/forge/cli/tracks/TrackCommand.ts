/** `track`: the tracks of a board, the epics whose tickets land on their own branch and reach main together through Merge to main. */
import { OperationRefusal }          from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }             from '../../src/shared/constants/ProductNames.ts';
import type { CommandContext }       from '../CommandContext.ts';
import type { CommandHandler }       from '../CommandHandler.ts';
import type { ArgumentParser }       from '../arguments/ArgumentParser.ts';
import { TRACK_CHANGE_SUBCOMMANDS }  from './TrackChangeSubcommands.ts';
import { TRACK_READING_SUBCOMMANDS } from './TrackReadingSubcommands.ts';
import { TRACK_USAGE }               from './constants/TrackUsage.ts';

const TRACK_SUBCOMMANDS: Readonly<Record<string, (commandArguments: ArgumentParser, context: CommandContext) => Promise<void>>> = Object.freeze({
  ...TRACK_READING_SUBCOMMANDS,
  ...TRACK_CHANGE_SUBCOMMANDS,
});

export const TRACK_SUBCOMMAND_NAMES: readonly string[] = Object.freeze(Object.keys(TRACK_SUBCOMMANDS));

export const trackCommand: CommandHandler = async (commandArguments, context) => {
  const subcommand = commandArguments.positionals()[0];

  // `Object.hasOwn`, never a bare index: `subcommand` is argv text, and `constructor` is a truthy inherited property.
  const handler = subcommand !== undefined && Object.hasOwn(TRACK_SUBCOMMANDS, subcommand) ? TRACK_SUBCOMMANDS[subcommand] : undefined;
  if (handler !== undefined) return handler(commandArguments, context);

  throw new OperationRefusal(
    'refused',
    `${subcommand === undefined ? `${PRODUCT_NAMES.PROGRAM} track needs a subcommand` : `"${subcommand}" is not a ${PRODUCT_NAMES.PROGRAM} track subcommand`}.`
      + `\n  Usage: ${TRACK_USAGE}`,
  );
};
