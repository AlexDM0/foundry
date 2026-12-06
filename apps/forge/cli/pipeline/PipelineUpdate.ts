/**
 * `pipeline update` applies the pipeline's one draft as the next version and removes it, recorded as applied from the command line. A draft
 * whose board documents the main line lacks waits for the Airlock's commit of them instead, and logs nothing yet.
 */
import { applyCommandOfVerb }  from '../ApplyCommandOfVerb.ts';
import type { CommandContext } from '../CommandContext.ts';
import type { ArgumentParser } from '../arguments/ArgumentParser.ts';
import { OutputUtil }          from '../utils/OutputUtil.ts';
import { PIPELINE_USAGE }      from './constants/PipelineUsage.ts';

const UPDATE_WAITS_LINE = 'The pipeline update waits for the main line\'s Airlock to commit its board documents; the draft takes no change until it lands.';

export async function updatePipeline(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(['json'], PIPELINE_USAGE.update);
  commandArguments.rejectExtraPositionals(1, PIPELINE_USAGE.update);
  const updated = (await applyCommandOfVerb(commandArguments, context, { kind: 'pipeline-update' })).result;
  const humanLine = updated.logged.length > 0 ? OutputUtil.loggedSentencesOf(updated.logged) : UPDATE_WAITS_LINE;
  OutputUtil.printEntity(commandArguments, context, updated, humanLine);
}
