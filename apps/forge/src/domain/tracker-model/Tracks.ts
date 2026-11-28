/**
 * Tracks on the Board: an epic's track mark and its kind switch, which line a ticket is on and the moves that change it, a proposal's
 * realisation, the freeze while a track merges to main, the track-merge tickets, and the landing and delivery of a track's tickets.
 */
import type {
  EpicChanged,
  Logged,
  TicketChanged,
  TicketMoved,
  TicketMoveRequest,
  TicketRelease,
  TicketsReleased
}                                    from './@types/BoardChanges.ts';
import type { Epic, EpicAddition }   from './@types/Epic.ts';
import type { GatePhase }            from './@types/GatePhase.ts';
import type { Job }                  from './@types/Job.ts';
import type { LogRecord }            from './@types/LogRecord.ts';
import type { Pipeline }             from './@types/Pipeline.ts';
import type { Ticket, TicketStatus } from './@types/Ticket.ts';
import type {
  DependencyNotBroughtIn,
  TicketGateSet,
  TicketLine,
  TicketLineChoice,
  TrackCommandKind,
  TrackFacts,
  TrackKind,
  TrackKindPendingCause,
  TrackMergeKind,
  TrackProposal
}                                         from './@types/Track.ts';
import type { BoardRecords }                                                                             from './BoardRecords.ts';
import { BoardRefusal }                                                                                  from './BoardRefusal.ts';
import type { BoardRefusalDetail }                                                                       from './BoardRefusal.ts';
import { SETTLED_TICKET_STATUSES, TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP, TICKET_STATUSES_USER_READIES } from './constants/Statuses.ts';
import { TICKET_STATUSES_A_TRACK_MARK_SWEEPS_ALONG, TICKET_STATUSES_SETTLED_ON_A_TRACK }                 from './constants/TrackFields.ts';
import { EpicUtil }                                                                                      from './utils/EpicUtil.ts';
import { PipelineUtil }                                                                                  from './utils/PipelineUtil.ts';
import { TicketBodyHashUtil }                                                                            from './utils/TicketBodyHashUtil.ts';
import { TicketLineUtil }                                                                                from './utils/TicketLineUtil.ts';

/** The moves of other rule modules the track rules make, handed in as closures since those modules are built on this one. */
export interface TrackMoveHands {
  addEpic(addition: EpicAddition, at: string): EpicChanged;
  fileTicket(ticket: Ticket, at: string): TicketChanged;
  moveTicket(ticketId: string, targetStatus: TicketStatus, request: TicketMoveRequest, at: string): TicketMoved;
  releaseTickets(ticketIds: readonly string[], release: TicketRelease, at: string): TicketsReleased;
}

const GATE_PHASES_OF_A_GREEN: readonly GatePhase[] = ['build', 'review', 'merge'];

export class Tracks {
  constructor(private readonly records: BoardRecords, private readonly hands: TrackMoveHands) {}

  ticketLineOf(ticketId: string): TicketLine {
    return this.records.lineOfTicket(this.records.requireTicket(ticketId));
  }

  trackOfTicket(ticketId: string): string | null {
    const line = this.ticketLineOf(ticketId);
    return line.kind === 'track' ? line.epicKey : null;
  }

  /** A merge-to-main ticket runs the board's gates: what reaches main is judged by main's gates. */
  protoTrackKeyOf(ticketId: string): string | null {
    const line = this.ticketLineOf(ticketId);
    if (line.kind !== 'track' || line.merge === 'merge-to-main') return null;
    return this.records.epicRecordByKey(line.epicKey)?.frontmatter.track?.kind === 'proto' ? line.epicKey : null;
  }

  trackEpics(): readonly Readonly<Epic>[] {
    return this.records.epicRecords.filter((epic) => epic.frontmatter.track !== undefined);
  }

  trackIsFrozen(epicKey: string): boolean {
    return this.records.openMergeToMainTicketIdOf(epicKey) !== null;
  }

  lineGatePipelineOf(ticketId: string): Readonly<Pipeline> | null {
    const { pipeline } = this.records;
    return pipeline === null ? null : PipelineUtil.trackPipelineOf(pipeline, this.protoTrackKeyOf(ticketId));
  }

  trackFactsOf(epicKey: string): TrackFacts | null {
    const mark = this.records.epicRecordByKey(epicKey)?.frontmatter.track;
    if (mark === undefined) return null;
    const tickets      = this.ticketsOnTrack(epicKey);
    const mainLastIn   = this.mainLastInOf(epicKey);
    const openOfMerge  = (merge: TrackMergeKind, openStatuses: (status: TicketStatus) => boolean): string | null => (
      tickets.find(({ frontmatter }) => frontmatter.trackMerge === merge && openStatuses(frontmatter.status))?.frontmatter.id ?? null
    );
    return {
      epicKey,
      kind:                     mark.kind,
      pendingKindSwitch:        mark.pendingKindSwitch ?? null,
      state:                    this.trackIsFrozen(epicKey) ? 'merging-to-main' : 'open',
      ticketIds:                tickets.map((ticket) => ticket.frontmatter.id),
      unsettledTicketIds:       this.unsettledTicketIdsOf(tickets),
      mergeTicketId:            openOfMerge('merge-to-main', (status) => !SETTLED_TICKET_STATUSES.includes(status)),
      bringMainInTicketId:      openOfMerge('bring-main-in', (status) => !TICKET_STATUSES_SETTLED_ON_A_TRACK.includes(status)),
      mainLastInAt:             mainLastIn.at,
      ticketGateSets:           tickets.map((ticket) => ({ ticketId: ticket.frontmatter.id, gateSet: this.ticketGateSetOf(ticket) })),
      dependenciesNotBroughtIn: this.dependenciesNotBroughtInOf(epicKey, tickets, mainLastIn.position),
    };
  }

  /**
   * Epics a merge to main made plain whose former tickets no live job works any more: only then may the branch go. A job of any ticket
   * naming the epic holds the cleanup back, the stricter reading, since the Board knows no branch names.
   */
  mergedTrackKeysAwaitingCleanup(jobs: readonly Readonly<Job>[]): string[] {
    return this.records.epicRecords
      .filter((epic) => epic.frontmatter.mergedToMainAt !== undefined && epic.frontmatter.track === undefined)
      .map((epic) => epic.frontmatter.key)
      .filter((epicKey) => !jobs.some((job) => job.ticketIds.some((ticketId) => (this.records.ticketRecordById(ticketId)?.frontmatter.epics ?? []).includes(epicKey))));
  }

  /** The refusal the command would meet now; `track-kind-set` is judged as a switch to the other kind, applied now. */
  trackCommandRefusalOf(epicKey: string, kind: TrackCommandKind, jobs: readonly Readonly<Job>[]): BoardRefusalDetail | null {
    switch (kind) {
      case 'track-merge-to-main':
        return this.mergeToMainRefusalOf(epicKey);
      case 'track-bring-main-in':
        return this.bringMainInRefusalOf(epicKey);
      case 'track-kind-set': {
        const currentKind = this.records.epicRecordByKey(epicKey)?.frontmatter.track?.kind;
        return this.kindSwitchRefusalOf(epicKey, currentKind === 'proto' ? 'normal' : 'proto', null, jobs);
      }
      case 'track-kind-switch-cancel':
        return this.cancelSwitchRefusalOf(epicKey);
    }
  }

  /** What a filing must hold: one track epic at most, none frozen, and a proposal of a new, well-formed key beside no track epic. */
  refuseAFiling(ticket: Readonly<Ticket>, requestedTrack: string | undefined): void {
    const { id: ticketId, trackProposal } = ticket.frontmatter;
    if (requestedTrack !== undefined) this.refuseALineOntoTrack(requestedTrack);
    const trackEpicKeys = this.trackEpicKeysAmong([...(requestedTrack === undefined ? [] : [requestedTrack]), ...(ticket.frontmatter.epics ?? [])]);
    if (trackEpicKeys.length > 1) throw new BoardRefusal({ reason: 'ticket-on-two-tracks', ticketId, epicKeys: trackEpicKeys });
    for (const epicKey of trackEpicKeys) this.refuseAFrozenTrack(epicKey);
    if (trackProposal === undefined) return;
    this.refuseAProposal(ticketId, trackProposal);
    if (trackEpicKeys.length > 0) throw new BoardRefusal({ reason: 'ticket-on-two-tracks', ticketId, epicKeys: [...trackEpicKeys, trackProposal.epicKey] });
  }

  /** Puts the requested track first in a ticket about to be filed. */
  placeOnRequestedTrack(ticket: Ticket, requestedTrack: string | undefined): void {
    if (requestedTrack === undefined) return;
    ticket.frontmatter.epics = [requestedTrack, ...(ticket.frontmatter.epics ?? []).filter((epicKey) => epicKey !== requestedTrack)];
  }

  /**
   * A new epic list keeps a ticket on one track at most; a track epic is added or removed only while no build was ever launched for the
   * ticket, never onto a frozen track and never on a track-merge ticket.
   */
  refuseAnEpicListChange(ticket: Readonly<Ticket>, epicKeys: readonly string[]): void {
    const { id: ticketId, trackProposal } = ticket.frontmatter;
    const before = this.trackEpicKeysAmong(ticket.frontmatter.epics ?? []);
    const after  = this.trackEpicKeysAmong(epicKeys);
    const proposedKeys = trackProposal === undefined ? [] : [trackProposal.epicKey];
    if (after.length + proposedKeys.length > 1) throw new BoardRefusal({ reason: 'ticket-on-two-tracks', ticketId, epicKeys: [...after, ...proposedKeys] });
    const trackChanges = before[0] !== after[0];
    if (!trackChanges) return;
    this.refuseALineChangeOfAStartedTicket(ticket);
    for (const epicKey of after) this.refuseAFrozenTrack(epicKey);
  }

  /** After a ticket's epics changed: a waiting switch named after a ticket that left its track goes. */
  clearSwitchesOfTicketsOffTheirTrack(ticketId: string, at: string): LogRecord[] {
    const line = this.ticketLineOf(ticketId);
    return this.trackEpics().flatMap((epic) => {
      const pending = epic.frontmatter.track?.pendingKindSwitch;
      if (pending?.afterTicketId !== ticketId || (line.kind === 'track' && line.epicKey === epic.frontmatter.key)) return [];
      return this.clearPendingSwitch(epic.frontmatter.key, 'ticket-left-the-track', at);
    });
  }

  /**
   * User's or the product owner's choice of line for tickets no build was ever launched for. A committed ticket's proposal is realised at
   * once, since its move to committed is behind it.
   */
  setTicketLine(ticketIds: readonly string[], choice: TicketLineChoice, at: string): Logged {
    const tickets = [...new Set(ticketIds)].map((ticketId) => this.records.requireTicket(ticketId));
    for (const ticket of tickets) this.refuseALineChangeOfAStartedTicket(ticket);
    if (choice.kind === 'track') this.refuseALineOntoTrack(choice.epicKey);
    if (choice.kind === 'new-track') this.refuseAProposal(tickets[0]?.frontmatter.id ?? '', choice.proposal);

    const logged: LogRecord[] = [];
    for (const ticket of tickets) {
      const plainEpics = (ticket.frontmatter.epics ?? []).filter((epicKey) => !this.records.trackEpicKeys().has(epicKey));
      const epics      = choice.kind === 'track' ? [choice.epicKey, ...plainEpics.filter((epicKey) => epicKey !== choice.epicKey)] : plainEpics;
      logged.push(...this.writeTicketEpics(ticket, epics, at));
      logged.push(...this.writeProposal(ticket, choice.kind === 'new-track' ? choice.proposal : undefined, at));
      logged.push(...this.clearSwitchesOfTicketsOffTheirTrack(ticket.frontmatter.id, at));
      if (choice.kind === 'new-track' && ticket.frontmatter.status === 'committed') logged.push(...this.realiseProposal(ticket, at));
    }
    return { logged };
  }

  /**
   * A ticket's move to committed realises its proposal in the same write: the epic is made or marked, the ticket and every sibling draft
   * carrying the same proposal become its members. A move onto a frozen track is refused.
   */
  realiseProposal(ticket: Ticket, at: string): LogRecord[] {
    const { id: ticketId, trackProposal } = ticket.frontmatter;
    if (trackProposal === undefined) {
      const line = this.records.lineOfTicket(ticket);
      if (line.kind === 'track' && ticket.frontmatter.trackMerge === undefined) this.refuseAFrozenTrack(line.epicKey);
      return [];
    }
    const { epicKey } = trackProposal;
    const epic        = this.records.epicRecordByKey(epicKey);
    const logged: LogRecord[] = [];
    if (epic === undefined) {
      logged.push(...this.hands.addEpic({ key: epicKey, title: trackProposal.title, body: '' }, at).logged);
      logged.push(...this.markTrack(epicKey, trackProposal.kind, ticketId, at));
    } else if (epic.frontmatter.track === undefined) {
      this.refuseAMarkOverTheEpicsTickets(epic, ticketId);
      logged.push(...this.markTrack(epicKey, trackProposal.kind, ticketId, at));
    } else {
      this.refuseAFrozenTrack(epicKey);
    }
    const siblings = this.records.ticketRecords.filter((candidate) => (
      candidate !== ticket && candidate.frontmatter.trackProposal?.epicKey === epicKey && TICKET_STATUSES_USER_READIES.includes(candidate.frontmatter.status)
    ));
    for (const member of [ticket, ...siblings]) {
      logged.push(...this.writeTicketEpics(member, [epicKey, ...(member.frontmatter.epics ?? []).filter((key) => key !== epicKey)], at));
      logged.push(...this.writeProposal(member, undefined, at));
    }
    return logged;
  }

  /**
   * The by-hand moves the track rules hold, `ticket status` among them: a landed track ticket never moves by hand, and while its track
   * merges to main no ticket of it but the merge ticket does. The Board's own track moves pass `byTheAirlock`.
   */
  refuseATrackMove(ticket: Readonly<Ticket>, targetStatus: TicketStatus, request: TicketMoveRequest): void {
    if (request.byTheAirlock === true) return;
    const { id: ticketId, status, trackMerge } = ticket.frontmatter;
    const line = this.records.lineOfTicket(ticket);
    if (trackMerge !== undefined && targetStatus === 'committed' && SETTLED_TICKET_STATUSES.includes(status)) {
      throw new BoardRefusal({ reason: 'track-merge-ticket-closed', ticketId, status });
    }
    if (trackMerge !== undefined && (targetStatus === 'reviewed' || targetStatus === 'delivered')) throw new BoardRefusal({ reason: 'track-merge-ticket-by-hand', ticketId });
    if (line.kind !== 'track') return;
    // Its code is on the track branch already, so only the track's merge to main moves it on.
    if (status === 'reviewed') throw new BoardRefusal({ reason: 'track-ticket-awaits-its-merge', ticketId, epicKey: line.epicKey });
    const mergeTicketId = this.records.openMergeToMainTicketIdOf(line.epicKey);
    if (mergeTicketId !== null && mergeTicketId !== ticketId) throw new BoardRefusal({ reason: 'track-is-merging-to-main', epicKey: line.epicKey, mergeTicketId });
  }

  /** A waiting switch fires only inside its ticket's landing hold, so a move of that ticket to a settled status by hand clears it. */
  clearASwitchOfATicketSettledByHand(ticketId: string, targetStatus: TicketStatus, request: TicketMoveRequest, at: string): LogRecord[] {
    if (request.byTheAirlock === true || !TICKET_STATUSES_SETTLED_ON_A_TRACK.includes(targetStatus)) return [];
    const epicKey = this.trackOfTicket(ticketId);
    const pending = epicKey === null ? undefined : this.records.epicRecordByKey(epicKey)?.frontmatter.track?.pendingKindSwitch;
    if (epicKey === null || pending?.afterTicketId !== ticketId) return [];
    return this.clearPendingSwitch(epicKey, targetStatus === 'abandoned' ? 'ticket-abandoned' : 'ticket-settled-by-hand', at);
  }

  /**
   * Merge to main or Bring main in: the ticket the caller allocated is filed committed, high, on the track and of no entity, since no
   * entity owns a merge of main; User pressed it, so it needs no ticket review. Merge to main freezes the track from here.
   */
  fileTrackMergeTicket(epicKey: string, merge: TrackMergeKind, ticket: Ticket, at: string): Logged & { ticketId: string } {
    const refusal = merge === 'merge-to-main' ? this.mergeToMainRefusalOf(epicKey) : this.bringMainInRefusalOf(epicKey);
    if (refusal !== null) throw new BoardRefusal(refusal);
    const { frontmatter } = ticket;
    const ticketId        = frontmatter.id;
    frontmatter.type       = 'ticket';
    frontmatter.priority   = 'high';
    frontmatter.epics      = [epicKey];
    frontmatter.trackMerge = merge;
    delete frontmatter.entity;
    const logged: LogRecord[] = [...this.hands.fileTicket(ticket, at).logged];
    frontmatter.status      = 'committed';
    frontmatter.updated     = at;
    frontmatter.contentHash = TicketBodyHashUtil.contentHashOf(frontmatter.title, ticket.body);
    this.records.ensureTaskForTicket(ticket, at);
    this.records.markChanged(ticket);
    logged.push(this.records.logger.log({ kind: 'ticket-committed', ticketId, fields: {} }, at));
    if (merge === 'merge-to-main' && this.requireTrackEpic(epicKey).frontmatter.track?.pendingKindSwitch !== undefined) {
      logged.push(...this.clearPendingSwitch(epicKey, 'track-merged', at));
    }
    logged.push(this.records.logger.log({ kind: 'track-merge-filed', epicKey, fields: { ticketId, trackMerge: merge } }, at));
    return { logged, ticketId };
  }

  /** Applied now with no ticket named, else stored to fire inside the hold that lands that ticket on the track. */
  setTrackKind(epicKey: string, kind: TrackKind, afterTicketId: string | null, jobs: readonly Readonly<Job>[], at: string): Logged {
    const refusal = this.kindSwitchRefusalOf(epicKey, kind, afterTicketId, jobs);
    if (refusal !== null) throw new BoardRefusal(refusal);
    const epic = this.requireTrackEpic(epicKey);
    const mark = epic.frontmatter.track;
    if (mark === undefined) return { logged: [] };
    if (afterTicketId !== null) {
      mark.pendingKindSwitch = { kind, afterTicketId };
      this.records.markEpicChanged(epic);
      return { logged: [this.records.logger.log({ kind: 'track-kind-pending-set', epicKey, fields: { trackKind: kind, afterTicketId } }, at)] };
    }
    const dropped = mark.pendingKindSwitch === undefined ? [] : this.clearPendingSwitch(epicKey, 'user', at);
    return { logged: [...dropped, ...this.applyKind(epic, kind, null, at)] };
  }

  cancelPendingTrackKindSwitch(epicKey: string, at: string): Logged {
    const refusal = this.cancelSwitchRefusalOf(epicKey);
    if (refusal !== null) throw new BoardRefusal(refusal);
    return { logged: this.clearPendingSwitch(epicKey, 'user', at) };
  }

  /** The ticket is done and waits for its track's merge to main; a switch waiting for it fires in this hold, after its green was judged. */
  landTicketOnTrack(ticketId: string, at: string): Logged {
    const moved   = this.hands.moveTicket(ticketId, 'reviewed', { checksLegality: true, byTheAirlock: true }, at);
    const epicKey = this.trackOfTicket(ticketId);
    const epic    = epicKey === null ? undefined : this.records.epicRecordByKey(epicKey);
    const pending = epic?.frontmatter.track?.pendingKindSwitch;
    if (epic === undefined || pending?.afterTicketId !== ticketId) return { logged: moved.logged };
    if (pending.kind === 'proto' && this.records.pipeline?.entities !== undefined) {
      return { logged: [...moved.logged, ...this.clearPendingSwitch(epic.frontmatter.key, 'proto-track-beside-entities', at)] };
    }
    return { logged: [...moved.logged, ...this.applyKind(epic, pending.kind, ticketId, at)] };
  }

  /** Main holds the track's tip now: every ticket landed on it is delivered with the merge ticket, and the epic is a plain epic again. */
  deliverTrack(epicKey: string, mergeTicketId: string, landing: { branch: string; commit: string }, at: string): Logged {
    const epic       = this.requireTrackEpic(epicKey);
    const landedIds  = this.ticketsOnTrack(epicKey).filter((ticket) => ticket.frontmatter.status === 'reviewed').map((ticket) => ticket.frontmatter.id);
    const deliveredIds = [mergeTicketId, ...landedIds.filter((ticketId) => ticketId !== mergeTicketId)];
    const released   = this.hands.releaseTickets(deliveredIds, landing, at);
    delete epic.frontmatter.track;
    epic.frontmatter.mergedToMainAt = at;
    this.records.markEpicChanged(epic);
    this.removeStoredTrackGates(epicKey);
    const merged = this.records.logger.log({ kind: 'track-merged-to-main', epicKey, fields: { commit: landing.commit, ticketIds: deliveredIds } }, at);
    return { logged: [...released.logged, merged] };
  }

  /** A started crossing ticket on no track goes on a new normal track of its own, made in this write. */
  putStartedTicketOnNewTrack(ticketId: string, epicKey: string, title: string, at: string): Logged {
    const ticket = this.records.requireTicket(ticketId);
    const line   = this.records.lineOfTicket(ticket);
    if (line.kind === 'track') throw new BoardRefusal({ reason: 'ticket-on-two-tracks', ticketId, epicKeys: [line.epicKey, epicKey] });
    const added  = this.hands.addEpic({ key: epicKey, title, body: '' }, at).logged;
    const marked = this.markTrack(epicKey, 'normal', ticketId, at);
    const placed = this.writeTicketEpics(ticket, [epicKey, ...(ticket.frontmatter.epics ?? [])], at);
    return { logged: [...added, ...marked, ...placed] };
  }

  /** Refused for a track: removing it would put its tickets on the main line behind User's back. */
  refuseRemovingATrack(epicKey: string): void {
    if (this.records.epicRecordByKey(epicKey)?.frontmatter.track !== undefined) throw new BoardRefusal({ reason: 'epic-is-a-track', epicKey });
  }

  private mergeToMainRefusalOf(epicKey: string): BoardRefusalDetail | null {
    const common = this.openTrackRefusalOf(epicKey);
    if (common !== null) return common;
    const tickets            = this.ticketsOnTrack(epicKey);
    const unsettledTicketIds = this.unsettledTicketIdsOf(tickets);
    if (unsettledTicketIds.length > 0) return { reason: 'track-has-unsettled-tickets', epicKey, ticketIds: unsettledTicketIds };
    const somethingLanded = tickets.some(({ frontmatter }) => frontmatter.trackMerge === undefined && frontmatter.status === 'reviewed');
    return somethingLanded ? null : { reason: 'track-has-nothing-landed', epicKey };
  }

  private bringMainInRefusalOf(epicKey: string): BoardRefusalDetail | null {
    const common = this.openTrackRefusalOf(epicKey);
    if (common !== null) return common;
    const open = this.trackFactsOf(epicKey)?.bringMainInTicketId ?? null;
    return open === null ? null : { reason: 'bring-main-in-already-open', epicKey, ticketId: open };
  }

  private kindSwitchRefusalOf(epicKey: string, kind: TrackKind, afterTicketId: string | null, jobs: readonly Readonly<Job>[]): BoardRefusalDetail | null {
    const common = this.openTrackRefusalOf(epicKey);
    if (common !== null) return common;
    if (this.records.epicRecordByKey(epicKey)?.frontmatter.track?.kind === kind) return { reason: 'track-already-of-that-kind', epicKey, trackKind: kind };
    if (kind === 'proto' && this.records.pipeline === null) return { reason: 'proto-track-without-a-pipeline', epicKey };
    if (kind === 'proto' && this.records.pipeline?.entities !== undefined) return { reason: 'proto-track-beside-entities', epicKey };
    if (afterTicketId === null) {
      const landingJob = this.records.landingMergeJobOfTrack(epicKey, jobs);
      return landingJob === undefined ? null : { reason: 'track-is-landing', epicKey, ticketId: landingJob.ticketIds[0] ?? '' };
    }
    const afterTicket = this.records.ticketRecordById(afterTicketId);
    if (afterTicket === undefined || this.trackOfTicket(afterTicketId) !== epicKey) return { reason: 'switch-after-a-ticket-off-the-track', epicKey, ticketId: afterTicketId };
    const { status } = afterTicket.frontmatter;
    return TICKET_STATUSES_SETTLED_ON_A_TRACK.includes(status) ? {
      reason: 'switch-after-a-settled-ticket', epicKey, ticketId: afterTicketId, status
    } : null;
  }

  private cancelSwitchRefusalOf(epicKey: string): BoardRefusalDetail | null {
    const mark = this.records.epicRecordByKey(epicKey)?.frontmatter.track;
    if (mark === undefined) return { reason: 'not-a-track', epicKey };
    return mark.pendingKindSwitch === undefined ? { reason: 'no-pending-track-kind-switch', epicKey } : null;
  }

  private openTrackRefusalOf(epicKey: string): BoardRefusalDetail | null {
    if (this.records.epicRecordByKey(epicKey)?.frontmatter.track === undefined) return { reason: 'not-a-track', epicKey };
    const mergeTicketId = this.records.openMergeToMainTicketIdOf(epicKey);
    return mergeTicketId === null ? null : { reason: 'track-is-merging-to-main', epicKey, mergeTicketId };
  }

  /**
   * A ticket's branch forks off its line once and is reused as it stands, even after an abandon and a reopen, so a line change after its
   * first build launch would carry one line's commits onto the other.
   */
  private refuseALineChangeOfAStartedTicket(ticket: Readonly<Ticket>): void {
    const { id: ticketId, status, trackMerge } = ticket.frontmatter;
    if (trackMerge !== undefined) throw new BoardRefusal({ reason: 'track-merge-ticket-line-fixed', ticketId });
    const buildWasLaunched = [...this.records.storedLogRecords, ...this.records.loggedRecords]
      .some((record) => record.kind === 'job-launched' && record.fields.kind === 'build' && record.fields.ticketIds.includes(ticketId));
    const jobNamesTheTicket = (this.records.progress.jobs ?? []).some((job) => job.ticketIds.includes(ticketId));
    if (!TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP.includes(status) || buildWasLaunched || jobNamesTheTicket) {
      throw new BoardRefusal({ reason: 'track-of-a-started-ticket', ticketId, status });
    }
  }

  private refuseALineOntoTrack(epicKey: string): void {
    if (this.records.epicRecordByKey(epicKey)?.frontmatter.track === undefined) throw new BoardRefusal({ reason: 'not-a-track', epicKey });
    this.refuseAFrozenTrack(epicKey);
  }

  private refuseAFrozenTrack(epicKey: string): void {
    const mergeTicketId = this.records.openMergeToMainTicketIdOf(epicKey);
    if (mergeTicketId !== null) throw new BoardRefusal({ reason: 'track-is-merging-to-main', epicKey, mergeTicketId });
  }

  private refuseAProposal(ticketId: string, proposal: TrackProposal): void {
    const { epicKey } = proposal;
    if (!EpicUtil.epicKeyIsWellFormed(epicKey)) throw new BoardRefusal({ reason: 'malformed-epic-key', epicKey });
    const epic = this.records.epicRecordByKey(epicKey);
    if (epic?.frontmatter.track !== undefined) throw new BoardRefusal({ reason: 'track-proposal-names-a-track', ticketId, epicKey });
    const { mergedToMainAt } = epic?.frontmatter ?? {};
    if (mergedToMainAt !== undefined) throw new BoardRefusal({ reason: 'track-proposal-of-a-former-track', epicKey, mergedToMainAt });
  }

  /** Marking retargets every open ticket naming the epic: only drafts and tickets waiting for review are swept along, each onto this one track. */
  private refuseAMarkOverTheEpicsTickets(epic: Readonly<Epic>, markingTicketId: string): void {
    const { key: epicKey, mergedToMainAt } = epic.frontmatter;
    if (mergedToMainAt !== undefined) throw new BoardRefusal({ reason: 'track-proposal-of-a-former-track', epicKey, mergedToMainAt });
    const naming  = this.records.ticketRecords.filter((ticket) => ticket.frontmatter.id !== markingTicketId && (ticket.frontmatter.epics ?? []).includes(epicKey));
    const started = naming.filter((ticket) => !TICKET_STATUSES_A_TRACK_MARK_SWEEPS_ALONG.includes(ticket.frontmatter.status)).map((ticket) => ticket.frontmatter.id);
    if (started.length > 0) throw new BoardRefusal({ reason: 'track-mark-over-open-tickets', epicKey, ticketIds: started });
    for (const ticket of [...naming, this.records.requireTicket(markingTicketId)]) {
      const otherTracks    = this.trackEpicKeysAmong(ticket.frontmatter.epics ?? []).filter((key) => key !== epicKey);
      const proposedKey    = ticket.frontmatter.trackProposal?.epicKey;
      const otherProposals = proposedKey !== undefined && proposedKey !== epicKey ? [proposedKey] : [];
      if (otherTracks.length + otherProposals.length > 0) {
        throw new BoardRefusal({ reason: 'ticket-on-two-tracks', ticketId: ticket.frontmatter.id, epicKeys: [epicKey, ...otherTracks, ...otherProposals] });
      }
    }
  }

  private markTrack(epicKey: string, kind: TrackKind, byTicketId: string, at: string): LogRecord[] {
    const epic = this.records.epicRecordByKey(epicKey);
    if (epic === undefined) return [];
    if (kind === 'proto') this.storeTrackGatesCopiedFromTheBoard(epicKey);
    epic.frontmatter.track = { kind };
    this.records.markEpicChanged(epic);
    return [this.records.logger.log({ kind: 'epic-track-marked', epicKey, fields: { trackKind: kind, byTicketId } }, at)];
  }

  private applyKind(epic: Epic, kind: TrackKind, afterTicketId: string | null, at: string): LogRecord[] {
    const epicKey = epic.frontmatter.key;
    if (kind === 'proto') this.storeTrackGatesCopiedFromTheBoard(epicKey);
    else this.removeStoredTrackGates(epicKey);
    epic.frontmatter.track = { kind };
    this.records.markEpicChanged(epic);
    const fields = afterTicketId === null ? { trackKind: kind } : { trackKind: kind, afterTicketId };
    return [this.records.logger.log({ kind: 'track-kind-set', epicKey, fields }, at)];
  }

  /** A proto-track's own set starts as the board's gates; refused without a pipeline or beside entities, a forge that runs normal tracks only. */
  private storeTrackGatesCopiedFromTheBoard(epicKey: string): void {
    const { pipeline } = this.records;
    if (pipeline === null) throw new BoardRefusal({ reason: 'proto-track-without-a-pipeline', epicKey });
    if (pipeline.entities !== undefined) throw new BoardRefusal({ reason: 'proto-track-beside-entities', epicKey });
    pipeline.tracks = { ...pipeline.tracks, [epicKey]: PipelineUtil.trackGatesCopiedFromTheBoard(pipeline) };
    this.records.pipelineChanged = true;
  }

  private removeStoredTrackGates(epicKey: string): void {
    const { pipeline } = this.records;
    if (pipeline?.tracks === undefined || !Object.hasOwn(pipeline.tracks, epicKey)) return;
    const { [epicKey]: removedTrackGates, ...otherTracks } = pipeline.tracks;
    if (removedTrackGates === undefined) return;
    if (Object.keys(otherTracks).length === 0) delete pipeline.tracks;
    else pipeline.tracks = otherTracks;
    this.records.pipelineChanged = true;
  }

  private clearPendingSwitch(epicKey: string, cause: TrackKindPendingCause, at: string): LogRecord[] {
    const epic = this.records.epicRecordByKey(epicKey);
    if (epic?.frontmatter.track?.pendingKindSwitch === undefined) return [];
    delete epic.frontmatter.track.pendingKindSwitch;
    this.records.markEpicChanged(epic);
    return [this.records.logger.log({ kind: 'track-kind-pending-cleared', epicKey, fields: { cause } }, at)];
  }

  private writeTicketEpics(ticket: Ticket, epicKeys: readonly string[], at: string): LogRecord[] {
    const epics   = [...new Set(epicKeys)];
    const current = ticket.frontmatter.epics ?? [];
    if (epics.length === current.length && epics.every((epicKey, i) => current[i] === epicKey)) return [];
    if (epics.length === 0) delete ticket.frontmatter.epics;
    else ticket.frontmatter.epics = epics;
    this.records.markChanged(ticket);
    return [this.records.logger.log({ kind: 'ticket-epics-set', ticketId: ticket.frontmatter.id, fields: { epics } }, at)];
  }

  private writeProposal(ticket: Ticket, proposal: TrackProposal | undefined, at: string): LogRecord[] {
    const { trackProposal } = ticket.frontmatter;
    if (proposal === undefined && trackProposal === undefined) return [];
    if (proposal === undefined) delete ticket.frontmatter.trackProposal;
    else ticket.frontmatter.trackProposal = { ...proposal };
    this.records.markChanged(ticket);
    const fields = proposal === undefined ? {} : {
      epicKey:   proposal.epicKey,
      title:     proposal.title,
      trackKind: proposal.kind,
      ...(proposal.reason === undefined ? {} : { reason: proposal.reason }),
    };
    return [this.records.logger.log({ kind: 'ticket-track-proposal-set', ticketId: ticket.frontmatter.id, fields }, at)];
  }

  private requireTrackEpic(epicKey: string): Epic {
    const epic = this.records.epicRecordByKey(epicKey);
    if (epic?.frontmatter.track === undefined) throw new BoardRefusal({ reason: 'not-a-track', epicKey });
    return epic;
  }

  private trackEpicKeysAmong(epicKeys: readonly string[]): string[] {
    return TicketLineUtil.trackEpicKeysAmong([...new Set(epicKeys)], this.records.trackEpicKeys());
  }

  private ticketsOnTrack(epicKey: string): Ticket[] {
    return this.records.ticketRecords
      .filter((ticket) => {
        const line = this.records.lineOfTicket(ticket);
        return line.kind === 'track' && line.epicKey === epicKey;
      })
      .sort((a, b) => Number(a.frontmatter.id) - Number(b.frontmatter.id));
  }

  private unsettledTicketIdsOf(tickets: readonly Readonly<Ticket>[]): string[] {
    return tickets.filter((ticket) => !TICKET_STATUSES_SETTLED_ON_A_TRACK.includes(ticket.frontmatter.status)).map((ticket) => ticket.frontmatter.id);
  }

  /** Judged by the phase hash of the gate set the ticket runs now, so a switch between identical sets keeps the green current. */
  private ticketGateSetOf(ticket: Readonly<Ticket>): TicketGateSet {
    const row          = this.records.linkedTaskRecordOf(ticket);
    const phase        = row?.greenPhase;
    const linePipeline = this.lineGatePipelineOf(ticket.frontmatter.id);
    if (row === undefined || phase === undefined || row.pipelineHash === undefined || linePipeline === null || !GATE_PHASES_OF_A_GREEN.includes(phase)) return 'none-yet';
    return row.pipelineHash === PipelineUtil.phaseHashOf(linePipeline, phase) ? 'current' : 'an-earlier-set';
  }

  /**
   * The log position and time main last came into the track: its mark, or the newest landing of a bring-main-in ticket on it. Positions
   * order the work, the time is only shown.
   */
  private mainLastInOf(epicKey: string): { position: number; at: string } {
    let mainLastIn = { position: -1, at: '' };
    const records  = [...this.records.storedLogRecords, ...this.records.loggedRecords];
    records.forEach((record, position) => {
      const marked        = record.kind === 'epic-track-marked' && record.epicKey === epicKey;
      const broughtMainIn = record.kind === 'ticket-approved' && this.isBringMainInTicketOf(record.ticketId, epicKey);
      if (marked || broughtMainIn || (mainLastIn.position === -1 && record.kind === 'epic-added' && record.epicKey === epicKey)) mainLastIn = { position, at: record.at };
    });
    return mainLastIn;
  }

  private isBringMainInTicketOf(ticketId: string, epicKey: string): boolean {
    const ticket = this.records.ticketRecordById(ticketId);
    return ticket?.frontmatter.trackMerge === 'bring-main-in' && (ticket.frontmatter.epics ?? [])[0] === epicKey;
  }

  /** Each open track ticket's dependency on another line that was delivered after main last came in: the track lacks that code. */
  private dependenciesNotBroughtInOf(epicKey: string, tickets: readonly Readonly<Ticket>[], mainLastInPosition: number): DependencyNotBroughtIn[] {
    const deliveredPositionById = new Map<string, number>();
    [...this.records.storedLogRecords, ...this.records.loggedRecords].forEach((record, position) => {
      if (record.kind === 'ticket-delivered') deliveredPositionById.set(record.ticketId, position);
    });
    return tickets
      .filter((ticket) => !TICKET_STATUSES_SETTLED_ON_A_TRACK.includes(ticket.frontmatter.status))
      .flatMap((ticket) => (ticket.frontmatter.dependsOn ?? []).flatMap((dependencyTicketId) => {
        const dependency = this.records.ticketRecordById(dependencyTicketId);
        if (dependency?.frontmatter.status !== 'delivered') return [];
        const dependencyLine = this.records.lineOfTicket(dependency);
        if (dependencyLine.kind === 'track' && dependencyLine.epicKey === epicKey) return [];
        const deliveredAt = deliveredPositionById.get(dependencyTicketId);
        return deliveredAt !== undefined && deliveredAt > mainLastInPosition ? [{ ticketId: ticket.frontmatter.id, dependencyTicketId }] : [];
      }));
  }
}
