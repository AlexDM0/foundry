/**
 * A track's Merge to main as three steps: main brought in and its conflicts resolved, the review of the whole track, and main's gates and
 * the fast-forward. Which step stands is read from the merge ticket's stored status alone; with no merge ticket every step waits.
 */
import type { BoardTicketDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardTicketStatus }   from '../../../@types/board/BoardVocabulary.ts';

export type TrackMergeStepStatus = 'done' | 'current' | 'upcoming';

export interface TrackMergeStepModel {
  readonly key:    'bring-main-in' | 'review' | 'land';
  readonly title:  string;
  readonly text:   string;
  readonly status: TrackMergeStepStatus;
}

/** The step a merge ticket's status stands at: its build merges main in, its review reads the track, then main's Airlock lands it. */
const CURRENT_STEP_OF_STATUS: Readonly<Partial<Record<BoardTicketStatus, number>>> = {
  'committed':   0,
  'in-progress': 0,
  'in-review':   1,
  'reviewed':    2,
};

function stepsOf(branch: string, mergeTicketId: string | null): Omit<TrackMergeStepModel, 'status'>[] {
  const ticketText = mergeTicketId === null ? 'The merge ticket' : `#${mergeTicketId}`;
  return [
    { key: 'bring-main-in', title: 'Bring main in and resolve', text: `${ticketText} merges main into ${branch}; its builder resolves each conflict and runs the board's gates.` },
    { key: 'review', title: 'Review', text: 'A reviewer reads the whole track\'s change against main.' },
    { key: 'land', title: 'Main\'s gates and fast-forward', text: 'Main\'s Airlock runs the board\'s merge gates, then fast-forwards main.' },
  ];
}

function mergeStepsOf(branch: string, mergeTicket: Pick<BoardTicketDocument, 'id' | 'status'> | null): TrackMergeStepModel[] {
  const currentIndex = mergeTicket === null ? null : CURRENT_STEP_OF_STATUS[mergeTicket.status] ?? null;
  return stepsOf(branch, mergeTicket?.id ?? null).map((step, index) => {
    if (currentIndex === null) return { ...step, status: 'upcoming' };
    if (index < currentIndex) return { ...step, status: 'done' };
    return { ...step, status: index === currentIndex ? 'current' : 'upcoming' };
  });
}

export const TrackMergeStepsModel = Object.freeze({ mergeStepsOf });
