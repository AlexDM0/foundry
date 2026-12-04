/**
 * A ticket at a hook point on the Board: the entry where the step before it ends, the leave once its hooks have passed, the clear a move by
 * hand makes first, and the exit each path makes when the ticket leaves. An entry whose list is empty leaves in the same change, so with
 * empty lists every path makes today's move. The refusal every choke point shares lives here too.
 */
import type { Logged }             from './@types/BoardChanges.ts';
import type { TicketDocumentKind } from './@types/EditedDocument.ts';
import type {
  HandedOverCode,
  HookPointEntry,
  HookPointLeaving,
  HookPointName,
  TicketAtHookPoint
} from './@types/HookPoint.ts';
import type { LogRecord }                          from './@types/LogRecord.ts';
import type { HookId, PipelineVersionRecord }      from './@types/Pipeline.ts';
import type { TicketStatus }                       from './@types/Ticket.ts';
import type { BoardRecords }                       from './BoardRecords.ts';
import { BoardRefusal, type HookPointGuardedMove } from './BoardRefusal.ts';
import { AppliedPipelineUtil }                     from './utils/AppliedPipelineUtil.ts';
import type { TicketHookPointList }                from './utils/ArtifactStepUtil.ts';
import { HookPointStateUtil }                      from './utils/HookPointStateUtil.ts';
import type { BodyGapsOf }                         from './utils/TicketDocumentReadinessUtil.ts';

/** Where the hooks of a hook point and the passed ones are read: the record and the log, or a spec's own list. */
export interface HookPointHooks {
  hooksAtHookPointOf: (version: Readonly<PipelineVersionRecord> | null, hookPoint: HookPointName) => readonly HookId[];
  /** The hooks of the ticket's present wait that have passed. */
  hooksPassedOf:      (ticketId: string, state: Readonly<TicketAtHookPoint>) => readonly HookId[];
}

/** The record holds no hooks and the log no hook runs yet: every list is empty, and no hook has passed. */
export const RECORDED_HOOK_POINT_HOOKS: HookPointHooks = Object.freeze({
  hooksAtHookPointOf: HookPointStateUtil.hooksAtHookPointOf,
  hooksPassedOf:      () => [],
});

/** The moves the exits make, each through the part of the Board that owns it. */
export interface HookPointExitHands {
  commit:              (ticketId: string, bodyGapsOf: BodyGapsOf, at: string) => readonly LogRecord[];
  putBeforeReview:     (ticketId: string, at: string) => readonly LogRecord[];
  approveDocumentHead: (ticketId: string, document: TicketDocumentKind, bodyGapsOf: BodyGapsOf, at: string) => readonly LogRecord[];
  moveIntoReview:      (ticketId: string, commit: string | null, at: string) => readonly LogRecord[];
  /** The queue while the green is current on `tree`; `null` where it is not, and the ticket waits unqueued for its next gate run. */
  queueWhileGreen:     (ticketId: string, target: string, tree: string | null, at: string) => readonly LogRecord[] | null;
}

export interface HookPointArrival {
  hookPoint:   HookPointName;
  entry:       HookPointEntry;
  handedOver:  HandedOverCode | null;
  /** The caller's judge of a body, for an exit that commits the ticket in the same change; absent where none does. */
  bodyGapsOf?: BodyGapsOf;
}

/** A move by hand that takes the ticket back out of the flow: its `how`, and the status and reason of a status set by hand. */
export interface HookPointClearing {
  how:     Exclude<HookPointLeaving, 'passed'>;
  status?: TicketStatus;
  reason?: string;
}

/** A waiting ticket's text was judged complete when it entered, so a later exit judges only what the model reads: the documents' approvals. */
const BODY_JUDGED_AT_ENTRY: BodyGapsOf = () => [];

export class HookPointMoves {
  constructor(
    private readonly records: BoardRecords,
    private readonly hooks: HookPointHooks,
    private readonly hands: HookPointExitHands,
  ) {}

  hookPointOfTicket(ticketId: string): Readonly<TicketAtHookPoint> | null {
    return this.records.ticketRecordById(ticketId)?.frontmatter.hookPoint ?? null;
  }

  ticketIsAtAHookPoint(ticketId: string): boolean {
    return this.hookPointOfTicket(ticketId) !== null;
  }

  /** Every choke point's refusal: a path that reaches one while the ticket waits has missed its check. */
  refuseAtAHookPoint(ticketId: string, move: HookPointGuardedMove): void {
    const state = this.hookPointOfTicket(ticketId);
    if (state !== null) throw new BoardRefusal({
      reason: 'ticket-at-a-hook-point', ticketId, hookPoint: state.hookPoint, move
    });
  }

  /** The hooks the ticket's present wait entered with have all passed, so the Playbook may leave it. */
  hooksHavePassed(ticketId: string): boolean {
    const state = this.hookPointOfTicket(ticketId);
    if (state === null) return false;
    const enteredWith = this.hooks.hooksAtHookPointOf(this.versionOfNumber(state.pipelineVersion), state.hookPoint);
    return HookPointStateUtil.hooksHavePassed(enteredWith, this.hooks.hooksPassedOf(ticketId, state));
  }

  /**
   * Where the step before the hook point ends. With hooks to run the ticket waits, keeping its status; with none it leaves in this change,
   * its pair of records written only where an earlier pass of the hook point wrote one, so the newest names the newest version.
   */
  enterHookPoint(ticketId: string, arrival: HookPointArrival, at: string): Logged {
    this.refuseAtAHookPoint(ticketId, 'enter-hook-point');
    const ticket = this.records.requireTicket(ticketId);
    const version = this.versionAt(ticketId, arrival.hookPoint);
    const enteredWith = HookPointStateUtil.hookPointIsDormantIn(version, arrival.hookPoint) ? [] : this.hooks.hooksAtHookPointOf(version, arrival.hookPoint);
    const state: TicketAtHookPoint = {
      hookPoint: arrival.hookPoint, entry: arrival.entry, pipelineVersion: version?.versionNumber ?? null, enteredAt: at, handedOver: arrival.handedOver,
    };
    if (enteredWith.length > 0) {
      ticket.frontmatter.hookPoint = state;
      this.records.markChanged(ticket);
      return { logged: [this.logEntered(ticketId, state, at)] };
    }
    const passedBefore = HookPointStateUtil.newestEnteredVersionOf(this.logRecordsSoFar(), ticketId, arrival.hookPoint) !== 'never';
    const passRecords = passedBefore ? [this.logEntered(ticketId, state, at), this.logLeft(ticketId, arrival.hookPoint, { how: 'passed' }, at)] : [];
    return { logged: [...passRecords, ...this.exitOf(ticketId, state, arrival.bodyGapsOf ?? BODY_JUDGED_AT_ENTRY, at)] };
  }

  /** The Playbook's leave of a waiting ticket whose hooks have passed; a ticket at no hook point is left as it is, so a step derived twice is harmless. */
  leaveHookPoint(ticketId: string, at: string): Logged {
    const ticket = this.records.requireTicket(ticketId);
    const state = ticket.frontmatter.hookPoint;
    if (state === undefined) return { logged: [] };
    delete ticket.frontmatter.hookPoint;
    this.records.markChanged(ticket);
    return { logged: [this.logLeft(ticketId, state.hookPoint, { how: 'passed' }, at), ...this.exitOf(ticketId, state, BODY_JUDGED_AT_ENTRY, at)] };
  }

  /** A move by hand back out of the flow clears the state first, with its record; a ticket at no hook point has nothing to clear. */
  clearHookPoint(ticketId: string, clearing: HookPointClearing, at: string): Logged {
    const ticket = this.records.requireTicket(ticketId);
    const state = ticket.frontmatter.hookPoint;
    if (state === undefined) return { logged: [] };
    delete ticket.frontmatter.hookPoint;
    this.records.markChanged(ticket);
    return { logged: [this.logLeft(ticketId, state.hookPoint, clearing, at)] };
  }

  /** A waiting ticket that a later path reaches at the same hook point keeps its wait, now leaving by that path's exit. */
  takeOverEntry(ticketId: string, entry: HookPointEntry): void {
    const ticket = this.records.requireTicket(ticketId);
    const state = ticket.frontmatter.hookPoint;
    if (state === undefined) return;
    ticket.frontmatter.hookPoint = { ...state, entry };
    this.records.markChanged(ticket);
  }

  /** Each hook point's list for the ticket, as `TicketPipelineView.hookPoints` holds it. */
  hookPointListsOf(ticketId: string): Readonly<Record<HookPointName, TicketHookPointList>> {
    return HookPointStateUtil.byHookPoint((hookPoint): TicketHookPointList => {
      const hooks = this.hooksOfHookPointFor(ticketId, hookPoint);
      return { pipelineVersion: this.hookPointVersionOf(ticketId, hookPoint), hooks };
    });
  }

  /** The version of each hook point's list for the ticket: the one it passed it with, the one it waits with, or the one it would read ahead. */
  hookPointVersionOf(ticketId: string, hookPoint: HookPointName): number | null {
    const state = this.hookPointOfTicket(ticketId);
    if (state?.hookPoint === hookPoint) return state.pipelineVersion;
    const passed = HookPointStateUtil.newestEnteredVersionOf(this.logRecordsSoFar(), ticketId, hookPoint);
    return passed === 'never' ? this.versionAt(ticketId, hookPoint)?.versionNumber ?? null : passed;
  }

  /** The list of the hook point at the version `hookPointVersionOf` names; empty for one the ticket passed without waiting. */
  hooksOfHookPointFor(ticketId: string, hookPoint: HookPointName): readonly HookId[] {
    const state = this.hookPointOfTicket(ticketId);
    const passed = HookPointStateUtil.newestEnteredVersionOf(this.logRecordsSoFar(), ticketId, hookPoint);
    const isAhead = state?.hookPoint !== hookPoint && passed === 'never';
    const version = this.versionOfNumber(this.hookPointVersionOf(ticketId, hookPoint));
    if (isAhead && HookPointStateUtil.hookPointIsDormantIn(version, hookPoint)) return [];
    return this.hooks.hooksAtHookPointOf(version, hookPoint);
  }

  private exitOf(ticketId: string, state: Readonly<TicketAtHookPoint>, bodyGapsOf: BodyGapsOf, at: string): readonly LogRecord[] {
    switch (HookPointStateUtil.exitOf(state.entry)) {
      case 'none':
        return [];
      case 'commit':
        return this.hands.commit(ticketId, bodyGapsOf, at);
      case 'commit-or-before-review':
        return this.records.ticketReviewIsOn(ticketId) ? this.hands.putBeforeReview(ticketId, at) : this.hands.commit(ticketId, bodyGapsOf, at);
      case 'before-review':
        return this.hands.putBeforeReview(ticketId, at);
      case 'approve-document-head': {
        const document = HookPointStateUtil.documentAtHookPoint(state.hookPoint);
        const reviewIsOn = this.records.editedDocumentsOf(ticketId)?.documents.find((candidate) => candidate.kind === document)?.reviewIsOn ?? true;
        return reviewIsOn ? [] : this.hands.approveDocumentHead(ticketId, document, bodyGapsOf, at);
      }
      case 'into-review-then-queue': {
        const moved = this.hands.moveIntoReview(ticketId, state.handedOver?.commit ?? null, at);
        return this.reviewIsSetFor(ticketId) ? moved : [...moved, ...this.queueExitOf(ticketId, state.handedOver, at)];
      }
      case 'queue':
        return this.queueExitOf(ticketId, state.handedOver, at);
    }
  }

  /** The queue, followed for a ticket landing on its track by the entry of the hook point after Approve the code, which it needs no approval for. */
  private queueExitOf(ticketId: string, handedOver: HandedOverCode | null, at: string): readonly LogRecord[] {
    if (handedOver === null) return [];
    const queued = this.hands.queueWhileGreen(ticketId, handedOver.target, handedOver.tree, at);
    if (queued === null) return [];
    const line = this.records.lineOfTicket(this.records.requireTicket(ticketId));
    if (line.kind !== 'track' || line.merge === 'merge-to-main') return queued;
    return [...queued, ...this.enterHookPoint(ticketId, { hookPoint: 'after-approve-the-code', entry: 'track-queued', handedOver }, at).logged];
  }

  private reviewIsSetFor(ticketId: string): boolean {
    return AppliedPipelineUtil.ticketReviewOf(this.records.appliedPipeline(), this.records.ticketRecordById(ticketId)?.frontmatter.trackMerge) !== null;
  }

  private versionAt(ticketId: string, hookPoint: HookPointName): Readonly<PipelineVersionRecord> | null {
    return HookPointStateUtil.versionAtHookPoint(hookPoint, this.records.pipelineVersionOfTicket(ticketId), this.records.pipelineVersionsSoFar().at(-1) ?? null);
  }

  private versionOfNumber(versionNumber: number | null): Readonly<PipelineVersionRecord> | null {
    return this.records.pipelineVersionsSoFar().find((version) => version.versionNumber === versionNumber) ?? null;
  }

  private logRecordsSoFar(): readonly LogRecord[] {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords];
  }

  private logEntered(ticketId: string, state: Readonly<TicketAtHookPoint>, at: string): LogRecord {
    const version = state.pipelineVersion === null ? {} : { pipelineVersion: state.pipelineVersion };
    return this.records.logger.log({ kind: 'hook-point-entered', ticketId, fields: { hookPoint: state.hookPoint, entry: state.entry, ...version } }, at);
  }

  private logLeft(ticketId: string, hookPoint: HookPointName, leaving: { how: HookPointLeaving; status?: TicketStatus; reason?: string }, at: string): LogRecord {
    const status = leaving.status === undefined ? {} : { status: leaving.status };
    const reason = leaving.reason === undefined ? {} : { reason: leaving.reason };
    return this.records.logger.log({
      kind:   'hook-point-left',
      ticketId,
      fields: {
        hookPoint, how: leaving.how, ...status, ...reason
      }
    }, at);
  }
}
