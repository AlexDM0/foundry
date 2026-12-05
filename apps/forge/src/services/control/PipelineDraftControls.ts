/**
 * The pipeline's one draft: User's edits, a dialog's check of an edit, the update that applies the draft as the next version, the discard
 * and the rollback. A body is untrusted JSON, so each edit is read into its closed shape before the Board is touched, and the edited
 * definition is checked as the store would read it back.
 */
import { DraftEditPayloadSchemas }                                       from '../../adapters/pipeline-setup/DraftEditPayloadSchemas.ts';
import type { Logged, PipelineDraftChanged, PipelineVersionApplied }     from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { AppliedThrough, BoardDocumentChange, PipelineDraftRecord } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DefaultInstructions, DraftEdit, PipelineDraftEditRequest } from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { DefinitionProblemOf }                                      from '../../domain/tracker-model/PipelineDraftMoves.ts';
import { ApprovalRulesUtil }                                             from '../../domain/tracker-model/utils/ApprovalRulesUtil.ts';
import { BoardDocumentChangesUtil }                                      from '../../domain/tracker-model/utils/BoardDocumentChangesUtil.ts';
import { HookRulesUtil }                                                 from '../../domain/tracker-model/utils/HookRulesUtil.ts';
import { ReaderRulesUtil }                                               from '../../domain/tracker-model/utils/ReaderRulesUtil.ts';
import type { ControlCommandKind, ControlCommandOf as CommandOf }        from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                           from '../../shared/@types/ControlContext.ts';
import type { BoardTransaction }                                         from '../tracker/BoardTransaction.ts';
import { boardDocumentsOnTheMainLineOf }                                 from './BoardDocumentsOnTheMainLine.ts';
import { hookInstructionsProblemOf }                                     from './HookInstructionsCheck.ts';
import { messagedToTheSetupAgent, refuseMalformedSetupCommand }          from './PipelineSetupControls.ts';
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
    const reading = DraftEditPayloadSchemas.anyDraftEditReadingOf(edit, index);
    if (reading.verdict === 'malformed') refuseMalformedSetupCommand(command.kind, reading.field);
    return reading.value;
  });
}

/** The channel a version records; a relayed verb and the command line are both `command-line`. */
export function commandChannelOf(context: ControlContext): AppliedThrough {
  return context.commandChannel ?? 'command-line';
}

/** Forge's installed default of each step the edits copy; one not installed is left out, and the Board refuses its copy. */
function defaultInstructionsOf(edits: readonly DraftEdit[], change: BoardTransaction, context: ControlContext): DefaultInstructions[] {
  return edits.flatMap((edit) => {
    if (edit.kind !== 'copy-instructions') return [];
    const reading = context.defaultInstructionsOf?.(change.workspace.rootDirectory, edit.agentStep) ?? null;
    return reading === null ? [] : [reading];
  });
}

/** Every document the edits change is read on the main line, and each default they copy is read, before the Board, which asks git nothing. */
function editRequestOf(
  command: CommandOf<'pipeline-edit' | 'pipeline-edit-check'>,
  change: BoardTransaction,
  context: ControlContext,
): PipelineDraftEditRequest {
  const edits = editsFieldOf(command);
  const changedDocuments = edits.filter(BoardDocumentChangesUtil.isBoardDocumentEdit).map(BoardDocumentChangesUtil.documentOfEdit);
  return {
    by:                          'user',
    through:                     commandChannelOf(context),
    revision:                    wholeNumberFieldOf(command, 'revision', 0),
    edits,
    boardDocumentsOnTheMainLine: boardDocumentsOnTheMainLineOf(changedDocuments, change, context),
    defaultInstructions:         defaultInstructionsOf(edits, change, context),
  };
}

/** A setup over unreadable versions replaces them, so its draft takes edits; an edit draft is built on readable versions only. */
function requireReadablePipelineOutsideASetup(change: BoardTransaction): void {
  if (change.board.pipelineSetup() === null) requireReadablePipeline(change);
}

/** The setup's pipeline agent hears User's change of the setup's draft, in the same hold, as it hears every other move of User's. */
function messagedToTheSetupAgentOf(changed: PipelineDraftChanged, change: BoardTransaction, context: ControlContext, edits: readonly DraftEdit[]): PipelineDraftChanged {
  const setup = change.board.pipelineSetup();
  const lastChange = changed.draft?.changes.at(-1);
  if (setup === null || changed.draft?.purpose !== 'setup') return changed;
  const constitution = edits.findLast((edit) => edit.kind === 'write-board-document' && edit.document.kind === 'constitution');
  const text = context.setupMessageWordingOf({
    kind:          'setup-draft-changed',
    setupId:       setup.setupId,
    draftRevision: changed.draft.revision,
    editKinds:     lastChange?.editKinds ?? [],
    rows:          lastChange?.rows ?? [],
    constitution:  constitution?.kind === 'write-board-document' ? constitution.markdown : null,
  });
  const messaged = messagedToTheSetupAgent({ setup, logged: changed.logged }, change.board, text, change.at);
  return { ...changed, logged: messaged.logged };
}

function editDraft(command: CommandOf<'pipeline-edit'>, change: BoardTransaction, context: ControlContext): PipelineDraftChanged {
  requireReadablePipelineOutsideASetup(change);
  const request = editRequestOf(command, change, context);
  return messagedToTheSetupAgentOf(change.board.editPipelineDraft(request, definitionProblemOf, change.at), change, context, request.edits);
}

/**
 * A board document's text through its own command: by the pipeline agent where the role policy stamped its job, else by User. It is the same
 * edit as `pipeline-edit`'s, made on whatever revision the draft is at, so an agent's save never races a form.
 */
function writeBoardDocument(command: CommandOf<'pipeline-board-document-write'>, change: BoardTransaction, context: ControlContext): PipelineDraftChanged {
  requireReadablePipelineOutsideASetup(change);
  const stampedJob = command.jobId === undefined ? undefined : change.board.jobById(command.jobId);
  if (command.jobId !== undefined && stampedJob?.kind !== 'pipeline-agent') refuseMalformedSetupCommand(command.kind, 'jobId');
  const held = heldDocumentAgentWriteOf(command, change);
  if (held !== null) return held;
  const edits: DraftEdit[] = [{ kind: 'write-board-document', document: command.document, markdown: command.markdown }];
  const changed = change.board.editPipelineDraft({
    by:                          stampedJob === undefined ? 'user' : 'pipeline-agent',
    through:                     commandChannelOf(context),
    revision:                    null,
    edits,
    boardDocumentsOnTheMainLine: boardDocumentsOnTheMainLineOf([command.document], change, context),
  }, definitionProblemOf, change.at);
  return stampedJob === undefined ? messagedToTheSetupAgentOf(changed, change, context, edits) : changed;
}

/**
 * The write of the pipeline agent beside a board document, of that document, under "Ask first": it waits as the one proposed edit of the
 * document for User's word. `null`: the write goes into the draft at once.
 */
function heldDocumentAgentWriteOf(command: CommandOf<'pipeline-board-document-write'>, change: BoardTransaction): PipelineDraftChanged | null {
  const documentAgent = command.jobId === undefined ? null : change.board.pipelineDocumentAgentOf(command.jobId);
  if (documentAgent?.writes !== 'ask-first' || !BoardDocumentChangesUtil.documentsAreEqual(documentAgent.document, command.document)) return null;
  change.board.holdProposedDocumentEdit(command.markdown, change.at);
  return { logged: [], draft: change.board.pipelineDraft() };
}

/** A dialog kept or dropped in the draft, a client's move that counts no change; it opens the draft where none is open. */
function moveLeftDialog(command: CommandOf<'pipeline-dialog-leave' | 'pipeline-dialog-drop'>, change: BoardTransaction, context: ControlContext): PipelineDraftChanged {
  requireReadablePipelineOutsideASetup(change);
  return change.board.editPipelineDraft({
    by: 'user', through: commandChannelOf(context), revision: null, edits: [], leftDialogMove: command.move
  }, definitionProblemOf, change.at);
}

/** Stores nothing and logs nothing: the draft as the edits would leave it, or the refusal they would meet. */
function checkDraftEdits(command: CommandOf<'pipeline-edit-check'>, change: BoardTransaction, context: ControlContext): Logged & { draft: PipelineDraftRecord } {
  requireReadablePipelineOutsideASetup(change);
  return { logged: [], draft: change.board.pipelineDraftAfterEdits(editRequestOf(command, change, context), definitionProblemOf, change.at) };
}

/** The update's checks, the hooks', the approvals', the steps' Context, then each agent hook's instructions, in the draft or on the main line. */
function updateChecksOf(boardDocumentChanges: readonly BoardDocumentChange[], change: BoardTransaction, context: ControlContext): DefinitionProblemOf {
  return (definition) => updateProblemOf(definition)
    ?? HookRulesUtil.updateProblemOf(definition)
    ?? ApprovalRulesUtil.updateProblemOf(definition)
    ?? ReaderRulesUtil.updateProblemOf(definition)
    ?? hookInstructionsProblemOf(definition, boardDocumentChanges, change, context);
}

/** Every board document the draft changes holds the main line's text already, so no commit is due. */
function draftDocumentsAreOnTheMainLine(boardDocumentChanges: readonly BoardDocumentChange[], change: BoardTransaction, context: ControlContext): boolean {
  const readings = boardDocumentsOnTheMainLineOf(boardDocumentChanges.map((held) => held.document), change, context);
  return boardDocumentChanges.every((held, index) => (
    held.change.kind === 'write' && BoardDocumentChangesUtil.textIsTheMainLines(held.change.markdown, readings[index]?.onMainLine ?? null)
  ));
}

/**
 * Applies the draft as the next version where it changes no board document, or none the main line lacks; otherwise the update waits for the
 * main line's Airlock to commit the documents, and the version is written in the hold that lands that commit.
 */
function updatePipeline(_command: CommandOf<'pipeline-update'>, change: BoardTransaction, context: ControlContext): PipelineVersionApplied | PipelineDraftChanged {
  requireReadablePipeline(change);
  const boardDocumentChanges = change.board.pipelineDraft()?.boardDocumentChanges ?? [];
  const through = commandChannelOf(context);
  const problemOf = updateChecksOf(boardDocumentChanges, change, context);
  if (boardDocumentChanges.length === 0) return change.board.updatePipeline({ through, appliesUnchangedFirstDraft: false, problemOf }, change.at);
  if (draftDocumentsAreOnTheMainLine(boardDocumentChanges, change, context)) {
    return change.board.updatePipeline({
      through, appliesUnchangedFirstDraft: false, problemOf, boardDocuments: { kind: 'held-by-the-main-line' }
    }, change.at);
  }
  return change.board.editPipelineDraft({
    by: 'user', through, revision: null, edits: [], updateWait: { kind: 'ask' }
  }, problemOf, change.at);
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
  'pipeline-edit':                 editDraft,
  'pipeline-edit-check':           checkDraftEdits,
  'pipeline-update':               updatePipeline,
  'pipeline-board-document-write': writeBoardDocument,
  'pipeline-dialog-leave':         moveLeftDialog,
  'pipeline-dialog-drop':          moveLeftDialog,
  'pipeline-discard':              discardDraft,
  'pipeline-rollback':             rollBack,
} as const;

export type PipelineDraftCommandKind = keyof typeof PIPELINE_DRAFT_CONTROLS;
