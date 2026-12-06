/**
 * `pipeline profile <gate> <phase> [<S>|--draft]`: User's press that profiles one gate in one phase, once, from the pipeline's one draft when
 * it names the setup or `--draft`, and from the applied pipeline when it does not; a client's profile control sends the same command.
 */
import { GATE_PHASES }                                      from '../../src/domain/tracker-model/@types/GatePhase.ts';
import type { CommandContext }                              from '../CommandContext.ts';
import { refuseUsage }                                      from '../RecordedIncidentMove.ts';
import type { ArgumentParser }                              from '../arguments/ArgumentParser.ts';
import { SUBCOMMAND_WITH_THREE_ARGUMENTS_POSITIONAL_COUNT } from '../arguments/constants/SubcommandPositionalCounts.ts';
import { applyProfileCommand, setupIdOf }                   from './SetupCommandLine.ts';
import { PIPELINE_USAGE }                                   from './constants/PipelineUsage.ts';

export async function profilePipelineGate(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE.profile;
  commandArguments.rejectUnknownOptions(['draft', 'json'], usage);
  commandArguments.rejectExtraPositionals(SUBCOMMAND_WITH_THREE_ARGUMENTS_POSITIONAL_COUNT, usage);
  const [, gateName, phaseWord, setupWord] = commandArguments.positionals();
  if (gateName === undefined || gateName.trim() === '') refuseUsage('Name the gate to profile.', usage);
  const phase = GATE_PHASES.find((candidate) => candidate === phaseWord);
  if (phase === undefined) refuseUsage(`Name the phase: ${GATE_PHASES.join(', ')}.`, usage);
  await applyProfileCommand(commandArguments, context, {
    kind: 'gate-profile-start', fromDraft: (setupWord !== undefined && setupIdOf(setupWord, usage) !== '') || commandArguments.flag('draft'), gateName, phase
  });
}
