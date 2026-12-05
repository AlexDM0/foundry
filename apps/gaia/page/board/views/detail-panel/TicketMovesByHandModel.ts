/**
 * Every move User made by hand on a ticket, as its form lists them, pure: past a hook, a hook's red accepted, or past an approval, each with
 * who, why and when, and the commit a move past Approve the code handed on. The ticket shows them all; nothing here decides a move.
 */
import type { BoardPipelineRecordDefinitionDocument }              from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument, BoardTicketMoveByHandDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import { HookPointNameUtil }                                       from '../../utils/HookPointNameUtil.ts';
import { DetailFactsModel, type DetailFormat, type StampModel }    from './DetailFactsModel.ts';

/** How many hex digits of a commit a move shows. */
const SHOWN_COMMIT_DIGITS = 6;

export interface MoveByHandLineModel {
  readonly key:          string;
  /** "Moved past Staging smoke by USER". */
  readonly text:         string;
  readonly reason:       string;
  readonly at:           StampModel;
  /** The commit a move past Approve the code handed on; `null` for every other move. */
  readonly commitDigits: string | null;
}

/** An approval of the Ticket phase or of the code by its name in the definition, or its own with none read; a hook done by User by its name. */
function approvalNameOf(approvalRowId: string, definition: BoardPipelineRecordDefinitionDocument | null): string {
  switch (approvalRowId) {
    case 'approve-the-spec':
      return definition?.ticketPhase.specApproval.name ?? 'Approve the spec';
    case 'approve-the-plan-and-test-criteria':
      return definition?.ticketPhase.planApproval.name ?? 'Approve the plan and test criteria';
    case 'approve-the-ticket':
      return definition?.ticketPhase.ticketApproval.name ?? 'Approve the ticket';
    case 'approve-the-code':
      return definition?.mergePhase.codeApproval.name ?? 'Approve the code';
    default:
      return hookNameOf(approvalRowId, definition);
  }
}

function hookNameOf(hookId: string, definition: BoardPipelineRecordDefinitionDocument | null): string {
  return definition === null ? hookId : HookPointNameUtil.hookOf(hookId, definition)?.name ?? hookId;
}

function moveTextOf(move: BoardTicketMoveByHandDocument, definition: BoardPipelineRecordDefinitionDocument | null): string {
  switch (move.move) {
    case 'move-past-hook':
      return `Moved past ${hookNameOf(move.hookId, definition)} by ${move.by}`;
    case 'accept-red':
      return `Accepted the red of ${hookNameOf(move.hookId, definition)} by ${move.by}`;
    default:
      return `Moved past ${approvalNameOf(move.approval, definition)} by ${move.by}`;
  }
}

/** Oldest first, as forge serves them. */
function movesByHandOf(ticket: BoardTicketDocument, definition: BoardPipelineRecordDefinitionDocument | null, format: DetailFormat): MoveByHandLineModel[] {
  return (ticket.movesByHand ?? []).map((move, index) => ({
    key:          `${move.move}@${move.at}#${String(index)}`,
    text:         moveTextOf(move, definition),
    reason:       move.reason,
    at:           DetailFactsModel.stampOf(move.at, format),
    commitDigits: move.move === 'move-past-approval' && move.commit !== null ? move.commit.slice(0, SHOWN_COMMIT_DIGITS) : null,
  }));
}

export const TicketMovesByHandModel = Object.freeze({ approvalNameOf, movesByHandOf });
