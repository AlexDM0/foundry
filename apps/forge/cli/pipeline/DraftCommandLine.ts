/**
 * What the verbs of the pipeline's one draft share: they apply one command outside any job and print the draft or the version the move
 * left, or under `--json` that and the log lines.
 */
import type { PipelineDraftCommandKind } from '../../src/services/control/PipelineDraftControls.ts';
import type { ControlCommandOf }         from '../../src/shared/@types/ControlCommand.ts';
import { applyCommandOfVerb }            from '../ApplyCommandOfVerb.ts';
import type { CommandContext }           from '../CommandContext.ts';
import type { ArgumentParser }           from '../arguments/ArgumentParser.ts';
import { OutputUtil }                    from '../utils/OutputUtil.ts';

export async function applyDraftCommand(
  commandArguments: ArgumentParser,
  context: CommandContext,
  command: ControlCommandOf<Exclude<PipelineDraftCommandKind, 'pipeline-edit-check'>>,
): Promise<void> {
  const changed = (await applyCommandOfVerb(commandArguments, context, command)).result;
  OutputUtil.printEntity(commandArguments, context, changed, OutputUtil.loggedSentencesOf(changed.logged));
}
