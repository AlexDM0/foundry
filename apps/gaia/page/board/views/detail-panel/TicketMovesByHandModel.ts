/**
 * Every move User made by hand on a ticket, as its form lists them, pure: past a hook, a hook's red accepted, or past an approval, each with
 * who, why and when, and the commit a move past Approve the code handed on. The ticket shows them all; nothing here decides a move.
 */
import type { BoardTicketDocument, BoardTicketMoveByHandDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import { DetailFactsModel, type DetailFormat, type StampModel }    from './DetailFactsModel.ts';
import type { TicketPipelineNames }                                from './TicketHooksModel.ts';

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

/** An approval of the Ticket phase or of the code by its name in the pipeline read, or its own with none read; a hook done by User by its name. */
function approvalNameOf(approvalRowId: string, names: TicketPipelineNames): string {
  switch (approvalRowId) {
    case 'approve-the-spec':
      return names.phases?.ticketPhase.specApproval.name ?? 'Approve the spec';
    case 'approve-the-plan-and-test-criteria':
      return names.phases?.ticketPhase.planApproval.name ?? 'Approve the plan and test criteria';
    case 'approve-the-ticket':
      return names.phases?.ticketPhase.ticketApproval.name ?? 'Approve the ticket';
    case 'approve-the-code':
      return names.phases?.mergePhase.codeApproval.name ?? 'Approve the code';
    default:
      return hookNameOf(approvalRowId, names);
  }
}

function hookNameOf(hookId: string, names: TicketPipelineNames): string {
  return names.hooks.find((hook) => hook.hookId === hookId)?.name ?? hookId;
}

function moveTextOf(move: BoardTicketMoveByHandDocument, names: TicketPipelineNames): string {
  switch (move.move) {
    case 'move-past-hook':
      return `Moved past ${hookNameOf(move.hookId, names)} by ${move.by}`;
    case 'accept-red':
      return `Accepted the red of ${hookNameOf(move.hookId, names)} by ${move.by}`;
    default:
      return `Moved past ${approvalNameOf(move.approval, names)} by ${move.by}`;
  }
}

/** Oldest first, as forge serves them. */
function movesByHandOf(ticket: BoardTicketDocument, names: TicketPipelineNames, format: DetailFormat): MoveByHandLineModel[] {
  return ticket.movesByHand.map((move, index) => ({
    key:          `${move.move}@${move.at}#${String(index)}`,
    text:         moveTextOf(move, names),
    reason:       move.reason,
    at:           DetailFactsModel.stampOf(move.at, format),
    commitDigits: move.move === 'move-past-approval' && move.commit !== null ? move.commit.slice(0, SHOWN_COMMIT_DIGITS) : null,
  }));
}

export const TicketMovesByHandModel = Object.freeze({ approvalNameOf, movesByHandOf });
