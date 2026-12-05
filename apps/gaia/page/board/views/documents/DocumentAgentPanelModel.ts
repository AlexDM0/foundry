/**
 * The pipeline agent beside a board document, pure: where its session stands from the draft's agent and the board's jobs, its commands, the
 * conversation read from its transcript with each comment User sent as an anchor and its state, and the lines an edit changes.
 */
import { PAGE_CONTRACT_VERSIONS }                                          from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                                       from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                                              from '../../../@types/board/BoardDocument.ts';
import type { BoardArtifactAgentDocument, BoardArtifactReferenceDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardDocumentAgentWrites }                                   from '../../../@types/board/BoardVocabulary.ts';
import type { BoardTranscriptEntryDocument }                               from '../../../@types/board/ConversationDocument.ts';
import { ChatThreadModelUtil }                                             from '../../conversation/ChatThreadModel.ts';
import { JobStateUtil }                                                    from '../../utils/JobStateUtil.ts';
import { LineChangesUtil, type LineChange }                                from '../../utils/LineChangesUtil.ts';

/** Where the agent beside the document stands; `idle` waits for User with nothing to show, and the head then names no state. */
export type DocumentAgentHead = 'not-started' | 'beside-another' | 'working' | 'proposal-ready' | 'idle' | 'stopped' | 'failed';

export interface DocumentAgentSession {
  readonly head:        DocumentAgentHead;
  readonly agent:       BoardArtifactAgentDocument | null;
  /** The document the agent works beside while it is another one; `null` otherwise. */
  readonly besideOther: BoardArtifactReferenceDocument | null;
}

/** The head's words and look: a dashed ring, the working icon, no mark, or the failure diamond. */
export interface DocumentAgentHeadText {
  readonly text: string;
  readonly look: 'waiting' | 'working' | 'plain' | 'failed';
}

export type CommentState = 'waiting' | 'answering' | 'applied';

/** A comment User sent: what it quotes, on which line, and what it says. */
export interface DocumentComment {
  readonly line:  number;
  readonly quote: string;
  readonly text:  string;
}

export type ConversationItem =
  | { readonly kind: 'agent'; readonly key: string; readonly prose: string }
  | { readonly kind: 'user'; readonly key: string; readonly text: string }
  | { readonly kind: 'comment'; readonly key: string; readonly number: number; readonly comment: DocumentComment; readonly state: CommentState };

/** A comment User sent, with its state. */
export type CommentItem = Extract<ConversationItem, { readonly kind: 'comment' }>;

/** A selection made in the document, before it is sent as a comment. */
export interface DocumentSelection {
  readonly line:  number;
  readonly quote: string;
}

const HEAD_TEXTS: Readonly<Record<Exclude<DocumentAgentHead, 'idle'>, DocumentAgentHeadText>> = {
  'not-started':    { text: 'Not started', look: 'waiting' },
  'beside-another': { text: 'Not started', look: 'waiting' },
  'working':        { text: 'Working', look: 'working' },
  'proposal-ready': { text: 'Proposal ready', look: 'plain' },
  'stopped':        { text: 'Stopped', look: 'failed' },
  'failed':         { text: 'Failed', look: 'failed' },
};

const COMMENT_PATTERN = /^Comment on line (\d+): "([^\n]*)"\n\n([\s\S]*)$/u;

const MARKDOWN_LINK_PATTERN = /!?\[([^\]]*)\]\([^)]*\)/gu;

const INLINE_MARK_PATTERN = /[*_`~]/gu;

const WORKING_TEXT = 'Working…';

function referencesAreEqual(first: BoardArtifactReferenceDocument, second: BoardArtifactReferenceDocument): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

/** The newest thread item is an agent turn still at work. */
function agentIsWorking(entries: readonly BoardTranscriptEntryDocument[]): boolean {
  const newest = ChatThreadModelUtil.threadItemsOf(entries, []).at(-1);
  return newest?.kind === 'agent-turn' && newest.working;
}

/** The draft's agent beside this document, beside another, or none; its head from its job on the board and its transcript. */
function sessionOf(
  agent: BoardArtifactAgentDocument | null,
  jobs: BoardDocument['jobs'],
  reference: BoardArtifactReferenceDocument,
  entries: readonly BoardTranscriptEntryDocument[],
): DocumentAgentSession {
  if (agent === null) return { head: 'not-started', agent: null, besideOther: null };
  if (!referencesAreEqual(agent.artifact, reference)) return { head: 'beside-another', agent: null, besideOther: agent.artifact };
  const job = jobs.find((candidate) => candidate.id === agent.jobId);
  const headOf = (): DocumentAgentHead => {
    if (job === undefined) return 'stopped';
    if (JobStateUtil.launchIsRefused(job)) return 'failed';
    if (agent.proposedEdit !== null) return 'proposal-ready';
    if (job.state === 'launching' || job.state === 'preparing' || agentIsWorking(entries)) return 'working';
    return 'idle';
  };
  return { head: headOf(), agent, besideOther: null };
}

function headTextOf(head: DocumentAgentHead): DocumentAgentHeadText | null {
  return head === 'idle' ? null : HEAD_TEXTS[head];
}

/** The agent takes a message only while its session is up. */
function composerIsEnabled(head: DocumentAgentHead): boolean {
  return head === 'working' || head === 'proposal-ready' || head === 'idle';
}

const COMMAND_VERSION = { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand } as const;

function startCommandOf(artifact: BoardArtifactReferenceDocument, writes: BoardDocumentAgentWrites): BoardCommandDocument {
  return {
    ...COMMAND_VERSION, kind: 'pipeline-document-agent-start', artifact, writes
  };
}

function messageCommandOf(text: string): BoardCommandDocument {
  return { ...COMMAND_VERSION, kind: 'pipeline-document-agent-message', text };
}

function writesCommandOf(writes: BoardDocumentAgentWrites): BoardCommandDocument {
  return { ...COMMAND_VERSION, kind: 'pipeline-document-agent-writes', writes };
}

function proposalCommandOf(move: 'apply' | 'discard'): BoardCommandDocument {
  return { ...COMMAND_VERSION, kind: 'pipeline-document-agent-proposal', move };
}

/** A comment travels as a message that names its line and quotes its text, so the agent and the transcript both read it. */
function commentMessageOf(comment: DocumentComment): string {
  return `Comment on line ${String(comment.line)}: "${comment.quote}"\n\n${comment.text}`;
}

function commentOf(messageText: string): DocumentComment | null {
  const match = COMMENT_PATTERN.exec(messageText);
  if (match === null) return null;
  return { line: Number(match[1]), quote: match[2] ?? '', text: match[3] ?? '' };
}

/**
 * Waiting until the agent says anything after it; answering while the agent's newest turn works on it or holds its proposal; applied once
 * the agent's turn after it ended.
 */
function commentStateOf(agentTurnsAfter: number, isNewestComment: boolean, agentIsAtWork: boolean): CommentState {
  if (agentTurnsAfter === 0) return 'waiting';
  return isNewestComment && agentIsAtWork ? 'answering' : 'applied';
}

function conversationOf(entries: readonly BoardTranscriptEntryDocument[], head: DocumentAgentHead): ConversationItem[] {
  const items = ChatThreadModelUtil.threadItemsOf(entries, []);
  const agentIsAtWork = head === 'working' || head === 'proposal-ready';
  const commentPositions = items.flatMap((item, i) => (item.kind === 'user-message' && commentOf(item.text) !== null ? [i] : []));
  return items.flatMap((item, i): ConversationItem[] => {
    if (item.kind === 'agent-turn') return item.prose === '' ? [] : [{ kind: 'agent', key: item.key, prose: item.prose }];
    if (item.kind !== 'user-message') return [];
    const comment = commentOf(item.text);
    if (comment === null) return [{ kind: 'user', key: item.key, text: item.text }];
    const agentTurnsAfter = items.slice(i + 1).filter((later) => later.kind === 'agent-turn').length;
    const number = commentPositions.indexOf(i) + 1;
    return [{
      kind: 'comment', key: item.key, number, comment, state: commentStateOf(agentTurnsAfter, number === commentPositions.length, agentIsAtWork),
    }];
  });
}

/** The comments of an agent read from its transcript alone, as the setup's: one answering while the agent's newest turn works on it. */
function commentsOf(entries: readonly BoardTranscriptEntryDocument[]): CommentItem[] {
  return conversationOf(entries, agentIsWorking(entries) ? 'working' : 'idle').filter((item): item is CommentItem => item.kind === 'comment');
}

/** The comment's mark by its number and line, in the panel and after its text in the document. */
function commentMarkOf(number: number, line: number): string {
  return `C${String(number)} · line ${String(line)}`;
}

/** A text as the preview reads it: a link by its text, with no emphasis, code or strike marks, so a quote selected there is found. */
function plainTextOf(text: string): string {
  return text.replace(MARKDOWN_LINK_PATTERN, '$1').replace(INLINE_MARK_PATTERN, '');
}

function lineHoldsQuote(line: string | undefined, quote: string): boolean {
  return line !== undefined && plainTextOf(line).includes(plainTextOf(quote));
}

/** The line a quote stands on in the text now, the one it was made on while it still holds it; `null` once the quote is gone. */
function lineOfQuote(markdown: string, comment: DocumentComment): number | null {
  const lines = markdown.split('\n');
  if (lineHoldsQuote(lines[comment.line - 1], comment.quote)) return comment.line;
  const found = lines.findIndex((line) => lineHoldsQuote(line, comment.quote));
  return found === -1 ? null : found + 1;
}

/** The line a selection starts on: the first line of the text that holds the selection's first line. */
function selectionOf(markdown: string, selectedText: string): DocumentSelection | null {
  const quote = selectedText.trim().split('\n')[0]?.trim() ?? '';
  if (plainTextOf(quote) === '') return null;
  const found = markdown.split('\n').findIndex((line) => lineHoldsQuote(line, quote));
  return found === -1 ? null : { line: found + 1, quote };
}

/** What an edit changes, from the text before it to the text after it. */
function editChangesOf(before: string, after: string): LineChange[] {
  return LineChangesUtil.changesOf(before, after);
}

/** The activity line while the agent works: the last line of its prose, else that it works; `null` between turns. */
function activityLineOf(entries: readonly BoardTranscriptEntryDocument[]): string | null {
  const newest = ChatThreadModelUtil.threadItemsOf(entries, []).at(-1);
  if (newest?.kind !== 'agent-turn' || !newest.working) return null;
  const lastLine = newest.prose.trim().split('\n').at(-1)?.trim() ?? '';
  return lastLine === '' ? WORKING_TEXT : lastLine;
}

export const DocumentAgentPanelModel = Object.freeze({
  sessionOf,
  headTextOf,
  composerIsEnabled,
  startCommandOf,
  messageCommandOf,
  writesCommandOf,
  proposalCommandOf,
  commentMessageOf,
  commentOf,
  conversationOf,
  commentsOf,
  commentMarkOf,
  lineOfQuote,
  selectionOf,
  editChangesOf,
  activityLineOf,
});
