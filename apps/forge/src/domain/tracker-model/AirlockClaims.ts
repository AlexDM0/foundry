/**
 * The Airlock of a target on the board: which queued tickets are its candidates, the claim that launches the one
 * merge job holding it, and the `merge-started` and `merge-landed` records. Git stays outside: tips and predictions arrive as values.
 */
import type { JobChanged, Logged }     from './@types/BoardChanges.ts';
import type { Decision }               from './@types/Decision.ts';
import type { Job, LandingKind }       from './@types/Job.ts';
import type { Ticket, TicketPriority } from './@types/Ticket.ts';
import type { TicketLine }             from './@types/Track.ts';
import type { BoardRecords }           from './BoardRecords.ts';
import { BoardRefusal }                from './BoardRefusal.ts';
import type { CodeApprovalMoves }      from './CodeApprovalMoves.ts';
import type { Jobs }                   from './Jobs.ts';
import type { MergeQueueMarks }        from './MergeQueueMarks.ts';
import { TicketDefaultsUtil }          from './utils/TicketDefaultsUtil.ts';

/** Maps a ticket's line to its landing target, so the tracker model needs no branch names. */
export type MergeTargetOf = (line: TicketLine) => string;

/** The tree of a ticket's branch HEAD as git reads it, `null` when it cannot be read; the tracker model reads no git. */
export type BranchTreeOf = (ticketId: string) => string | null;

/** The commit of a ticket's branch as forge's repository has it, `null` when it cannot be read. */
export type BranchCommitOf = (ticketId: string) => string | null;

export interface TicketAwaitingGreen {
  ticketId: string;
  queued:   boolean;
}

/** An Apply's constitution commit: a commit of `forge/constitution.md` on the main line's tip, landed on the main line with no gate. */
export interface ConstitutionCommitSlotClaim {
  setupId:   string;
  target:    string;
  targetTip: string;
}

export interface MergeCandidate {
  ticketId:  string;
  priority:  TicketPriority;
  /**
   * Its readiness to land: the log position of the ticket's last `merge-queued` record. Under Approve the code, the position of its first
   * approval of the code of this pass, or of its move by hand past it, so the order of approving is the order of merging.
   */
  readiness: number;
}

export interface AirlockClaim {
  ticketId:               string;
  target:                 string;
  targetTip:              string;
  branchTip:              string;
  predictedConflictFiles: readonly string[];
}

export interface MergeLanding {
  target: string;
  commit: string;
  kind:   LandingKind;
}

/** The decisions naming a queued ticket that keep it out of its slot until User answers. */
const SLOT_HOLDING_DECISION_KINDS: readonly Decision['kind'][] = ['waiver', 'landing-refused'];

const SLOT_HOLDING_JOB_KINDS: readonly Job['kind'][] = ['merge', 'constitution-commit'];

export const MERGE_PRIORITY_RANK: Readonly<Record<TicketPriority, number>> = { high: 0, normal: 1, low: 2 };

export class AirlockClaims {
  constructor(
    private readonly records: BoardRecords,
    private readonly jobRules: Jobs,
    private readonly mergeQueueMarks: MergeQueueMarks,
    private readonly codeApprovalMoves: CodeApprovalMoves,
  ) {}

  /** The live merge or constitution commit job holding the target's slot, if any. */
  slotHolderOf(target: string): Readonly<Job> | undefined {
    return this.jobRules.jobs().find((job) => SLOT_HOLDING_JOB_KINDS.includes(job.kind) && job.target === target);
  }

  /**
   * A queued ticket is a candidate only while its green is current under the current pipeline. Where Approve the code holds the target, a
   * candidate is one whose code User approved in this pass at its branch's current commit, or moved by hand past it in this pass, whatever
   * its green; its readiness is the place of its first approval or of its move, so a later sign-off keeps it. A ticket whose record is held
   * is no candidate while it is held: it stays queued, so it keeps its place.
   */
  mergeCandidatesOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf, branchCommitOf: BranchCommitOf): MergeCandidate[] {
    const candidates = this.mergeApprovalAppliesTo(target, targetOf)
      ? this.approvedTicketsOf(target, targetOf, branchCommitOf)
      : this.queuedGreenTicketsOf(target, targetOf, branchTreeOf, this.queuedPositionByTicketId());
    return candidates.filter((candidate) => !this.records.ticketIsHeldByItsRecord(candidate.ticketId));
  }

  private approvedTicketsOf(target: string, targetOf: MergeTargetOf, branchCommitOf: BranchCommitOf): MergeCandidate[] {
    return this.queuedTicketsOf(target, targetOf).flatMap((ticket) => {
      const ticketId = ticket.frontmatter.id;
      const priority = TicketDefaultsUtil.ticketPriorityOf(ticket.frontmatter);
      // No code was signed off at a move by hand, so the branch is taken as it is when the claim is made.
      const movedByHand = this.codeApprovalMoves.moveByHandOfThisPassOf(ticketId);
      if (movedByHand !== null) return [{ ticketId, priority, readiness: movedByHand.position }];
      const approvals = this.codeApprovalMoves.approvalsOfThisPassOf(ticketId);
      const newest = approvals.at(-1);
      const first = approvals[0];
      if (newest === undefined || first === undefined || newest.commit !== branchCommitOf(ticketId)) return [];
      return [{ ticketId, priority, readiness: first.position }];
    });
  }

  /** Where Approve the code holds the target: the queued tickets that wait at it, not candidates, in the order they were queued. */
  ticketsAtApproveTheCodeOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf, branchCommitOf: BranchCommitOf): MergeCandidate[] {
    if (!this.mergeApprovalAppliesTo(target, targetOf)) return [];
    const candidateIds = this.mergeCandidatesOf(target, targetOf, branchTreeOf, branchCommitOf).map((candidate) => candidate.ticketId);
    const queuedPositions = this.queuedPositionByTicketId();
    return this.queuedTicketsOf(target, targetOf)
      .filter((ticket) => !candidateIds.includes(ticket.frontmatter.id))
      .map((ticket) => ({
        ticketId:  ticket.frontmatter.id,
        priority:  TicketDefaultsUtil.ticketPriorityOf(ticket.frontmatter),
        readiness: queuedPositions.get(ticket.frontmatter.id) ?? -1,
      }));
  }

  private queuedTicketsOf(target: string, targetOf: MergeTargetOf): Ticket[] {
    return this.queuedOrAwaitingTicketsOf(target, targetOf).filter((ticket) => this.records.linkedTaskRecordOf(ticket)?.mergeQueued === true);
  }

  private queuedGreenTicketsOf(
    target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf, readinessByTicketId: ReadonlyMap<string, number>
  ): MergeCandidate[] {
    return this.queuedOrAwaitingTicketsOf(target, targetOf)
      .filter((ticket) => this.records.linkedTaskRecordOf(ticket)?.mergeQueued === true)
      .filter(({ frontmatter }) => this.ownGreenIsCurrent(frontmatter.id, branchTreeOf))
      .map((ticket) => ({
        ticketId:  ticket.frontmatter.id,
        priority:  TicketDefaultsUtil.ticketPriorityOf(ticket.frontmatter),
        readiness: readinessByTicketId.get(ticket.frontmatter.id) ?? -1,
      }));
  }

  private mergeApprovalAppliesTo(target: string, targetOf: MergeTargetOf): boolean {
    return this.records.mergeApprovalAppliesTo(target, targetOf({ kind: 'main-line' }));
  }

  private queuedPositionByTicketId(): Map<string, number> {
    const positionByTicketId = new Map<string, number>();
    [...this.records.storedLogRecords, ...this.records.loggedRecords].forEach((record, position) => {
      if (record.kind === 'merge-queued') positionByTicketId.set(record.ticketId, position);
    });
    return positionByTicketId;
  }

  /**
   * The tickets that wait for Hephaestus outside the Airlock: a queued one whose green is stale by its own version's gates, and, with no
   * review phase, one in review and not queued, which only a current green queues. A ticket Approve the code holds is never gated again
   * outside the Airlock: it is queued whatever its green, and no red of a person's commit calls an agent back.
   */
  ticketsAwaitingGreenOf(target: string, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf): TicketAwaitingGreen[] {
    const incidents   = this.records.progress.incidents ?? [];
    const decisions   = this.records.progress.decisions ?? [];
    return this.queuedOrAwaitingTicketsOf(target, targetOf)
      .filter(({ frontmatter }) => !incidents.some((incident) => incident.ticketIds.includes(frontmatter.id)))
      .filter(({ frontmatter }) => !decisions.some((decision) => decision.ticketIds.includes(frontmatter.id)))
      .filter((ticket) => !this.mergeQueueMarks.codeApprovalHolds(ticket.frontmatter.id))
      .map((ticket) => ({
        ticketId:    ticket.frontmatter.id,
        queued:      this.records.linkedTaskRecordOf(ticket)?.mergeQueued === true,
        reviewIsSet: this.records.reviewIsSetFor(ticket.frontmatter.id),
      }))
      .filter(({ ticketId, queued, reviewIsSet }) => (queued ? !this.ownGreenIsCurrent(ticketId, branchTreeOf) : !reviewIsSet))
      .map(({ ticketId, queued }) => ({ ticketId, queued }));
  }

  /** The ticket's green is current on its branch tree in the phase it was taken in. */
  private ownGreenIsCurrent(ticketId: string, branchTreeOf: BranchTreeOf): boolean {
    return this.mergeQueueMarks.greenIsCurrent(ticketId, branchTreeOf(ticketId), this.mergeQueueMarks.greenPhaseOf(ticketId));
  }

  /** In review on the target, with no hold, no job, no decision that keeps it out of its slot, and not waiting at a hook point. */
  private queuedOrAwaitingTicketsOf(target: string, targetOf: MergeTargetOf): Ticket[] {
    const decisions = this.records.progress.decisions ?? [];
    return this.records.ticketRecords
      .filter((ticket) => ticket.frontmatter.status === 'in-review' && ticket.frontmatter.hold === undefined && targetOf(this.records.lineOfTicket(ticket)) === target)
      .filter(({ frontmatter }) => frontmatter.hookPoint === undefined)
      .filter(({ frontmatter }) => !decisions.some((decision) => SLOT_HOLDING_DECISION_KINDS.includes(decision.kind) && decision.ticketIds.includes(frontmatter.id)))
      .filter(({ frontmatter }) => !this.jobRules.jobs().some((job) => job.ticketIds.includes(frontmatter.id)));
  }

  /**
   * Refused while the target's slot is held. The job holds the slot from its first phase, `committing`, and its slot's branch tip is the
   * target tip it commits on; it logs no `merge-started`, since it merges nothing.
   */
  claimConstitutionCommitSlot(claim: ConstitutionCommitSlotClaim, at: string): JobChanged {
    this.refuseWhileTheSlotIsHeld(claim.target);
    const attempts = [...this.records.storedLogRecords, ...this.records.loggedRecords]
      .filter((record) => record.kind === 'job-launched' && record.fields.kind === 'constitution-commit').length;
    const launched = this.jobRules.launchJob({
      kind: 'constitution-commit', role: null, ticketIds: [], parentJobId: null, attempt: attempts + 1, target: claim.target,
    }, at);
    this.jobRules.moveJob(launched.job.id, 'merging', at);
    const job = this.jobRules.setJobSlot(launched.job.id, {
      target: claim.target, targetTip: claim.targetTip, branchTip: claim.targetTip, phase: 'committing'
    });
    return { job, logged: launched.logged };
  }

  /**
   * Re-derives the queue inside the hold: refused while the slot is held, onto a track merging to main, for a ticket no longer queued, and
   * `higher-priority-queued` when a strictly higher rank waits, since the prediction ran outside the lock. Under Approve the code, the order
   * of User's approvals alone sets the train, and a branch that moved since its approval is no candidate. Launches the merge job, holding the slot.
   */
  claimAirlock(claim: AirlockClaim, targetOf: MergeTargetOf, branchTreeOf: BranchTreeOf, branchCommitOf: BranchCommitOf, at: string): JobChanged {
    this.refuseWhileTheSlotIsHeld(claim.target);
    this.refuseAClaimOntoAFrozenTrack(claim);
    const candidates = this.mergeCandidatesOf(claim.target, targetOf, branchTreeOf, branchCommitOf);
    const claimed    = candidates.find((candidate) => candidate.ticketId === claim.ticketId);
    if (claimed === undefined) throw new BoardRefusal({ reason: 'merge-candidate-not-queued', ticketId: claim.ticketId, target: claim.target });
    const outranks = (candidate: MergeCandidate): boolean => MERGE_PRIORITY_RANK[candidate.priority] < MERGE_PRIORITY_RANK[claimed.priority];
    const higher   = this.mergeApprovalAppliesTo(claim.target, targetOf) ? [] : candidates.filter(outranks);
    if (higher.length > 0) throw new BoardRefusal({ reason: 'higher-priority-queued', ticketId: claim.ticketId, queuedTicketIds: higher.map((candidate) => candidate.ticketId) });

    const launched = this.jobRules.launchJob({
      kind: 'merge', role: null, ticketIds: [claim.ticketId], parentJobId: null, attempt: this.mergeAttemptsOf(claim.ticketId) + 1, target: claim.target,
    }, at);
    return this.holdSlot(launched, claim, at);
  }

  /** The merge-to-main ticket itself lands on main, never on its frozen track, so only the track's other tickets are held back. */
  private refuseAClaimOntoAFrozenTrack(claim: AirlockClaim): void {
    const line = this.records.lineOfTicket(this.records.requireTicket(claim.ticketId));
    if (line.kind !== 'track' || line.merge === 'merge-to-main') return;
    const mergeTicketId = this.records.openMergeToMainTicketIdOf(line.epicKey);
    if (mergeTicketId !== null) throw new BoardRefusal({ reason: 'track-is-merging-to-main', epicKey: line.epicKey, mergeTicketId });
  }

  private refuseWhileTheSlotIsHeld(target: string): void {
    const holder = this.slotHolderOf(target);
    if (holder !== undefined) throw new BoardRefusal({ reason: 'airlock-held', target, jobId: holder.id });
  }

  private holdSlot(launched: JobChanged, claim: Omit<AirlockClaim, 'ticketId'>, at: string): JobChanged {
    this.jobRules.moveJob(launched.job.id, 'merging', at);
    const job = this.jobRules.setJobSlot(launched.job.id, {
      target: claim.target, targetTip: claim.targetTip, branchTip: claim.branchTip, phase: 'merge-in'
    });
    const started = this.records.logger.log({
      kind:   'merge-started',
      jobId:  job.id,
      fields: {
        target: claim.target, targetTip: claim.targetTip, branchTip: claim.branchTip, predictedConflictFiles: [...claim.predictedConflictFiles]
      },
    }, at);
    return { job, logged: [...launched.logged, started] };
  }

  recordMergeLanded(jobId: string, landing: MergeLanding, at: string): Logged {
    return { logged: [this.records.logger.log({ kind: 'merge-landed', jobId, fields: { target: landing.target, commit: landing.commit, kind: landing.kind } }, at)] };
  }

  /** Every tip Hephaestus landed on the target, from the stored log and this hold's records. */
  recordedLandingsOn(target: string): string[] {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords]
      .flatMap((record) => (record.kind === 'merge-landed' && record.fields.target === target ? [record.fields.commit] : []));
  }

  private mergeAttemptsOf(ticketId: string): number {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords]
      .filter((record) => record.kind === 'job-launched' && record.fields.kind === 'merge' && record.fields.ticketIds.includes(ticketId)).length;
  }
}
