/**
 * Where each ticket being written stands, read from the board: the board document carries it on each ticket, and the Waiting on User
 * list of the board document and the monitor reads it to leave out a draft whose agent is still writing it or whose hooks run, and to list
 * each ticket that waits on User at a hook or at Approve the code.
 */
import type { DraftProgress }  from '../../domain/tracker-model/@types/DraftProgress.ts';
import type { LogRecord }      from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Board }          from '../../domain/tracker-model/Board.ts';
import { AppliedPipelineUtil } from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { DraftProgressUtil }   from '../../domain/tracker-model/utils/DraftProgressUtil.ts';
import type { PageTicket }     from '../../shared/@types/PagePayload.ts';
import type { AttentionBoard } from '../../shared/monitor/AttentionEntries.ts';
import type { BoardState }     from './BoardState.ts';

export type DraftReadingBoard = Pick<Board, 'editedDocumentsOf' | 'pipelineOfTicket'>;

export type AttentionReadingBoard = DraftReadingBoard & Pick<Board, 'hookWaitsOf' | 'signOffWaitsOf' | 'codeApprovalStandingOf' | 'logRecordsSoFar'>;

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

/** The stage of a ticket at Approve the code reads no branch: git's readings only fill the choice's figures. */
const BRANCH_NOT_READ = { branchCommit: null, commitsBehind: null } as const;

/**
 * Each ticket at Approve the code with its standing; the record that started its pass names whether the code was put before User again,
 * and a stalled bring-up waits since its job ended.
 */
function codeApprovalsOf(state: Pick<BoardState, 'mergeQueue'>, board: Pick<Board, 'codeApprovalStandingOf' | 'logRecordsSoFar'>): NonNullable<AttentionBoard['codeApprovals']> {
  const waiting = state.mergeQueue.targets.flatMap((target) => target.waitingForMerge.map((entry) => ({ ticketId: entry.ticketId, target: target.target })));
  if (waiting.length === 0) return [];
  const logRecords = board.logRecordsSoFar();
  return waiting.map(({ ticketId, target }) => {
    const standing = board.codeApprovalStandingOf(ticketId, BRANCH_NOT_READ);
    const passStart = logRecords.findLast((record: LogRecord) => (record.kind === 'merge-queued' || record.kind === 'code-asked-again') && record.ticketId === ticketId);
    const stallEnding = standing.stage === 'bring-up-stalled' ? logRecords.findLast((record) => record.kind === 'job-ended' && record.jobId === standing.jobId) : undefined;
    return {
      ticketId,
      target,
      stage:      standing.stage,
      askedAgain: passStart?.kind === 'code-asked-again',
      stallCause: standing.stage === 'bring-up-stalled' ? standing.ending.cause ?? null : null,
      since:      stallEnding?.at ?? passStart?.at ?? '',
    };
  });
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
    codeApprovals: codeApprovalsOf(state, board),
  };
}

export const DraftProgressReading = Object.freeze({ draftProgressOf, attentionBoardOf });
