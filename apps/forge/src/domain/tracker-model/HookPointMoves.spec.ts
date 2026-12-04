/**
 * The moves of a ticket at a hook point and the five choke points. Each choke point refuses `ticket-at-a-hook-point` for a waiting ticket
 * and lets its twin through: the same move on the ticket between hook points, or the move the rule lets pass. The entry writes its pair
 * of records only where the ticket waits or an earlier pass waited, and the clear a move by hand makes logs what User did and why.
 */
import { describe, expect, test } from 'bun:test';

import { refusalDetailOf, taskFixture, ticketFixture }          from '../../testing/BoardFixtures.ts';
import { EXAMPLE_GREEN_TREE, queueOnCurrentGreen }              from '../../testing/GreenQueue.ts';
import type { HookPointName, TicketAtHookPoint }                from './@types/HookPoint.ts';
import type { Ticket, TicketStatus }                            from './@types/Ticket.ts';
import type { BoardRefusalDetail, HookPointGuardedMove }        from './BoardRefusal.ts';
import { HOOK_POINT_AT, hookPointWorldOf, type HookPointWorld } from './testing/HookPointWorld.ts';
import { jobFixture }                                           from './testing/LifecycleFixtures.ts';

const AT = HOOK_POINT_AT;

function waitingState(hookPoint: HookPointName): TicketAtHookPoint {
  return {
    hookPoint, entry: 'built', pipelineVersion: 1, enteredAt: AT, handedOver: { commit: null, tree: EXAMPLE_GREEN_TREE, target: 'main' }
  };
}

/** Ticket `001` in the status, with its row, waiting at the hook point when one is named. */
function ticketIn(status: TicketStatus, hookPoint: HookPointName | null): Ticket {
  const ticket = ticketFixture({ id: '001', status, task: 1 });
  if (hookPoint !== null) ticket.frontmatter.hookPoint = waitingState(hookPoint);
  return ticket;
}

function worldWith(status: TicketStatus, hookPoint: HookPointName | null, options: { reviewIsOn?: boolean } = {}): HookPointWorld {
  return hookPointWorldOf({
    tickets: [ticketIn(status, hookPoint)],
    tasks:   [taskFixture({ id: 1, ticket: '001', status: status === 'draft' || status === 'ready-for-review' ? 'committed' : status })],
    ...options,
  });
}

function refusalOfAWaitingTicket(move: HookPointGuardedMove, hookPoint: HookPointName = 'after-the-build'): BoardRefusalDetail {
  return {
    reason: 'ticket-at-a-hook-point', ticketId: '001', hookPoint, move
  };
}

describe('the launch of a job of the ticket', () => {
  test('is refused while the ticket waits, and launched between hook points', () => {
    const launch = {
      kind: 'build', role: 'builder', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    } as const;
    expect(refusalDetailOf(() => worldWith('committed', 'after-the-ticket').board.launchJob(launch, AT)))
      .toEqual(refusalOfAWaitingTicket('launch-job', 'after-the-ticket'));
    expect(worldWith('committed', null).board.launchJob(launch, AT).job.kind).toBe('build');
  });

  test('lets an effect reading through, which reads a document for User and moves nothing of the ticket', () => {
    const { board } = worldWith('in-review', 'after-the-review');
    const launched = board.launchJob({
      kind: 'effect-reading', role: 'effect-reader', ticketIds: ['001'], parentJobId: null, attempt: 1, target: null
    }, AT);
    expect(launched.job.kind).toBe('effect-reading');
  });
});

describe('a job of the ticket moved to running', () => {
  test('is refused for a phase job, and let through for a document agent finishing its own turn', () => {
    const world = worldWith('in-progress', 'after-the-build');
    world.progress.jobs = [
      jobFixture({
        id: 'J1', ticketIds: ['001'], state: 'interrupted', interruption: 'talos-lost'
      }),
      jobFixture({
        id: 'J2', kind: 'document-agent', role: 'spec-agent', ticketIds: ['001'], state: 'interrupted', interruption: 'talos-lost', target: null
      }),
    ];
    expect(refusalDetailOf(() => world.board.moveJob('J1', 'running', AT))).toEqual(refusalOfAWaitingTicket('run-job'));
    expect(world.board.moveJob('J2', 'running', AT).job.state).toBe('running');
  });

  test('runs the phase job of a ticket between hook points', () => {
    const world = worldWith('in-progress', null);
    world.progress.jobs = [jobFixture({
      id: 'J1', ticketIds: ['001'], state: 'interrupted', interruption: 'talos-lost'
    })];
    expect(world.board.moveJob('J1', 'running', AT).job.state).toBe('running');
  });
});

describe('the queue', () => {
  test('is refused while the ticket waits, its exit being the only queue, and queues a ticket between hook points', () => {
    expect(refusalDetailOf(() => queueOnCurrentGreen(worldWith('in-review', 'after-the-review').board, '001', 'main', AT)))
      .toEqual(refusalOfAWaitingTicket('queue-for-merge', 'after-the-review'));
    const between = worldWith('in-review', null).board;
    queueOnCurrentGreen(between, '001', 'main', AT);
    expect(between.ticketIsMergeQueued('001')).toBe(true);
  });
});

describe('a move into a later status', () => {
  test('is refused while the ticket waits, and a move back out of the flow is not', () => {
    expect(refusalDetailOf(() => worldWith('in-progress', 'after-the-build').board.moveTicket('001', 'in-review', { checksLegality: true }, AT)))
      .toEqual(refusalOfAWaitingTicket('move-status'));
    const abandoned = worldWith('in-progress', 'after-the-build').board.moveTicket('001', 'abandoned', { checksLegality: true, reason: 'Example reason' }, AT);
    expect(abandoned.ticket.frontmatter.status).toBe('abandoned');
  });

  test('refuses the commit, the submit, User\'s ready, a review pass and the release of a waiting ticket', () => {
    const draftWorld = (): HookPointWorld => worldWith('draft', 'after-the-spec-or-ticket-step');
    const refused = refusalOfAWaitingTicket('move-status', 'after-the-spec-or-ticket-step');
    expect(refusalDetailOf(() => draftWorld().board.readyDraftTickets(['001'], () => [], AT))).toEqual(refused);
    expect(refusalDetailOf(() => draftWorld().board.submitDraftTickets(['001'], () => [], AT))).toEqual(refused);
    expect(refusalDetailOf(() => draftWorld().board.readyTicketsOfUser(['001'], () => [], AT))).toEqual(refused);
    expect(refusalDetailOf(() => worldWith('in-review', 'after-the-review').board.rereviewTicket('001', AT)))
      .toEqual(refusalOfAWaitingTicket('move-status', 'after-the-review'));
    expect(refusalDetailOf(() => worldWith('in-review', 'after-approve-the-code').board.releaseTickets(['001'], { branch: 'main', commit: 'a'.repeat(40) }, AT)))
      .toEqual(refusalOfAWaitingTicket('move-status', 'after-approve-the-code'));
  });

  test('releases a ticket between hook points, which enters the hook point after the merge and, with no hooks, leaves it at once', () => {
    const { board, records } = worldWith('in-review', null);
    board.releaseTickets(['001'], { branch: 'main', commit: 'a'.repeat(40) }, AT);
    expect(board.hookPointOfTicket('001')).toBeNull();
    expect(records.map((record) => record.kind)).toEqual(['ticket-approved', 'ticket-delivered']);
  });
});

describe('the claim of a ticket', () => {
  test('is refused while the ticket waits, though no shipping path claims it, and claims it between hook points', () => {
    expect(refusalDetailOf(() => worldWith('committed', 'after-the-ticket').board.claimTickets(['001'], {}, AT)))
      .toEqual(refusalOfAWaitingTicket('claim', 'after-the-ticket'));
    expect(worldWith('committed', null).board.claimTickets(['001'], {}, AT).tickets[0]?.frontmatter.status).toBe('in-progress');
  });
});

describe('User\'s merge moves on a waiting ticket', () => {
  test('offer no ready, accept or update, and refuse the update in the domain', () => {
    const { board } = hookPointWorldOf({
      tickets: [ticketIn('in-review', 'after-approve-the-code')],
      tasks:   [taskFixture({
        id: 1, ticket: '001', status: 'in-review', mergeQueued: true
      })],
      mergeApprovalIsOn: true,
    });
    expect(board.ticketOffersOf('001', 'clean').kinds).not.toContain('merge-accept');
    expect(board.ticketOffersOf('001', 'clean').kinds).not.toContain('merge-update');
    expect(refusalDetailOf(() => board.refuseAMergeUpdateOfATicketNotWaiting('001'))).toEqual(refusalOfAWaitingTicket('merge-update', 'after-approve-the-code'));
  });

  test('offer no ready of a draft waiting after its ticket step, and offer it to a draft between hook points', () => {
    expect(worldWith('draft', 'after-the-spec-or-ticket-step').board.ticketOffersOf('001', null).kinds).not.toContain('ticket-ready');
    expect(worldWith('draft', null).board.ticketOffersOf('001', null).kinds).toContain('ticket-ready');
  });
});

describe('the entry', () => {
  test('of a ticket already waiting is refused, so no path enters a second hook point around the first', () => {
    const { board } = worldWith('committed', 'after-the-ticket');
    const reopened = { hookPoint: 'after-the-ticket', entry: 'reopened', handedOver: null } as const;
    expect(refusalDetailOf(() => board.enterHookPoint('001', reopened, AT))).toEqual(refusalOfAWaitingTicket('enter-hook-point', 'after-the-ticket'));
  });

  test('with hooks to run stores the state and logs the entry alone, the ticket keeping its status', () => {
    const world = worldWith('committed', null);
    world.lists.set('after-the-ticket', ['hook-1']);
    const entered = world.board.enterHookPoint('001', { hookPoint: 'after-the-ticket', entry: 'reopened', handedOver: null }, AT);
    expect(entered.logged).toEqual([{
      at: AT, kind: 'hook-point-entered', ticketId: '001', fields: { hookPoint: 'after-the-ticket', entry: 'reopened', pipelineVersion: 1 }
    }]);
    expect(world.board.hookPointOfTicket('001')).toEqual({
      hookPoint: 'after-the-ticket', entry: 'reopened', pipelineVersion: 1, enteredAt: AT, handedOver: null
    });
    expect(world.tickets[0]?.frontmatter.status).toBe('committed');
  });

  test('with no hooks writes nothing and stores nothing, unless an earlier pass of that hook point waited, whose pair it writes anew', () => {
    const world = worldWith('committed', null);
    expect(world.board.enterHookPoint('001', { hookPoint: 'after-the-ticket', entry: 'reopened', handedOver: null }, AT).logged).toEqual([]);
    expect(world.board.hookPointOfTicket('001')).toBeNull();

    world.lists.set('after-the-ticket', ['hook-1']);
    world.board.enterHookPoint('001', { hookPoint: 'after-the-ticket', entry: 'reopened', handedOver: null }, AT);
    world.board.clearHookPoint('001', { how: 'reopened' }, AT);
    world.lists.set('after-the-ticket', []);
    const passedEmpty = world.board.enterHookPoint('001', { hookPoint: 'after-the-ticket', entry: 'reopened', handedOver: null }, AT);
    expect(passedEmpty.logged.map((record) => record.kind)).toEqual(['hook-point-entered', 'hook-point-left']);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
  });

  test('of a dormant hook point waits for nothing, whatever its list holds', () => {
    const world = worldWith('in-review', null, { reviewIsOn: false });
    world.lists.set('after-the-review', ['hook-1']);
    world.board.enterHookPoint('001', { hookPoint: 'after-the-review', entry: 'reviewed', handedOver: null }, AT);
    expect(world.board.hookPointOfTicket('001')).toBeNull();
  });
});

describe('the clear a move by hand makes', () => {
  test('logs how the ticket left, the status set by hand and the command\'s reason', () => {
    const { board, tickets } = worldWith('in-progress', 'after-the-build');
    const cleared = board.clearHookPoint('001', { how: 'set-by-hand', status: 'committed', reason: 'Example reason' }, AT);
    expect(cleared.logged).toEqual([{
      at:       AT,
      kind:     'hook-point-left',
      ticketId: '001',
      fields:   {
        hookPoint: 'after-the-build', how: 'set-by-hand', status: 'committed', reason: 'Example reason'
      }
    }]);
    expect(tickets[0]?.frontmatter.hookPoint).toBeUndefined();
  });

  test('logs nothing for a ticket at no hook point, as only a stored state is cleared', () => {
    expect(worldWith('in-progress', null).board.clearHookPoint('001', { how: 'abandoned' }, AT).logged).toEqual([]);
  });
});

describe('the lists of a ticket\'s hook points', () => {
  test('are empty behind it where it passed without waiting, its newest wait\'s where it waited, and the version it would read ahead', () => {
    const world = worldWith('in-review', null, { reviewIsOn: true });
    for (const hookPoint of ['after-the-ticket', 'after-the-build', 'after-the-review'] as const) world.lists.set(hookPoint, ['hook-1']);
    world.board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: null }, AT);
    world.board.clearHookPoint('001', { how: 'set-by-hand', status: 'in-review' }, AT);
    const { hookPoints } = world.board.ticketPipelineViewOf('001');
    expect(hookPoints['after-the-ticket']).toEqual({ pipelineVersion: null, hooks: [] });
    expect(hookPoints['after-the-build']).toEqual({ pipelineVersion: 1, hooks: ['hook-1'] });
    expect(hookPoints['after-the-review']).toEqual({ pipelineVersion: 1, hooks: ['hook-1'] });
  });

  test('are empty where its newest pass names a version in which the hook point is dormant, as no hook ran there', () => {
    const waitedWithTheReviewOn = worldWith('in-review', null, { reviewIsOn: true });
    waitedWithTheReviewOn.lists.set('after-the-review', ['hook-1']);
    waitedWithTheReviewOn.board.enterHookPoint('001', { hookPoint: 'after-the-review', entry: 'reviewed', handedOver: null }, AT);
    const reviewOff = hookPointWorldOf({
      tickets:          [ticketIn('reviewed', null)],
      tasks:            [taskFixture({ id: 1, ticket: '001', status: 'reviewed' })],
      lists:            { 'after-the-review': ['hook-1'] },
      storedLogRecords: waitedWithTheReviewOn.records,
    });
    expect(reviewOff.board.ticketPipelineViewOf('001').hookPoints['after-the-review']).toEqual({ pipelineVersion: 1, hooks: [] });
  });

  test('are the present wait\'s at the hook point it waits at', () => {
    const world = worldWith('in-progress', 'after-the-build');
    world.lists.set('after-the-build', ['hook-2']);
    expect(world.board.ticketPipelineViewOf('001').hookPoints['after-the-build']).toEqual({ pipelineVersion: 1, hooks: ['hook-2'] });
  });
});
