/**
 * What a ticket and a job accept now, built from the predicates their moves check, so an offered move is one the Board accepts in the
 * ticket's or job's state and one not offered is one it refuses. A command's content (a body's readiness, a domain list, a reason) is judged
 * only when the command comes.
 */
import type { CodeApprovalStage, CodeApprovalStanding } from './@types/CodeApproval.ts';
import type { Job }                                     from './@types/Job.ts';
import type { Ticket, TicketPriority }                  from './@types/Ticket.ts';
import type { BoardRecords }                            from './BoardRecords.ts';
import { APPROVE_THE_CODE_STEP_KEY }                    from './CodeApprovals.ts';
import type { HookPointMoves }                          from './HookPointMoves.ts';
import type { Jobs }                                    from './Jobs.ts';
import type { TicketMoves }                             from './TicketMoves.ts';
import type { JobStopHoldMode }                         from './constants/JobStopHolds.ts';
import { TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP }       from './constants/Statuses.ts';
import { DocumentAgentJobUtil }                         from './utils/DocumentAgentJobUtil.ts';
import { JobControlRuleUtil }                           from './utils/JobControlRuleUtil.ts';
import { TicketMoveUtil }                               from './utils/TicketMoveUtil.ts';
import { TicketSettingRuleUtil }                        from './utils/TicketSettingRuleUtil.ts';

/** User's moves of one ticket, in the order a view lists them. */
export const TICKET_OFFER_KINDS = [
  'ticket-ready',
  'ticket-hold',
  'ticket-unhold',
  'ticket-park',
  'ticket-network',
  'ticket-priority',
  'ticket-track-set',
  'ticket-deliver-by-hand',
] as const;

export type TicketOfferKind = (typeof TICKET_OFFER_KINDS)[number];

/** User's moves of a ticket at Approve the code, each offered at the stages that take it, in the order a view lists them. */
export const CODE_APPROVAL_OFFER_KINDS = ['code-approve', 'code-review-as-it-is', 'code-bring-up', 'code-bring-up-abandon'] as const;

export type CodeApprovalOfferKind = (typeof CODE_APPROVAL_OFFER_KINDS)[number];

const STAGES_OF_CODE_APPROVAL_OFFER: Readonly<Record<CodeApprovalOfferKind, readonly CodeApprovalStage[]>> = Object.freeze({
  'code-approve':          ['in-review'],
  'code-review-as-it-is':  ['choosing'],
  'code-bring-up':         ['choosing', 'bring-up-stalled'],
  'code-bring-up-abandon': ['bring-up-stalled'],
});

/** A move by hand past Approve the code is taken while User chooses, reviews or faces a stalled bring-up, never while a bring-up runs. */
const STAGES_TAKING_A_MOVE_BY_HAND: readonly CodeApprovalStage[] = ['choosing', 'in-review', 'bring-up-stalled'];

/**
 * Whether the Board takes User's move by hand past the approval a ticket waits at: a hook done by User, ticket review and the approval of a
 * spec or a plan always, Approve the code at the stages that take it.
 */
export function approvalMovePastIsOffered(approvalRowId: string, codeStage: CodeApprovalStage | null): boolean {
  if (approvalRowId !== APPROVE_THE_CODE_STEP_KEY) return true;
  return codeStage !== null && STAGES_TAKING_A_MOVE_BY_HAND.includes(codeStage);
}

/** A move by hand the Board takes on a ticket now: past the approval it waits at, or one of the moves at a hook of its wait. */
export type TicketMoveByHandOffer =
  | { move: 'move-past-approval'; approval: string }
  | { move: 'run-hook-again' | 'move-past-hook' | 'accept-red'; hookId: string };

export interface TicketOffers {
  kinds:           TicketOfferKind[];
  /** The highest first; empty when `ticket-priority` is not offered. */
  priorityChoices: TicketPriority[];
}

export interface JobOffers {
  stopModes:    JobStopHoldMode[];
  takesFresh:   boolean;
  takesMessage: boolean;
}

/** Every live job takes both: a stop holds its tickets, and a job already stopping only keeps its request. */
const STOP_MODES_OF_A_LIVE_JOB: readonly JobStopHoldMode[] = ['stop', 'wind-down'];

export class MoveOffers {
  constructor(
    private readonly records: BoardRecords,
    private readonly ticketMoves: TicketMoves,
    private readonly jobRules: Jobs,
    private readonly hookPointMoves: HookPointMoves,
  ) {}

  /** The live job working on the ticket; delivering it by hand is refused while one is. */
  liveJobOfTicket(ticketId: string): Readonly<Job> | undefined {
    return this.jobRules.jobs().find((job) => job.ticketIds.includes(ticketId));
  }

  ticketOffersOf(ticketId: string): TicketOffers {
    const ticket          = this.records.requireTicket(ticketId);
    const priorityChoices = TicketSettingRuleUtil.priorityChoicesOf(ticket.frontmatter);
    const openKinds       = this.openTicketKindsOf(ticket, priorityChoices);
    return { kinds: TICKET_OFFER_KINDS.filter((kind) => openKinds[kind]), priorityChoices };
  }

  /**
   * The moves of a ticket at Approve the code by where it stands: the approval in review whatever git predicts or how stale its green is,
   * the two choices while User chooses, and the bring-up's run again and going back at a stall. None for a ticket not at Approve the code,
   * and none for a ticket its record holds, which refuses each.
   */
  codeApprovalOffersOf(ticketId: string, standing: Readonly<CodeApprovalStanding> | null): CodeApprovalOfferKind[] {
    if (standing === null || this.records.ticketIsHeldByItsRecord(ticketId)) return [];
    return CODE_APPROVAL_OFFER_KINDS.filter((kind) => STAGES_OF_CODE_APPROVAL_OFFER[kind].includes(standing.stage));
  }

  /** The agent of any file of a ticket is offered none: it takes its messages and its stop through its file's session. */
  jobOffersOf(jobId: string): JobOffers {
    const job = this.jobRules.requireJob(jobId);
    if (DocumentAgentJobUtil.isDocumentAgent(job)) return { stopModes: [], takesFresh: false, takesMessage: false };
    return {
      stopModes:    [...STOP_MODES_OF_A_LIVE_JOB],
      takesFresh:   JobControlRuleUtil.freshAgentIsOpenTo(job),
      takesMessage: JobControlRuleUtil.messageIsOpenTo(job),
    };
  }

  private openTicketKindsOf(ticket: Readonly<Ticket>, priorityChoices: readonly TicketPriority[]): Record<TicketOfferKind, boolean> {
    const { id: ticketId, status } = ticket.frontmatter;
    const deliveryByHandIsOpen = this.liveJobOfTicket(ticketId) === undefined && TicketMoveUtil.moveVerdictOf(ticketId, status, 'delivered', false).verdict === 'open';
    return {
      'ticket-ready':           this.ticketMoves.userReadyIsOpenTo(ticket) && !this.hookPointMoves.ticketIsAtAHookPoint(ticketId),
      'ticket-hold':            TicketSettingRuleUtil.holdRefusalOf(ticket.frontmatter, 'hold') === null,
      'ticket-unhold':          TicketSettingRuleUtil.holdRefusalOf(ticket.frontmatter, 'unhold') === null,
      // A park lifts any hold and holds the ticket parked, so it takes every ticket whose hold can change.
      'ticket-park':            TicketSettingRuleUtil.holdCanChange(status),
      'ticket-network':         TicketSettingRuleUtil.networkCanChange(status),
      'ticket-priority':        priorityChoices.length > 0,
      // Where a frozen or unknown track would refuse, the command itself says so: the offer judges only the ticket.
      'ticket-track-set':       TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP.includes(status) && ticket.frontmatter.trackMerge === undefined,
      'ticket-deliver-by-hand': deliveryByHandIsOpen,
    };
  }
}
