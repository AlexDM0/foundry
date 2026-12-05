/**
 * What waits on User, as the board shows it: the attention entries the forge serves, split into the escalated entries and the rest, each
 * with its action opening the route of its served target; the menu's counts and the pill's label the header reads; and how many drafts
 * wait on User, which Tickets holds and the Kanban's head links to.
 */
import type { BoardDocument }                                                    from '../../@types/board/BoardDocument.ts';
import type { BoardAttentionEntryDocument }                                      from '../../@types/board/BoardFactDocuments.ts';
import type { BoardAttentionActionLabel, BoardAttentionKind, BoardDisplayState } from '../../@types/board/BoardVocabulary.ts';
import { BoardRouter, type BoardMenuEntry, type BoardRoute }                     from '../../shared/BoardRouter.ts';
import { CountTextUtil }                                                         from '../../shared/utils/CountTextUtil.ts';

export type TabCountTone = 'waiting' | 'escalated' | 'neutral';

export interface AttentionAction {
  readonly label:   BoardAttentionActionLabel;
  readonly route:   BoardRoute;
  readonly primary: boolean;
}

/** An entry of the list with the button the board draws for it: the primary one only on an escalated question. */
export interface AttentionItem extends BoardAttentionEntryDocument {
  readonly action: AttentionAction;
}

export interface WaitingOnUser {
  /** Oldest first. */
  readonly escalated:      readonly AttentionItem[];
  /** Oldest first across kinds; a tie keeps the key order. */
  readonly byAge:          readonly AttentionItem[];
  readonly total:          number;
  readonly escalatedCount: number;
}

export interface TabCount {
  readonly count:     number;
  readonly tone:      TabCountTone;
  readonly ariaLabel: string;
}

export type TabCounts = Partial<Readonly<Record<BoardMenuEntry, TabCount>>>;

/** The board fields this model reads: the served entries, the open decisions the Questions tab counts and the incidents the Assistant tab counts. */
export type WaitingOnUserBoard = Pick<BoardDocument, 'attention' | 'decisions' | 'incidents'>;

/** How a row names its kind, and the state whose colours it takes; an escalated row takes the error colours instead. */
export interface AttentionKindWording {
  readonly text:      string;
  readonly state:     BoardDisplayState;
  /** A kind that says something failed takes the error colours, as an escalated row does. */
  readonly isFailure: boolean;
}

export const ATTENTION_KIND_WORDING: Readonly<Record<BoardAttentionKind, AttentionKindWording>> = {
  'escalated-question': { text: 'Escalated', state: 'ready-for-review', isFailure: false },
  'question':           { text: 'Question', state: 'ready-for-review', isFailure: false },
  'draft-ticket':       { text: 'Draft', state: 'draft', isFailure: false },
  'filing-draft':       { text: 'Draft', state: 'draft', isFailure: false },
  'review':             { text: 'Review', state: 'ready-for-review', isFailure: false },
  'merge-accept':       { text: 'Approve', state: 'ready-for-review', isFailure: false },
  'ticket-held':        { text: 'Held', state: 'paused', isFailure: true },
  'hook-wait':          { text: 'Hook', state: 'paused', isFailure: true },
  'sign-off':           { text: 'Sign off', state: 'ready-for-review', isFailure: false },
  'code-asked-again':   { text: 'Asked again', state: 'ready-for-review', isFailure: false },
  'bring-up-stalled':   { text: 'Stalled', state: 'paused', isFailure: true },
};

export const NOTHING_WAITING: WaitingOnUser = {
  escalated: [], byAge: [], total: 0, escalatedCount: 0
};

/**
 * The drafts, the tickets for User's review or sign-off, a held ticket, one that waits at a hook, and one whose code is asked again or whose
 * bring-up stalled, which live in Tickets only.
 */
const DRAFT_KINDS: ReadonlySet<BoardAttentionKind> = new Set([
  'draft-ticket', 'filing-draft', 'review', 'ticket-held', 'hook-wait', 'sign-off', 'code-asked-again', 'bring-up-stalled',
]);

/**
 * A held ticket and one whose hook could not run open on its artifacts, where the alert says why and offers what to do; a ticket at an
 * approval opens there too, where User signs off its files.
 */
const ARTIFACTS_ROUTED_KINDS: ReadonlySet<BoardAttentionKind> = new Set(['ticket-held', 'hook-wait', 'sign-off']);

/** What waits on User in a Progress view: a ticket's code to approve in the Kanban's Merge queue. */
const PROGRESS_COUNTED_KINDS: ReadonlySet<BoardAttentionKind> = new Set(['merge-accept']);

/** A ticket's failure and its approval open on its artifacts; every other entry on its served target. */
function routeOfEntry(entry: BoardAttentionEntryDocument): BoardRoute {
  return ARTIFACTS_ROUTED_KINDS.has(entry.kind) ? BoardRouter.artifactsRouteOf(entry.target.id) : BoardRouter.routeOfTarget(entry.target);
}

function itemOf(entry: BoardAttentionEntryDocument): AttentionItem {
  return { ...entry, action: { label: entry.actionLabel, route: routeOfEntry(entry), primary: entry.kind === 'escalated-question' } };
}

function waitingOnUserOf(board: Pick<WaitingOnUserBoard, 'attention'>): WaitingOnUser {
  const items = board.attention.map(itemOf);
  const escalated = items.filter((item) => item.kind === 'escalated-question');
  return {
    escalated,
    byAge:          items.filter((item) => item.kind !== 'escalated-question'),
    total:          items.length,
    escalatedCount: escalated.length,
  };
}

function questionsTabCountOf(board: WaitingOnUserBoard, waiting: WaitingOnUser): TabCount | null {
  const count = board.decisions.length;
  if (count === 0) return null;
  const lead = `Questions, ${CountTextUtil.countedPhrase(count, 'question waits', 'questions wait')} on User`;
  return {
    count,
    tone:      waiting.escalatedCount > 0 ? 'escalated' : 'waiting',
    ariaLabel: waiting.escalatedCount > 0 ? `${lead}, ${waiting.escalatedCount} escalated` : lead,
  };
}

function waitingCountOf(waiting: WaitingOnUser, kinds: ReadonlySet<BoardAttentionKind>): number {
  return waiting.byAge.filter((item) => kinds.has(item.kind)).length;
}

/** The drafts and the tickets for review that wait on User: Tickets' count, and the Kanban's link to Tickets. */
function draftsWaitingCountOf(waiting: WaitingOnUser): number {
  return waitingCountOf(waiting, DRAFT_KINDS);
}

/** `1 waits on User`, `4 wait on User`. */
function waitingPhraseOf(count: number): string {
  return `${CountTextUtil.countedPhrase(count, 'waits', 'wait')} on User`;
}

function waitingTabCountOf(entryLabel: string, count: number): TabCount | null {
  if (count === 0) return null;
  return { count, tone: 'waiting', ariaLabel: `${entryLabel}, ${waitingPhraseOf(count)}` };
}

function assistantTabCountOf(board: WaitingOnUserBoard): TabCount | null {
  const count = board.incidents.length;
  if (count === 0) return null;
  return { count, tone: 'neutral', ariaLabel: `Assistant, ${CountTextUtil.countedPhrase(count, 'incident', 'incidents')} the Assistant is settling` };
}

/**
 * Tickets, Progress, Questions and the Assistant, each only while its count is above zero; Intake never, since its drafts and questions
 * count elsewhere.
 */
function tabCountsOf(board: WaitingOnUserBoard, waiting: WaitingOnUser): TabCounts {
  const tickets = waitingTabCountOf('Tickets', draftsWaitingCountOf(waiting));
  const progress = waitingTabCountOf('Progress', waitingCountOf(waiting, PROGRESS_COUNTED_KINDS));
  const questions = questionsTabCountOf(board, waiting);
  const assistant = assistantTabCountOf(board);
  return {
    ...(tickets === null ? {} : { tickets }),
    ...(progress === null ? {} : { progress }),
    ...(questions === null ? {} : { questions }),
    ...(assistant === null ? {} : { assistant }),
  };
}

/** `Waiting on User: 5, 1 escalated`, `Waiting on User: 2`, or `Waiting on User: none`. */
function pillAriaLabelOf(waiting: WaitingOnUser): string {
  if (waiting.total === 0) return 'Waiting on User: none';
  return waiting.escalatedCount > 0 ? `Waiting on User: ${waiting.total}, ${waiting.escalatedCount} escalated` : `Waiting on User: ${waiting.total}`;
}

export const WaitingOnUserModel = Object.freeze({
  waitingOnUserOf, tabCountsOf, draftsWaitingCountOf, waitingPhraseOf, pillAriaLabelOf
});
