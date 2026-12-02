/** `pipeline discard` drops the pipeline's one draft and its changes; the applied version stays as it is. */
import type { CommandContext } from '../CommandContext.ts';
import type { ArgumentParser } from '../arguments/ArgumentParser.ts';
import { applyDraftCommand }   from './DraftCommandLine.ts';
import { PIPELINE_USAGE }      from './constants/PipelineUsage.ts';

export async function discardPipelineDraft(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(['json'], PIPELINE_USAGE.discard);
  commandArguments.rejectExtraPositionals(1, PIPELINE_USAGE.discard);
  await applyDraftCommand(commandArguments, context, { kind: 'pipeline-discard' });
}
