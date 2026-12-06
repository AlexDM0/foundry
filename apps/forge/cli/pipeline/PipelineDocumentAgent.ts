/**
 * `pipeline document-agent|document-agent-message|document-agent-writes|document-agent-proposal`: User's pipeline agent beside one board
 * document of the edit draft, started with how its writes land, a chat turn to it, a switch of that, and User's word on its held write.
 */
import { DOCUMENT_AGENT_WRITES, type DocumentAgentWrites } from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { ControlCommand }                             from '../../src/shared/@types/ControlCommand.ts';
import { applyCommandOfVerb }                              from '../ApplyCommandOfVerb.ts';
import type { CommandContext }                             from '../CommandContext.ts';
import { refuseUsage }                                     from '../RecordedIncidentMove.ts';
import type { ArgumentParser }                             from '../arguments/ArgumentParser.ts';
import { OutputUtil }                                      from '../utils/OutputUtil.ts';
import { boardDocumentNamed }                              from './PipelineWrite.ts';
import { PIPELINE_USAGE }                                  from './constants/PipelineUsage.ts';

const PROPOSAL_MOVES = ['apply', 'discard'] as const;

function writesNamed(word: string | undefined, usage: string): DocumentAgentWrites {
  const named = DOCUMENT_AGENT_WRITES.find((writes) => writes === word);
  return named ?? refuseUsage(`Name how the agent writes: ${DOCUMENT_AGENT_WRITES.join(' or ')}.`, usage);
}

async function appliedAndPrinted(commandArguments: ArgumentParser, context: CommandContext, command: ControlCommand): Promise<void> {
  const result = (await applyCommandOfVerb(commandArguments, context, command)).result as { logged?: Parameters<typeof OutputUtil.loggedSentencesOf>[0] };
  OutputUtil.printEntity(commandArguments, context, result, OutputUtil.loggedSentencesOf(result.logged ?? []));
}

/** "Ask first" unless `--writes` says otherwise, so no write lands in the draft unseen. */
export async function startDocumentAgent(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE['document-agent'];
  commandArguments.rejectUnknownOptions(['writes', 'json'], usage);
  commandArguments.rejectExtraPositionals(2, usage);
  const document = boardDocumentNamed(commandArguments.positionals()[1], usage);
  const writes = writesNamed(commandArguments.option('writes') ?? 'ask-first', usage);
  await appliedAndPrinted(commandArguments, context, { kind: 'pipeline-document-agent-start', document, writes });
}

export async function messageDocumentAgent(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE['document-agent-message'];
  commandArguments.rejectUnknownOptions(['json'], usage);
  if (commandArguments.positionalsBeforeSeparator().length > 1) refuseUsage('Write the message after --.', usage);
  const text = commandArguments.positionals().slice(1).join(' ').trim();
  if (text === '') refuseUsage('Write the message after --.', usage);
  await appliedAndPrinted(commandArguments, context, { kind: 'pipeline-document-agent-message', text });
}

export async function setDocumentAgentWrites(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE['document-agent-writes'];
  commandArguments.rejectUnknownOptions(['json'], usage);
  commandArguments.rejectExtraPositionals(2, usage);
  const writes = writesNamed(commandArguments.positionals()[1], usage);
  await appliedAndPrinted(commandArguments, context, { kind: 'pipeline-document-agent-writes', writes });
}

export async function decideDocumentAgentProposal(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE['document-agent-proposal'];
  commandArguments.rejectUnknownOptions(['json'], usage);
  commandArguments.rejectExtraPositionals(2, usage);
  const word = commandArguments.positionals()[1];
  const move = PROPOSAL_MOVES.find((proposalMove) => proposalMove === word) ?? refuseUsage('Write apply or discard.', usage);
  await appliedAndPrinted(commandArguments, context, { kind: 'pipeline-document-agent-proposal', move });
}
