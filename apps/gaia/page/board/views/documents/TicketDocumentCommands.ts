/**
 * The commands User's moves on a ticket's spec or plan send, each under the forge's kind name with the board command version: the edit
 * session's by the document's file name, the approval by the document.
 */
import { PAGE_CONTRACT_VERSIONS }                          from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                       from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardProposalMode, BoardTicketDocumentKind } from '../../../@types/board/BoardVocabulary.ts';
import type { BoardCommentAnchorDocument }                 from '../../../@types/board/TicketDocumentsDocument.ts';

export interface DocumentPlace {
  readonly ticketId: string;
  readonly document: BoardTicketDocumentKind;
  /** The document's file, by which the edit session's commands name it. */
  readonly fileName: string;
}

const VERSION = { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand } as const;

function saveOf({ ticketId, fileName }: DocumentPlace, baseVersion: number | null, markdown: string): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-save', ticketId, fileName, baseVersion, markdown,
  };
}

function commentOf({ ticketId, fileName }: DocumentPlace, anchor: BoardCommentAnchorDocument | null, text: string): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-comment', ticketId, fileName, anchor, text,
  };
}

function withdrawOf({ ticketId, fileName }: DocumentPlace, messageId: string): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-comment-withdraw', ticketId, fileName, messageId,
  };
}

/** `replacementLines` is User's own text for each edit, `null` to apply the agent's. */
function applyOf({ ticketId, fileName }: DocumentPlace, proposalId: string, replacementLines: readonly (readonly string[])[] | null): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-proposal-apply', ticketId, fileName, proposalId, replacementLines,
  };
}

function discardOf({ ticketId, fileName }: DocumentPlace, proposalId: string): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-proposal-discard', ticketId, fileName, proposalId,
  };
}

function modeOf({ ticketId, fileName }: DocumentPlace, mode: BoardProposalMode): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-mode-set', ticketId, fileName, mode,
  };
}

function approveOf({ ticketId, document }: Pick<DocumentPlace, 'ticketId' | 'document'>, version: number): BoardCommandDocument {
  return {
    ...VERSION, kind: 'ticket-document-approve', ticketId, document, version,
  };
}

function turnStopOf({ ticketId, fileName }: DocumentPlace): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-turn-stop', ticketId, fileName
  };
}

export const TicketDocumentCommands = Object.freeze({
  saveOf,
  commentOf,
  withdrawOf,
  applyOf,
  discardOf,
  modeOf,
  approveOf,
  turnStopOf,
});
