/**
 * The sweep gates again only a queued ticket whose green is stale by its own version's gates: a ticket of version 1 queued on its own
 * green waits for no green after version 2 moved the gates, and one whose green was judged by another version's gates does.
 */
import { describe, expect, test } from 'bun:test';

import {
  GATE_MOVING_BOARD_AT,
  GATED_TREE,
  gateMovingBoard,
  reviewStampOfVersion
} from '../../testing/GateMovingBoard.ts';

describe('the tickets awaiting a green over two versions', () => {
  test('are only those whose green is stale by their own version\'s gates', () => {
    const board = gateMovingBoard();
    board.recordPipelineJudgedBy('001', GATED_TREE, reviewStampOfVersion(1), GATE_MOVING_BOARD_AT);
    board.recordPipelineJudgedBy('002', GATED_TREE, reviewStampOfVersion(1), GATE_MOVING_BOARD_AT);
    board.setTicketMergeQueued('001', true, GATE_MOVING_BOARD_AT);
    board.setTicketMergeQueued('002', true, GATE_MOVING_BOARD_AT);

    expect(board.ticketsAwaitingGreenOf('main', () => 'main', () => GATED_TREE)).toEqual([{ ticketId: '002', queued: true }]);
  });
});
