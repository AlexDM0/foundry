/**
 * User's moves by hand past an approval: a hook done by User passes without its sign-offs, ticket review readies the ticket, the approval of
 * a spec or a plan approves its document through an entry of the ticket's record, each logged with who and why and shown on the ticket; a
 * move without a reason, or where no approval waits, moves nothing. Approve the code's is pinned in `CodeApprovalMoves.spec.ts`.
 */
import { describe, expect, test } from 'bun:test';

import { boardFixture, refusalDetailOf, ticketFixture } from '../../testing/BoardFixtures.ts';
import { switchedDefinitionOf }                         from '../../testing/PipelineRecordsOfDefinition.ts';
import { ticketDocumentsFixture, versionOfTextFixture } from '../../testing/TicketDocumentFixtures.ts';
import type { SignOffHook }                             from './@types/Pipeline.ts';
import type { PlaybookStep }                            from './@types/PlaybookStep.ts';
import type { ArtifactVersionEntry, TicketRecordEntry } from './@types/TicketRecord.ts';
import type { Board }                                   from './Board.ts';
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

const NUMBERED_SPEC = '# Example spec\n\n## Acceptance\n\nA1. Alex Example sees the basket.\n';

const PLAN_TEXT = '# Example plan\n\n## Files\n\nWork belongs in: apps/web/src/Basket.ts\n';

/** Draft `004` on the spec-then-plan route, its spec at version 1 called ready, with the plan given called ready too where it is. */
function documentsAwaitingApproval(planText: string | null): Board {
  const { board } = boardFixture({
    tickets:         [ticketFixture({ id: '004', status: 'draft' })],
    definition:      switchedDefinitionOf({ route: 'spec-then-plan' }),
    ticketDocuments: [ticketDocumentsFixture('004', [
      { kind: 'spec', texts: [NUMBERED_SPEC], readyAtNumber: 1 },
      ...(planText === null ? [] : [{ kind: 'plan' as const, texts: [planText], readyAtNumber: 1 }]),
    ])],
  });
  return board;
}

describe('a move by hand past the approval of a spec or a plan', () => {
  test('records the move on the ticket\'s record and approves the spec at its head, logged with who and why', () => {
    const board = documentsAwaitingApproval(null);
    expect(board.approvalWaitOf('004')?.approvalRowId).toBe('approve-the-spec');

    const { logged } = board.moveTicketPastApproval('004', 'Read it with the example team', null, NO_BODY_GAPS, AT);

    expect(logged.map((record) => record.kind)).toEqual(['approval-moved-past', 'ticket-document-approved']);
    expect(logged[0]?.kind === 'approval-moved-past' ? logged[0].fields : null).toEqual({ approval: 'approve-the-spec', by: 'USER', reason: 'Read it with the example team' });
    expect(board.queuedArtifactWrites().tickets[0]?.entries).toEqual([{
      entry:         'approval-moved-past',
      approvalRowId: 'approve-the-spec',
      fileName:      'spec.md',
      version:       versionOfTextFixture(NUMBERED_SPEC),
      reason:        'Read it with the example team',
      userId:        'USER',
      at:            AT,
    }]);
    expect(board.ticketDocuments().standingOf('004', 'spec')).toBe('approved');
    expect(board.approvalWaitOf('004')).toBeNull();
    expect(board.movesByHandOf('004')).toMatchObject([{ move: 'move-past-approval', approval: 'approve-the-spec', reason: 'Read it with the example team' }]);
  });

  test('past the plan readies the draft once the spec stands approved too', () => {
    const board = documentsAwaitingApproval(PLAN_TEXT);
    board.moveTicketPastApproval('004', 'Spec read in the meeting', null, NO_BODY_GAPS, AT);
    expect(board.approvalWaitOf('004')?.approvalRowId).toBe('approve-the-plan-and-test-criteria');

    const { logged } = board.moveTicketPastApproval('004', 'Plan read in the meeting', null, NO_BODY_GAPS, AT);

    expect(logged.map((record) => record.kind)).toContain('ticket-committed');
    expect(board.tickets()[0]?.frontmatter.status).toBe('committed');
  });

  test('is refused without a reason, recording nothing', () => {
    const board = documentsAwaitingApproval(null);
    expect(refusalDetailOf(() => board.moveTicketPastApproval('004', ' ', null, NO_BODY_GAPS, AT)))
      .toMatchObject({ reason: 'approval-move-without-reason', approval: 'approve-the-spec' });
    expect(board.queuedArtifactWrites().tickets).toEqual([]);
  });
});

describe('the moves by hand the Board offers on a ticket', () => {
  const UNREAD_BRANCH = { branchCommit: null, commitsBehind: null } as const;

  test('are the move past the approval of a spec waiting for its sign-off, and none once it is moved past', () => {
    const board = documentsAwaitingApproval(null);
    expect(board.movesByHandOfferedOf('004', UNREAD_BRANCH)).toEqual([{ move: 'move-past-approval', approval: 'approve-the-spec' }]);
    board.moveTicketPastApproval('004', 'Read it with the example team', null, NO_BODY_GAPS, AT);
    expect(board.movesByHandOfferedOf('004', UNREAD_BRANCH)).toEqual([]);
  });

  test('are a hook\'s run again and accept of its red where it said no and halts for User', () => {
    const version = versionWithHooks({ 'after-the-build': [scriptHookOf('hook-1', { whenItSaysNo: { kind: 'halts-for-you' } })] });
    const world = hookRunWorldOf({ version, ticket: { status: 'in-progress', branch: 'forge/001' } });
    world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: handedOverAt(HANDED_OVER_COMMIT) }, AT);
    expect(world.board.movesByHandOfferedOf('001', UNREAD_BRANCH)).toEqual([{ move: 'move-past-hook', hookId: 'hook-1' }]);
    world.follow();
    world.endRun({ outcome: 'said-no', findings: ['The example check failed'] });
    expect(world.board.movesByHandOfferedOf('001', UNREAD_BRANCH)).toEqual([
      { move: 'run-hook-again', hookId: 'hook-1' },
      { move: 'accept-red', hookId: 'hook-1' },
    ]);
  });

  test('are the move past a hook done by User the ticket halts at', () => {
    expect(haltedAtASignOffHook().board.movesByHandOfferedOf('001', UNREAD_BRANCH)).toContainEqual({ move: 'move-past-approval', approval: 'hook-2' });
  });
});
