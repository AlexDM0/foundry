/**
 * `artifact edit <ticket> <file name>` is User's new text of one of a ticket's files while the file is at its step. `artifact hand-over` is a
 * worker's, under its job: it names no file and hands over what its job folder holds, and prints the answer of what is missing.
 */
import { readFileSync } from 'node:fs';
import { resolve }      from 'node:path';

import { TicketJsonUtil }                                   from '../../src/adapters/utils/TicketJsonUtil.ts';
import { requireWorkspace }                                 from '../../src/services/tracker/Workspace.ts';
import type { HandOverAnswer }                              from '../../src/shared/@types/ArtifactHandOver.ts';
import type { ControlCommandOf }                            from '../../src/shared/@types/ControlCommand.ts';
import { OperationRefusal }                                 from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }                                    from '../../src/shared/constants/ProductNames.ts';
import { JsonTextUtil }                                     from '../../src/shared/utils/JsonTextUtil.ts';
import { applyCommandOfVerb }                               from '../ApplyCommandOfVerb.ts';
import type { CommandContext }                              from '../CommandContext.ts';
import type { CommandHandler }                              from '../CommandHandler.ts';
import { hatchWhenUnderJob }                                from '../HatchUnderJob.ts';
import { requirePipedStandardInput, STANDARD_INPUT_MARKER } from '../PipedStandardInput.ts';
import { suppliedTextOf }                                   from '../SuppliedText.ts';
import type { ArgumentParser }                              from '../arguments/ArgumentParser.ts';
import { OutputUtil }                                       from '../utils/OutputUtil.ts';
import { handOverAnswerTextOf }                             from './HandOverAnswerWording.ts';

export const ARTIFACT_USAGE = `${PRODUCT_NAMES.PROGRAM} artifact edit <ticket> <file name> (--file <path|-> | --text <text>) [--json]`
  + ` | ${PRODUCT_NAMES.PROGRAM} artifact hand-over [--json]`;

/** `edit`, the ticket and the file name. */
const EDIT_POSITIONAL_COUNT = 3;

export const ARTIFACT_SUBCOMMAND_NAMES: readonly string[] = Object.freeze(['edit', 'hand-over']);

function refuseUsage(problem: string): never {
  throw new OperationRefusal('refused', `${problem}\n  Usage: ${ARTIFACT_USAGE}`);
}

/** The new text, read before the lock: `--file -` waits on a pipe the caller may hold open. */
async function suppliedArtifactTextOf(commandArguments: ArgumentParser, context: CommandContext): Promise<string> {
  const written  = commandArguments.option('text');
  const filePath = commandArguments.option('file');
  if (written !== undefined && filePath !== undefined) refuseUsage(`${PRODUCT_NAMES.PROGRAM} artifact edit takes --file or --text, not both.`);
  if (written !== undefined) return written;
  if (filePath === undefined) return refuseUsage(`${PRODUCT_NAMES.PROGRAM} artifact edit needs --file or --text.`);
  if (filePath === STANDARD_INPUT_MARKER) {
    requirePipedStandardInput(context, 'file');
    return suppliedTextOf(await context.readStandardInputBytes(), 'Standard input for --file -');
  }
  let bytes: Uint8Array;
  try {
    bytes = readFileSync(resolve(context.currentDirectory, filePath));
  } catch (problem) {
    throw new OperationRefusal('refused', `--file ${filePath} could not be read: ${problem instanceof Error ? problem.message : String(problem)}`);
  }
  return suppliedTextOf(bytes, `--file ${filePath}`);
}

async function editArtifact(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(['file', 'text', 'json'], ARTIFACT_USAGE);
  commandArguments.rejectExtraPositionals(EDIT_POSITIONAL_COUNT, ARTIFACT_USAGE);
  const [, ticketReference, fileName] = commandArguments.positionals();
  if (ticketReference === undefined || fileName === undefined) refuseUsage(`${PRODUCT_NAMES.PROGRAM} artifact edit needs a ticket and a file name.`);
  requireWorkspace(context.currentDirectory);
  const text = await suppliedArtifactTextOf(commandArguments, context);
  const command: ControlCommandOf<'artifact-edit'> = {
    kind: 'artifact-edit', ticketReference, fileName, text
  };
  await hatchWhenUnderJob(context, command);
  const edited   = (await applyCommandOfVerb(commandArguments, context, command)).result;
  const ticketId = edited.ticket.frontmatter.id;
  const sentence = edited.changed ? `Ticket #${ticketId}'s ${fileName} stored as a new version.` : `Ticket #${ticketId}'s ${fileName} unchanged: the text is its current version.`;
  OutputUtil.printEntity(commandArguments, context, { ...TicketJsonUtil.ticketAsJson(edited.ticket), fileName, changed: edited.changed }, sentence);
}

/** Outside a job there is no folder to hand over, so it is refused before any lock is taken. `--json` prints the answer as JSON. */
async function handOver(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(['json'], ARTIFACT_USAGE);
  commandArguments.rejectExtraPositionals(1, ARTIFACT_USAGE);
  const wording = commandArguments.flag('json') ? (answer: HandOverAnswer): string => JsonTextUtil.indentedTextOf(answer) : handOverAnswerTextOf;
  await hatchWhenUnderJob(context, { kind: 'artifact-hand-over' }, wording);
  throw new OperationRefusal('refused', { kind: 'hand-over-without-job' });
}

export const artifactCommand: CommandHandler = async (commandArguments, context) => {
  const subcommand = commandArguments.positionals()[0];
  if (subcommand === 'edit') return await editArtifact(commandArguments, context);
  if (subcommand === 'hand-over') return await handOver(commandArguments, context);
  return refuseUsage('Name the subcommand: artifact edit or artifact hand-over.');
};
