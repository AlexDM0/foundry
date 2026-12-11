/**
 * A hook's file that Approve the code must sign off: it stays at its step, so User can still change it, until that approval signed its
 * current version in this pass, and only where the approval holds the ticket's landing; once signed it is past its step, and a new pass at
 * Approve the code puts it back at its step, since that pass asks for it again. The approval of the code is the one control that signs it
 * too, where it is still open, and leaves a file signed by itself before as signed.
 */
import { describe, expect, test } from 'bun:test';

import { approveTheCodeOf, EXAMPLE_APPROVED_COMMIT } from '../../testing/CodeApprovalQueue.ts';
import { queueOnCurrentGreen }                       from '../../testing/GreenQueue.ts';
import type { LogRecord }                            from './@types/LogRecord.ts';
import type { Board }                                from './Board.ts';
import { NO_BODY_GAPS }                              from './testing/HookPointWorld.ts';
import {
  agentHookOf,
  HOOK_RUN_AT,
  hookRunWorldOf,
  versionWithHooks
} from './testing/HookRunWorld.ts';

const TICKET_ID = '001';
const HOOK_FILE = 'review-notes.md';

/** A ticket in review whose hook after the build made `review-notes.md`, which Approve the code must sign off, queued to merge. */
function queuedBoard(mergeApprovalIsOn: boolean): Board {
  const version = versionWithHooks({ 'after-the-build': [agentHookOf('hook-1', { delivers: [{ fileName: HOOK_FILE, expects: { kind: 'exactly-one' } }] })] });
  version.definition.mergePhase.codeApproval.mustSignOff = [{ kind: 'delivered-file', fileName: HOOK_FILE }];
  const world = hookRunWorldOf({
    version,
    ticket:               { status: 'in-review', branch: 'forge/001' },
    ticketRecordReadings: new Map([[TICKET_ID, {
      verdict: 'read',
      record:  {
        formatVersion: 1,
        ticketNumber:  TICKET_ID,
        entries:       [{
          entry:       'artifact-version',
          fileName:    HOOK_FILE,
          version:     'hook one',
          byteCount:   5,
          at:          HOOK_RUN_AT,
          deliveredBy: {
            kind: 'agent', rowId: 'hook-1', runIdentity: 'J7/1', jobId: 'J7'
          },
        }],
      },
    }]]),
  });
  world.board.setApproval('merge', mergeApprovalIsOn, HOOK_RUN_AT);
  queueOnCurrentGreen(world.board, TICKET_ID, 'main', HOOK_RUN_AT);
  return world.board;
}

function signTheHookFile(board: Board): void {
  board.signOffAtApproval(TICKET_ID, [{ subject: { kind: 'artifact', fileName: HOOK_FILE }, version: null }], NO_BODY_GAPS, HOOK_RUN_AT);
}

function standingOfTheHookFile(board: Board): string {
  return board.standingOfTicketFile(TICKET_ID, HOOK_FILE).standing;
}

describe('a hook\'s file signed off at Approve the code', () => {
  test('stays at its step while Approve the code has not signed its current version', () => {
    expect(standingOfTheHookFile(queuedBoard(true))).toBe('at-its-step');
  });

  test('is past its step once Approve the code signed its current version', () => {
    const board = queuedBoard(true);
    signTheHookFile(board);
    expect(standingOfTheHookFile(board)).toBe('past-its-step');
  });

  test('is at its step again on a new pass at Approve the code, which asks for it again', () => {
    const board = queuedBoard(true);
    signTheHookFile(board);
    board.setTicketMergeQueued(TICKET_ID, false, HOOK_RUN_AT);
    queueOnCurrentGreen(board, TICKET_ID, 'main', HOOK_RUN_AT);
    expect(standingOfTheHookFile(board)).toBe('at-its-step');
  });

  test('is past its step where merge approval is off, since no approval of the code holds the ticket', () => {
    expect(standingOfTheHookFile(queuedBoard(false))).toBe('past-its-step');
  });
});

describe('the approval of the code with a file to sign off', () => {
  function signOffsOf(logged: readonly LogRecord[]): unknown[] {
    return logged.flatMap((record) => (record.kind === 'sign-off' ? [record.fields] : []));
  }

  test('signs the open file at its current version with the code, in the one change', () => {
    const board = queuedBoard(true);
    const { logged } = approveTheCodeOf(board, TICKET_ID, HOOK_RUN_AT);
    expect(signOffsOf(logged)).toEqual([
      { approval: 'approve-the-code', file: HOOK_FILE, version: 'hook one' },
      { approval: 'approve-the-code', file: null, version: EXAMPLE_APPROVED_COMMIT },
    ]);
    expect(standingOfTheHookFile(board)).toBe('past-its-step');
  });

  test('leaves a file signed by itself before as signed, and signs only the code', () => {
    const board = queuedBoard(true);
    signTheHookFile(board);
    const { logged } = approveTheCodeOf(board, TICKET_ID, HOOK_RUN_AT);
    expect(signOffsOf(logged)).toEqual([{ approval: 'approve-the-code', file: null, version: EXAMPLE_APPROVED_COMMIT }]);
  });
});
