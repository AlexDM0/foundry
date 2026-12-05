/**
 * User's moves on the edit session of any markdown file of a ticket, each known by the ticket and the file name and applied to the Board a
 * `writeTracker` hold carries: the spec's and the plan's go to their documents' moves, and their agents' turn stop, Compact and Clear.
 * Findings go only to the agent of a ticket's document that made the file.
 */
import type { TicketDocumentKind }            from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { ArtifactDeliverer }             from '../../domain/tracker-model/@types/TicketRecord.ts';
import { BoardRefusal }                       from '../../domain/tracker-model/BoardRefusal.ts';
import { ArtifactStepUtil }                   from '../../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { DocumentAgentJobUtil }               from '../../domain/tracker-model/utils/DocumentAgentJobUtil.ts';
import type { ControlCommandOf as CommandOf } from '../../shared/@types/ControlCommand.ts';
import { PRODUCT_NAMES }                      from '../../shared/constants/ProductNames.ts';
import type { BoardTransaction }              from '../tracker/BoardTransaction.ts';
import { ticketIdOfReference }                from './ControlTicketLookup.ts';
import { ticketDocumentMoveJudgesOf }         from './TicketDocumentMoveJudges.ts';

/** The rows whose agent makes a ticket's document, which alone takes findings: the spec, the ticket and the plan. */
const DOCUMENT_ROWS: readonly string[] = ['spec', 'ticket', 'plan'];

/** Who makes a file that is no document of a ticket, as a refusal names it: forge, a hook, or the worker of a step. */
function makerOf(deliverer: Readonly<ArtifactDeliverer> | null): string {
  if (deliverer === null) return 'nobody yet';
  if (deliverer.kind === 'kept-by-forge') return PRODUCT_NAMES.PROGRAM;
  if (deliverer.kind === 'script') return `the script hook ${deliverer.rowId}`;
  return ArtifactStepUtil.rowIsAHook(deliverer.rowId) ? `the hook ${deliverer.rowId}` : `the agent of the step ${deliverer.rowId}`;
}

function addressOf(change: BoardTransaction, command: { ticketReference: string; fileName: string }): { ticketId: string; fileName: string } {
  return { ticketId: ticketIdOfReference(change, command.ticketReference), fileName: command.fileName };
}

/** The file is the spec or the plan whose agent the move reaches; another file has no agent before its job's kind exists. */
function documentOf(change: BoardTransaction, ticketId: string, fileName: string): TicketDocumentKind | null {
  return change.board.artifactSessions().documentKindOf(ticketId, fileName);
}

function save(command: CommandOf<'artifact-session-save'>, change: BoardTransaction) {
  const { ticketId, fileName } = addressOf(change, command);
  const judges = ticketDocumentMoveJudgesOf(documentOf(change, ticketId, fileName) ?? 'spec');
  return change.board.artifactSessions().save(ticketId, fileName, command.baseVersion, command.markdown, judges, change.at);
}

function comment(command: CommandOf<'artifact-session-comment'>, change: BoardTransaction) {
  const { ticketId, fileName } = addressOf(change, command);
  return change.board.artifactSessions().comment(ticketId, fileName, command.anchor, command.text, change.at);
}

function withdrawComment(command: CommandOf<'artifact-session-comment-withdraw'>, change: BoardTransaction) {
  const { ticketId, fileName } = addressOf(change, command);
  return change.board.artifactSessions().withdrawComment(ticketId, fileName, command.messageId);
}

function applyProposal(command: CommandOf<'artifact-session-proposal-apply'>, change: BoardTransaction) {
  const { ticketId, fileName } = addressOf(change, command);
  const judges = ticketDocumentMoveJudgesOf(documentOf(change, ticketId, fileName) ?? 'spec');
  return change.board.artifactSessions().applyProposal(ticketId, fileName, command.proposalId, command.replacementLines ?? null, judges, change.at);
}

function discardProposal(command: CommandOf<'artifact-session-proposal-discard'>, change: BoardTransaction) {
  const { ticketId, fileName } = addressOf(change, command);
  return change.board.artifactSessions().discardProposal(ticketId, fileName, command.proposalId, change.at);
}

function setProposalMode(command: CommandOf<'artifact-session-mode-set'>, change: BoardTransaction) {
  const { ticketId, fileName } = addressOf(change, command);
  return change.board.artifactSessions().setProposalMode(ticketId, fileName, command.mode, change.at);
}

/** The running turn of the file's agent ends and its session is kept; a file with no running agent has nothing to stop. */
function stopTurn(command: CommandOf<'artifact-session-turn-stop'>, change: BoardTransaction): { changed: boolean; jobId: string | null } {
  const { ticketId, fileName } = addressOf(change, command);
  const document = documentOf(change, ticketId, fileName);
  if (document === null) return { changed: false, jobId: null };
  const agent = DocumentAgentJobUtil.liveAgentOf(change.board.jobs(), ticketId, document);
  if (agent?.state !== 'running') return { changed: false, jobId: agent?.id ?? null };
  change.board.moveJob(agent.id, 'stopping', change.at);
  return { changed: true, jobId: agent.id };
}

function startAfresh(command: CommandOf<'artifact-session-compact' | 'artifact-session-clear'>, change: BoardTransaction) {
  const { ticketId, fileName } = addressOf(change, command);
  const document = documentOf(change, ticketId, fileName);
  if (document === null) return { changed: false, jobId: null, logged: [] };
  return change.board.startDocumentAgentAfresh(ticketId, document, command.kind === 'artifact-session-compact' ? 'compact' : 'clear', change.at);
}

/**
 * User's findings on a file go to the agent that makes it, as a message in the file's session: the agent of the spec, the ticket or the plan,
 * also where User wrote the current version at that step. A file a hook, a script, forge or a worker of the code makes is refused: nothing is
 * sent to a hook, and nothing reaches the builder from an approval.
 */
function sendFindings(command: CommandOf<'artifact-findings-send'>, change: BoardTransaction) {
  const { ticketId, fileName } = addressOf(change, command);
  const madeBy = change.board.artifactSessions().makerOf(ticketId, fileName);
  const madeAtADocumentStep = madeBy !== null && madeBy.kind !== 'script' && madeBy.kind !== 'kept-by-forge' && DOCUMENT_ROWS.includes(madeBy.rowId);
  if (!madeAtADocumentStep) throw new BoardRefusal({
    reason: 'findings-without-their-agent', ticketId, fileName, madeBy: makerOf(madeBy)
  });
  return change.board.artifactSessions().comment(ticketId, fileName, null, command.text, change.at);
}

export const ARTIFACT_SESSION_CONTROLS = {
  'artifact-session-save':             save,
  'artifact-session-comment':          comment,
  'artifact-session-comment-withdraw': withdrawComment,
  'artifact-session-proposal-apply':   applyProposal,
  'artifact-session-proposal-discard': discardProposal,
  'artifact-session-mode-set':         setProposalMode,
  'artifact-session-turn-stop':        stopTurn,
  'artifact-session-compact':          startAfresh,
  'artifact-session-clear':            startAfresh,
  'artifact-findings-send':            sendFindings,
} as const;
