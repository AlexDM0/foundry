/**
 * `pipeline write constitution|<step>|<hook id> (-- <text> | --file <path>|-)`: the whole text of a board document into the pipeline's draft.
 * Under the pipeline agent's job it relays as the agent's save beside the editor; outside a job it is User's.
 */
import {
  type BoardDocument,
  COPYABLE_AGENT_STEPS,
  type CopyableAgentStep,
  type HookId
} from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { CommandContext } from '../CommandContext.ts';
import { hatchWhenUnderJob }   from '../HatchUnderJob.ts';
import { refuseUsage }         from '../RecordedIncidentMove.ts';
import type { ArgumentParser } from '../arguments/ArgumentParser.ts';
import { payloadTextOf }       from './AgentCommandLine.ts';
import { applyDraftCommand }   from './DraftCommandLine.ts';
import { PIPELINE_USAGE }      from './constants/PipelineUsage.ts';

/** The verb and the document's name come before the text. */
const WORDS_BEFORE_THE_TEXT = 2;

const HOOK_ID_FORM = /^hook-[1-9]\d*$/u;

function isCopyableAgentStep(word: string): word is CopyableAgentStep {
  return (COPYABLE_AGENT_STEPS as readonly string[]).includes(word);
}

export function boardDocumentNamed(word: string | undefined, usage: string): BoardDocument {
  if (word === 'constitution') return { kind: 'constitution' };
  if (word !== undefined && isCopyableAgentStep(word)) return { kind: 'instructions-copy', agentStep: word };
  if (word !== undefined && HOOK_ID_FORM.test(word)) return { kind: 'hook-instructions', hookId: word as HookId };
  return refuseUsage(`Name the document: constitution, a step's copy (${COPYABLE_AGENT_STEPS.join(', ')}), or an agent hook's id such as hook-1.`, usage);
}

export async function writePipelineBoardDocument(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE.write;
  commandArguments.rejectUnknownOptions(['file', 'json'], usage);
  const document = boardDocumentNamed(commandArguments.positionals()[1], usage);
  const markdown = await payloadTextOf(commandArguments, context, WORDS_BEFORE_THE_TEXT, usage);
  const command = { kind: 'pipeline-board-document-write' as const, document, markdown };
  await hatchWhenUnderJob(context, command);
  await applyDraftCommand(commandArguments, context, command);
}
