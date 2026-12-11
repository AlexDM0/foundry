/**
 * A ticket's hook runs on the Board: the next hook of its wait and where it stands, the launch of its run, the work a blocking no returns
 * to the step before the hook point, and User's run again, move past and accept of a red, each logged with who and why. What passed is
 * read from the log.
 */
import type { Logged }                           from './@types/BoardChanges.ts';
import type { HookPointName, TicketAtHookPoint } from './@types/HookPoint.ts';
import type { Job }                              from './@types/Job.ts';
import type { LogRecord }                        from './@types/LogRecord.ts';
import type { Hook, HookId }                     from './@types/Pipeline.ts';
import type { BoardRecords }                     from './BoardRecords.ts';
import { BoardRefusal, type HookMoveOfUser }     from './BoardRefusal.ts';
import { enteredHookOf, hookRunStandingOf }      from './HookPointMoves.ts';
import type { HookPointMoves }                   from './HookPointMoves.ts';
import type { Jobs }                             from './Jobs.ts';
import type { PlaybookNextHook }                 from './Playbook.ts';
import { HookPointStateUtil }                    from './utils/HookPointStateUtil.ts';
import { HookRunUtil, type HookRunStanding }     from './utils/HookRunUtil.ts';
import { PipelineDefinitionUtil }                from './utils/PipelineDefinitionUtil.ts';
import { TicketHookPointViewUtil }               from './utils/TicketHookPointViewUtil.ts';

/** Who moves a ticket by hand at a hook: User, the one person of a board, as the ticket's record names User. */
const MOVED_BY = 'USER';

/** What the agent a returned work goes back to is told: the hook that said no, its findings, and the file the agent makes, when it makes one. */
export interface ReturnedHookWork {
  ticketId:  string;
  hookId:    HookId;
  hookName:  string;
  hookPoint: HookPointName;
  findings:  readonly string[];
  fileName:  string | null;
}

/** A hook of a ticket's wait with where it stands, as the Board's moves read it. */
export interface HookStandingAtTheWait {
  hookId:   HookId;
  standing: HookRunStanding;
}

/** The words of a returned work's message, which the caller gives, since the Board words nothing. */
export type ReturnedWorkMessageOf = (returned: ReturnedHookWork) => string;

/** A ticket that waits on User at a hook: its run could not run, or its no halts for User. */
export interface HookWait {
  ticketId:  string;
  hookPoint: HookPointName;
  hookId:    HookId;
  hookName:  string;
  waitsFor:  'could-not-run' | 'said-no';
  /** Why it could not run, as the run's end named it; `null` for a no or an end that named none. */
  cause:     string | null;
  findings:  readonly string[];
  /** The stamp of the run's end, shown only. */
  since:     string;
}

/** The moves a return makes through the parts of the Board that own them. */
export interface HookReturnHands {
  /** Takes the ticket out of the merge queue with its acceptance. */
  leaveTheQueue:            (ticketId: string, at: string) => readonly LogRecord[];
  /** A ticket in review with no review phase goes back in progress to its builder. */
  moveBackToTheBuilder:     (ticketId: string, at: string) => readonly LogRecord[];
  /** The file of the Ticket phase step before the hook point: the spec, the ticket or the plan; `null` where its step names none. */
  documentFileNameBefore:   (ticketId: string, hookPoint: HookPointName) => string | null;
  /** The work goes back to the agent of the ticket's document, which makes the file at its step again; the message tells it why. */
  returnToTheDocumentAgent: (ticketId: string, fileName: string, text: string, at: string) => readonly LogRecord[];
  reviewIsSetFor:           (ticketId: string) => boolean;
}

export class HookRuns {
  constructor(
    private readonly records: BoardRecords,
    private readonly hookPointMoves: HookPointMoves,
    private readonly jobs: Jobs,
    private readonly hands: HookReturnHands,
  ) {}

  /** The first hook of the ticket's wait that has not passed, with where it stands; `null` at no hook point or for a hook no version holds. */
  nextHookOf(ticketId: string): PlaybookNextHook | null {
    const state = this.hookPointMoves.hookPointOfTicket(ticketId);
    const hookId = this.hookPointMoves.pendingHooksOf(ticketId)[0];
    if (state === null || hookId === undefined) return null;
    const hook = enteredHookOf(this.records, state, hookId);
    if (hook === null) return null;
    return {
      hookId,
      standing:     hookRunStandingOf(this.records, ticketId, state, hook),
      whenItSaysNo: hook.whenItSaysNo,
      returnsSoFar: HookRunUtil.returnsSoFarOf(this.logRecordsSoFar(), ticketId, hookId),
    };
  }

  /** Each hook of the ticket's wait whose work runs, in run order, standing as the Board reads it; none for a ticket at no hook point. */
  hookRunStandingsOf(ticketId: string): HookStandingAtTheWait[] {
    const state = this.hookPointMoves.hookPointOfTicket(ticketId);
    if (state === null) return [];
    const version = this.records.pipelineVersionsSoFar().find((candidate) => candidate.versionNumber === state.pipelineVersion) ?? null;
    return HookPointStateUtil.hooksAtHookPointOf(version, state.hookPoint).flatMap((hookId) => {
      const hook = enteredHookOf(this.records, state, hookId);
      return hook === null ? [] : [{ hookId, standing: hookRunStandingOf(this.records, ticketId, state, hook) }];
    });
  }

  /** The hook a hook's job runs, as the version its ticket's wait entered with holds it; `null` once the ticket left that wait. */
  hookOfRun(job: Readonly<Pick<Job, 'ticketIds' | 'hookId'>>): Readonly<Hook> | null {
    const state = this.hookPointMoves.hookPointOfTicket(job.ticketIds[0] ?? '');
    return state === null || job.hookId === undefined ? null : enteredHookOf(this.records, state, job.hookId);
  }

  /** The run of the next hook, a job of its own whose id is the run's identity; a hook that is not due is left as it is. */
  launchHookRun(ticketId: string, hookId: HookId, at: string): Logged {
    const state = this.hookPointMoves.hookPointOfTicket(ticketId);
    const next = this.nextHookOf(ticketId);
    const hook = state === null ? null : enteredHookOf(this.records, state, hookId);
    if (state === null || hook === null || next?.hookId !== hookId || next.standing.standing !== 'due') return { logged: [] };
    const readsVersion = HookRunUtil.readsVersionOf(hook, state.handedOver, this.records.ticketRecordOf(ticketId));
    return {
      logged: this.jobs.launchJob({
        kind:        hook.workDoneBy === 'agent' ? 'agent-hook' : 'script-hook',
        role:        hook.workDoneBy === 'agent' ? 'hook-agent' : null,
        ticketIds:   [ticketId],
        parentJobId: null,
        attempt:     HookRunUtil.runsLaunchedOf(this.logRecordsSoFar(), ticketId, hookId) + 1,
        target:      state.handedOver?.target ?? null,
        hookId,
        ...(readsVersion === null ? {} : { readsVersion }),
      }, at).logged,
    };
  }

  /**
   * A blocking no returns the work to the agent that made what the hook judged: before the code, the agent of the spec, the ticket or the
   * plan, as a queued message, for User to read too; from the build on, the builder or reviewer the Playbook launches next, out of the queue with its
   * acceptance after Approve the code. Returned work passes every later hook point again.
   */
  returnTheWork(ticketId: string, hookId: HookId, messageOf: ReturnedWorkMessageOf, at: string): Logged {
    const next = this.nextHookOf(ticketId);
    const stateBefore = this.hookPointMoves.hookPointOfTicket(ticketId);
    const hook = stateBefore === null ? null : enteredHookOf(this.records, stateBefore, hookId);
    if (next?.hookId !== hookId || next.standing.standing !== 'said-no' || hook === null) return { logged: [] };
    const { findings } = next.standing;
    const { state, logged } = this.hookPointMoves.leaveReturningTheWork(ticketId, hookId, at);
    if (state === null) return { logged };
    const returned: ReturnedHookWork = {
      ticketId, hookId, hookName: hook.name, hookPoint: state.hookPoint, findings, fileName: this.hands.documentFileNameBefore(ticketId, state.hookPoint),
    };
    return { logged: [...logged, ...this.giveTheWorkBack(returned, messageOf, at)] };
  }

  /** User's ask that a hook the ticket waits on runs again: refused unless its newest run ended with no yes, or without a reason. */
  askToRunAgain(ticketId: string, hookId: HookId, reason: string, at: string): Logged {
    const { state, hook } = this.requireWaitingHook(ticketId, hookId, 'run-again', reason);
    return { logged: [this.logByHand('hook-run-again-asked', ticketId, state, hook, reason, at)] };
  }

  /**
   * User's move of the ticket past a hook it waits on: refused while the hook runs, once it passed, at a no, or without a reason. A hook done
   * by User that the wait still holds is moved past in place of its sign-offs.
   */
  moveTicketPast(ticketId: string, hookId: HookId, reason: string, at: string): Logged {
    const signOffHook = this.pendingSignOffHookOf(ticketId, hookId);
    if (signOffHook !== null && reason.trim() !== '') return { logged: [this.logSignOffHookMovedPast(ticketId, signOffHook, reason, at)] };
    const { state, hook } = this.requireWaitingHook(ticketId, hookId, 'move-past', reason);
    return { logged: [this.logByHand('hook-moved-past', ticketId, state, hook, reason, at)] };
  }

  /**
   * User's accept of the red of a hook the ticket waits on: the flow goes on past its no, logged with who accepted which run's no and why.
   * Refused unless the hook's newest run said no, or without a reason; a change of the work first makes the hook due on the new version.
   */
  acceptRed(ticketId: string, hookId: HookId, reason: string, at: string): Logged {
    const { state, hook, standing } = this.requireWaitingHook(ticketId, hookId, 'accept-red', reason);
    // A no that returns the work by itself has no red to accept until its count parks the ticket for User.
    const returnsByItself = HookRunUtil.noReturnsTheWorkAt(state.hookPoint, hook.whenItSaysNo) && this.records.requireTicket(ticketId).frontmatter.hold === undefined;
    if (standing.standing !== 'said-no' || returnsByItself) {
      throw new BoardRefusal({
        reason: 'hook-not-waiting', ticketId, hookId, move: 'accept-red', hookPoint: state.hookPoint
      });
    }
    const readsVersion = HookRunUtil.readsVersionOf(hook, state.handedOver, this.records.ticketRecordOf(ticketId));
    return {
      logged: [this.records.logger.log({
        kind:   'hook-red-accepted',
        ticketId,
        fields: {
          hookPoint: state.hookPoint,
          hookId:    hook.hookId,
          jobId:     standing.jobId,
          by:        MOVED_BY,
          reason,
          ...(readsVersion === null ? {} : { readsVersion }),
        },
      }, at)],
    };
  }

  /** Each ticket that waits on User at a hook: one that could not run but passes on is no wait, nor a no that returns the work by itself. */
  hookWaitsOf(): HookWait[] {
    return this.records.ticketRecords.flatMap((ticket): HookWait[] => {
      const ticketId = ticket.frontmatter.id;
      const state = ticket.frontmatter.hookPoint;
      const next = this.nextHookOf(ticketId);
      const hook = state === undefined || next === null ? null : enteredHookOf(this.records, state, next.hookId);
      if (state === undefined || next === null || hook === null) return [];
      const { standing } = next;
      if (standing.standing !== 'said-no' && standing.standing !== 'could-not-run') return [];
      const returnsByItself = standing.standing === 'said-no' && HookRunUtil.noReturnsTheWorkAt(state.hookPoint, next.whenItSaysNo);
      if (returnsByItself && ticket.frontmatter.hold === undefined) return [];
      return [{
        ticketId,
        hookPoint: state.hookPoint,
        hookId:    next.hookId,
        hookName:  hook.name,
        waitsFor:  standing.standing,
        cause:     standing.standing === 'could-not-run' ? standing.cause : null,
        findings:  standing.standing === 'said-no' ? standing.findings : [],
        since:     this.endStampOf(standing.jobId),
      }];
    });
  }

  private giveTheWorkBack(returned: ReturnedHookWork, messageOf: ReturnedWorkMessageOf, at: string): readonly LogRecord[] {
    const { ticketId } = returned;
    switch (returned.hookPoint) {
      case 'after-the-ticket':
      case 'after-the-merge':
        return [];
      case 'after-the-spec-or-ticket-step':
      case 'after-the-plan':
      {
        const message = messageOf(returned);
        return message === '' || returned.fileName === null ? [] : this.hands.returnToTheDocumentAgent(ticketId, returned.fileName, message, at);
      }
      case 'after-approve-the-code':
        return [...this.hands.leaveTheQueue(ticketId, at), ...this.toTheBuilderWithNoReview(ticketId, at)];
      case 'after-the-build':
      case 'after-the-review':
        return this.toTheBuilderWithNoReview(ticketId, at);
    }
  }

  /** In review with no review phase, the builder is the agent with the newest knowledge of the code. */
  private toTheBuilderWithNoReview(ticketId: string, at: string): readonly LogRecord[] {
    const ticket = this.records.requireTicket(ticketId);
    if (ticket.frontmatter.status !== 'in-review' || this.hands.reviewIsSetFor(ticketId)) return [];
    return this.hands.moveBackToTheBuilder(ticketId, at);
  }

  /** The hook of the ticket's wait that User's move is taken at: still to pass, at a standing the move is offered at. */
  private requireWaitingHook(
    ticketId: string, hookId: HookId, move: HookMoveOfUser, reason: string,
  ): { state: Readonly<TicketAtHookPoint>; hook: Readonly<Hook>; standing: HookRunStanding } {
    if (reason.trim() === '') throw new BoardRefusal({
      reason: 'hook-move-without-reason', ticketId, hookId, move
    });
    const state = this.hookPointMoves.hookPointOfTicket(ticketId);
    const hook = state === null ? null : enteredHookOf(this.records, state, hookId);
    const pending = this.hookPointMoves.pendingHooksOf(ticketId).includes(hookId);
    const standing = state === null || hook === null ? null : hookRunStandingOf(this.records, ticketId, state, hook);
    if (state === null || hook === null || !pending || standing === null || !TicketHookPointViewUtil.STANDINGS_OF_MOVE[move].includes(standing.standing)) {
      throw new BoardRefusal({
        reason: 'hook-not-waiting', ticketId, hookId, move, hookPoint: state?.hookPoint ?? null
      });
    }
    return { state, hook, standing };
  }

  /** The hook done by User of the ticket's wait that has not passed; `null` for any other hook. */
  private pendingSignOffHookOf(ticketId: string, hookId: HookId): { state: Readonly<TicketAtHookPoint>; hookId: HookId } | null {
    const state = this.hookPointMoves.hookPointOfTicket(ticketId);
    if (state === null || !this.hookPointMoves.pendingHooksOf(ticketId).includes(hookId)) return null;
    const version = this.records.pipelineVersionsSoFar().find((candidate) => candidate.versionNumber === state.pipelineVersion) ?? null;
    const placed = version === null ? null : PipelineDefinitionUtil.placedHookAtAHookPointOf(version.definition, hookId);
    return placed?.hook.workDoneBy === 'you' ? { state, hookId } : null;
  }

  private logSignOffHookMovedPast(ticketId: string, signOffHook: { state: Readonly<TicketAtHookPoint>; hookId: HookId }, reason: string, at: string): LogRecord {
    return this.records.logger.log({
      kind:   'hook-moved-past',
      ticketId,
      fields: {
        hookPoint: signOffHook.state.hookPoint, hookId: signOffHook.hookId, by: MOVED_BY, reason
      },
    }, at);
  }

  private logByHand(
    kind: 'hook-run-again-asked' | 'hook-moved-past', ticketId: string, state: Readonly<TicketAtHookPoint>, hook: Readonly<Hook>, reason: string, at: string,
  ): LogRecord {
    const readsVersion = HookRunUtil.readsVersionOf(hook, state.handedOver, this.records.ticketRecordOf(ticketId));
    return this.records.logger.log({
      kind,
      ticketId,
      fields: {
        hookPoint: state.hookPoint, hookId: hook.hookId, by: MOVED_BY, reason, ...(readsVersion === null ? {} : { readsVersion })
      },
    }, at);
  }

  private endStampOf(jobId: string): string {
    return this.logRecordsSoFar().findLast((record) => record.kind === 'job-ended' && record.jobId === jobId)?.at ?? '';
  }

  private logRecordsSoFar(): readonly LogRecord[] {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords];
  }
}
