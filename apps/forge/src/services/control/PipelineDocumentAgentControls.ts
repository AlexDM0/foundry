/**
 * User's moves on the pipeline agent beside a board document of the edit draft: its start with that document's text as labelled data, a
 * chat turn, how its writes land, and User's word on a write it proposed under "Ask first".
 */
import { DraftEditPayloadSchemas }                                        from '../../adapters/pipeline-setup/DraftEditPayloadSchemas.ts';
import type { JobChanged, Logged, PipelineDraftChanged }                  from '../../domain/tracker-model/@types/BoardChanges.ts';
import { DOCUMENT_AGENT_WRITES }                                          from '../../domain/tracker-model/@types/Pipeline.ts';
import type { BoardDocument, DocumentAgentWrites }                        from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineDocumentAgent }                                     from '../../domain/tracker-model/@types/Pipeline.ts';
import type { ControlCommandKind, ControlCommandOf }                      from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                            from '../../shared/@types/ControlContext.ts';
import type { BoardTransaction }                                          from '../tracker/BoardTransaction.ts';
import { boardDocumentsOnTheMainLineOf }                                  from './BoardDocumentsOnTheMainLine.ts';
import { refuseMalformedSetupCommand, textFieldOf }                       from './PipelineSetupControls.ts';
import { commandChannelOf, definitionProblemOf, requireReadablePipeline } from './SettingControls.ts';

type CommandOf<Kind extends ControlCommandKind> = ControlCommandOf<Kind>;

const PROPOSAL_MOVES: readonly string[] = ['apply', 'discard'];

function fieldOf(command: { kind: ControlCommandKind }, field: string): unknown {
  return Object.hasOwn(command, field) ? (command as unknown as Record<string, unknown>)[field] : undefined;
}

/** The document read through the closed shape a write of it has, so a client's body names only a document the draft knows. */
function documentFieldOf(command: CommandOf<'pipeline-document-agent-start'>): BoardDocument {
  const reading = DraftEditPayloadSchemas.anyDraftEditReadingOf({ kind: 'write-board-document', document: fieldOf(command, 'document'), markdown: '' }, 0);
  if (reading.verdict === 'malformed' || reading.value.kind !== 'write-board-document') refuseMalformedSetupCommand(command.kind, 'document');
  return reading.value.document;
}

function writesFieldOf(command: { kind: ControlCommandKind }): DocumentAgentWrites {
  const writes = fieldOf(command, 'writes');
  const known: readonly unknown[] = DOCUMENT_AGENT_WRITES;
  if (!known.includes(writes)) refuseMalformedSetupCommand(command.kind, 'writes');
  return writes as DocumentAgentWrites;
}

/** Refused beside an open setup, beside forge's default, and while another document's agent is on the board. */
function startAgent(command: CommandOf<'pipeline-document-agent-start'>, change: BoardTransaction, context: ControlContext): JobChanged {
  requireReadablePipeline(change);
  const document = documentFieldOf(command);
  const writes = writesFieldOf(command);
  const [onMainLine] = boardDocumentsOnTheMainLineOf([document], change, context);
  if (onMainLine === undefined) refuseMalformedSetupCommand(command.kind, 'document');
  return change.board.startPipelineAgentBesideADocument(onMainLine, writes, change.at);
}

/** A chat turn as `job message` sends one, which opens an agent a stop closed again. */
function messageAgent(command: CommandOf<'pipeline-document-agent-message'>, change: BoardTransaction): JobChanged {
  const text = textFieldOf(command, 'text');
  return change.board.messageJob(change.board.pipelineDocumentAgent().jobId, text, [], change.at);
}

function setWrites(command: CommandOf<'pipeline-document-agent-writes'>, change: BoardTransaction): Logged & { documentAgent: Readonly<PipelineDocumentAgent> } {
  return { logged: [], documentAgent: change.board.setPipelineDocumentAgentWrites(writesFieldOf(command)) };
}

/** Applying saves the held text as the agent's change of its document, as an "Auto-apply" write would have; discarding drops it. */
function decideProposal(command: CommandOf<'pipeline-document-agent-proposal'>, change: BoardTransaction, context: ControlContext): PipelineDraftChanged {
  const move = fieldOf(command, 'move');
  if (typeof move !== 'string' || !PROPOSAL_MOVES.includes(move)) refuseMalformedSetupCommand(command.kind, 'move');
  if (move === 'discard') return { ...change.board.discardProposedDocumentEdit(change.at), draft: change.board.pipelineDraft() };
  const { documentAgent, markdown } = change.board.takeProposedDocumentEdit();
  return change.board.editPipelineDraft({
    by:                          'pipeline-agent',
    through:                     commandChannelOf(context),
    revision:                    null,
    edits:                       [{ kind: 'write-board-document', document: documentAgent.document, markdown }],
    boardDocumentsOnTheMainLine: boardDocumentsOnTheMainLineOf([documentAgent.document], change, context),
  }, definitionProblemOf, change.at);
}

export const PIPELINE_DOCUMENT_AGENT_CONTROLS = {
  'pipeline-document-agent-start':    startAgent,
  'pipeline-document-agent-message':  messageAgent,
  'pipeline-document-agent-writes':   setWrites,
  'pipeline-document-agent-proposal': decideProposal,
} as const;
