/**
 * The lines `ticket show` prints of a ticket's moves by hand: each move User made with who, why and when, and each move the Board takes now
 * with the command that makes it, its reason left to User; no heading where there is nothing to list.
 */
import { describe, expect, test } from 'bun:test';

import { PRODUCT_NAMES }             from '../../../src/shared/constants/ProductNames.ts';
import { TicketMovesByHandTextUtil } from './TicketMovesByHandTextUtil.ts';

const AT = '2026-12-05T10:00:00+01:00';

describe('TicketMovesByHandTextUtil.offeredMoveLinesOf', () => {
  test('names each move offered with its command', () => {
    expect(TicketMovesByHandTextUtil.offeredMoveLinesOf('004', [
      { move: 'move-past-approval', approval: 'approve-the-spec' },
      { move: 'run-hook-again', hookId: 'hook-1' },
      { move: 'move-past-hook', hookId: 'hook-2' },
      { move: 'accept-red', hookId: 'hook-1' },
    ])).toEqual([
      '  moves by hand offered:',
      `    past approve-the-spec: ${PRODUCT_NAMES.PROGRAM} ticket move-past-approval 004 --reason "<why>"`,
      `    run hook-1 again: ${PRODUCT_NAMES.PROGRAM} ticket rerun-hook 004 hook-1 --reason "<why>"`,
      `    past hook-2: ${PRODUCT_NAMES.PROGRAM} ticket move-past-hook 004 hook-2 --reason "<why>"`,
      `    red of hook-1 accepted: ${PRODUCT_NAMES.PROGRAM} ticket accept-red 004 hook-1 --reason "<why>"`,
    ]);
  });

  test('prints nothing where no move is offered', () => {
    expect(TicketMovesByHandTextUtil.offeredMoveLinesOf('004', [])).toEqual([]);
  });
});

describe('TicketMovesByHandTextUtil.movedByHandLinesOf', () => {
  test('names each move made, oldest first, with who and why', () => {
    expect(TicketMovesByHandTextUtil.movedByHandLinesOf([
      {
        move: 'move-past-approval', approval: 'approve-the-spec', commit: null, by: 'USER', reason: 'Read in the meeting', at: AT
      },
      {
        move: 'accept-red', hookId: 'hook-1', jobId: 'J4', by: 'USER', reason: 'Known to fail', at: AT
      },
    ], () => '2026-12-05 10:00')).toEqual([
      '  moved by hand:',
      '    2026-12-05 10:00 past approve-the-spec by USER: Read in the meeting',
      '    2026-12-05 10:00 red of hook-1 accepted by USER: Known to fail',
    ]);
  });
});
