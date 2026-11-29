/** `pipeline update` opens an update record on the stored pipeline, which a later Apply replaces; `--track` opens it at a proto-track. */
import type { CommandContext } from '../CommandContext.ts';
import type { ArgumentParser } from '../arguments/ArgumentParser.ts';
import { applySetupCommand }   from './SetupCommandLine.ts';
import { PIPELINE_USAGE }      from './constants/PipelineUsage.ts';

export async function startPipelineUpdate(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(['track', 'json'], PIPELINE_USAGE.update);
  commandArguments.rejectExtraPositionals(1, PIPELINE_USAGE.update);
  const track = commandArguments.option('track');
  await applySetupCommand(commandArguments, context, { kind: 'pipeline-update-start', ...(track === undefined ? {} : { track }) });
}
