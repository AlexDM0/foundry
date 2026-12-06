/**
 * A ticket's green is judged by the gates of the version it was filed under: its own version's stamp keeps it current after a later version
 * moved the gates, and a stamp of another version's gates is stale. Queuing for the merge asks the same of it.
 */
import { describe, expect, test } from 'bun:test';

import { refusalDetailOf } from '../../testing/BoardFixtures.ts';
import {
  GATE_MOVING_BOARD_AT,
  GATED_TREE,
  gateMovingBoard,
  reviewStampOfVersion
} from '../../testing/GateMovingBoard.ts';

describe('a ticket\'s green over two versions', () => {
  test('is current under its own version\'s stamp, for a ticket of either version', () => {
    const board = gateMovingBoard();
    board.recordPipelineJudgedBy('001', GATED_TREE, reviewStampOfVersion(1), GATE_MOVING_BOARD_AT);
    board.recordPipelineJudgedBy('002', GATED_TREE, reviewStampOfVersion(2), GATE_MOVING_BOARD_AT);

    expect(board.greenIsCurrent('001', GATED_TREE, 'review')).toBe(true);
    expect(board.greenIsCurrent('002', GATED_TREE, 'review')).toBe(true);
  });

  test('is stale under the stamp of another version\'s gates', () => {
    const board = gateMovingBoard();
    board.recordPipelineJudgedBy('001', GATED_TREE, reviewStampOfVersion(2), GATE_MOVING_BOARD_AT);
    board.recordPipelineJudgedBy('002', GATED_TREE, reviewStampOfVersion(1), GATE_MOVING_BOARD_AT);

    expect(board.greenIsCurrent('001', GATED_TREE, 'review')).toBe(false);
    expect(board.greenIsCurrent('002', GATED_TREE, 'review')).toBe(false);
  });

  test('queues a ticket of version 1 on its own green, and refuses one whose green is the later version\'s', () => {
    const board = gateMovingBoard();
    board.recordPipelineJudgedBy('001', GATED_TREE, reviewStampOfVersion(1), GATE_MOVING_BOARD_AT);
    board.recordPipelineJudgedBy('002', GATED_TREE, reviewStampOfVersion(1), GATE_MOVING_BOARD_AT);

    board.queueTicketForMerge('001', 'main', GATED_TREE, GATE_MOVING_BOARD_AT);
    expect(board.ticketIsMergeQueued('001')).toBe(true);
    expect(refusalDetailOf(() => board.queueTicketForMerge('002', 'main', GATED_TREE, GATE_MOVING_BOARD_AT)))
      .toEqual({ reason: 'merge-queue-without-a-current-green', ticketId: '002', headTree: GATED_TREE });
  });
});
