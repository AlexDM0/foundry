/**
 * The merge-queue mark on a ticket's row: set once its review passed on a tree Hephaestus gated green under the current pipeline, while it
 * waits in review to land. Leaving in-review clears it.
 */
import type { Logged }         from './@types/BoardChanges.ts';
import type { GatePhase }      from './@types/GatePhase.ts';
import type { LogRecord }      from './@types/LogRecord.ts';
import type { Task }           from './@types/Task.ts';
import type { BoardRecords }   from './BoardRecords.ts';
import { BoardRefusal }        from './BoardRefusal.ts';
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
      if (row !== null) {
        delete row.mergeQueued;
        delete row.mergeAccepted;
      }
      return row;
    }
    if (status !== 'in-review') throw new BoardRefusal({ reason: 'merge-queue-of-a-ticket-not-in-review', ticketId, status });
    const row       = this.records.ensureTaskForTicket(ticket, at);
    row.mergeQueued = true;
    return row;
  }

  /**
   * A passing review's queuing: the mark, and the `merge-queued` record whose place in the log is the ticket's readiness to land. Refused
   * unless the ticket's green is current in its own phase on `headTree`, the tree of its branch HEAD as git read it.
   */
  queueTicketForMerge(ticketId: string, target: string, headTree: string | null, at: string): Logged {
    this.hookPointMoves.refuseAtAHookPoint(ticketId, 'queue-for-merge');
    if (!this.greenIsCurrent(ticketId, headTree, this.greenPhaseOf(ticketId))) throw new BoardRefusal({ reason: 'merge-queue-without-a-current-green', ticketId, headTree });
    this.setTicketMergeQueued(ticketId, true, at);
    return { logged: [this.records.logger.log({ kind: 'merge-queued', ticketId, fields: { target } }, at)] };
  }

  /** The queue's exit: the queue while the green is current on `headTree`; `null` where it is not, and the ticket waits unqueued for its next gate run. */
  queueWhileGreen(ticketId: string, target: string, headTree: string | null, at: string): readonly LogRecord[] | null {
    if (!this.greenIsCurrent(ticketId, headTree, this.greenPhaseOf(ticketId))) return null;
    return this.queueTicketForMerge(ticketId, target, headTree, at).logged;
  }

  /**
   * User's accept of a ticket waiting for merge: refused unless merge approval is on and the ticket is queued; the caller judged the
   * merge prediction. Clearing never is refused.
   */
  setTicketMergeAccepted(ticketId: string, accepted: boolean, at: string): Logged & { changed?: false } {
    const ticket = this.records.requireTicket(ticketId);
    const row    = this.records.linkedTaskRecordOf(ticket);
    if (!accepted) {
      if (row?.mergeAccepted !== true) return { logged: [], changed: false };
      delete row.mergeAccepted;
      return { logged: [this.records.logger.log({ kind: 'merge-acceptance-set', ticketId, fields: { state: 'cleared' } }, at)] };
    }
    if (!this.records.mergeApprovalIsOn()) throw new BoardRefusal({ reason: 'merge-approval-off', ticketId });
    if (row?.mergeQueued !== true) throw new BoardRefusal({ reason: 'merge-accept-of-a-ticket-not-waiting', ticketId, status: ticket.frontmatter.status });
    if (row.mergeAccepted === true) return { logged: [], changed: false };
    row.mergeAccepted = true;
    const acceptance = this.records.logger.log({ kind: 'merge-acceptance-set', ticketId, fields: { state: 'accepted' } }, at);
    const handedOver = { commit: null, tree: row.greenTree ?? null, target: this.queuedTargetOf(ticketId) };
    const entered = this.hookPointMoves.enterHookPoint(ticketId, { hookPoint: 'after-approve-the-code', entry: 'accepted', handedOver }, at).logged;
    return { logged: [acceptance, ...entered] };
  }

  /** `merge update` ran: a merged target leaves the queue mark for Hephaestus's gate run, a conflicted one takes the ticket out of the queue. */
  recordMergeUpdated(ticketId: string, target: string, outcome: 'merged' | 'conflicted', at: string): Logged {
    if (outcome === 'conflicted') this.setTicketMergeQueued(ticketId, false, at);
    return { logged: [this.records.logger.log({ kind: 'merge-updated', ticketId, fields: { target, outcome } }, at)] };
  }

  ticketIsMergeAccepted(ticketId: string): boolean {
    const ticket = this.records.ticketRecordById(ticketId);
    return ticket !== undefined && this.records.linkedTaskRecordOf(ticket)?.mergeAccepted === true;
  }

  ticketIsMergeQueued(ticketId: string): boolean {
    const ticket = this.records.ticketRecordById(ticketId);
    return ticket !== undefined && this.records.linkedTaskRecordOf(ticket)?.mergeQueued === true;
  }

  /**
   * Whether Hephaestus gated exactly `headTree` under the gates `phase` runs now: `greenTree` and `pipelineHash` match. A row without
   * `greenPhase`, or a `null` phase, is never current.
   */
  greenIsCurrent(ticketId: string, headTree: string | null, phase: GatePhase | null): boolean {
    const row          = this.rowOf(ticketId);
    const applied      = this.records.appliedPipeline();
    return headTree !== null && phase !== null && applied !== null && row?.greenPhase !== undefined && row.greenTree === headTree
      && row.pipelineHash === AppliedPipelineUtil.phaseHashOf(applied, phase);
  }

  /** The phase whose gates the row's `pipelineHash` hashes; `null` before its first gate run, and on a row stored without one. */
  greenPhaseOf(ticketId: string): GatePhase | null {
    return this.rowOf(ticketId)?.greenPhase ?? null;
  }

  /** `merge accept` and `merge update` are User's merge approval moves, refused while merge approval is off. */
  refuseAMergeMoveWithApprovalOff(ticketId: string): void {
    if (!this.records.mergeApprovalIsOn()) throw new BoardRefusal({ reason: 'merge-approval-off', ticketId });
  }

  /** The target the ticket's newest queue named, which the accept hands over with the green tree it accepted. */
  private queuedTargetOf(ticketId: string): string {
    const queued = [...this.records.storedLogRecords, ...this.records.loggedRecords]
      .findLast((record) => record.kind === 'merge-queued' && record.ticketId === ticketId);
    return queued?.kind === 'merge-queued' ? queued.fields.target : '';
  }

  private rowOf(ticketId: string): Readonly<Task> | undefined {
    const ticket = this.records.ticketRecordById(ticketId);
    return ticket === undefined ? undefined : this.records.linkedTaskRecordOf(ticket);
  }
}
