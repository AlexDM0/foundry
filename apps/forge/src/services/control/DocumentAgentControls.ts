/**
 * The moves of the agent of a ticket's file: its own proposal, ready and question through its Hatch, each refused unless its job is the live
 * agent of that file, the spec and the plan through their documents, and User's stop of a document agent's running turn. An effect reading,
 * asked by either, is refused.
 */
import type { DocumentProposal, LineEdit, LineRange }                                  from '../../domain/tracker-model/@types/ArtifactSession.ts';
import type { DecisionOpened }                                                         from '../../domain/tracker-model/@types/BoardChanges.ts';
import type { DecisionQuestionOption }                                                 from '../../domain/tracker-model/@types/Decision.ts';
import type { LiveDocumentAgent }                                                      from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                                              from '../../domain/tracker-model/@types/LogRecord.ts';
import type { MadeFrom }                                                               from '../../domain/tracker-model/@types/MadeFrom.ts';
import type { LiveFileAgent }                                                          from '../../domain/tracker-model/Jobs.ts';
import type { ProposalSubmission }                                                     from '../../domain/tracker-model/TicketDocuments.ts';
import { CommentAnchorUtil }                                                           from '../../domain/tracker-model/utils/CommentAnchorUtil.ts';
import { DocumentAgentJobUtil }                                                        from '../../domain/tracker-model/utils/DocumentAgentJobUtil.ts';
import { EditedDocumentUtil }                                                          from '../../domain/tracker-model/utils/EditedDocumentUtil.ts';
import { OptionConsequencesUtil }                                                      from '../../domain/tracker-model/utils/OptionConsequencesUtil.ts';
import type { ControlCommandKind, ControlCommandOf, DocumentQuestionOptionSubmission } from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }                                                            from '../../shared/OperationRefusal.ts';
import type { BoardTransaction }                                                       from '../tracker/BoardTransaction.ts';
import { ticketIdOfReference }                                                         from './ControlTicketLookup.ts';
import { ticketDocumentMoveJudgesOf }                                                  from './TicketDocumentMoveJudges.ts';

const MESSAGE_ID_PATTERN = /^M[1-9][0-9]*$/;

/** The options a document agent's question offers, as many as its agent's own question tool takes. */
const QUESTION_OPTION_COUNT = { least: 2, most: 4 } as const;

/** A move only Hephaestus stamps the snapshot of: without the stamp the move cannot say which main line the agent read. */
function stampedCommitOf(agent: LiveDocumentAgent, constitutionCommit: string | undefined): string {
  if (constitutionCommit === undefined || constitutionCommit === '') {
    throw new OperationRefusal('refused', {
      kind: 'document-agent-not-live', ticketId: agent.ticketId, document: agent.document, jobId: agent.job.id
    });
  }
  return constitutionCommit;
}

function malformed(commandKind: ControlCommandKind, field: string): never {
  throw new OperationRefusal('refused', { kind: 'malformed-setup-command', commandKind, field });
}

function isWholeNumberAtLeast(value: unknown, least: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= least;
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((line) => typeof line === 'string');
}

/** An edit names its lines: `toLine` one before `fromLine` inserts before `fromLine`. */
function lineEditIsShaped(value: unknown): value is LineEdit {
  if (typeof value !== 'object' || value === null) return false;
  const {
    fromLine, toLine, originalLines, replacementLines
  } = value as Record<string, unknown>;
  return isWholeNumberAtLeast(fromLine, 1) && isWholeNumberAtLeast(toLine, fromLine - 1) && isTextList(originalLines) && isTextList(replacementLines);
}

/** The relayed payload is the agent's own JSON, so each field is checked as untrusted before the Board sees it. */
function submissionOf(command: ControlCommandOf<'ticket-document-agent-propose'>, forSpecNumber: number | null): ProposalSubmission {
  const { kind } = command;
  if (command.baseVersion !== null && !isWholeNumberAtLeast(command.baseVersion, 1)) malformed(kind, 'baseVersion');
  if (!Array.isArray(command.edits) || !command.edits.every(lineEditIsShaped)) malformed(kind, 'edits');
  if (typeof command.summary !== 'string' || command.summary.trim() === '') malformed(kind, 'summary');
  if (command.answers !== undefined && (typeof command.answers !== 'string' || !MESSAGE_ID_PATTERN.test(command.answers))) malformed(kind, 'answers');
  return {
    baseNumber: command.baseVersion,
    edits:      command.edits.map((edit) => ({
      fromLine: edit.fromLine, toLine: edit.toLine, originalLines: [...edit.originalLines], replacementLines: [...edit.replacementLines]
    })),
    summary: command.summary,
    ...(command.answers === undefined ? {} : { answersMessageId: command.answers }),
    ...(forSpecNumber === null ? {} : { forSpecNumber }),
  };
}

/** A plan is written for the spec version its agent was given, the attempt it launched with; `null` for a spec. */
function forSpecNumberOf(agent: LiveDocumentAgent): number | null {
  return agent.document === 'plan' ? agent.job.attempt : null;
}

/** What the agent's run read: the main line at its snapshot and, for a plan, the spec version it was given. */
function madeFromOf(change: BoardTransaction, agent: LiveDocumentAgent, mainCommit: string): MadeFrom {
  const forSpecNumber = forSpecNumberOf(agent);
  const spec = forSpecNumber === null ? null : change.board.ticketDocuments().documentOf(agent.ticketId, 'spec');
  const specVersion = spec?.versions.find((version) => version.number === forSpecNumber);
  return { files: spec === null || specVersion === undefined ? [] : [{ fileName: spec.fileName, version: specVersion.contentHash }], mainCommit };
}

/** Each version the move wrote is the run's hand-over of its document, logged with what the run made it from. */
function loggedHandOverOf(change: BoardTransaction, agent: LiveDocumentAgent, headBefore: number | null, mainCommit: string): readonly LogRecord[] {
  const document = change.board.ticketDocuments().documentOf(agent.ticketId, agent.document);
  if (document === null || (document.versions.at(-1)?.number ?? null) === headBefore) return [];
  return [change.board.logArtifactHandOver(agent.ticketId, {
    jobId:       agent.job.id,
    runIdentity: `${agent.job.id}/${agent.job.childInstance}`,
    rowId:       EditedDocumentUtil.ROW_OF_DOCUMENT[agent.document],
    stored:      [document.fileName],
    withdrawn:   [],
    madeFrom:    madeFromOf(change, agent, mainCommit),
  }, change.at)];
}

function headNumberOf(change: BoardTransaction, agent: LiveDocumentAgent): number | null {
  return change.board.ticketDocuments().documentOf(agent.ticketId, agent.document)?.versions.at(-1)?.number ?? null;
}

/** The move comes from the agent of a ticket's file that is no spec or plan: its job says so, whether or not it is still live. */
function comesFromAFileAgent(change: BoardTransaction, jobId: string | undefined): boolean {
  const job = jobId === undefined ? undefined : change.board.jobById(jobId);
  return job !== undefined && DocumentAgentJobUtil.isDocumentAgent(job) && DocumentAgentJobUtil.documentOf(job) === null;
}

function fileAgentCommitOf(agent: LiveFileAgent, constitutionCommit: string | undefined): string {
  if (constitutionCommit === undefined || constitutionCommit === '') {
    throw new OperationRefusal('refused', {
      kind: 'file-agent-not-live', ticketId: agent.ticketId, fileName: agent.fileName, jobId: agent.job.id
    });
  }
  return constitutionCommit;
}

/** Each version the file's agent's move wrote is its run's hand-over of the file, logged with the main line its snapshot read. */
function loggedFileHandOverOf(change: BoardTransaction, agent: LiveFileAgent, numberBefore: number | null, mainCommit: string): readonly LogRecord[] {
  const sessions = change.board.artifactSessions();
  if ((sessions.versionsOf(agent.ticketId, agent.fileName).at(-1)?.number ?? null) === numberBefore) return [];
  return [change.board.logArtifactHandOver(agent.ticketId, {
    jobId:       agent.job.id,
    runIdentity: `${agent.job.id}/${agent.job.childInstance}`,
    rowId:       sessions.makerOf(agent.ticketId, agent.fileName)?.rowId ?? '',
    stored:      [agent.fileName],
    withdrawn:   [],
    madeFrom:    { files: [], mainCommit },
  }, change.at)];
}

function fileNumberOf(change: BoardTransaction, agent: LiveFileAgent): number | null {
  return change.board.artifactSessions().versionsOf(agent.ticketId, agent.fileName).at(-1)?.number ?? null;
}

type Proposed = { proposal: Readonly<DocumentProposal>; logged: readonly LogRecord[] };

function proposeOnAFile(command: ControlCommandOf<'ticket-document-agent-propose'>, change: BoardTransaction): Proposed {
  const agent        = change.board.liveFileAgentOf(command.jobId);
  const submission   = submissionOf(command, null);
  const commit       = fileAgentCommitOf(agent, command.constitutionCommit);
  const numberBefore = fileNumberOf(change, agent);
  const judges       = ticketDocumentMoveJudgesOf(agent.fileName);
  const { proposal, logged } = change.board.artifactSessions().proposeOfAgent(agent.ticketId, agent.fileName, agent.job.id, submission, judges, change.at);
  return { proposal, logged: [...logged, ...loggedFileHandOverOf(change, agent, numberBefore, commit)] };
}

function markReadyOnAFile(command: ControlCommandOf<'ticket-document-agent-ready'>, change: BoardTransaction): { jobId: string; logged: readonly LogRecord[] } {
  const agent = change.board.liveFileAgentOf(command.jobId);
  fileAgentCommitOf(agent, command.constitutionCommit);
  return { jobId: agent.job.id, logged: change.board.artifactSessions().markReadyOfAgent(agent.ticketId, agent.fileName).logged };
}

function propose(command: ControlCommandOf<'ticket-document-agent-propose'>, change: BoardTransaction): Proposed {
  if (comesFromAFileAgent(change, command.jobId)) return proposeOnAFile(command, change);
  const agent      = change.board.liveDocumentAgentOf(command.jobId);
  const submission = submissionOf(command, forSpecNumberOf(agent));
  const commit     = stampedCommitOf(agent, command.constitutionCommit);
  const judges     = ticketDocumentMoveJudgesOf(agent.document);
  const headBefore = headNumberOf(change, agent);
  const { proposal, logged } = change.board.ticketDocuments().propose(agent.ticketId, agent.document, agent.job.id, submission, judges, change.at);
  return { proposal, logged: [...logged, ...loggedHandOverOf(change, agent, headBefore, commit)] };
}

function markReady(command: ControlCommandOf<'ticket-document-agent-ready'>, change: BoardTransaction): { jobId: string; logged: readonly LogRecord[] } {
  if (comesFromAFileAgent(change, command.jobId)) return markReadyOnAFile(command, change);
  const agent  = change.board.liveDocumentAgentOf(command.jobId);
  const commit = stampedCommitOf(agent, command.constitutionCommit);
  const headBefore = headNumberOf(change, agent);
  const { logged } = change.board.ticketDocuments().markReady(agent.ticketId, agent.document, ticketDocumentMoveJudgesOf(agent.document), change.at);
  return { jobId: agent.job.id, logged: [...logged, ...loggedHandOverOf(change, agent, headBefore, commit)] };
}

function isFilledText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function questionOptionOf(value: unknown, index: number): DecisionQuestionOption {
  const field = `options[${index}]`;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) malformed('ticket-document-agent-ask', field);
  const option = value as Readonly<Record<string, unknown>> & DocumentQuestionOptionSubmission;
  if (!isFilledText(option.label)) malformed('ticket-document-agent-ask', `${field}.label`);
  if (option.description !== undefined && typeof option.description !== 'string') malformed('ticket-document-agent-ask', `${field}.description`);
  if (option.recommended !== undefined && typeof option.recommended !== 'boolean') malformed('ticket-document-agent-ask', `${field}.recommended`);
  if (!OptionConsequencesUtil.factsAreWellFormed(option)) malformed('ticket-document-agent-ask', field);
  return {
    label:         option.label.trim(),
    description:   option.description?.trim() ?? '',
    isRecommended: option.recommended === true,
    ...OptionConsequencesUtil.consequencesCopyOf(option),
  };
}

/** Two to four options of distinct labels, at most one of them recommended; the agent's JSON is checked as untrusted. */
function questionOptionsOf(options: unknown): DecisionQuestionOption[] {
  const { least, most } = QUESTION_OPTION_COUNT;
  if (!Array.isArray(options) || options.length < least || options.length > most) malformed('ticket-document-agent-ask', 'options');
  const read = options.map(questionOptionOf);
  if (new Set(read.map((option) => option.label)).size !== read.length) malformed('ticket-document-agent-ask', 'options');
  if (read.filter((option) => option.isRecommended).length > 1) malformed('ticket-document-agent-ask', 'options');
  return read;
}

/** Lines `from` to `to` of the version, both held by it. */
function questionLinesOf(lines: unknown, versionText: string): LineRange {
  const lineCount = versionText.split('\n').length;
  if (typeof lines !== 'object' || lines === null) malformed('ticket-document-agent-ask', 'lines');
  const { from, to } = lines as Record<string, unknown>;
  if (!isWholeNumberAtLeast(from, 1) || !isWholeNumberAtLeast(to, from) || to > lineCount) malformed('ticket-document-agent-ask', 'lines');
  return { from, to };
}

/**
 * The question of the agent of a file that is no spec or plan opens an `agent-question` decision on its ticket, asked by its job; the
 * answer comes back as the file's next message, so the job keeps running.
 */
function askOnAFile(command: ControlCommandOf<'ticket-document-agent-ask'>, change: BoardTransaction): DecisionOpened {
  const agent = change.board.liveFileAgentOf(command.jobId);
  const versionText = change.board.artifactSessions().requireHeldVersion(agent.ticketId, agent.fileName, command.version);
  if (!isFilledText(command.question)) malformed(command.kind, 'question');
  if (command.context !== undefined && typeof command.context !== 'string') malformed(command.kind, 'context');
  const options = questionOptionsOf(command.options);
  questionLinesOf(command.lines, versionText);
  return change.board.openDecision({
    kind:      'agent-question',
    ticketIds: [agent.ticketId],
    jobId:     agent.job.id,
    askedBy:   agent.job.role ?? 'editing-agent',
    requestId: null,
    questions: [{
      question: command.question.trim(), header: agent.fileName, multiSelect: false, options
    }],
    context: command.context?.trim() ?? '',
  }, change.at);
}

/**
 * The agent's question opens an `agent-question` decision on its ticket, for its document, anchored on the lines it names at the version it
 * read. The job keeps running: the answer comes back as the document's next message.
 */
function ask(command: ControlCommandOf<'ticket-document-agent-ask'>, change: BoardTransaction): DecisionOpened {
  if (comesFromAFileAgent(change, command.jobId)) return askOnAFile(command, change);
  const agent = change.board.liveDocumentAgentOf(command.jobId);
  change.board.ticketDocuments().requireHeldVersion(agent.ticketId, agent.document, command.version);
  const versionText = change.board.ticketDocuments().versionTextOf(agent.ticketId, agent.document, command.version) ?? '';
  if (!isFilledText(command.question)) malformed(command.kind, 'question');
  if (command.context !== undefined && typeof command.context !== 'string') malformed(command.kind, 'context');
  const options = questionOptionsOf(command.options);
  const lines   = questionLinesOf(command.lines, versionText);
  return change.board.openDecision({
    kind:      'agent-question',
    ticketIds: [agent.ticketId],
    jobId:     agent.job.id,
    askedBy:   agent.job.role ?? DocumentAgentJobUtil.roleOf(agent.document),
    requestId: null,
    questions: [{
      question: command.question.trim(), header: agent.document, multiSelect: false, options
    }],
    context:  command.context?.trim() ?? '',
    document: agent.document,
    anchor:   CommentAnchorUtil.anchorOfLines(versionText, command.version, lines),
  }, change.at);
}

/** Nothing asks what a version names in the main line any more: the ask is refused before the Board is read. */
function refuseAnEffectReading(command: ControlCommandOf<'ticket-document-effect-read'>): never {
  throw new OperationRefusal('refused', { kind: 'effect-readings-gone', commandKind: command.kind });
}

/**
 * The running turn ends: the agent's input closes and its session is stopped after the grace, which keeps the session, so the next queued
 * message resumes it. An agent with no running turn has nothing to stop.
 */
function stopTurn(command: ControlCommandOf<'ticket-document-turn-stop'>, change: BoardTransaction): { changed: boolean; jobId: string | null } {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  change.board.ticketDocuments().requireHeldDocument(ticketId, command.document);
  const agent = DocumentAgentJobUtil.liveAgentOf(change.board.jobs(), ticketId, command.document);
  if (agent?.state !== 'running') return { changed: false, jobId: agent?.id ?? null };
  change.board.moveJob(agent.id, 'stopping', change.at);
  return { changed: true, jobId: agent.id };
}

export const DOCUMENT_AGENT_CONTROLS = {
  'ticket-document-agent-propose': propose,
  'ticket-document-agent-ready':   markReady,
  'ticket-document-agent-ask':     ask,
  'ticket-document-effect-read':   refuseAnEffectReading,
  'ticket-document-turn-stop':     stopTurn,
} as const;
