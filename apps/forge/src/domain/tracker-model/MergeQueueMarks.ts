/**
 * The merge-queue mark on a ticket's row: set once its review passed on a tree Hephaestus gated green under its own version's gates, or,
 * under Approve the code, whatever its green, while it waits in review to land. Leaving in-review clears it.
 */
import type { Logged }         from './@types/BoardChanges.ts';
import type { GatePhase }      from './@types/GatePhase.ts';
import type { LogRecord }      from './@types/LogRecord.ts';
import type { Task }           from './@types/Task.ts';
import type { BoardRecords }   from './BoardRecords.ts';
import { BoardRefusal }        from './BoardRefusal.ts';
import { CodeApprovals }       from './CodeApprovals.ts';
import type { HookPointMoves } from './HookPointMoves.ts';
import { AppliedPipelineUtil } from './utils/AppliedPipelineUtil.ts';

export class MergeQueueMarks {
  constructor(private readonly records: BoardRecords, private readonly hookPointMoves: HookPointMoves) {}

  /** Queuing is refused outside in-review; clearing never is, so a refused landing can always take the mark back. */
  setTicketMergeQueued(ticketId: string, queued: boolean, at: string): Readonly<Task> | null {
    const ticket     = this.records.requireTicket(ticketId);
    const { status } = ticket.frontmatter;
    if (!queued) {
      const row = this.records.linkedTaskRecordOf(ticket) ?? null;
      if (row !== null) delete row.mergeQueued;
      return row;
    }
    if (status !== 'in-review') throw new BoardRefusal({ reason: 'merge-queue-of-a-ticket-not-in-review', ticketId, status });
    const row       = this.records.ensureTaskForTicket(ticket, at);
    row.mergeQueued = true;
    return row;
  }

  /**
   * A passing review's queuing: the mark, and the `merge-queued` record whose place in the log is the ticket's readiness to land. Refused
   * unless the ticket's green is current in its own phase on `headTree`, the tree of its branch HEAD as git read it; under Approve the code no
   * green is asked, since the merge's gates check it at the Airlock.
   */
  queueTicketForMerge(ticketId: string, target: string, headTree: string | null, at: string): Logged {
    this.hookPointMoves.refuseAtAHookPoint(ticketId, 'queue-for-merge');
    const greenIsAsked = !this.codeApprovalHolds(ticketId);
    if (greenIsAsked && !this.greenIsCurrent(ticketId, headTree, this.greenPhaseOf(ticketId))) {
      throw new BoardRefusal({ reason: 'merge-queue-without-a-current-green', ticketId, headTree });
    }
    this.setTicketMergeQueued(ticketId, true, at);
    return { logged: [this.records.logger.log({ kind: 'merge-queued', ticketId, fields: { target } }, at)] };
  }

  /**
   * The queue's exit: the queue while the green is current on `headTree`; `null` where it is not, and the ticket waits unqueued for its next
   * gate run. A ticket Approve the code holds is queued whatever its green.
   */
  queueWhileGreen(ticketId: string, target: string, headTree: string | null, at: string): readonly LogRecord[] | null {
    if (!this.codeApprovalHolds(ticketId) && !this.greenIsCurrent(ticketId, headTree, this.greenPhaseOf(ticketId))) return null;
    return this.queueTicketForMerge(ticketId, target, headTree, at).logged;
  }

  /** Approve the code holds the ticket's landing: merge approval is on and the ticket lands on the main line. */
  codeApprovalHolds(ticketId: string): boolean {
    const ticket = this.records.ticketRecordById(ticketId);
    return ticket !== undefined && CodeApprovals.approvalAppliesToLine(this.records.mergeApprovalIsOn(), this.records.lineOfTicket(ticket));
  }

  ticketIsMergeQueued(ticketId: string): boolean {
    const ticket = this.records.ticketRecordById(ticketId);
    return ticket !== undefined && this.records.linkedTaskRecordOf(ticket)?.mergeQueued === true;
  }

  /**
   * Whether Hephaestus gated exactly `headTree` under the gates `phase` runs in the version the ticket was filed under: `greenTree` and
   * `pipelineHash` match, so a later version's gates leave it current. A row without `greenPhase`, or a `null` phase, is never current.
   */
  greenIsCurrent(ticketId: string, headTree: string | null, phase: GatePhase | null): boolean {
    const row          = this.rowOf(ticketId);
    const pipeline     = this.records.ticketRecordById(ticketId) === undefined ? null : this.records.pipelineOfTicket(ticketId);
    return headTree !== null && phase !== null && pipeline !== null && row?.greenPhase !== undefined && row.greenTree === headTree
      && row.pipelineHash === AppliedPipelineUtil.phaseHashOf(pipeline, phase);
  }

  /** The phase whose gates the row's `pipelineHash` hashes; `null` before its first gate run, and on a row stored without one. */
  greenPhaseOf(ticketId: string): GatePhase | null {
    return this.rowOf(ticketId)?.greenPhase ?? null;
  }

  private rowOf(ticketId: string): Readonly<Task> | undefined {
    const ticket = this.records.ticketRecordById(ticketId);
    return ticket === undefined ? undefined : this.records.linkedTaskRecordOf(ticket);
  }
}
