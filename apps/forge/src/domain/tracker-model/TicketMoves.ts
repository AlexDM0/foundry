/**
 * A ticket's lifecycle on the Board: its filing, its moves between statuses with the row following along, a further review pass, and
 * its release, each stamping the ticket and logging the move.
 */
import type {
  DraftsSubmitted,
  TicketChanged,
  TicketMoved,
  TicketMoveRequest,
  TicketRelease,
  TicketsReadied,
  TicketsReleased
}                                         from './@types/BoardChanges.ts';
import type { Job }       from './@types/Job.ts';
import type { LogRecord } from './@types/LogRecord.ts';
import type {
  ReadinessGap,
  RowedTicketStatus,
  Ticket,
  TicketFrontmatter,
  TicketStatus
} from './@types/Ticket.ts';
import type { BoardRecords }                            from './BoardRecords.ts';
import { BoardRefusal }                                 from './BoardRefusal.ts';
import type { HookPointArrival, HookPointMoves }        from './HookPointMoves.ts';
import type { ReviewBars, ReviewBarsClosed }            from './ReviewBars.ts';
import type { TicketDependencies }                      from './TicketDependencies.ts';
import type { Tracks }                                  from './Tracks.ts';
import { FIRST_REPEAT_REVIEW_ROUND }                    from './constants/ReviewRounds.ts';
import { TICKET_STATUSES_USER_READIES }                 from './constants/Statuses.ts';
import { type BodyGapsOf, TicketDocumentReadinessUtil } from './utils/TicketDocumentReadinessUtil.ts';
import { TicketMoveUtil }                               from './utils/TicketMoveUtil.ts';

type TicketMoveFields = Pick<TicketMoveRequest, 'branch' | 'commit' | 'reason' | 'byHand'>;

/** The statuses a move into checks the hook point for: each is a later step, which a waiting ticket reaches only by its exit. */
const STATUSES_PAST_A_HOOK_POINT: readonly TicketStatus[] = ['ready-for-review', 'committed', 'in-progress', 'in-review', 'reviewed', 'delivered'];

export class TicketMoves {
  constructor(
    private readonly records: BoardRecords,
    private readonly reviewBars: ReviewBars,
    private readonly dependencies: TicketDependencies,
    private readonly tracks: Tracks,
    private readonly hookPointMoves: HookPointMoves,
  ) {}

  /** Judged against the tickets already on the board, before the new one joins, so a ticket naming its own id names no ticket. */
  fileTicket(ticket: Ticket, at: string): TicketChanged {
    const { frontmatter } = ticket;
    if (this.records.ticketRecordById(frontmatter.id) !== undefined) throw new BoardRefusal({ reason: 'ticket-id-already-filed', ticketId: frontmatter.id });
    this.dependencies.refuseAnUnworkableDependencyList(frontmatter.id, frontmatter.dependsOn ?? []);
    this.records.ticketRecords.push(ticket);
    this.records.queueTicketRecordStart(frontmatter.id);
    this.records.ensureTaskForTicketOnTheChart(ticket, at);
    this.records.markChanged(ticket);
    const jobFiling = frontmatter.filedByJob === undefined ? {} : {
      status:     frontmatter.status,
      priority:   frontmatter.priority ?? '',
      filedByJob: frontmatter.filedByJob,
    };
    return { logged: [this.records.logger.log({ kind: 'ticket-filed', ticketId: frontmatter.id, fields: { title: frontmatter.title, ...jobFiling } }, at)], ticket };
  }

  /**
   * `checksLegality` false is the deliberate override of the legality table. The tokens are judged after the move, which files a
   * low ticket's row when it starts; a refused invocation writes nothing, so the move before the refusal is never seen.
   */
  moveTicket(ticketId: string, requestedStatus: TicketStatus, request: TicketMoveRequest, at: string): TicketMoved {
    const ticket     = this.records.requireTicket(ticketId);
    const { status } = ticket.frontmatter;
    if (STATUSES_PAST_A_HOOK_POINT.includes(requestedStatus)) this.hookPointMoves.refuseAtAHookPoint(ticketId, 'move-status');
    const move       = TicketMoveUtil.moveVerdictOf(ticketId, status, requestedStatus, request.checksLegality);
    if (move.verdict === 'refused') throw new BoardRefusal(move.refusal);
    const { targetStatus } = move;
    if (targetStatus === 'abandoned' && (request.reason === undefined || request.reason.trim() === '')) {
      throw new BoardRefusal({ reason: 'abandon-without-reason', ticketId });
    }
    // A Board invariant rather than a move's legality, so `ticket status` is held to it too.
    this.tracks.refuseATrackMove(ticket, targetStatus, request);

    const moveRecord    = this.applyTicketMove(ticket, targetStatus, request, at);
    const clearedSwitch = this.tracks.clearASwitchOfATicketSettledByHand(ticketId, targetStatus, request, at);
    if (request.tokens !== undefined) {
      if (ticket.frontmatter.task === null) throw new BoardRefusal({ reason: 'tokens-without-a-row', ticketId });
      const row = this.records.taskRecordById(ticket.frontmatter.task);
      if (row !== undefined) row.tokens = request.tokens;
    }
    // A reviewer is at work only while the ticket is in review, so every move out of it ends the bar, as a release does.
    const closed: ReviewBarsClosed = targetStatus === 'in-review' ? { bars: [], logged: [] } : this.reviewBars.closeInProgressReviewBars([ticketId], at);
    return { logged: [moveRecord, ...clearedSwitch, ...closed.logged], ticket, closedReviewBars: closed.bars };
  }

  /** The one move that leaves a ticket in its status: a further review pass is still review, so only `updated` moves and the row counts the round. */
  rereviewTicket(ticketId: string, at: string): TicketChanged {
    const ticket          = this.records.requireTicket(ticketId);
    const { frontmatter } = ticket;
    if (frontmatter.status !== 'in-review') throw new BoardRefusal({ reason: 'rereview-outside-review', ticketId, status: frontmatter.status });
    this.hookPointMoves.refuseAtAHookPoint(ticketId, 'move-status');

    frontmatter.updated = at;
    const task          = this.records.ensureTaskForTicket(ticket, at);
    this.records.transitionTaskInPlace(task, 're-review', at);
    this.records.markChanged(ticket);
    const round         = task.reviewRound ?? FIRST_REPEAT_REVIEW_ROUND;
    return { logged: [this.records.logger.log({ kind: 'ticket-rereviewed', ticketId, fields: { round } }, at)], ticket };
  }

  /**
   * A committed ticket no agent has picked up goes back into `draft`, where its content is edited, and is committed again by the way any
   * draft is. A draft has no row and no kept content, so both go; its priority, epics, track proposal, dependencies and hold stay.
   */
  unreadyTicket(ticketId: string, unsettledJobs: readonly Readonly<Job>[], at: string): TicketChanged {
    const ticket          = this.records.requireTicket(ticketId);
    const { frontmatter } = ticket;
    if (frontmatter.status !== 'committed') throw new BoardRefusal({ reason: 'unready-of-a-ticket-not-committed', ticketId, status: frontmatter.status });
    const jobOfTheTicket = unsettledJobs.find((job) => job.ticketIds.includes(ticketId));
    if (jobOfTheTicket !== undefined) throw new BoardRefusal({ reason: 'unready-of-a-ticket-with-a-job', ticketId, jobId: jobOfTheTicket.id });

    frontmatter.status  = 'draft';
    frontmatter.updated = at;
    const row = frontmatter.task === null ? undefined : this.records.taskRecordById(frontmatter.task);
    if (row !== undefined) this.records.removeTaskRecord(row);
    frontmatter.task = null;
    this.records.markChanged(ticket);
    return { logged: [this.records.logger.log({ kind: 'ticket-unreadied', ticketId, fields: {} }, at)], ticket };
  }

  /**
   * Every named draft moves to `committed`, or none; only a track-merge ticket gets there another way (`Tracks`). Refused in this order,
   * all named at once: not a draft, then gaps. Only User's own `ticket ready` readies from `ready-for-review`.
   */
  readyDraftTickets(
    ticketIds: readonly string[],
    readinessGapsOf: (body: string) => readonly ReadinessGap[],
    at: string,
    readiableStatuses: readonly TicketStatus[] = ['draft'],
  ): TicketsReadied {
    const readiedTickets = [...new Set(ticketIds)].map((ticketId) => this.records.requireTicket(ticketId));
    for (const ticket of readiedTickets) this.hookPointMoves.refuseAtAHookPoint(ticket.frontmatter.id, 'move-status');
    const notADraft      = readiedTickets.find((ticket) => !readiableStatuses.includes(ticket.frontmatter.status));
    if (notADraft !== undefined) {
      throw new BoardRefusal({ reason: 'ready-of-a-ticket-not-in-draft', ticketId: notADraft.frontmatter.id, status: notADraft.frontmatter.status });
    }
    const incompleteTickets = readiedTickets.flatMap((ticket) => {
      const gaps = this.readinessGapsOfTicket(ticket, readinessGapsOf);
      return gaps.length === 0 ? [] : [{ ticketId: ticket.frontmatter.id, gaps }];
    });
    if (incompleteTickets.length > 0) throw new BoardRefusal({ reason: 'incomplete-tickets', incompleteTickets });

    const logged = readiedTickets.flatMap((ticket) => {
      const realised = this.tracks.realiseProposal(ticket, at);
      const { frontmatter } = ticket;
      frontmatter.status      = 'committed';
      frontmatter.updated     = at;
      this.records.ensureTaskForTicket(ticket, at);
      this.records.markChanged(ticket);
      const committed = this.records.logger.log({ kind: 'ticket-committed', ticketId: frontmatter.id, fields: {} }, at);
      const entered   = this.hookPointMoves.enterHookPoint(frontmatter.id, { hookPoint: 'after-the-ticket', entry: 'committed', handedOver: null }, at).logged;
      return [...realised, committed, ...entered];
    });
    return { logged, tickets: readiedTickets };
  }

  /**
   * User's own `ticket ready`, judged whole as `readyDraftTickets` judges it: a draft of the single ticket route enters the hook point after
   * its ticket step, its commit the exit; any other ticket is committed at once.
   */
  readyTicketsOfUser(ticketIds: readonly string[], readinessGapsOf: BodyGapsOf, at: string): TicketsReadied {
    const readiedTickets = [...new Set(ticketIds)].map((ticketId) => this.records.requireTicket(ticketId));
    for (const ticket of readiedTickets) this.hookPointMoves.refuseAtAHookPoint(ticket.frontmatter.id, 'move-status');
    const notReadiable = readiedTickets.find((ticket) => !this.userReadyIsOpenTo(ticket));
    if (notReadiable !== undefined) {
      throw new BoardRefusal({ reason: 'ready-of-a-ticket-not-in-draft', ticketId: notReadiable.frontmatter.id, status: notReadiable.frontmatter.status });
    }
    const incompleteTickets = readiedTickets.flatMap((ticket) => {
      const gaps = this.readinessGapsOfTicket(ticket, readinessGapsOf);
      return gaps.length === 0 ? [] : [{ ticketId: ticket.frontmatter.id, gaps }];
    });
    if (incompleteTickets.length > 0) throw new BoardRefusal({ reason: 'incomplete-tickets', incompleteTickets });
    const logged = readiedTickets.flatMap((ticket) => {
      const ticketId = ticket.frontmatter.id;
      if (!this.entersTheTicketStepHookPoint(ticket)) return this.readyDraftTickets([ticketId], readinessGapsOf, at, TICKET_STATUSES_USER_READIES).logged;
      return this.hookPointMoves.enterHookPoint(ticketId, {
        hookPoint: 'after-the-spec-or-ticket-step', entry: 'readied-by-user', handedOver: null, bodyGapsOf: readinessGapsOf
      }, at).logged;
    });
    return { logged, tickets: readiedTickets };
  }

  /** A draft of the single ticket route ends its ticket step at its filing's close; on the other route its documents enter those hook points. */
  entersTheTicketStepHookPoint(ticket: Readonly<Ticket>): boolean {
    return ticket.frontmatter.status === 'draft' && this.records.ticketPhaseOf(ticket.frontmatter.id).route === 'single-ticket';
  }

  /**
   * The filer's close of its drafts: a complete draft moves to `committed` with its row when its version's ticket review is off, or to
   * `ready-for-review` with no row when it is on. An incomplete draft stays a draft and is returned with its gaps. A ticket not in `draft` is
   * refused.
   */
  submitDraftTickets(
    ticketIds: readonly string[],
    readinessGapsOf: (body: string) => readonly ReadinessGap[],
    at: string,
  ): DraftsSubmitted {
    const namedTickets = [...new Set(ticketIds)].map((ticketId) => this.records.requireTicket(ticketId));
    for (const ticket of namedTickets) this.hookPointMoves.refuseAtAHookPoint(ticket.frontmatter.id, 'move-status');
    const notADraft    = namedTickets.find((ticket) => ticket.frontmatter.status !== 'draft');
    if (notADraft !== undefined) {
      throw new BoardRefusal({ reason: 'ready-of-a-ticket-not-in-draft', ticketId: notADraft.frontmatter.id, status: notADraft.frontmatter.status });
    }
    const incompleteTickets = namedTickets.flatMap((ticket) => {
      const gaps = this.readinessGapsOfTicket(ticket, readinessGapsOf);
      return gaps.length === 0 ? [] : [{ ticketId: ticket.frontmatter.id, gaps }];
    });
    const completeTickets = namedTickets.filter((ticket) => !incompleteTickets.some((incomplete) => incomplete.ticketId === ticket.frontmatter.id));
    const reviewedTickets = completeTickets.filter((ticket) => this.records.ticketReviewIsOn(ticket.frontmatter.id));
    const committedTickets = completeTickets.filter((ticket) => !reviewedTickets.includes(ticket));
    // The commits go first, as they always have: the log keeps one order for a close however many tickets it names.
    const logged = [...committedTickets, ...reviewedTickets].flatMap((ticket) => this.submitCompleteDraft(ticket, readinessGapsOf, at));
    return { logged, tickets: [...committedTickets, ...reviewedTickets], incompleteTickets };
  }

  /** A complete draft enters the hook point after its ticket step, whose exit commits it or puts it before User's review. */
  private submitCompleteDraft(ticket: Ticket, readinessGapsOf: BodyGapsOf, at: string): readonly LogRecord[] {
    const ticketId = ticket.frontmatter.id;
    if (this.entersTheTicketStepHookPoint(ticket)) {
      return this.hookPointMoves.enterHookPoint(ticketId, {
        hookPoint: 'after-the-spec-or-ticket-step', entry: 'submitted', handedOver: null, bodyGapsOf: readinessGapsOf
      }, at).logged;
    }
    return this.records.ticketReviewIsOn(ticketId) ? [this.putBeforeReview(ticket, at)] : this.readyDraftTickets([ticketId], readinessGapsOf, at).logged;
  }

  /**
   * Whether User's own `ticket ready` takes the ticket in its status. The body's readiness is judged only when it is readied, since the
   * model reads no markdown.
   */
  userReadyIsOpenTo(ticket: Readonly<Ticket>): boolean {
    return TICKET_STATUSES_USER_READIES.includes(ticket.frontmatter.status);
  }

  /** A ticket with opened documents is judged by them, its spec read for the Acceptance; any other by its text. */
  readinessGapsOfTicket(ticket: Readonly<Ticket>, readinessGapsOf: (body: string) => readonly ReadinessGap[]): ReadinessGap[] {
    const ticketId  = ticket.frontmatter.id;
    const documents = this.records.ticketDocumentsAreUnreadable(ticketId) ? 'unreadable' : this.records.editedDocumentsOf(ticketId);
    return TicketDocumentReadinessUtil.readinessGapsOf(this.records.ticketTextOf(ticketId), documents, readinessGapsOf);
  }

  /**
   * Moves a ticket not yet started to `ready-for-review`, past the move rules, which keep that status for the filer's close. Its content is
   * editable again there.
   */
  putBeforeReview(ticket: Ticket, at: string): LogRecord {
    const { frontmatter } = ticket;
    this.hookPointMoves.refuseAtAHookPoint(frontmatter.id, 'move-status');
    frontmatter.status    = 'ready-for-review';
    frontmatter.updated   = at;
    this.records.markChanged(ticket);
    return this.records.logger.log({ kind: 'ticket-submitted-for-review', ticketId: frontmatter.id, fields: {} }, at);
  }

  /**
   * Each ticket is reviewed and then delivered, in the order given, and every in-progress review bar of them is closed after the moves.
   * A ticket already reviewed, landed on a track that merges to main now, skips the first move, so it is approved once.
   */
  releaseTickets(ticketIds: readonly string[], release: TicketRelease, at: string): TicketsReleased {
    const releasedTicketIds = [...new Set(ticketIds)];
    const releasedTickets   = releasedTicketIds.map((ticketId) => this.records.requireTicket(ticketId));
    const unreleasable      = releasedTickets.find((ticket) => !ticketIsReleasable(ticket));
    if (unreleasable !== undefined) {
      throw new Error(`Ticket #${unreleasable.frontmatter.id} is ${unreleasable.frontmatter.status}; a caller refuses such a release before asking for it.`);
    }
    for (const ticket of releasedTickets) this.hookPointMoves.refuseAtAHookPoint(ticket.frontmatter.id, 'move-status');

    const logged: LogRecord[] = [];
    for (const ticket of releasedTickets) {
      if (ticket.frontmatter.status !== 'reviewed') logged.push(this.applyTicketMove(ticket, 'reviewed', {}, at));
      logged.push(this.applyTicketMove(ticket, 'delivered', release, at));
    }
    // The reviewer releases as the last step of its pass, so its bar is closed here rather than left in progress until the verdict is read.
    const closed = this.reviewBars.closeInProgressReviewBars(releasedTickets.map((ticket) => ticket.frontmatter.id), at);
    const handedOver = { commit: release.commit, tree: null, target: release.branch };
    const arrival: HookPointArrival = { hookPoint: 'after-the-merge', entry: 'released', handedOver };
    const entered = releasedTickets.flatMap((ticket) => this.hookPointMoves.enterHookPoint(ticket.frontmatter.id, arrival, at).logged);
    return { logged: [...logged, ...closed.logged, ...entered], tickets: releasedTickets, closedReviewBars: closed.bars };
  }

  /** The move itself, unchecked: the status, its stamps and the fields given, and the row taking the same status. A reopen keeps the content then. */
  applyTicketMove(ticket: Ticket, targetStatus: RowedTicketStatus, fields: TicketMoveFields, at: string): LogRecord {
    const { frontmatter } = ticket;
    frontmatter.status      = targetStatus;
    frontmatter.updated     = at;
    const stamps            = TicketMoveUtil.stampsAfterMoveOf(frontmatter, targetStatus, at);
    frontmatter.started     = stamps.started;
    frontmatter.finished    = stamps.finished;
    frontmatter.delivered   = stamps.delivered;
    frontmatter.abandonedAt = stamps.abandonedAt;
    if (stamps.clearsReason) delete frontmatter.reason;
    if (fields.branch !== undefined) frontmatter.branch = fields.branch;
    if (fields.commit !== undefined) frontmatter.commit = fields.commit;
    if (fields.reason !== undefined) frontmatter.reason = fields.reason;

    const task = this.records.ensureTaskForTicketOnTheChart(ticket, at);
    if (task !== null) this.records.transitionTaskInPlace(task, targetStatus, at);
    this.records.markChanged(ticket);
    return this.logTicketMove(frontmatter, targetStatus, fields.byHand === true, at);
  }

  /** `committed` is logged as a reopen: a ticket first reaches `committed` by `readyDraftTickets`, which logs `ticket-committed`. */
  private logTicketMove(frontmatter: Readonly<TicketFrontmatter>, targetStatus: RowedTicketStatus, byHand: boolean, at: string): LogRecord {
    const ticketId = frontmatter.id;
    const { logger } = this.records;
    switch (targetStatus) {
      case 'committed':
        return logger.log({ kind: 'ticket-reopened', ticketId, fields: {} }, at);
      case 'in-progress':
        return logger.log({ kind: 'ticket-started', ticketId, fields: {} }, at);
      case 'in-review':
        return logger.log({ kind: 'ticket-finished', ticketId, fields: {} }, at);
      case 'reviewed':
        return logger.log({ kind: 'ticket-approved', ticketId, fields: {} }, at);
      case 'delivered':
        return logger.log({ kind: 'ticket-delivered', ticketId, fields: byHand ? { byHand } : {} }, at);
      case 'abandoned':
        return logger.log({ kind: 'ticket-abandoned', ticketId, fields: { reason: frontmatter.reason ?? '' } }, at);
    }
  }
}

/** A release reviews the ticket on its way to delivering it, so it takes the tickets a move to `reviewed` is legal from, and reviewed ones. */
function ticketIsReleasable(ticket: Readonly<Ticket>): boolean {
  const { status } = ticket.frontmatter;
  return status === 'reviewed' || TicketMoveUtil.ticketMoveIsLegal(status, 'reviewed');
}
