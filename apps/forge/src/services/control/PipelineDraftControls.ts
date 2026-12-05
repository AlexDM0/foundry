/**
 * The pipeline's one draft: User's edits, a dialog's check of an edit, the update that applies the draft as the next version, the discard
 * and the rollback. A body is untrusted JSON, so each edit is read into its closed shape before the Board is touched, and the edited
 * definition is checked as the store would read it back.
 */
import { DraftEditPayloadSchemas }                                   from '../../adapters/pipeline-setup/DraftEditPayloadSchemas.ts';
import type { Logged, PipelineDraftChanged, PipelineVersionApplied } from '../../domain/tracker-model/@types/BoardChanges.ts';
import type {
  AppliedThrough,
  HookId,
  PipelineDefinition,
  PipelineDraftRecord
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit, PipelineDraftEditRequest }                      from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { PipelineProblem }                                          from '../../domain/tracker-model/@types/PipelineProblem.ts';
import type { DefinitionProblemOf }                                      from '../../domain/tracker-model/PipelineDraftMoves.ts';
import { ApprovalRulesUtil }                                             from '../../domain/tracker-model/utils/ApprovalRulesUtil.ts';
import { HookRulesUtil }                                                 from '../../domain/tracker-model/utils/HookRulesUtil.ts';
import { PipelineDefinitionUtil }                                        from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { ReaderRulesUtil }                                               from '../../domain/tracker-model/utils/ReaderRulesUtil.ts';
import type { ControlCommandKind, ControlCommandOf as CommandOf }        from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                           from '../../shared/@types/ControlContext.ts';
import { BOARD_DOCUMENTS_FOLDER }                                        from '../../shared/constants/BoardDocuments.ts';
import type { BoardTransaction }                                         from '../tracker/BoardTransaction.ts';
import { refuseMalformedSetupCommand }                                   from './PipelineSetupControls.ts';
import { definitionProblemOf, requireReadablePipeline, updateProblemOf } from './SettingControls.ts';

interface SentCommand {
  kind: ControlCommandKind;
}

function fieldOf(command: SentCommand, field: string): unknown {
  return Object.hasOwn(command, field) ? (command as unknown as Record<string, unknown>)[field] : undefined;
}

function wholeNumberFieldOf(command: SentCommand, field: string, lowest: number): number {
  const value = fieldOf(command, field);
  if (typeof value !== 'number' || !Number.isInteger(value) || value < lowest) refuseMalformedSetupCommand(command.kind, field);
  return value;
}

function editsFieldOf(command: SentCommand): DraftEdit[] {
  const edits = fieldOf(command, 'edits');
  if (!Array.isArray(edits) || edits.length === 0) refuseMalformedSetupCommand(command.kind, 'edits');
  return edits.map((edit: unknown, index) => {
    const reading = DraftEditPayloadSchemas.draftEditReadingOf(edit, index);
    if (reading.verdict === 'malformed') refuseMalformedSetupCommand(command.kind, reading.field);
    return reading.value;
  });
}

/** The channel a version records; a relayed verb and the command line are both `command-line`. */
export function commandChannelOf(context: ControlContext): AppliedThrough {
  return context.commandChannel ?? 'command-line';
}

function editRequestOf(command: CommandOf<'pipeline-edit' | 'pipeline-edit-check'>, context: ControlContext): PipelineDraftEditRequest {
  return {
    by: 'user', through: commandChannelOf(context), revision: wholeNumberFieldOf(command, 'revision', 0), edits: editsFieldOf(command)
  };
}

function editDraft(command: CommandOf<'pipeline-edit'>, change: BoardTransaction, context: ControlContext): PipelineDraftChanged {
  const request = editRequestOf(command, context);
  requireReadablePipeline(change);
  return change.board.editPipelineDraft(request, definitionProblemOf, change.at);
}

/** Stores nothing and logs nothing: the draft as the edits would leave it, or the refusal they would meet. */
function checkDraftEdits(command: CommandOf<'pipeline-edit-check'>, change: BoardTransaction, context: ControlContext): Logged & { draft: PipelineDraftRecord } {
  const request = editRequestOf(command, context);
  requireReadablePipeline(change);
  return { logged: [], draft: change.board.pipelineDraftAfterEdits(request, definitionProblemOf, change.at) };
}

/** An agent hook's own instructions: the board's document named by the hook's id, so a rename keeps them. */
export function hookInstructionsPathOf(hookId: HookId): string {
  return `${BOARD_DOCUMENTS_FOLDER}/agents/${hookId}.md`;
}

/** Each agent hook's instructions must be on the main line; a main line that cannot be read refuses, as nothing is known of them. */
function instructionsProblemOf(definition: Readonly<PipelineDefinition>, change: BoardTransaction, context: ControlContext): PipelineProblem | null {
  for (const placed of PipelineDefinitionUtil.placedHooksOf(definition)) {
    if (placed.hook.workDoneBy !== 'agent') continue;
    const documentPath = hookInstructionsPathOf(placed.hook.hookId);
    const reading = context.mainBoardDocumentOf?.(change.workspace.rootDirectory, documentPath) ?? null;
    if (reading?.verdict === 'read') continue;
    return {
      code: reading?.verdict === 'absent' ? 'has-no-instructions' : 'instructions-unreadable', field: placed.field, hookName: placed.hook.name, documentPath,
    };
  }
  return null;
}

function updatePipeline(_command: CommandOf<'pipeline-update'>, change: BoardTransaction, context: ControlContext): PipelineVersionApplied {
  requireReadablePipeline(change);
  const problemOf: DefinitionProblemOf = (definition) => updateProblemOf(definition)
    ?? HookRulesUtil.updateProblemOf(definition)
    ?? ApprovalRulesUtil.updateProblemOf(definition)
    ?? ReaderRulesUtil.updateProblemOf(definition)
    ?? instructionsProblemOf(definition, change, context);
  return change.board.updatePipeline({ through: commandChannelOf(context), appliesUnchangedFirstDraft: false, problemOf }, change.at);
}

/** A draft that cannot be read is dropped too: it is its one way out. */
function discardDraft(_command: CommandOf<'pipeline-discard'>, change: BoardTransaction): PipelineDraftChanged {
  return change.board.discardPipelineDraft(change.at);
}

function rollBack(command: CommandOf<'pipeline-rollback'>, change: BoardTransaction, context: ControlContext): PipelineVersionApplied {
  const versionNumber = wholeNumberFieldOf(command, 'versionNumber', 1);
  const discardsDraft = fieldOf(command, 'discardsDraft') ?? false;
  if (typeof discardsDraft !== 'boolean') refuseMalformedSetupCommand(command.kind, 'discardsDraft');
  requireReadablePipeline(change);
  return change.board.rollBackPipeline(versionNumber, { through: commandChannelOf(context), discardsDraft }, change.at);
}

export const PIPELINE_DRAFT_CONTROLS = {
  'pipeline-edit':       editDraft,
  'pipeline-edit-check': checkDraftEdits,
  'pipeline-update':     updatePipeline,
  'pipeline-discard':    discardDraft,
  'pipeline-rollback':   rollBack,
} as const;

export type PipelineDraftCommandKind = keyof typeof PIPELINE_DRAFT_CONTROLS;
