/** `pipeline rollback <version>` applies that earlier version's definition as the next version; an open draft is dropped. */
import type { CommandContext } from '../CommandContext.ts';
import { refuseUsage }         from '../RecordedIncidentMove.ts';
import type { ArgumentParser } from '../arguments/ArgumentParser.ts';
import { applyDraftCommand }   from './DraftCommandLine.ts';
import { PIPELINE_USAGE }      from './constants/PipelineUsage.ts';

const VERSION_NUMBER_PATTERN = /^[1-9][0-9]*$/;

export async function rollBackPipeline(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE.rollback;
  commandArguments.rejectUnknownOptions(['json'], usage);
  commandArguments.rejectExtraPositionals(2, usage);
  const written = commandArguments.positionals()[1];
  if (written === undefined || !VERSION_NUMBER_PATTERN.test(written)) refuseUsage('Name the version to roll back to, as 2.', usage);
  await applyDraftCommand(commandArguments, context, { kind: 'pipeline-rollback', versionNumber: Number(written) });
}
