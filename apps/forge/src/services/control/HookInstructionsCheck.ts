/**
 * "Update pipeline" and every `gate` verb refuse an agent hook that has no instructions yet: none written in the draft, and none on the main
 * line. The main line is read once per hook only where the draft writes none.
 */
import type { BoardDocumentChange, PipelineDefinition } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineProblem }                         from '../../domain/tracker-model/@types/PipelineProblem.ts';
import { PipelineDefinitionUtil }                       from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { ControlContext }                          from '../../shared/@types/ControlContext.ts';
import { hookInstructionsPathOf }                       from '../../shared/constants/BoardDocuments.ts';
import type { BoardTransaction }                        from '../tracker/BoardTransaction.ts';

function draftWritesInstructionsOf(boardDocumentChanges: readonly BoardDocumentChange[], hookId: string): boolean {
  return boardDocumentChanges.some(({ document, change }) => document.kind === 'hook-instructions' && document.hookId === hookId && change.kind !== 'remove');
}

/** A main line that cannot be read refuses, as nothing is known of the hook's instructions there. */
export function hookInstructionsProblemOf(
  definition: Readonly<PipelineDefinition>,
  boardDocumentChanges: readonly BoardDocumentChange[],
  change: BoardTransaction,
  context: ControlContext,
): PipelineProblem | null {
  for (const placed of PipelineDefinitionUtil.placedHooksOf(definition)) {
    if (placed.hook.workDoneBy !== 'agent' || draftWritesInstructionsOf(boardDocumentChanges, placed.hook.hookId)) continue;
    const documentPath = hookInstructionsPathOf(placed.hook.hookId);
    const reading = context.mainBoardDocumentOf?.(change.workspace.rootDirectory, documentPath) ?? null;
    if (reading?.verdict === 'read') continue;
    return {
      code: reading?.verdict === 'absent' ? 'has-no-instructions' : 'instructions-unreadable', field: placed.field, hookName: placed.hook.name, documentPath,
    };
  }
  return null;
}
