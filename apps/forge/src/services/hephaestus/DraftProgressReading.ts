/**
 * Where each ticket being written stands, read from the board: the board document carries it on each ticket, and the Waiting on User
 * list of the board document and the monitor reads it to leave out a draft whose agent is still writing it or whose hooks run, and to list
 * each ticket that waits on User at a hook.
 */
import type { DraftProgress }  from '../../domain/tracker-model/@types/DraftProgress.ts';
import type { Board }          from '../../domain/tracker-model/Board.ts';
import { AppliedPipelineUtil } from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { DraftProgressUtil }   from '../../domain/tracker-model/utils/DraftProgressUtil.ts';
import type { PageTicket }     from '../../shared/@types/PagePayload.ts';
import type { AttentionBoard } from '../../shared/monitor/AttentionEntries.ts';
import type { BoardState }     from './BoardState.ts';

export type DraftReadingBoard = Pick<Board, 'editedDocumentsOf' | 'pipelineOfTicket'>;

export type AttentionReadingBoard = DraftReadingBoard & Pick<Board, 'hookWaitsOf' | 'signOffWaitsOf'>;

/** A ticket at its hook point waits on its hooks, so the approval of what it delivered waits until it leaves: forge refuses it there. */
function draftProgressOf(state: Pick<BoardState, 'decisions' | 'jobs'>, board: DraftReadingBoard, ticket: PageTicket): DraftProgress | null {
  const progress = DraftProgressUtil.progressOf({
    ticketId:  ticket.id,
    status:    ticket.status,
    updated:   ticket.updated,
    route:     AppliedPipelineUtil.ticketWritingRouteOf(board.pipelineOfTicket(ticket.id)),
    documents: board.editedDocumentsOf(ticket.id),
    decisions: state.decisions,
    jobs:      state.jobs,
  });
  if (progress === null || ticket.hookPoint === undefined || progress.waitsOnUser !== 'approval') return progress;
  return { ...progress, waitsOnUser: null, waitingSince: null };
}

/** The state as the Waiting on User list reads it, each ticket carrying where it stands while it is written, and each wait on User at a hook. */
function attentionBoardOf(state: BoardState, board: AttentionReadingBoard): AttentionBoard {
  return {
    ...state,
    page: {
      ...state.page,
      tickets: state.page.tickets.map((ticket) => ({ ...ticket, draft: draftProgressOf(state, board, ticket), waitsAtAHookPoint: ticket.hookPoint !== undefined })),
    },
    hookWaits: [
      ...board.hookWaitsOf().map((wait) => ({
        ticketId: wait.ticketId, hookId: wait.hookId, hookName: wait.hookName, waitsFor: wait.waitsFor, cause: wait.cause, since: wait.since,
      })),
      ...board.signOffWaitsOf().map((wait) => ({
        ticketId: wait.ticketId, hookId: wait.hookId, hookName: wait.hookName, waitsFor: 'sign-off' as const, cause: null, since: wait.since,
      })),
    ],
  };
}

export const DraftProgressReading = Object.freeze({ draftProgressOf, attentionBoardOf });
