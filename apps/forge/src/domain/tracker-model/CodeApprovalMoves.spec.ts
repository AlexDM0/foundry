/**
 * User's approval of the code on the board: the notes of review N are kept as `code-approval-notes-N.md` exactly as written, an empty file
 * where none were given, beside the code's sign-off; a held ticket's approval is refused before anything is written. A ticket the approval
 * holds is queued whatever its green, since the merge's gates check it at the Airlock.
 */
import { describe, expect, test } from 'bun:test';

import { boardFixture, refusalDetailOf, ticketFixture } from '../../testing/BoardFixtures.ts';
import { EXAMPLE_APPROVED_COMMIT }                      from '../../testing/CodeApprovalQueue.ts';
import { EXAMPLE_GREEN_TREE, queueOnCurrentGreen }      from '../../testing/GreenQueue.ts';
import type { TicketRecordReading }                     from './@types/TicketRecord.ts';
import type { Board }                                   from './Board.ts';

const AT = '2026-11-03T10:00:00+01:00';
const TICKET_ID = '001';
const LATER_COMMIT = 'c0de0000000000000000000000000000000000b2';

const READ_RECORD: TicketRecordReading = { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries: [] } };

/** Ticket `001` reviewed on main and queued under Approve the code, its review of the code started at `commit`. */
function boardInReview(reading: TicketRecordReading = READ_RECORD, commit: string = EXAMPLE_APPROVED_COMMIT): Board {
  const { board } = boardFixture({
    tickets:              [ticketFixture({ id: TICKET_ID, status: 'in-review' })],
    ticketRecordReadings: new Map([[TICKET_ID, reading]]),
  });
  queueOnCurrentGreen(board, TICKET_ID, 'main', AT);
  board.setApproval('merge', true, AT);
  board.startCodeReview(TICKET_ID, 'up-to-date', { branchCommit: commit, commitsBehind: 0 }, AT);
  return board;
}

function approve(board: Board, notes: string, commit: string = EXAMPLE_APPROVED_COMMIT): ReturnType<Board['approveTheCode']> {
  const content = new TextEncoder().encode(notes);
  return board.approveTheCode(TICKET_ID, {
    commit, tree: null, target: 'main', notes: { version: `notes ${notes.length}`, byteCount: content.byteLength, content },
  }, AT);
}

function notesWrittenOf(board: Board): { fileName: string; text: string }[] {
  const decoder = new TextDecoder();
  return board.queuedArtifactWrites().tickets.flatMap((ticket) => ticket.versions
    .filter((version) => version.fileName.startsWith('code-approval-notes-'))
    .map((version) => ({ fileName: version.fileName, text: decoder.decode(version.content) })));
}

describe('the approval of the code', () => {
  test('keeps the notes of the review as code-approval-notes-1.md exactly as written, beside the code\'s sign-off at the branch\'s commit', () => {
    const board = boardInReview();
    const { logged, changed } = approve(board, '  Looks right.\n\n- check the export\n');
    expect(changed).toBe(true);
    expect(notesWrittenOf(board)).toEqual([{ fileName: 'code-approval-notes-1.md', text: '  Looks right.\n\n- check the export\n' }]);
    expect(logged.filter((record) => record.kind === 'sign-off').map((record) => record.fields))
      .toEqual([{ approval: 'approve-the-code', file: null, version: EXAMPLE_APPROVED_COMMIT }]);
  });

  test('keeps an empty notes file where User gave no notes', () => {
    const board = boardInReview();
    approve(board, '');
    expect(notesWrittenOf(board)).toEqual([{ fileName: 'code-approval-notes-1.md', text: '' }]);
  });

  test('numbers the notes by the review: a second pass at Approve the code keeps code-approval-notes-2.md', () => {
    const board = boardInReview();
    approve(board, 'First review.\n');
    board.setTicketMergeQueued(TICKET_ID, false, AT);
    queueOnCurrentGreen(board, TICKET_ID, 'main', AT);
    board.startCodeReview(TICKET_ID, 'up-to-date', { branchCommit: LATER_COMMIT, commitsBehind: 0 }, AT);
    approve(board, 'Second review.\n', LATER_COMMIT);
    expect(notesWrittenOf(board).map((written) => written.fileName)).toEqual(['code-approval-notes-1.md', 'code-approval-notes-2.md']);
  });

  test('is refused for a held ticket, whose record cannot be used, and writes nothing', () => {
    const board = boardInReview({ verdict: 'unreachable', reason: 'the storage is not installed' });
    expect(refusalDetailOf(() => approve(board, 'Looks right.\n'))).toMatchObject({ reason: 'ticket-record-unusable', verdict: 'unreachable' });
    expect(notesWrittenOf(board)).toEqual([]);
  });
});

describe('the queue under Approve the code', () => {
  test('takes a reviewed ticket whose gate run read a changed pipeline all the same, and refuses it where merge approval is off', () => {
    const queueAfterAPipelineChange = (mergeApprovalIsOn: boolean): Board => {
      const { board } = boardFixture({ tickets: [ticketFixture({ id: TICKET_ID, status: 'in-review' })] });
      board.setNoGates(AT);
      board.recordPipelineJudgedBy(TICKET_ID, EXAMPLE_GREEN_TREE, board.gateRunStampOf('review'), AT);
      board.addGate({ name: 'tests', run: 'bun test' }, AT);
      board.setApproval('merge', mergeApprovalIsOn, AT);
      board.queueTicketForMerge(TICKET_ID, 'main', EXAMPLE_GREEN_TREE, AT);
      return board;
    };
    expect(queueAfterAPipelineChange(true).ticketIsAtApproveTheCode(TICKET_ID)).toBe(true);
    expect(refusalDetailOf(() => queueAfterAPipelineChange(false))).toMatchObject({ reason: 'merge-queue-without-a-current-green' });
  });
});
