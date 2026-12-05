/**
 * `pipeline setup` opens the setup record with the agent's program User chose, or the machine's when none is named, run once first: at the
 * billing step, or past it with its pipeline agent launched when `--billing` leaves nothing to hold; a client's control sends the same command.
 */
import { agentFrom }           from '../AgentProgramWords.ts';
import { billingFrom }         from '../BillingWords.ts';
import type { CommandContext } from '../CommandContext.ts';
import { refuseUsage }         from '../RecordedIncidentMove.ts';
import type { ArgumentParser } from '../arguments/ArgumentParser.ts';
import { applySetupCommand }   from './SetupCommandLine.ts';
import { PIPELINE_USAGE }      from './constants/PipelineUsage.ts';

export async function startPipelineSetup(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE.setup;
  commandArguments.rejectUnknownOptions(['billing', 'max-budget-usd', 'agent', 'replace-unreadable', 'json'], usage);
  commandArguments.rejectExtraPositionals(1, usage);
  const agentWord = commandArguments.option('agent');
  const billingWord = commandArguments.option('billing');
  if (billingWord === undefined && commandArguments.option('max-budget-usd') !== undefined) refuseUsage('--max-budget-usd goes only with api billing.', usage);
  await applySetupCommand(commandArguments, context, {
    kind:                       'pipeline-setup-start',
    replacesUnreadablePipeline: commandArguments.flag('replace-unreadable'),
    ...(agentWord === undefined ? {} : { agent: agentFrom(agentWord, context, usage) }),
    ...(billingWord === undefined ? {} : { billing: billingFrom(commandArguments, billingWord, usage) }),
  });
}
