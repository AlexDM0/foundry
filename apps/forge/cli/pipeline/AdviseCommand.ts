/**
 * `advise` is retired: the files installed before it went still name it, so it stays a verb, and its kind is refused
 * `setup-mode-retired`, which names edit mode, the way to change an applied pipeline now.
 */
import type { ControlCommandOf } from '../../src/shared/@types/ControlCommand.ts';
import { PRODUCT_NAMES }         from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerb }    from '../ApplyCommandOfVerb.ts';
import type { CommandHandler }   from '../CommandHandler.ts';
import { hatchWhenUnderJob }     from '../HatchUnderJob.ts';

const { PROGRAM } = PRODUCT_NAMES;

const ADVISE_USAGE = `${PROGRAM} advise [--json]`;

export const adviseCommand: CommandHandler = async (commandArguments, context) => {
  commandArguments.rejectUnknownOptions(['json'], ADVISE_USAGE);
  commandArguments.rejectExtraPositionals(1, ADVISE_USAGE);
  const command: ControlCommandOf<'pipeline-agent-advise'> = { kind: 'pipeline-agent-advise' };
  await hatchWhenUnderJob(context, command);
  await applyCommandOfVerb(commandArguments, context, command);
};
