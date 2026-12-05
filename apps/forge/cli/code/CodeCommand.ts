/**
 * `code approve|review-as-it-is|bring-up|bring-up-abandon <id>`: User's moves of a ticket at Approve the code, each one control command in
 * one hold. The notes of an approval are kept exactly as given; giving none stores an empty file.
 */
import { readFileSync } from 'node:fs';

import type { CodeApprovalConfirm, ControlCommandOf } from '../../src/shared/@types/ControlCommand.ts';
import { PRODUCT_NAMES }                              from '../../src/shared/constants/ProductNames.ts';
import { applyCommandOfVerb }                         from '../ApplyCommandOfVerb.ts';
import type { CommandHandler }                        from '../CommandHandler.ts';
import { hatchWhenUnderJob }                          from '../HatchUnderJob.ts';
import { refuseUsage }                                from '../RecordedIncidentMove.ts';
import type { ArgumentParser }                        from '../arguments/ArgumentParser.ts';
import { OutputUtil }                                 from '../utils/OutputUtil.ts';

const USAGE = `${PRODUCT_NAMES.PROGRAM} code approve <id> [--notes <text> | --notes-file <path>] [--confirm uncommitted-changes|not-descending]... [--json]\n`
  + `       ${PRODUCT_NAMES.PROGRAM} code review-as-it-is|bring-up <id> [--json]\n`
  + `       ${PRODUCT_NAMES.PROGRAM} code bring-up-abandon <id> [--confirm drops-uncommitted-changes] [--json]`;

const CONFIRM_OF_WORD: Readonly<Record<string, CodeApprovalConfirm>> = Object.freeze({
  'uncommitted-changes': 'uncommitted-changes',
  'not-descending':      'not-descending-from-the-review-start',
});

const DROPS_UNCOMMITTED_CHANGES = 'drops-uncommitted-changes';

export const CODE_SUBCOMMAND_NAMES = ['approve', 'review-as-it-is', 'bring-up', 'bring-up-abandon'] as const;

type CodeCommandKind = 'code-approve' | 'code-review-as-it-is' | 'code-bring-up' | 'code-bring-up-abandon';

function notesOf(commandArguments: ArgumentParser): string {
  const notes = commandArguments.option('notes');
  const notesFile = commandArguments.option('notes-file');
  if (notes !== undefined && notesFile !== undefined) refuseUsage('Give the notes with --notes or --notes-file, not both.', USAGE);
  return notesFile === undefined ? notes ?? '' : readFileSync(notesFile, 'utf8');
}

function approveCommandOf(commandArguments: ArgumentParser, ticketReference: string): ControlCommandOf<'code-approve'> {
  const confirmed = commandArguments.optionValues('confirm').map((word) => {
    if (!Object.hasOwn(CONFIRM_OF_WORD, word)) refuseUsage(`"${word}" is no fact to confirm: write uncommitted-changes or not-descending.`, USAGE);
    return CONFIRM_OF_WORD[word] ?? 'uncommitted-changes';
  });
  return {
    kind: 'code-approve', ticketReference, notes: notesOf(commandArguments), confirmed
  };
}

function abandonCommandOf(commandArguments: ArgumentParser, ticketReference: string): ControlCommandOf<'code-bring-up-abandon'> {
  const words = commandArguments.optionValues('confirm');
  if (words.some((word) => word !== DROPS_UNCOMMITTED_CHANGES)) refuseUsage('The one fact to confirm here is drops-uncommitted-changes.', USAGE);
  return { kind: 'code-bring-up-abandon', ticketReference, confirmed: words.length > 0 ? [DROPS_UNCOMMITTED_CHANGES] : [] };
}

function commandOf(commandArguments: ArgumentParser): ControlCommandOf<CodeCommandKind> {
  const [subcommand, ticketReference] = commandArguments.positionals();
  if (ticketReference === undefined) refuseUsage('Name the ticket, as 12.', USAGE);
  switch (subcommand) {
    case 'approve':          return approveCommandOf(commandArguments, ticketReference);
    case 'review-as-it-is':  return { kind: 'code-review-as-it-is', ticketReference };
    case 'bring-up':         return { kind: 'code-bring-up', ticketReference };
    case 'bring-up-abandon': return abandonCommandOf(commandArguments, ticketReference);
    default:                 return refuseUsage('Write code approve, code review-as-it-is, code bring-up or code bring-up-abandon.', USAGE);
  }
}

export const codeCommand: CommandHandler = async (commandArguments, context) => {
  commandArguments.rejectUnknownOptions(['notes', 'notes-file', 'confirm', 'json'], USAGE);
  commandArguments.rejectExtraPositionals(2, USAGE);
  const command = commandOf(commandArguments);
  await hatchWhenUnderJob(context, command);
  const { logged } = (await applyCommandOfVerb(commandArguments, context, command)).result;
  OutputUtil.printEntity(commandArguments, context, { command, logged }, OutputUtil.loggedSentencesOf(logged));
};
