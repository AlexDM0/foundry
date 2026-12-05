/**
 * The pipeline agent's setup kinds, stamped by the Bouncer with the setup it serves: its constitution and edits land on the setup's draft as
 * its changes. Every refusal is found before the Board changes, since a relayed command shares Hephaestus's hold, which a refusal does not
 * undo. None of them messages the agent: it made the move.
 */
import { type PayloadReading, SetupPayloadSchemas }        from '../../adapters/pipeline-setup/SetupPayloadSchemas.ts';
import type { PipelineDraftChanged, PipelineSetupChanged } from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { DraftEdit }                                  from '../../domain/tracker-model/@types/PipelineDraftEdit.ts';
import { BoardRefusal }                                    from '../../domain/tracker-model/BoardRefusal.ts';
import { CONSTITUTION_LIMIT_CHARACTERS }                   from '../../domain/tracker-model/constants/PipelineSetupVocabulary.ts';
import { BoardDocumentChangesUtil }                        from '../../domain/tracker-model/utils/BoardDocumentChangesUtil.ts';
import type { ControlCommandKind, ControlCommandOf }       from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                             from '../../shared/@types/ControlContext.ts';
import { TreePortability }                                 from '../lifecycle/TreePortability.ts';
import type { BoardTransaction }                           from '../tracker/BoardTransaction.ts';
import { boardDocumentsOnTheMainLineOf }                   from './BoardDocumentsOnTheMainLine.ts';
import { commandChannelOf }                                from './PipelineDraftControls.ts';
import { refuseMalformedSetupCommand, textFieldOf }        from './PipelineSetupControls.ts';
import { definitionProblemOf }                             from './SettingControls.ts';

/** Who sent the command and which record it serves are Hephaestus's stamps, not part of the payload. */
const STAMPED_KEYS: readonly string[] = ['kind', 'jobId', 'setupId'];

function payloadOf(command: ControlCommandOf<PipelineAgentControlKind>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(command).filter(([key]) => !STAMPED_KEYS.includes(key)));
}

function readPayload<Value>(commandKind: ControlCommandKind, reading: PayloadReading<Value>): Value {
  if (reading.verdict === 'malformed') refuseMalformedSetupCommand(commandKind, reading.field);
  return reading.value;
}

function recordFinding(command: ControlCommandOf<'pipeline-finding-record'>, change: BoardTransaction): PipelineSetupChanged {
  const setupId   = textFieldOf(command, 'setupId');
  const finding   = readPayload(command.kind, SetupPayloadSchemas.findingReadingOf(payloadOf(command)));
  return change.board.recordFinding(setupId, finding, change.at);
}

function askQuestion(command: ControlCommandOf<'pipeline-question-ask'>, change: BoardTransaction): PipelineSetupChanged {
  const setupId = textFieldOf(command, 'setupId');
  const asking  = readPayload(command.kind, SetupPayloadSchemas.questionReadingOf(payloadOf(command)));
  return change.board.askSetupQuestion(setupId, asking, change.at);
}

/** The agent's edits of the setup's draft as one change: the stamped setup must be the open one, whose draft they land on. */
function editedSetupDraftOf(setupId: string, edits: readonly DraftEdit[], change: BoardTransaction, context: ControlContext): PipelineDraftChanged {
  change.board.openSetupOf(setupId);
  const changedDocuments = edits.filter(BoardDocumentChangesUtil.isBoardDocumentEdit).map(BoardDocumentChangesUtil.documentOfEdit);
  return change.board.editPipelineDraft({
    by:                          'pipeline-agent',
    through:                     commandChannelOf(context),
    revision:                    null,
    edits,
    boardDocumentsOnTheMainLine: boardDocumentsOnTheMainLineOf(changedDocuments, change, context),
  }, definitionProblemOf, change.at);
}

/** The whole constitution, the setup draft's `forge/constitution.md`; an empty or overlong text is refused. */
function draftConstitution(command: ControlCommandOf<'pipeline-constitution-draft'>, change: BoardTransaction, context: ControlContext): PipelineDraftChanged {
  const setupId = textFieldOf(command, 'setupId');
  const { markdown } = readPayload(command.kind, SetupPayloadSchemas.constitutionReadingOf(payloadOf(command)));
  if (markdown.trim() === '') throw new BoardRefusal({ reason: 'constitution-empty' });
  if (markdown.length > CONSTITUTION_LIMIT_CHARACTERS) {
    throw new BoardRefusal({ reason: 'constitution-too-long', characterCount: markdown.length, limit: CONSTITUTION_LIMIT_CHARACTERS });
  }
  return editedSetupDraftOf(setupId, [{ kind: 'write-board-document', document: { kind: 'constitution' }, markdown }], change, context);
}

/**
 * What the snapshot's tree cannot hold on every OS, read once from git's index at the agent's first proposal: each finding a note of the
 * record, its kind the label and its paths the sources. It runs no script.
 */
function recordTreeFindings(setupId: string, change: BoardTransaction): PipelineSetupChanged['logged'] {
  const { snapshotCommit } = change.board.openSetupOf(setupId);
  if (snapshotCommit === null) return [];
  return TreePortability.treeFindingsAt(change.workspace.rootDirectory, snapshotCommit).flatMap((finding) => change.board.recordFinding(setupId, {
    topic: 'note', label: finding.kind, value: null, sourcePaths: [...finding.paths], script: null
  }, change.at).logged);
}

/** The agent's edits are the draft's closed kinds, refused at their row as User's are; they carry no revision, so they never race a form. */
function proposeDraftEdits(command: ControlCommandOf<'pipeline-draft-propose'>, change: BoardTransaction, context: ControlContext): PipelineDraftChanged {
  const setupId = textFieldOf(command, 'setupId');
  const edits   = readPayload(command.kind, SetupPayloadSchemas.proposalReadingOf(payloadOf(command)));
  const isFirstProposal = !(change.board.pipelineDraft()?.changes.some((draftChange) => draftChange.by === 'pipeline-agent') ?? false);
  const changed = editedSetupDraftOf(setupId, edits, change, context);
  return isFirstProposal ? { ...changed, logged: [...changed.logged, ...recordTreeFindings(setupId, change)] } : changed;
}

function suggestStepReady(command: ControlCommandOf<'pipeline-step-ready'>, change: BoardTransaction): PipelineSetupChanged {
  const setupId = textFieldOf(command, 'setupId');
  const step    = readPayload(command.kind, SetupPayloadSchemas.readyStepReadingOf(payloadOf(command)));
  return change.board.suggestSetupStepReady(setupId, step, change.at);
}

export const PIPELINE_AGENT_CONTROLS = {
  'pipeline-finding-record':     recordFinding,
  'pipeline-question-ask':       askQuestion,
  'pipeline-constitution-draft': draftConstitution,
  'pipeline-draft-propose':      proposeDraftEdits,
  'pipeline-step-ready':         suggestStepReady,
} as const;

/** The kinds only the pipeline agent relays, each applied here. */
export type PipelineAgentControlKind = keyof typeof PIPELINE_AGENT_CONTROLS;
