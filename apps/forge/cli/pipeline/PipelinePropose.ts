/** `pipeline propose`: the pipeline agent's edits of the setup's draft, `{edits: [...]}` of the draft's closed kinds, landed as one change. */
import { SetupPayloadSchemas }                from '../../src/adapters/pipeline-setup/SetupPayloadSchemas.ts';
import type { DraftEdit }                     from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { CommandContext }                from '../CommandContext.ts';
import type { ArgumentParser }                from '../arguments/ArgumentParser.ts';
import { agentPayloadOf, agentSetupNamingOf } from './AgentCommandLine.ts';
import { applySetupCommand }                  from './SetupCommandLine.ts';
import { PIPELINE_AGENT_USAGE }               from './constants/PipelineUsage.ts';

export async function proposePipelineEdits(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_AGENT_USAGE.propose;
  commandArguments.rejectUnknownOptions(['file', 'json'], usage);
  const { naming, consumed } = agentSetupNamingOf(commandArguments, context, usage);
  const { value } = await agentPayloadOf(commandArguments, context, {
    kind: 'pipeline-draft-propose', consumed, usage, readingOf: SetupPayloadSchemas.proposalReadingOf
  });
  await applySetupCommand(commandArguments, context, { kind: 'pipeline-draft-propose', ...naming, edits: value satisfies DraftEdit[] });
}
