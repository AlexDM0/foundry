/**
 * What waits on User, pure, from the board's facts: open decisions, drafts but one an agent writes, filing drafts waiting on an answer,
 * reviews, tickets at Approve the code, held tickets and tickets that wait on a hook. The board document and the monitor share this one list, ordered by
 * the stamp strings one writer wrote, so no clock decides the order; ages are only shown.
 */
import type { CodeApprovalStage }                   from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { DraftState }                          from '../../domain/tracker-model/@types/Draft.ts';
import type { MonitorAttentionEntry }               from './@types/MonitorSnapshot.ts';
import { DraftWordingUtil }                         from './utils/DraftWordingUtil.ts';
import { OpenDecisionsUtil, type EscalationRecord } from './utils/OpenDecisionsUtil.ts';

export type AttentionEntry = MonitorAttentionEntry;

interface AttentionDecision {
  readonly id:        string;
  readonly kind:      string;
  readonly ticketIds: readonly string[];
  readonly jobId:     string | null;
  readonly askedBy:   string;
  readonly questions: readonly { readonly question: string }[];
  readonly context:   string;
  readonly openedAt:  string;
}

interface AttentionTicket {
  readonly id:                 string;
  readonly title:              string;
  readonly status:             string;
  readonly filed?:             string;
  readonly updated:            string;
  /** Where a ticket being written stands; absent or `null` for a draft whose intake shapes it, which waits on User. */
  readonly draft?:             { readonly waitsOnUser: string | null } | null;
  /** Set while it waits at a hook point: its hooks run, so it is no draft or review for User to act on. */
  readonly waitsAtAHookPoint?: boolean;
}

interface AttentionDraft {
  readonly id:                string;
  readonly title:             string;
  readonly state:             DraftState;
  readonly openQuestionCount: number;
  readonly openedAt:          string;
}

interface AttentionHeldTicket {
  readonly ticketId: string;
  readonly verdict:  string;
  readonly since:    string | null;
}

/** A ticket that waits on User at a hook of its hook point, as `Board.hookWaitsOf` answers it. */
interface AttentionHookWait {
  readonly ticketId: string;
  readonly hookId:   string;
  readonly hookName: string;
  readonly waitsFor: 'could-not-run' | 'said-no' | 'sign-off';
  readonly cause:    string | null;
  readonly since:    string;
}

/** A ticket at Approve the code, as its standing reads; `since` is when its pass started, or when its bring-up stalled. */
interface AttentionCodeApproval {
  readonly ticketId:   string;
  readonly target:     string;
  readonly stage:      CodeApprovalStage;
  /** Set while the pass started with the code put before User again. */
  readonly askedAgain: boolean;
  readonly stallCause: string | null;
  readonly since:      string;
}

/** The board fields the list reads; Hephaestus's state and the served board document both fit unchanged. */
export interface AttentionBoard {
  readonly decisions:        readonly AttentionDecision[];
  readonly questionHistory?: readonly EscalationRecord[];
  readonly page?:            {
    readonly tickets: readonly AttentionTicket[];
    readonly payload: { readonly boardFacts: { readonly drafts?: readonly AttentionDraft[] } };
  };
  readonly heldTickets?:   readonly AttentionHeldTicket[];
  readonly hookWaits?:     readonly AttentionHookWait[];
  readonly codeApprovals?: readonly AttentionCodeApproval[];
}

/** Why a held ticket's runs wait, by its record's verdict; an unknown verdict reads as a record that cannot be used. */
const HELD_TICKET_TEXT: Readonly<Record<string, string>> = Object.freeze({
  'damaged':      'its meta.json was changed by hand, so no run starts',
  'older-format': 'its meta.json is of an older format, so no run starts',
  'absent':       'its meta.json is missing, so no run starts',
  'unreachable':  'its storage cannot be reached, so no run starts',
});

const HELD_TICKET_FALLBACK_TEXT = 'its meta.json cannot be used, so no run starts';

const AGENT_QUESTION_KIND = 'agent-question';

const DRAFT_STATUS = 'draft';

const READY_FOR_REVIEW_STATUS = 'ready-for-review';

const WAITING_DRAFT_STATE = 'waiting';

function emptyEntryFields(): Pick<AttentionEntry, 'ticketIds' | 'jobId' | 'askedBy' | 'decisionKind' | 'escalatedFromIncidentId' | 'metaText'> {
  return {
    ticketIds: [], jobId: null, askedBy: null, decisionKind: null, escalatedFromIncidentId: null, metaText: null,
  };
}

function decisionEntryOf(decision: AttentionDecision, escalated: boolean, board: AttentionBoard): AttentionEntry {
  return {
    key:                     `decision:${decision.id}`,
    kind:                    escalated ? 'escalated-question' : 'question',
    idText:                  decision.id,
    ticketIds:               [...decision.ticketIds],
    subject:                 decision.questions[0]?.question ?? decision.context,
    jobId:                   decision.jobId,
    askedBy:                 decision.askedBy,
    decisionKind:            decision.kind === AGENT_QUESTION_KIND ? null : decision.kind,
    escalatedFromIncidentId: escalated ? OpenDecisionsUtil.escalatingIncidentIdOf(board.questionHistory ?? [], decision.id) : null,
    metaText:                null,
    stamp:                   decision.openedAt,
    stampWord:               'opened',
    actionLabel:             'Answer',
    target:                  { subject: 'decision', id: decision.id },
  };
}

/** A draft ticket's filing stamp; `updated` stands in on a board that does not serve it, since only a transition stamps `updated`. */
function draftTicketEntryOf(ticket: AttentionTicket): AttentionEntry {
  return {
    ...emptyEntryFields(),
    key:         `ticket:${ticket.id}`,
    kind:        'draft-ticket',
    idText:      `#${ticket.id}`,
    subject:     ticket.title,
    metaText:    'draft ticket, no row yet',
    stamp:       ticket.filed ?? ticket.updated,
    stampWord:   'filed',
    actionLabel: 'Ready',
    target:      { subject: 'ticket', id: ticket.id },
  };
}

function reviewEntryOf(ticket: AttentionTicket): AttentionEntry {
  return {
    ...emptyEntryFields(),
    key:         `ticket:${ticket.id}`,
    kind:        'review',
    idText:      `#${ticket.id}`,
    subject:     ticket.title,
    metaText:    'ready for User\'s review',
    stamp:       ticket.updated,
    stampWord:   'ready since',
    actionLabel: 'Review',
    target:      { subject: 'ticket', id: ticket.id },
  };
}

function filingDraftEntryOf(draft: AttentionDraft): AttentionEntry {
  return {
    ...emptyEntryFields(),
    key:         `draft:${draft.id}`,
    kind:        'filing-draft',
    idText:      draft.id,
    subject:     draft.title,
    metaText:    DraftWordingUtil.stateLineOf(draft),
    stamp:       draft.openedAt,
    stampWord:   'opened',
    actionLabel: 'Answer',
    target:      { subject: 'draft', id: draft.id },
  };
}

function heldTicketEntryOf(held: AttentionHeldTicket, ticket: AttentionTicket | undefined): AttentionEntry {
  return {
    ...emptyEntryFields(),
    key:         `ticket-held:${held.ticketId}`,
    kind:        'ticket-held',
    idText:      `#${held.ticketId}`,
    subject:     ticket?.title ?? `#${held.ticketId}`,
    metaText:    Object.hasOwn(HELD_TICKET_TEXT, held.verdict) ? HELD_TICKET_TEXT[held.verdict] ?? HELD_TICKET_FALLBACK_TEXT : HELD_TICKET_FALLBACK_TEXT,
    stamp:       held.since ?? '',
    stampWord:   'held since',
    actionLabel: 'Open',
    target:      { subject: 'ticket', id: held.ticketId },
  };
}

const HOOK_WAIT_TEXT_OF: Readonly<Record<AttentionHookWait['waitsFor'], (hookName: string, cause: string) => string>> = Object.freeze({
  'could-not-run': (hookName, cause) => `its hook ${hookName} could not run${cause}, so it waits until User runs the hook again or moves it past`,
  'said-no':       (hookName) => `its hook ${hookName} said no and halts for User`,
  'sign-off':      (hookName) => `its hook ${hookName} is done by User and waits for User's sign-off`,
});

/**
 * A hook's wait opens the ticket, where User runs the hook again or moves the ticket past it; a hook done by User is a wait for User's
 * sign-off of its files, waiting since the ticket halted there.
 */
function hookWaitEntryOf(wait: AttentionHookWait, ticket: AttentionTicket | undefined): AttentionEntry {
  const cause = wait.cause === null ? '' : ` (${wait.cause})`;
  const waitsForASignOff = wait.waitsFor === 'sign-off';
  return {
    ...emptyEntryFields(),
    key:         `${waitsForASignOff ? 'sign-off' : 'hook-wait'}:${wait.ticketId}`,
    kind:        waitsForASignOff ? 'sign-off' : 'hook-wait',
    idText:      `#${wait.ticketId}`,
    subject:     ticket?.title ?? `#${wait.ticketId}`,
    metaText:    HOOK_WAIT_TEXT_OF[wait.waitsFor](wait.hookName, cause),
    stamp:       wait.since,
    stampWord:   waitsForASignOff ? 'waiting since' : 'held since',
    actionLabel: 'Open',
    target:      { subject: 'ticket', id: wait.ticketId },
  };
}

/** The stages at which a ticket at Approve the code waits on User: to choose and review the code, or to bring up a stalled bring-up. */
const CODE_APPROVAL_STAGES_WAITING_ON_USER: readonly CodeApprovalStage[] = ['choosing', 'in-review', 'bring-up-stalled'];

/**
 * A ticket at Approve the code is the sign-off of the approval it waits for, or the code put before User again, or its stalled bring-up;
 * each opens the ticket, where User approves the code, brings it up again or abandons the bring-up.
 */
function codeApprovalEntryOf(approval: AttentionCodeApproval, ticket: AttentionTicket | undefined): AttentionEntry {
  const fields: Omit<AttentionEntry, 'key' | 'kind' | 'metaText'> = {
    ...emptyEntryFields(),
    idText:      `#${approval.ticketId}`,
    subject:     ticket?.title ?? `#${approval.ticketId}`,
    stamp:       approval.since,
    stampWord:   'waiting since',
    actionLabel: 'Open',
    target:      { subject: 'ticket', id: approval.ticketId },
  };
  if (approval.stage === 'bring-up-stalled') {
    const cause = approval.stallCause === null ? '' : ` (${approval.stallCause})`;
    return {
      ...fields,
      key:      `bring-up-stalled:${approval.ticketId}`,
      kind:     'bring-up-stalled',
      metaText: `its bring-up to ${approval.target} stalled${cause}, so it waits until User brings it up again or abandons the bring-up`,
    };
  }
  if (approval.askedAgain) {
    return {
      ...fields,
      key:      `code-asked-again:${approval.ticketId}`,
      kind:     'code-asked-again',
      metaText: `its code is put before User again and waits for User's approval of the code on ${approval.target}`,
    };
  }
  return {
    ...fields,
    key:      `sign-off:${approval.ticketId}`,
    kind:     'sign-off',
    metaText: `waits for User's approval of the code on ${approval.target}`,
  };
}

/** A spec-then-plan draft waits on User only while its stage names a wait; until then its agent writes it. */
function draftWaitsOnUser(ticket: AttentionTicket): boolean {
  return ticket.status === DRAFT_STATUS && ticket.waitsAtAHookPoint !== true && (ticket.draft === undefined || ticket.draft === null || ticket.draft.waitsOnUser !== null);
}

function oldestFirst(first: AttentionEntry, second: AttentionEntry): number {
  if (first.stamp !== second.stamp) return first.stamp < second.stamp ? -1 : 1;
  if (first.key === second.key) return 0;
  return first.key < second.key ? -1 : 1;
}

/** Escalated entries first, then every other kind; each part oldest first, a tie in the key order. */
export function attentionEntriesOf(board: AttentionBoard): AttentionEntry[] {
  const tickets = board.page?.tickets ?? [];
  const ticketById = new Map(tickets.map((ticket) => [ticket.id, ticket]));
  const decisions = OpenDecisionsUtil.openDecisionsOf(board).map(({ decision, escalated }) => decisionEntryOf(decision, escalated, board));
  const draftTickets = tickets.filter(draftWaitsOnUser).map(draftTicketEntryOf);
  const filingDrafts = (board.page?.payload.boardFacts.drafts ?? []).filter((draft) => draft.state === WAITING_DRAFT_STATE).map(filingDraftEntryOf);
  const reviews = tickets.filter((ticket) => ticket.status === READY_FOR_REVIEW_STATUS && ticket.waitsAtAHookPoint !== true).map(reviewEntryOf);
  const codeApprovals = (board.codeApprovals ?? []).filter((approval) => CODE_APPROVAL_STAGES_WAITING_ON_USER.includes(approval.stage))
    .map((approval) => codeApprovalEntryOf(approval, ticketById.get(approval.ticketId)));
  const heldTickets = (board.heldTickets ?? []).filter((held) => ticketById.has(held.ticketId)).map((held) => heldTicketEntryOf(held, ticketById.get(held.ticketId)));
  const hookWaits = (board.hookWaits ?? []).filter((wait) => ticketById.has(wait.ticketId)).map((wait) => hookWaitEntryOf(wait, ticketById.get(wait.ticketId)));
  const entries = [...decisions, ...draftTickets, ...filingDrafts, ...reviews, ...codeApprovals, ...heldTickets, ...hookWaits].toSorted(oldestFirst);
  return [...entries.filter((entry) => entry.kind === 'escalated-question'), ...entries.filter((entry) => entry.kind !== 'escalated-question')];
}
