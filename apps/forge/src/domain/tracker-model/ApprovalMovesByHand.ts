/**
 * User's moves by hand past the approval a ticket waits at, each logged with who and why: a hook done by User is moved past as a hook,
 * ticket review readies the ticket, and Approve the code is passed with the branch's commit then. The moves a ticket was moved by hand,
 * at a hook or an approval, are read back from the log for the ticket to show.
 */
import type { Logged }                                  from './@types/BoardChanges.ts';
import type { LogRecord }                               from './@types/LogRecord.ts';
import type { ApprovalSignOffs }                        from './ApprovalSignOffs.ts';
import type { BoardRecords }                            from './BoardRecords.ts';
import { BoardRefusal }                                 from './BoardRefusal.ts';
import type { CodeApprovalHandOver, CodeApprovalMoves } from './CodeApprovalMoves.ts';
import { APPROVE_THE_CODE_STEP_KEY }                    from './CodeApprovals.ts';
import type { HookRuns }                                from './HookRuns.ts';
import type { TicketMoves }                             from './TicketMoves.ts';
import { ArtifactStepUtil }                             from './utils/ArtifactStepUtil.ts';
import type { BodyGapsOf }                              from './utils/TicketDocumentReadinessUtil.ts';

/** Who moves a ticket past an approval by hand: User, the one person of a board. */
const MOVED_BY = 'USER';

/** One move User made by hand on a ticket, as its record names it: what was passed, by whom, why and when. */
export type TicketMoveByHand =
  | { move: 'move-past-hook'; hookId: string; by: string; reason: string; at: string }
  | { move: 'accept-red'; hookId: string; jobId: string; by: string; reason: string; at: string }
  | { move: 'move-past-approval'; approval: string; commit: string | null; by: string; reason: string; at: string };

function moveByHandOf(record: LogRecord): TicketMoveByHand | null {
  switch (record.kind) {
    case 'hook-moved-past':
      return {
        move: 'move-past-hook', hookId: record.fields.hookId, by: record.fields.by, reason: record.fields.reason, at: record.at
      };
    case 'hook-red-accepted':
      return {
        move: 'accept-red', hookId: record.fields.hookId, jobId: record.fields.jobId, by: record.fields.by, reason: record.fields.reason, at: record.at
      };
    case 'approval-moved-past':
      return {
        move: 'move-past-approval', approval: record.fields.approval, commit: record.fields.commit ?? null, by: record.fields.by, reason: record.fields.reason, at: record.at
      };
    default:
      return null;
  }
}

/** The ticket's moves by hand that `logRecords` name, oldest first; a reader that holds no Board reads them from the stored log. */
export function movesByHandIn(logRecords: readonly LogRecord[], ticketId: string): TicketMoveByHand[] {
  return logRecords
    .flatMap((record) => ('ticketId' in record && record.ticketId === ticketId ? [moveByHandOf(record)] : []))
    .flatMap((move) => (move === null ? [] : [move]));
}

export class ApprovalMovesByHand {
  constructor(
    private readonly records: BoardRecords,
    private readonly approvalSignOffs: ApprovalSignOffs,
    private readonly hookRuns: HookRuns,
    private readonly codeApprovalMoves: CodeApprovalMoves,
    private readonly ticketMoves: TicketMoves,
  ) {}

  /**
   * User's move by hand past the approval the ticket waits at, with why. Approve the code takes `codeHandOver`, the branch's commit the
   * caller read; the approval of a spec or a plan is passed only by its sign-off, which the document's next step reads.
   */
  movePastApproval(ticketId: string, reason: string, codeHandOver: CodeApprovalHandOver | null, bodyGapsOf: BodyGapsOf, at: string): Logged {
    const approvalRowId = this.approvalSignOffs.approvalOfTicket(ticketId);
    if (approvalRowId === null) throw new BoardRefusal({ reason: 'no-approval-waits', ticketId });
    if (ArtifactStepUtil.rowIsAHook(approvalRowId)) return this.hookRuns.moveTicketPast(ticketId, approvalRowId, reason, at);
    if (reason.trim() === '') throw new BoardRefusal({ reason: 'approval-move-without-reason', ticketId, approval: approvalRowId });
    switch (approvalRowId) {
      case APPROVE_THE_CODE_STEP_KEY:
        if (codeHandOver === null) throw new BoardRefusal({ reason: 'code-branch-unreadable', ticketId });
        return this.codeApprovalMoves.moveByHand(ticketId, codeHandOver, reason, at);
      case 'approve-the-ticket': {
        const moved = this.records.logger.log({ kind: 'approval-moved-past', ticketId, fields: { approval: approvalRowId, by: MOVED_BY, reason } }, at);
        return { logged: [moved, ...this.ticketMoves.readyTicketsOfUser([ticketId], bodyGapsOf, at).logged] };
      }
      default:
        throw new BoardRefusal({ reason: 'approval-move-not-offered', ticketId, approval: approvalRowId });
    }
  }

  /** Every move User made by hand on the ticket, oldest first: past a hook, a hook's red accepted, past an approval. */
  movesByHandOf(ticketId: string): TicketMoveByHand[] {
    return movesByHandIn([...this.records.storedLogRecords, ...this.records.loggedRecords], ticketId);
  }
}
