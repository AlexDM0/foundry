/**
 * The questions about ticket dependencies: which ones still hold a ticket back, which tickets are ready to claim and in what order
 * (priority, then readiness, then id; priority never holds a ticket back), and whether a new list
 * would make tickets wait on each other in a circle. A loop has to be caught before it is written, because no order of work could ever settle it.
 */
import { describe, expect, test } from 'bun:test';

import type { TicketStatus }       from '../@types/Ticket.ts';
import type { TicketLine }         from '../@types/Track.ts';
import type { DependencyStanding } from './TicketDependencyUtil.ts';
import { TicketDependencyUtil }    from './TicketDependencyUtil.ts';

const {
  dependencySettlesFor,
  dependencyLoopFrom,
  readyTicketIdsOf,
  unsettledDependenciesOf,
  waitingOnOf,
} = TicketDependencyUtil;

const MAIN_LINE: TicketLine = { kind: 'main-line' };

const STANDING_BY_ID = new Map<string, DependencyStanding>([
  ['001', { status: 'reviewed', line: MAIN_LINE }],
  ['002', { status: 'delivered', line: MAIN_LINE }],
  ['003', { status: 'in-progress', line: MAIN_LINE }],
  ['004', { status: 'abandoned', line: MAIN_LINE }],
]);

/** The tickets of the readiness cases, all on the main line. */
function onTheMainLine<Ticket extends { id: string; status: TicketStatus }>(tickets: readonly Ticket[]): (Ticket & { line: TicketLine })[] {
  return tickets.map((ticket) => ({ ...ticket, line: MAIN_LINE }));
}

test('a reviewed or delivered ticket settles a dependency, and every other status keeps the ticket waiting', () => {
  expect(unsettledDependenciesOf(['001', '002', '003'], STANDING_BY_ID, MAIN_LINE)).toEqual(['003']);
});

// Abandoned work did not produce what the dependent ticket was waiting for, so the wait stays visible.
test('an abandoned dependency still holds the ticket back', () => {
  expect(unsettledDependenciesOf(['004'], STANDING_BY_ID, MAIN_LINE)).toEqual(['004']);
});

test('a dependency on a ticket that cannot be found counts as unsettled', () => {
  expect(unsettledDependenciesOf(['009'], STANDING_BY_ID, MAIN_LINE)).toEqual(['009']);
});

test('a ticket still to be worked on waits on the dependencies not yet reviewed or delivered', () => {
  expect(waitingOnOf({ status: 'committed', dependsOn: ['001', '003'] }, STANDING_BY_ID, MAIN_LINE)).toEqual(['003']);
  expect(waitingOnOf({ status: 'in-progress', dependsOn: ['004'] }, STANDING_BY_ID, MAIN_LINE)).toEqual(['004']);
  expect(waitingOnOf({ status: 'committed' }, STANDING_BY_ID, MAIN_LINE)).toEqual([]);
});

// A closed ticket's list is history; showing it as waiting would suggest work that is not coming.
test('a reviewed, delivered or abandoned ticket waits on nothing, whatever its list holds', () => {
  for (const status of ['reviewed', 'delivered', 'abandoned'] as const) {
    expect(waitingOnOf({ status, dependsOn: ['003', '009'] }, STANDING_BY_ID, MAIN_LINE), status).toEqual([]);
  }
});

test('a list that closes no loop comes back null', () => {
  const dependsOnById = new Map([['002', ['001']], ['003', ['002']]]);

  expect(dependencyLoopFrom('004', ['003'], dependsOnById)).toBeNull();
});

test('a ticket waiting on itself is a loop of one', () => {
  expect(dependencyLoopFrom('001', ['001'], new Map())).toEqual(['001', '001']);
});

test('a loop through other tickets is reported along the path that closes it', () => {
  const dependsOnById = new Map([['002', ['003']], ['003', ['001']]]);

  expect(dependencyLoopFrom('001', ['002'], dependsOnById)).toEqual(['001', '002', '003', '001']);
});

test('the ticket being changed is judged by its new list, not by the one it has on disk', () => {
  const dependsOnById = new Map([['001', ['002']], ['002', []]]);

  expect(dependencyLoopFrom('002', ['001'], dependsOnById)).toEqual(['002', '001', '002']);
});

// What `status --json` hands a dispatcher as claimable: in-progress work and work waiting on anything unfinished must not appear.
test('only a committed ticket whose every dependency is reviewed or delivered is ready, and the ids come back lowest first', () => {
  const tickets = [
    { id: '010', status: 'committed' as const },
    { id: '002', status: 'delivered' as const },
    { id: '003', status: 'committed' as const, dependsOn: ['002'] },
    { id: '004', status: 'committed' as const, dependsOn: ['005'] },
    { id: '005', status: 'in-progress' as const },
    { id: '006', status: 'committed' as const, dependsOn: ['009'] },
  ];

  expect(readyTicketIdsOf(onTheMainLine(tickets))).toEqual(['003', '010']);
});

// A dispatcher takes the first ready id, so the order is the priority: high work filed late still goes first.
test('a high ticket is listed before every normal one, and each priority is lowest id first within itself', () => {
  const tickets = [
    { id: '001', status: 'committed' as const },
    { id: '002', status: 'committed' as const, priority: 'high' as const },
    { id: '003', status: 'committed' as const, priority: 'normal' as const },
    { id: '004', status: 'committed' as const, priority: 'high' as const },
  ];

  expect(readyTicketIdsOf(onTheMainLine(tickets))).toEqual(['002', '004', '001', '003']);
});

// Ready means build: priority only orders, so unsettled normal or high work holds no low ticket back.
test('a low ticket is ready beside normal and high work that is still owed, and listed after it', () => {
  const tickets = [
    { id: '001', status: 'committed' as const, priority: 'low' as const },
    { id: '002', status: 'committed' as const },
    { id: '003', status: 'in-review' as const, priority: 'high' as const },
    { id: '004', status: 'reviewed' as const },
  ];

  expect(readyTicketIdsOf(onTheMainLine(tickets))).toEqual(['002', '001']);
});

test('within a priority the ticket readied earlier comes first, before the id decides', () => {
  const tickets = [
    { id: '001', status: 'committed' as const },
    { id: '002', status: 'committed' as const },
    { id: '003', status: 'committed' as const, priority: 'high' as const },
  ];
  const readinessPositionByTicketId = new Map([['001', 9], ['002', 4], ['003', 12]]);

  expect(readyTicketIdsOf(onTheMainLine(tickets), readinessPositionByTicketId)).toEqual(['003', '002', '001']);
});

// A ticket readied before readiness was logged, under v16 or behind a clearing, has waited longest.
test('a ticket with no readiness position ranks before every positioned one of its priority, and ids order those without one', () => {
  const tickets = [
    { id: '001', status: 'committed' as const },
    { id: '002', status: 'committed' as const },
    { id: '003', status: 'committed' as const },
    { id: '004', status: 'committed' as const, priority: 'low' as const },
  ];

  expect(readyTicketIdsOf(onTheMainLine(tickets), new Map([['001', 0], ['004', 1]]))).toEqual(['002', '003', '001', '004']);
});

describe('when a dependency settles for a dependent, by the line of each', () => {
  const shop: TicketLine          = { kind: 'track', epicKey: 'example-shop' };
  const shopBringMainIn: TicketLine = { kind: 'track', epicKey: 'example-shop', merge: 'bring-main-in' };
  const search: TicketLine        = { kind: 'track', epicKey: 'example-search' };
  const rows: { claim: string; dependency: DependencyStanding; dependentLine: TicketLine; settles: boolean }[] = [
    {
      claim: 'a main-line dependency reviewed settles any dependent', dependency: { status: 'reviewed', line: MAIN_LINE }, dependentLine: search, settles: true
    },
    {
      claim: 'a main-line dependency delivered settles any dependent', dependency: { status: 'delivered', line: MAIN_LINE }, dependentLine: MAIN_LINE, settles: true
    },
    {
      claim:         'a track dependency landed on its track settles a dependent on that track',
      dependency:    { status: 'reviewed', line: shop },
      dependentLine: shopBringMainIn,
      settles:       true,
    },
    {
      claim: 'a track dependency landed on its track holds a main-line dependent', dependency: { status: 'reviewed', line: shop }, dependentLine: MAIN_LINE, settles: false
    },
    {
      claim: 'a track dependency landed on its track holds a dependent on another track', dependency: { status: 'reviewed', line: shop }, dependentLine: search, settles: false
    },
    {
      claim: 'a track dependency delivered to main settles any dependent', dependency: { status: 'delivered', line: shop }, dependentLine: search, settles: true
    },
    {
      claim: 'an abandoned dependency never settles', dependency: { status: 'abandoned', line: shop }, dependentLine: shop, settles: false
    },
    {
      claim: 'a dependency in review never settles', dependency: { status: 'in-review', line: MAIN_LINE }, dependentLine: MAIN_LINE, settles: false
    },
  ];
  for (const {
    claim, dependency, dependentLine, settles
  } of rows) {
    test(claim, () => {
      expect(dependencySettlesFor(dependency, dependentLine)).toBe(settles);
    });
  }
});
