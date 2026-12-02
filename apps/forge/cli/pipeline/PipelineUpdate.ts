/** `pipeline update` applies the pipeline's one draft as the next version and removes it, recorded as applied from the command line. */
import type { CommandContext } from '../CommandContext.ts';
import type { ArgumentParser } from '../arguments/ArgumentParser.ts';
import { applyDraftCommand }   from './DraftCommandLine.ts';
import { PIPELINE_USAGE }      from './constants/PipelineUsage.ts';

export async function updatePipeline(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(['json'], PIPELINE_USAGE.update);
  commandArguments.rejectExtraPositionals(1, PIPELINE_USAGE.update);
  await applyDraftCommand(commandArguments, context, { kind: 'pipeline-update' });
}
