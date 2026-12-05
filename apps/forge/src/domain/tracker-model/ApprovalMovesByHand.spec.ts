/**
 * User's moves by hand past an approval: a hook done by User passes without its sign-offs, ticket review readies the ticket, each logged
 * with who and why and shown on the ticket among its moves at hooks; a move without a reason, or where no approval waits, moves nothing.
 * The move by hand past Approve the code is pinned in `CodeApprovalMoves.spec.ts` and `Board.airlocks.spec.ts`.
 */
import { describe, expect, test } from 'bun:test';

import { refusalDetailOf }                              from '../../testing/BoardFixtures.ts';
import type { SignOffHook }                             from './@types/Pipeline.ts';
import type { PlaybookStep }                            from './@types/PlaybookStep.ts';
import type { ArtifactVersionEntry, TicketRecordEntry } from './@types/TicketRecord.ts';
import {
  HANDED_OVER_COMMIT,
  handedOverAt,
  HOOK_RUN_AT,
  hookRunWorldOf,
  scriptHookOf,
  versionWithHooks,
  type HookRunWorld
} from './testing/HookRunWorld.ts';

const AT = HOOK_RUN_AT;
const NO_BODY_GAPS = (): readonly [] => [];

function versionEntryOf(fileName: string): ArtifactVersionEntry {
  return {
    entry: 'artifact-version', fileName, version: 'a'.repeat(64), byteCount: 12, at: AT, deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' },
  };
}

function stepKindsOf(steps: readonly PlaybookStep[]): string[] {
  return steps.map((step) => step.kind);
}

/** After its build the ticket passes a script hook that said no and halts for User, then halts at a hook done by User. */
function haltedAtASignOffHook(): HookRunWorld {
  const version = versionWithHooks({ 'after-the-build': [scriptHookOf('hook-1', { whenItSaysNo: { kind: 'halts-for-you' } })] });
  const signOffHook: SignOffHook = {
    hookId:      'hook-2',
    name:        'Look at the report',
    workDoneBy:  'you',
    mustSignOff: [{ kind: 'delivered-file', fileName: 'report.md' }],
    alsoSee:     [],
    showMe:      'what-changed-since-signed-off',
  };
  version.definition.hookPoints['after-the-build'].push(signOffHook);
  const entries: TicketRecordEntry[] = [versionEntryOf('report.md')];
  const world = hookRunWorldOf({
    version,
    ticket:               { status: 'in-progress', branch: 'forge/001' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries } }]]),
  });
  world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, AT);
  world.follow();
  world.endRun({ outcome: 'said-no', findings: ['The example check failed'] });
  world.board.acceptHookRed('001', 'hook-1', 'Known to fail', AT);
  return world;
}

function ticketReviewWorld(): HookRunWorld {
  const version = versionWithHooks({});
  version.definition.ticketPhase.route = 'single-ticket';
  version.definition.ticketPhase.ticketApproval.enabled = true;
  version.definition.ticketPhase.ticketApproval.mustSignOff = [{ kind: 'delivered-file', fileName: 'ticket.md' }, { kind: 'delivered-file', fileName: 'notes.md' }];
  const entries = [versionEntryOf('ticket.md'), versionEntryOf('notes.md')];
  return hookRunWorldOf({
    version,
    ticket:               { status: 'ready-for-review' },
    ticketRecordReadings: new Map([['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries } }]]),
  });
}

describe('a move by hand past a hook done by User', () => {
  test('passes the hook without its sign-offs, logged with who and why, and the ticket leaves its hook point', () => {
    const world = haltedAtASignOffHook();
    expect(world.board.signOffWaitsOf().map((wait) => wait.hookId)).toEqual(['hook-2']);
    const { logged } = world.board.moveTicketPastApproval('001', 'Read the report with the example team', null, NO_BODY_GAPS, AT);
    expect(logged.map((record) => [record.kind, record.kind === 'hook-moved-past' ? record.fields : null])).toEqual([['hook-moved-past', {
      hookPoint: 'after-the-build', hookId: 'hook-2', by: 'USER', reason: 'Read the report with the example team'
    }]]);
    expect(world.board.signOffWaitsOf()).toEqual([]);
    expect(stepKindsOf(world.follow())).toEqual(['leave-hook-point']);
  });

  test('is the move past the hook too, and is refused without a reason', () => {
    const world = haltedAtASignOffHook();
    expect(refusalDetailOf(() => world.board.moveTicketPastHook('001', 'hook-2', ' ', AT))).toMatchObject({ reason: 'hook-move-without-reason' });
    world.board.moveTicketPastHook('001', 'hook-2', 'Read the report', AT);
    expect(stepKindsOf(world.follow())).toEqual(['leave-hook-point']);
  });

  test('shows on the ticket with the accept of the red before it, oldest first', () => {
    const world = haltedAtASignOffHook();
    world.board.moveTicketPastApproval('001', 'Read the report', null, NO_BODY_GAPS, AT);
    expect(world.board.movesByHandOf('001').map((move) => [move.move, move.reason])).toEqual([
      ['accept-red', 'Known to fail'],
      ['move-past-hook', 'Read the report'],
    ]);
  });
});

describe('a move by hand past ticket review', () => {
  test('readies the ticket without its sign-offs, logged with who and why, and shows on the ticket', () => {
    const world = ticketReviewWorld();
    const { logged } = world.board.moveTicketPastApproval('001', 'Filed from the example review', null, NO_BODY_GAPS, AT);
    expect(logged[0]?.kind === 'approval-moved-past' ? logged[0].fields : null).toEqual({ approval: 'approve-the-ticket', by: 'USER', reason: 'Filed from the example review' });
    expect(world.tickets[0]?.frontmatter.status).toBe('committed');
    expect(world.records.some((record) => record.kind === 'sign-off')).toBe(false);
    expect(world.board.movesByHandOf('001')).toMatchObject([{ move: 'move-past-approval', approval: 'approve-the-ticket', commit: null }]);
  });

  test('is refused without a reason, and where no approval waits, moving nothing', () => {
    const world = ticketReviewWorld();
    expect(refusalDetailOf(() => world.board.moveTicketPastApproval('001', '', null, NO_BODY_GAPS, AT)))
      .toMatchObject({ reason: 'approval-move-without-reason', approval: 'approve-the-ticket' });
    world.board.moveTicketPastApproval('001', 'Filed from the example review', null, NO_BODY_GAPS, AT);
    expect(refusalDetailOf(() => world.board.moveTicketPastApproval('001', 'Again', null, NO_BODY_GAPS, AT))).toMatchObject({ reason: 'no-approval-waits' });
    expect(world.board.movesByHandOf('001')).toHaveLength(1);
  });
});
