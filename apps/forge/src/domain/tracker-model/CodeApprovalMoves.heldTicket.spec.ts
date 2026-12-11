/**
 * A held ticket at the approval of the code, whose record cannot be used or reached: its four `code` moves are refused and not offered,
 * as a sign-off of its files is refused, the Playbook starts no review and launches no bring-up for it, and it is no merge candidate. It
 * stays queued, so once its record reads again it goes on in its place. Each hold is a fresh Board from what the holds before it stored.
 */
import { describe, expect, test } from 'bun:test';

import { boardFixture, refusalDetailOf, ticketFixture } from '../../testing/BoardFixtures.ts';
import { EXAMPLE_GREEN_TREE, queueOnCurrentGreen }      from '../../testing/GreenQueue.ts';
import { switchedDefinitionOf }                         from '../../testing/PipelineRecordsOfDefinition.ts';
import type { CodeBranchReading }                       from './@types/CodeApproval.ts';
import type { LogRecord }                               from './@types/LogRecord.ts';
import type { PlaybookStep }                            from './@types/PlaybookStep.ts';
import type { Task }                                    from './@types/Task.ts';
import type { Ticket }                                  from './@types/Ticket.ts';
import type { TicketRecordReading }                     from './@types/TicketRecord.ts';
import type { Board }                                   from './Board.ts';
import { FIXTURE_LIMITS, FIXTURE_OBSERVATIONS }         from './testing/LifecycleFixtures.ts';

const AT = '2026-12-11T10:00:00+01:00';
const FIRST_COMMIT = 'c0de0000000000000000000000000000000000a1';
const SECOND_COMMIT = 'c0de0000000000000000000000000000000000a2';
const MAIN_LINE_COMMIT = 'c0de0000000000000000000000000000000000f0';
const DEFINITION = switchedDefinitionOf({ reviewPhaseIsOn: false, codeApprover: 'you-approve-the-code' });

const UNREACHABLE: TicketRecordReading = { verdict: 'unreachable', reason: 'the storage is not installed' };

function readRecordOf(ticketId: string): TicketRecordReading {
  return { verdict: 'read', record: { formatVersion: 1, ticketNumber: ticketId, entries: [] } };
}

const commitOfTicket: Readonly<Record<string, string>> = { '001': FIRST_COMMIT, '002': SECOND_COMMIT };

function branchCommitOf(ticketId: string): string | null {
  return Object.hasOwn(commitOfTicket, ticketId) ? commitOfTicket[ticketId] ?? null : null;
}

/** What a hold stored: the tickets, the rows and the log so far. */
interface StoredHold {
  tickets: Ticket[];
  tasks:   Task[];
  log:     readonly LogRecord[];
}

interface Hold {
  board:  Board;
  /** What this hold stored, for the next. */
  stored: () => StoredHold;
}

/** A hold over what the last one stored, with ticket `001`'s record read as `firstTicketReading`. */
function holdOf(stored: StoredHold, firstTicketReading: TicketRecordReading): Hold {
  const fixture = boardFixture({
    tickets:              structuredClone(stored.tickets),
    tasks:                structuredClone(stored.tasks),
    definition:           DEFINITION,
    storedLogRecords:     stored.log,
    ticketRecordReadings: new Map([['001', firstTicketReading], ['002', readRecordOf('002')]]),
  });
  fixture.progress.hephaestusState = 'running';
  return {
    board:  fixture.board,
    stored: () => ({ tickets: fixture.tickets, tasks: fixture.progress.tasks, log: [...stored.log, ...fixture.records] }),
  };
}

/** Tickets `001` and `002` reviewed on main and queued under Approve the code, each waiting for User's choice. */
function queuedHold(): Hold {
  const first = holdOf({
    tickets: [ticketFixture({ id: '001', status: 'in-review' }), ticketFixture({ id: '002', status: 'in-review' })],
    tasks:   [],
    log:     [],
  }, readRecordOf('001'));
  queueOnCurrentGreen(first.board, '001', 'main', AT);
  queueOnCurrentGreen(first.board, '002', 'main', AT);
  return first;
}

function approve(board: Board, ticketId: string, commit: string): void {
  board.approveTheCode(ticketId, {
    commit, tree: null, target: 'main', notes: { version: 'e'.repeat(64), byteCount: 0, content: new Uint8Array() },
  }, AT);
}

function stepsOf(board: Board, readings: ReadonlyMap<string, CodeBranchReading>): readonly PlaybookStep[] {
  return board.followPlaybook({ ...FIXTURE_LIMITS, now: AT }, { ...FIXTURE_OBSERVATIONS, codeBranchReadings: readings }, () => ({ questions: [], context: '' })).steps;
}

function codeApprovalStepsOf(steps: readonly PlaybookStep[]): readonly PlaybookStep[] {
  return steps.filter((step) => step.kind === 'start-code-review' || step.kind === 'launch-bring-up');
}

function candidateIdsOf(board: Board): string[] {
  return board.mergeCandidatesOf('main', () => 'main', () => EXAMPLE_GREEN_TREE, branchCommitOf).map((candidate) => candidate.ticketId);
}

const HELD = { reason: 'ticket-record-unusable', ticketId: '001', verdict: 'unreachable' } as const;
const BEHIND: CodeBranchReading = { branchCommit: FIRST_COMMIT, commitsBehind: 2 };

describe('a held ticket while it waits for User\'s choice', () => {
  test('refuses review-as-it-is, bring-up and bring-up-abandon, and its approval, as a sign-off is refused', () => {
    const held = holdOf(queuedHold().stored(), UNREACHABLE);
    expect(refusalDetailOf(() => held.board.reviewCodeAsItIs('001', BEHIND, AT))).toEqual(HELD);
    expect(refusalDetailOf(() => held.board.askCodeBringUp('001', BEHIND, MAIN_LINE_COMMIT, AT))).toEqual(HELD);
    expect(refusalDetailOf(() => held.board.abandonStalledBringUp('001', BEHIND, {
      resetTo: FIRST_COMMIT, leftAt: FIRST_COMMIT, commitsTakenOff: 0, droppedPaths: []
    }, AT))).toEqual(HELD);
    expect(refusalDetailOf(() => approve(held.board, '001', FIRST_COMMIT))).toEqual(HELD);
  });

  test('is offered none of those moves, and is offered them again once released', () => {
    const offersOf = (board: Board): readonly string[] => board.codeApprovalOffersOf('001', board.codeApprovalStandingOf('001', BEHIND));
    const held = holdOf(queuedHold().stored(), UNREACHABLE);
    expect(offersOf(held.board)).toEqual([]);
    expect(offersOf(holdOf(held.stored(), readRecordOf('001')).board)).toEqual(['code-review-as-it-is', 'code-bring-up']);
  });

  test('starts no review of a branch that is not behind, and starts it once released', () => {
    const upToDate = new Map([['001', { branchCommit: FIRST_COMMIT, commitsBehind: 0 }]]);
    const held = holdOf(queuedHold().stored(), UNREACHABLE);
    expect(codeApprovalStepsOf(stepsOf(held.board, upToDate))).toEqual([]);
    const released = holdOf(held.stored(), readRecordOf('001'));
    expect(codeApprovalStepsOf(stepsOf(released.board, upToDate))).toEqual([{
      kind: 'start-code-review', ticketId: '001', how: 'up-to-date', commit: FIRST_COMMIT, commitsBehind: 0
    }]);
  });

  test('launches no bring-up User asked for before the hold, and launches it once released', () => {
    const asking = queuedHold();
    asking.board.askCodeBringUp('001', BEHIND, MAIN_LINE_COMMIT, AT);
    const held = holdOf(asking.stored(), UNREACHABLE);
    expect(codeApprovalStepsOf(stepsOf(held.board, new Map([['001', BEHIND]])))).toEqual([]);
    const released = holdOf(held.stored(), readRecordOf('001'));
    expect(codeApprovalStepsOf(stepsOf(released.board, new Map([['001', BEHIND]])))).toEqual([{ kind: 'launch-bring-up', ticketId: '001' }]);
  });
});

describe('a held ticket in review at Approve the code', () => {
  /** Both tickets' reviews started; `001`'s code approved first, then `002`'s, so `001` lands first. */
  function approvedHold(): Hold {
    const reviewing = queuedHold();
    reviewing.board.startCodeReview('001', 'up-to-date', { branchCommit: FIRST_COMMIT, commitsBehind: 0 }, AT);
    reviewing.board.startCodeReview('002', 'up-to-date', { branchCommit: SECOND_COMMIT, commitsBehind: 0 }, AT);
    return reviewing;
  }

  test('refuses its approval and writes nothing', () => {
    const held = holdOf(approvedHold().stored(), UNREACHABLE);
    expect(refusalDetailOf(() => approve(held.board, '001', FIRST_COMMIT))).toEqual(HELD);
    expect(held.board.queuedArtifactWrites().tickets).toEqual([]);
  });

  test('is no merge candidate and cannot be claimed while held, and goes on in its place once released', () => {
    const approving = approvedHold();
    approve(approving.board, '001', FIRST_COMMIT);
    approve(approving.board, '002', SECOND_COMMIT);
    expect(candidateIdsOf(approving.board)).toEqual(['001', '002']);

    const held = holdOf(approving.stored(), UNREACHABLE);
    expect(candidateIdsOf(held.board)).toEqual(['002']);
    expect(held.board.ticketIsMergeQueued('001')).toBe(true);
    const claim = {
      ticketId: '001', target: 'main', targetTip: 'a'.repeat(40), branchTip: FIRST_COMMIT, predictedConflictFiles: []
    };
    expect(refusalDetailOf(() => held.board.claimAirlock(claim, () => 'main', () => EXAMPLE_GREEN_TREE, branchCommitOf, AT)))
      .toEqual({ reason: 'merge-candidate-not-queued', ticketId: '001', target: 'main' });

    const released = holdOf(held.stored(), readRecordOf('001'));
    const candidates = released.board.mergeCandidatesOf('main', () => 'main', () => EXAMPLE_GREEN_TREE, branchCommitOf);
    expect([...candidates].sort((a, b) => a.readiness - b.readiness).map((candidate) => candidate.ticketId)).toEqual(['001', '002']);
  });
});
