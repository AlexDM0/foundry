/**
 * The commands User's moves on a ticket's markdown artifact send, each under the forge's kind name with the board command version: the
 * edit session's and the sign-off of any other file by the file's name, the approval of the spec or the plan by the document.
 */
import { PAGE_CONTRACT_VERSIONS }                          from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                       from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardProposalMode, BoardTicketDocumentKind } from '../../../@types/board/BoardVocabulary.ts';
import type { BoardCommentAnchorDocument }                 from '../../../@types/board/TicketDocumentsDocument.ts';

export interface DocumentPlace {
  readonly ticketId:  string;
  /** The file, by which the edit session's commands name it. */
  readonly fileName:  string;
  /** The spec or the plan, which the agent's questions and the approval name; `null` for any other file. */
  readonly document:  BoardTicketDocumentKind | null;
  /** The agent of the file's edit session: "Spec agent", "Plan agent", "Ticket agent" or "Editing agent". */
  readonly agentName: string;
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

function approveOf({ ticketId, document }: { readonly ticketId: string; readonly document: BoardTicketDocumentKind }, version: number): BoardCommandDocument {
  return {
    ...VERSION, kind: 'ticket-document-approve', ticketId, document, version,
  };
}

/** Signs the file off at the approval the ticket waits at, at the version User saw. */
function signOffOf({ ticketId, fileName }: DocumentPlace, version: string): BoardCommandDocument {
  return {
    ...VERSION, kind: 'ticket-sign-off', ticketId, signOffs: [{ file: fileName, version }],
  };
}

function turnStopOf({ ticketId, fileName }: DocumentPlace): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-turn-stop', ticketId, fileName
  };
}

/** Shortens the agent's conversation before its next turn. */
function compactOf({ ticketId, fileName }: DocumentPlace): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-compact', ticketId, fileName
  };
}

/** Starts the agent again with the file, at its current version, as fresh context. */
function clearOf({ ticketId, fileName }: DocumentPlace): BoardCommandDocument {
  return {
    ...VERSION, kind: 'artifact-session-clear', ticketId, fileName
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
  signOffOf,
  turnStopOf,
  compactOf,
  clearOf,
});
