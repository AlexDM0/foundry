/**
 * A ticket at a hook point on the Board: the entry where the step before it ends, the leave once its hooks have passed, the clear a move by
 * hand makes first, and the exit each path makes when the ticket leaves. An entry whose list is empty leaves in the same change, so with
 * empty lists every path makes its exit's move at once. The refusal every choke point shares lives here too.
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
import type { LogRecord } from './@types/LogRecord.ts';
import type {
  Hook,
  HookId,
  PipelineVersionRecord,
  SignOffHook
} from './@types/Pipeline.ts';
import type { TicketStatus }                        from './@types/Ticket.ts';
import type { BoardRecords }                        from './BoardRecords.ts';
import { BoardRefusal, type HookPointGuardedMove }  from './BoardRefusal.ts';
import { AppliedPipelineUtil }                      from './utils/AppliedPipelineUtil.ts';
import { ApprovalWaitUtil, type SignOffOfThisPass } from './utils/ApprovalWaitUtil.ts';
import type { TicketHookPointList }                 from './utils/ArtifactStepUtil.ts';
import { HookPointStateUtil }                       from './utils/HookPointStateUtil.ts';
import { HookRunUtil, type HookRunStanding }        from './utils/HookRunUtil.ts';
import { PipelineDefinitionUtil }                   from './utils/PipelineDefinitionUtil.ts';
import type { BodyGapsOf }                          from './utils/TicketDocumentReadinessUtil.ts';

/** Where the hooks of a hook point and the passed ones are read: the record and the log, or a spec's own list. */
export interface HookPointHooks {
  hooksAtHookPointOf: (version: Readonly<PipelineVersionRecord> | null, hookPoint: HookPointName) => readonly HookId[];
  /** The hooks of the ticket's present wait that have passed. */
  hooksPassedOf:      (ticketId: string, state: Readonly<TicketAtHookPoint>) => readonly HookId[];
}

/** The version that numbers it, of the versions the board holds; `null` for none. */
function versionOfNumberIn(records: BoardRecords, versionNumber: number | null): Readonly<PipelineVersionRecord> | null {
  return records.pipelineVersionsSoFar().find((version) => version.versionNumber === versionNumber) ?? null;
}

/** The hook of the version a ticket's wait entered with, with its fields; `null` where that version does not hold it. */
export function enteredHookOf(records: BoardRecords, state: Readonly<TicketAtHookPoint>, hookId: HookId): Readonly<Hook> | null {
  const version = versionOfNumberIn(records, state.pipelineVersion);
  return version === null ? null : PipelineDefinitionUtil.placedHookOf(version.definition, hookId)?.hook ?? null;
}

/** Where a hook of the ticket's wait stands, read from the log against the version of what it reads now. */
export function hookRunStandingOf(records: BoardRecords, ticketId: string, state: Readonly<TicketAtHookPoint>, hook: Readonly<Hook>): HookRunStanding {
  return HookRunUtil.standingOf({
    ticketId,
    hook,
    hookPoint:    state.hookPoint,
    readsVersion: HookRunUtil.readsVersionOf(hook, state.handedOver, records.ticketRecordOf(ticketId)),
    logRecords:   [...records.storedLogRecords, ...records.loggedRecords],
  });
}

/** The sign-offs at a hook done by User in the ticket's present wait: those logged since it last entered a hook point. */
export function signOffsOfTheWaitOf(logRecords: readonly LogRecord[], ticketId: string, hookId: HookId): SignOffOfThisPass[] {
  const entered = logRecords.findLastIndex((record) => record.kind === 'hook-point-entered' && record.ticketId === ticketId);
  return logRecords.slice(entered + 1).flatMap((record) => (record.kind === 'sign-off' && record.ticketId === ticketId && record.fields.approval === hookId
    ? [{ subject: ApprovalWaitUtil.subjectOfLoggedFile(record.fields.file), version: record.fields.version }]
    : []));
}

/** User moved the ticket past the hook done by User in its present wait: a `hook-moved-past` logged since it last entered a hook point. */
export function signOffHookWasMovedPastIn(logRecords: readonly LogRecord[], ticketId: string, hookId: HookId): boolean {
  const entered = logRecords.findLastIndex((record) => record.kind === 'hook-point-entered' && record.ticketId === ticketId);
  return logRecords.slice(entered + 1).some((record) => record.kind === 'hook-moved-past' && record.ticketId === ticketId && record.fields.hookId === hookId);
}

/**
 * A hook done by User halts the ticket until every file and the code it names are signed off at their current version in this wait, or
 * until User moves the ticket past it by hand.
 */
export function signOffHookHasPassedIn(records: BoardRecords, ticketId: string, state: Readonly<TicketAtHookPoint>, hook: Readonly<SignOffHook>): boolean {
  if (signOffHookWasMovedPastIn([...records.storedLogRecords, ...records.loggedRecords], ticketId, hook.hookId)) return true;
  const record = records.ticketRecordOf(ticketId);
  // A record that cannot be read holds the ticket: its files are unknown, so the hook does not pass without a move by hand.
  if (record === null) return false;
  return ApprovalWaitUtil.hasPassed(ApprovalWaitUtil.filesOf({
    mustSignOff: hook.mustSignOff,
    record,
    codeVersion: state.handedOver?.commit ?? null,
    signOffs:    signOffsOfTheWaitOf([...records.storedLogRecords, ...records.loggedRecords], ticketId, hook.hookId),
  }));
}

/** The lists of the record's versions, and the hooks the log says passed at the ticket's present wait, a hook done by User by its sign-offs. */
export function recordedHookPointHooksOf(records: BoardRecords): HookPointHooks {
  return Object.freeze({
    hooksAtHookPointOf: HookPointStateUtil.hooksAtHookPointOf,
    hooksPassedOf:      (ticketId: string, state: Readonly<TicketAtHookPoint>) => {
      const version = versionOfNumberIn(records, state.pipelineVersion);
      return HookPointStateUtil.hooksAtHookPointOf(version, state.hookPoint).filter((hookId) => {
        const placed = version === null ? null : PipelineDefinitionUtil.placedHookAtAHookPointOf(version.definition, hookId);
        if (placed?.hook.workDoneBy === 'you') return signOffHookHasPassedIn(records, ticketId, state, placed.hook);
        const hook = enteredHookOf(records, state, hookId);
        return hook !== null && hookRunStandingOf(records, ticketId, state, hook).standing === 'passed';
      });
    },
  });
}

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
  how:     Exclude<HookPointLeaving, 'passed' | 'returned'>;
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

  /** The hooks of the ticket's present wait that have not passed, in the order they run; none for a ticket at no hook point. */
  pendingHooksOf(ticketId: string): readonly HookId[] {
    const state = this.hookPointOfTicket(ticketId);
    if (state === null) return [];
    const passed = this.hooks.hooksPassedOf(ticketId, state);
    return this.hooks.hooksAtHookPointOf(this.versionOfNumber(state.pipelineVersion), state.hookPoint).filter((hookId) => !passed.includes(hookId));
  }

  /** A hook of the ticket's present wait may change the code, so the ticket's worktree must stand at the code it hands over. */
  waitMayChangeTheCode(ticketId: string): boolean {
    const state = this.hookPointOfTicket(ticketId);
    if (state === null) return false;
    return this.hooks.hooksAtHookPointOf(this.versionOfNumber(state.pipelineVersion), state.hookPoint)
      .some((hookId) => enteredHookOf(this.records, state, hookId)?.codeAccess === 'worktree');
  }

  /** A blocking hook's no takes the ticket out of its wait with no exit's move: the work goes back to the step before the hook point. */
  leaveReturningTheWork(ticketId: string, hookId: HookId, at: string): { state: Readonly<TicketAtHookPoint> | null; logged: readonly LogRecord[] } {
    const ticket = this.records.requireTicket(ticketId);
    const state = ticket.frontmatter.hookPoint;
    if (state === undefined) return { state: null, logged: [] };
    delete ticket.frontmatter.hookPoint;
    this.records.markChanged(ticket);
    return { state, logged: [this.logLeft(ticketId, state.hookPoint, { how: 'returned', hookId }, at)] };
  }

  /**
   * A person's edit of the ticket's text while it waits is a return that enters again: the wait is left `returned`, naming no hook, so no
   * hook's count of returns grows, and entered anew by the same path, so every hook of it runs on the new version.
   */
  enterAgainAfterAnEdit(ticketId: string, at: string): Logged {
    const state = this.hookPointOfTicket(ticketId);
    if (state === null) return { logged: [] };
    const left = this.leaveAfterAnEdit(ticketId, at);
    const entered = this.enterHookPoint(ticketId, { hookPoint: state.hookPoint, entry: state.entry, handedOver: state.handedOver }, at);
    return { logged: [...left.logged, ...entered.logged] };
  }

  /** A person's edit of a document while it waits at its hook point leaves the wait `returned`; the document's next ready enters again. */
  leaveAfterAnEdit(ticketId: string, at: string): Logged {
    const ticket = this.records.requireTicket(ticketId);
    const state = ticket.frontmatter.hookPoint;
    if (state === undefined) return { logged: [] };
    delete ticket.frontmatter.hookPoint;
    this.records.markChanged(ticket);
    return { logged: [this.logLeft(ticketId, state.hookPoint, { how: 'returned' }, at)] };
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

  /**
   * A hook's commits that passed the gates of its hook point again are what the ticket hands over from now on; it keeps its wait, its
   * target and its path in. The run that made them records the commit at its end, so a ticket at no hook point is left as it is.
   */
  handOverHookCommits(ticketId: string, code: { commit: string; tree: string }): void {
    const ticket = this.records.requireTicket(ticketId);
    const state = ticket.frontmatter.hookPoint;
    if (state?.handedOver === null || state?.handedOver === undefined) return;
    ticket.frontmatter.hookPoint = { ...state, handedOver: { ...state.handedOver, commit: code.commit, tree: code.tree } };
    this.records.markChanged(ticket);
  }

  /** A waiting ticket that a later path reaches at the same hook point keeps its wait, now leaving by that path's exit. */
  takeOverEntry(ticketId: string, entry: HookPointEntry): void {
    const ticket = this.records.requireTicket(ticketId);
    const state = ticket.frontmatter.hookPoint;
    if (state === undefined) return;
    ticket.frontmatter.hookPoint = { ...state, entry };
    this.records.markChanged(ticket);
  }

  /**
   * Each hook point's list for the ticket, as `TicketPipelineView.hookPoints` holds it: the version of its newest wait at a hook point it
   * waited at, none for one behind it that it passed without waiting, its present wait's, and ahead of it the version it would read now.
   */
  hookPointListsOf(ticketId: string, hookPointsBehind: readonly HookPointName[]): Readonly<Record<HookPointName, TicketHookPointList>> {
    const state = this.hookPointOfTicket(ticketId);
    const logRecords = this.logRecordsSoFar();
    return HookPointStateUtil.byHookPoint((hookPoint): TicketHookPointList => {
      if (state?.hookPoint === hookPoint) return this.listAtVersion(state.pipelineVersion, hookPoint);
      const waitedBefore = HookPointStateUtil.newestEnteredVersionOf(logRecords, ticketId, hookPoint);
      if (waitedBefore !== 'never') return this.listAtVersion(waitedBefore, hookPoint);
      if (hookPointsBehind.includes(hookPoint)) return { pipelineVersion: null, hooks: [] };
      return this.listAtVersion(this.versionAt(ticketId, hookPoint)?.versionNumber ?? null, hookPoint);
    });
  }

  /** A pass of a hook point dormant in its version ran no hook, so its list is empty though the version lists some. */
  private listAtVersion(versionNumber: number | null, hookPoint: HookPointName): TicketHookPointList {
    const version = this.versionOfNumber(versionNumber);
    const hooks = HookPointStateUtil.hookPointIsDormantIn(version, hookPoint) ? [] : this.hooks.hooksAtHookPointOf(version, hookPoint);
    return { pipelineVersion: versionNumber, hooks };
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
    return versionOfNumberIn(this.records, versionNumber);
  }

  private logRecordsSoFar(): readonly LogRecord[] {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords];
  }

  private logEntered(ticketId: string, state: Readonly<TicketAtHookPoint>, at: string): LogRecord {
    const version = state.pipelineVersion === null ? {} : { pipelineVersion: state.pipelineVersion };
    return this.records.logger.log({ kind: 'hook-point-entered', ticketId, fields: { hookPoint: state.hookPoint, entry: state.entry, ...version } }, at);
  }

  private logLeft(
    ticketId: string, hookPoint: HookPointName, leaving: { how: HookPointLeaving; status?: TicketStatus; reason?: string; hookId?: HookId }, at: string,
  ): LogRecord {
    const status = leaving.status === undefined ? {} : { status: leaving.status };
    const reason = leaving.reason === undefined ? {} : { reason: leaving.reason };
    const hook = leaving.hookId === undefined ? {} : { hookId: leaving.hookId };
    return this.records.logger.log({
      kind:   'hook-point-left',
      ticketId,
      fields: {
        hookPoint, how: leaving.how, ...status, ...reason, ...hook
      }
    }, at);
  }
}
