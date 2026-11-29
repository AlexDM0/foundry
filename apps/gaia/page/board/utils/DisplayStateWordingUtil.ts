/**
 * How the board words a display state on its badges; the state itself is the Board's fact, never the board's. A track's ticket stored
 * `reviewed` has landed on its track and reads "Awaiting merge with main", since only the track's merge to main delivers it.
 */
import type { BoardTicketDocument }                    from '../../@types/board/BoardTicketDocuments.ts';
import type { BoardDisplayState }                      from '../../@types/board/BoardVocabulary.ts';
import type { InterruptionWaitState, JobDisplayState } from '../@types/JobDisplayState.ts';

const STATE_LABEL_FOR_DISPLAY_STATE: Readonly<Record<BoardDisplayState, string>> = {
  'draft':            'Draft',
  'ready-for-review': 'Ready for review',
  'committed':        'To do',
  'in-progress':      'In progress',
  'paused':           'Paused',
  'in-review':        'Awaiting review',
  'reviewing':        'Reviewing',
  're-review':        'Reviewing',
  'reviewed':         'Awaiting merge',
  'delivered':        'Done',
  'abandoned':        'Abandoned',
};

const STATE_LABEL_FOR_INTERRUPTION_WAIT: Readonly<Record<InterruptionWaitState, string>> = {
  'network-outage': 'Network outage',
  'not-supervised': 'Not supervised',
};

const STATE_LABEL_FOR_JOB_DISPLAY_STATE: Readonly<Record<JobDisplayState, string>> = { ...STATE_LABEL_FOR_DISPLAY_STATE, ...STATE_LABEL_FOR_INTERRUPTION_WAIT };

export const AWAITING_MERGE_WITH_MAIN_LABEL = 'Awaiting merge with main';

/** Whether a stored word is a display state, so a ticket status from outside the Board can take its badge. */
function isDisplayState(word: string): word is BoardDisplayState {
  return Object.hasOwn(STATE_LABEL_FOR_DISPLAY_STATE, word);
}

function labelOf(state: JobDisplayState): string {
  return STATE_LABEL_FOR_JOB_DISPLAY_STATE[state];
}

/** A repeat review names its round: `Reviewing (round 2)`. */
function stateLabelOf(state: JobDisplayState, reviewRound: number): string {
  return state === 're-review' ? `${labelOf(state)} (round ${reviewRound})` : labelOf(state);
}

/** A ticket of a track that has landed there: delivered with the track, so it waits for no Airlock of its own. */
function awaitsMergeWithMain(state: JobDisplayState, ticket: Pick<BoardTicketDocument, 'track'>): boolean {
  return state === 'reviewed' && ticket.track !== null;
}

/** A ticket's badge: its state's, but `Awaiting merge with main` for a track's ticket landed on its track. */
function ticketStateLabelOf(state: JobDisplayState, reviewRound: number, ticket: Pick<BoardTicketDocument, 'track'>): string {
  return awaitsMergeWithMain(state, ticket) ? AWAITING_MERGE_WITH_MAIN_LABEL : stateLabelOf(state, reviewRound);
}

export const DisplayStateWordingUtil = Object.freeze({
  isDisplayState,
  labelOf,
  stateLabelOf,
  awaitsMergeWithMain,
  ticketStateLabelOf,
});
