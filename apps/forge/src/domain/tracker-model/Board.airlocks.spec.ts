/**
 * The Airlock's claim on the board: the queue is re-derived inside the hold, so a higher priority is never jumped and a slot never claimed
 * twice; a green is current only under its recorded phase hash, else it fails closed. With merge approval on, the order of User's
 * approvals of the code and moves by hand past it alone sets the train, while the tickets still waiting keep their queued order.
 */
import { describe, expect, test } from 'bun:test';

import {
  boardFixture,
  epicFixture,
  refusalDetailOf,
  ticketFixture
}                                                     from '../../testing/BoardFixtures.ts';
import { approveTheCodeOf, EXAMPLE_APPROVED_COMMIT }        from '../../testing/CodeApprovalQueue.ts';
import { EXAMPLE_GREEN_TREE, queueOnCurrentGreen }          from '../../testing/GreenQueue.ts';
import { GATE_PHASES }                                      from './@types/GatePhase.ts';
import type { BranchCommitOf, BranchTreeOf, MergeTargetOf } from './AirlockClaims.ts';
import { AppliedPipelineUtil }                              from './utils/AppliedPipelineUtil.ts';
import { TicketLineUtil }                                   from './utils/TicketLineUtil.ts';

const AT = '2026-10-28T10:00:00+01:00';

const targetOf: MergeTargetOf = (line) => TicketLineUtil.targetBranchOf(line, { mainLine: 'main', trackBranchPrefix: 'track-' });

const branchTreeOf: BranchTreeOf = () => EXAMPLE_GREEN_TREE;

const branchCommitOf: BranchCommitOf = () => EXAMPLE_APPROVED_COMMIT;

const OTHER_TREE = '1111111111111111111111111111111111111111';

describe('admitting only a current green to the Airlock', () => {
  test('a queued ticket whose branch HEAD tree is not its green tree is no candidate, and waits for a gate run instead', () => {
    const board = queuedBoard();
    const movedTree: BranchTreeOf = (ticketId) => (ticketId === '002' ? OTHER_TREE : EXAMPLE_GREEN_TREE);
    expect(board.mergeCandidatesOf('main', targetOf, movedTree, branchCommitOf).map((candidate) => candidate.ticketId)).toEqual(['001', '003']);
    expect(board.ticketsAwaitingGreenOf('main', targetOf, movedTree)).toEqual([{ ticketId: '002', queued: true }]);
    expect(refusalDetailOf(() => board.claimAirlock(claimOf('002'), targetOf, movedTree, branchCommitOf, AT)))
      .toEqual({ reason: 'merge-candidate-not-queued', ticketId: '002', target: 'main' });
  });

  test('a changed pipeline makes every recorded green stale: no candidate is admitted, and every queued ticket waits for a gate run', () => {
    const board = queuedBoard();
    board.addGate({ name: 'tests', run: 'bun test' }, AT);
    expect(board.mergeCandidatesOf('main', targetOf, branchTreeOf, branchCommitOf)).toEqual([]);
    expect(board.ticketsAwaitingGreenOf('main', targetOf, branchTreeOf).map((awaiting) => awaiting.ticketId)).toEqual(['001', '002', '003']);
  });

  test('queuing is refused unless the green is current on the HEAD tree given, and a red run removes the green', () => {
    const board = queuedBoard();
    board.setTicketMergeQueued('001', false, AT);
    const refusal = refusalDetailOf(() => board.queueTicketForMerge('001', 'main', OTHER_TREE, AT));
    expect(refusal).toEqual({ reason: 'merge-queue-without-a-current-green', ticketId: '001', headTree: OTHER_TREE });
    board.recordPipelineJudgedBy('001', null, board.gateRunStampOf('001', 'review'), AT);
    expect(board.greenIsCurrent('001', EXAMPLE_GREEN_TREE, 'review')).toBe(false);
    expect(refusalDetailOf(() => board.queueTicketForMerge('001', 'main', EXAMPLE_GREEN_TREE, AT))).toMatchObject({ reason: 'merge-queue-without-a-current-green' });
  });
});

describe('the phase of a green', () => {
  test('a gate run records its phase and that phase\'s hash on the row, and no pipeline removes both with the green', () => {
    const { board, progress } = queuedFixture();
    const pipeline            = board.appliedPipeline();
    if (pipeline === null) throw new Error('the fixture stores a pipeline');
    expect(progress.tasks[0]).toMatchObject({ greenPhase: 'review', pipelineHash: AppliedPipelineUtil.phaseHashOf(pipeline, 'review'), greenTree: EXAMPLE_GREEN_TREE });

    board.recordPipelineJudgedBy('001', EXAMPLE_GREEN_TREE, board.gateRunStampOf('001', 'merge'), AT);
    expect(progress.tasks[0]).toMatchObject({ greenPhase: 'merge', pipelineHash: AppliedPipelineUtil.phaseHashOf(pipeline, 'merge') });
  });

  test('a gate run records the stamp it read at its start, so a pipeline reordered while it ran leaves its green not current', () => {
    const { board, progress } = queuedFixture();
    board.addGate({ name: 'tests', run: 'bun test' }, AT, ['review']);
    board.addGate({ name: 'lint', run: 'bun run lint' }, AT, ['review']);
    const stampAtTheStart = board.gateRunStampOf('001', 'review');
    if (stampAtTheStart === null) throw new Error('the fixture stores a pipeline');
    board.orderPhaseGates('review', ['lint', 'tests'], AT);

    board.recordPipelineJudgedBy('001', EXAMPLE_GREEN_TREE, stampAtTheStart, AT);

    expect(progress.tasks[0]).toMatchObject({ greenPhase: 'review', pipelineHash: stampAtTheStart.phaseHash, greenTree: EXAMPLE_GREEN_TREE });
    expect(board.greenIsCurrent('001', EXAMPLE_GREEN_TREE, 'review')).toBe(false);
  });

  test('a gate run that read no pipeline removes the row\'s phase, hash and green', () => {
    const { board, progress } = queuedFixture();

    board.recordPipelineJudgedBy('001', EXAMPLE_GREEN_TREE, null, AT);

    expect(progress.tasks[0]?.pipelineHash).toBeUndefined();
    expect(progress.tasks[0]?.greenPhase).toBeUndefined();
    expect(progress.tasks[0]?.greenTree).toBeUndefined();
  });

  test('a row with a pipelineHash and no greenPhase is stale: it is no candidate, it waits for a gate run, and it cannot be queued', () => {
    const { board, progress } = queuedFixture();
    const [row]               = progress.tasks;
    if (row === undefined) throw new Error('the fixture files a row for each ticket');
    delete row.greenPhase;

    expect(board.greenPhaseOf('001')).toBeNull();
    for (const phase of GATE_PHASES) expect(board.greenIsCurrent('001', EXAMPLE_GREEN_TREE, phase)).toBe(false);
    expect(board.mergeCandidatesOf('main', targetOf, branchTreeOf, branchCommitOf).map((candidate) => candidate.ticketId)).toEqual(['002', '003']);
    expect(board.ticketsAwaitingGreenOf('main', targetOf, branchTreeOf)).toEqual([{ ticketId: '001', queued: true }]);
    board.setTicketMergeQueued('001', false, AT);
    expect(refusalDetailOf(() => board.queueTicketForMerge('001', 'main', EXAMPLE_GREEN_TREE, AT))).toMatchObject({ reason: 'merge-queue-without-a-current-green' });
  });

  test('a green stays current in a phase whose gates are the ones it passed, and goes stale only where the gates changed', () => {
    const { board } = queuedFixture();
    board.addGate({ name: 'smoke', run: 'bun run smoke' }, AT, ['merge']);

    expect(board.greenIsCurrent('001', EXAMPLE_GREEN_TREE, 'review')).toBe(true);
    expect(board.greenIsCurrent('001', EXAMPLE_GREEN_TREE, 'build')).toBe(true);
    expect(board.greenIsCurrent('001', EXAMPLE_GREEN_TREE, 'merge')).toBe(false);
  });
});

function queuedBoard(): ReturnType<typeof boardFixture>['board'] {
  return queuedFixture().board;
}

function queuedFixture(): ReturnType<typeof boardFixture> {
  const fixture = boardFixture({
    tickets: [
      ticketFixture({ id: '001', status: 'in-review' }),
      ticketFixture({ id: '002', status: 'in-review', priority: 'high' }),
      ticketFixture({ id: '003', status: 'in-review', priority: 'low' }),
    ],
  });
  for (const ticketId of ['001', '002', '003']) queueOnCurrentGreen(fixture.board, ticketId, 'main', AT);
  return fixture;
}

function claimOf(ticketId: string): Parameters<ReturnType<typeof boardFixture>['board']['claimAirlock']>[0] {
  return {
    ticketId, target: 'main', targetTip: 'a'.repeat(40), branchTip: 'b'.repeat(40), predictedConflictFiles: []
  };
}

describe('claiming the main line\'s Airlock', () => {
  test('refuses higher-priority-queued while a strictly higher priority candidate waits, naming it', () => {
    const board = queuedBoard();
    const refusal = refusalDetailOf(() => board.claimAirlock(claimOf('001'), targetOf, branchTreeOf, branchCommitOf, AT));
    expect(refusal).toEqual({ reason: 'higher-priority-queued', ticketId: '001', queuedTicketIds: ['002'] });
  });

  test('takes the highest priority, writing the slot in its merge-in phase on the merge job it launches', () => {
    const board = queuedBoard();
    const { job } = board.claimAirlock(claimOf('002'), targetOf, branchTreeOf, branchCommitOf, AT);
    expect(job).toMatchObject({
      kind:      'merge',
      state:     'merging',
      ticketIds: ['002'],
      airlock:   {
        target: 'main', targetTip: 'a'.repeat(40), branchTip: 'b'.repeat(40), phase: 'merge-in'
      }
    });
  });

  test('refuses airlock-held while a merge job holds the target, and a ticket not queued', () => {
    const board = queuedBoard();
    const { job } = board.claimAirlock(claimOf('002'), targetOf, branchTreeOf, branchCommitOf, AT);
    expect(refusalDetailOf(() => board.claimAirlock(claimOf('001'), targetOf, branchTreeOf, branchCommitOf, AT)))
      .toEqual({ reason: 'airlock-held', target: 'main', jobId: job.id });
    board.endJob(job.id, { outcome: 'landed' }, AT);
    board.setTicketMergeQueued('002', false, AT);
    const refusal = refusalDetailOf(() => board.claimAirlock(claimOf('002'), targetOf, branchTreeOf, branchCommitOf, AT));
    expect(refusal).toEqual({ reason: 'merge-candidate-not-queued', ticketId: '002', target: 'main' });
  });

  test('a candidate with a merge job of its own, or a landing-refused decision, is no candidate', () => {
    const board = queuedBoard();
    board.openDecision({
      kind:      'landing-refused',
      ticketIds: ['002'],
      jobId:     null,
      askedBy:   'hephaestus',
      requestId: null,
      questions: [{
        question: 'Example?', header: 'Example', multiSelect: false, options: []
      }],
      context: 'acceptance-unaccounted'
    }, AT);
    expect(board.mergeCandidatesOf('main', targetOf, branchTreeOf, branchCommitOf).map((candidate) => candidate.ticketId)).toEqual(['001', '003']);
  });
});

describe('the order of approving with merge approval on', () => {
  function acceptedInOrder(ticketIds: readonly string[]): ReturnType<typeof boardFixture>['board'] {
    const board = queuedBoard();
    board.setApproval('merge', true, AT);
    for (const ticketId of ticketIds) approveTheCodeOf(board, ticketId, AT);
    return board;
  }

  test('a candidate\'s readiness is the place of its first approval of the code in this pass, whatever its priority or its green', () => {
    const board = acceptedInOrder(['003', '001', '002']);
    const candidates = board.mergeCandidatesOf('main', targetOf, branchTreeOf, branchCommitOf);
    const readinessOf = (ticketId: string): number => candidates.find((candidate) => candidate.ticketId === ticketId)?.readiness ?? -1;
    expect(readinessOf('003')).toBeLessThan(readinessOf('001'));
    expect(readinessOf('001')).toBeLessThan(readinessOf('002'));
  });

  test('a ticket whose branch moved since its approval is no candidate, and is not claimed', () => {
    const board = acceptedInOrder(['001', '003']);
    const movedBranchOf: BranchCommitOf = (ticketId) => (ticketId === '001' ? OTHER_TREE : EXAMPLE_APPROVED_COMMIT);
    expect(board.mergeCandidatesOf('main', targetOf, branchTreeOf, movedBranchOf).map((candidate) => candidate.ticketId)).toEqual(['003']);
    expect(refusalDetailOf(() => board.claimAirlock(claimOf('001'), targetOf, branchTreeOf, movedBranchOf, AT))).toMatchObject({ reason: 'merge-candidate-not-queued' });
  });


  test('claims the first approved ticket though a higher priority is approved after it', () => {
    const board = acceptedInOrder(['003', '002']);
    expect(board.claimAirlock(claimOf('003'), targetOf, branchTreeOf, branchCommitOf, AT).job).toMatchObject({ kind: 'merge', ticketIds: ['003'] });
  });

  test('the tickets waiting at Approve the code keep the order they were queued in', () => {
    const board = acceptedInOrder(['002']);
    const waiting = board.ticketsAtApproveTheCodeOf('main', targetOf, branchTreeOf, branchCommitOf);
    expect(waiting.map((candidate) => candidate.ticketId)).toEqual(['001', '003']);
    expect((waiting[0]?.readiness ?? -1)).toBeLessThan(waiting[1]?.readiness ?? -1);
    expect((waiting[0]?.readiness ?? -1)).toBeGreaterThanOrEqual(0);
  });

  test('a ticket moved by hand past Approve the code is a candidate in the order of its move, taken at its branch\'s commit when claimed', () => {
    const board = acceptedInOrder(['003']);
    board.moveTicketPastApproval('001', 'Reviewed with the example team', { commit: EXAMPLE_APPROVED_COMMIT, tree: null, target: 'main' }, () => [], AT);
    approveTheCodeOf(board, '002', AT);
    const movedSinceBranchOf: BranchCommitOf = (ticketId) => (ticketId === '001' ? OTHER_TREE : EXAMPLE_APPROVED_COMMIT);
    const candidates = board.mergeCandidatesOf('main', targetOf, branchTreeOf, movedSinceBranchOf).toSorted((a, b) => a.readiness - b.readiness);
    expect(candidates.map((candidate) => candidate.ticketId)).toEqual(['003', '001', '002']);
    expect(board.codeApprovalStandingOf('001', { branchCommit: OTHER_TREE, commitsBehind: 1 })).toMatchObject({ stage: 'moved-by-hand', review: 0 });
    expect(board.claimAirlock({ ...claimOf('001'), branchTip: OTHER_TREE }, targetOf, branchTreeOf, movedSinceBranchOf, AT).job).toMatchObject({ ticketIds: ['001'] });
  });

  test('with merge approval off, priority still refuses a claim past a higher candidate', () => {
    const board = queuedBoard();
    expect(refusalDetailOf(() => board.claimAirlock(claimOf('003'), targetOf, branchTreeOf, branchCommitOf, AT))).toMatchObject({ reason: 'higher-priority-queued' });
  });
});

function trackBoard(): ReturnType<typeof boardFixture>['board'] {
  const { board } = boardFixture({
    epics:   [epicFixture({ key: 'example', track: { kind: 'normal' } })],
    tickets: [
      ticketFixture({
        id: '010', status: 'in-review', epics: ['example'], priority: 'high'
      }),
      ticketFixture({ id: '011', status: 'in-review' }),
    ],
  });
  queueOnCurrentGreen(board, '010', 'track-example', AT);
  queueOnCurrentGreen(board, '011', 'main', AT);
  board.setApproval('merge', true, AT);
  return board;
}

describe('a track\'s Airlock on the board', () => {
  test('a track ticket is a candidate of its track\'s target alone, and waits for no approval of the code with merge approval on', () => {
    const board = trackBoard();
    expect(board.mergeCandidatesOf('track-example', targetOf, branchTreeOf, branchCommitOf).map((candidate) => candidate.ticketId)).toEqual(['010']);
    expect(board.ticketsAtApproveTheCodeOf('track-example', targetOf, branchTreeOf, branchCommitOf)).toEqual([]);
    expect(board.mergeCandidatesOf('main', targetOf, branchTreeOf, branchCommitOf)).toEqual([]);
    expect(board.ticketsAtApproveTheCodeOf('main', targetOf, branchTreeOf, branchCommitOf).map((candidate) => candidate.ticketId)).toEqual(['011']);
  });

  test('merge approval applies to the main line only', () => {
    const board = trackBoard();
    expect(board.mergeApprovalAppliesTo('main', 'main')).toBe(true);
    expect(board.mergeApprovalAppliesTo('track-example', 'main')).toBe(false);
  });
});
