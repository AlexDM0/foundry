/**
 * Filing, readying and submitting tickets around entities and networks. A relayed filing's hold is stored even when it refuses, so what a
 * filing cannot set is refused before the ticket is filed. With entities a ticket never reaches `committed` without one. A finding joins its
 * finders' track only when every finder is on that one track and it is not merging to main, else one track would wait on another.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import { afterEach, expect, test } from 'bun:test';

import type { Pipeline }         from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Ticket }           from '../../domain/tracker-model/@types/Ticket.ts';
import type { Board }            from '../../domain/tracker-model/Board.ts';
import { PipelineUtil }          from '../../domain/tracker-model/utils/PipelineUtil.ts';
import type { ControlCommandOf } from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }      from '../../shared/OperationRefusal.ts';
import {
  boardFixture,
  entityPipelineFixture,
  epicFixture,
  refusalDetailOf,
  ticketFixture
} from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                            from '../../testing/EchoedControlContext.ts';
import { NO_LISTED_TICKET_LOCATIONS, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import { createScratchDirectory, removeScratchDirectory }    from '../../testing/ScratchWorkspace.ts';
import type { BoardTransaction }                             from '../tracker/BoardTransaction.ts';
import { createLocalRecordAllocation }                       from '../tracker/LocalRecordAllocation.ts';
import { localStoreLayoutOf }                                from '../tracker/LocalStoreLayout.ts';
import { listTickets }                                       from '../tracker/TicketStore.ts';
import { workspacePathsFor }                                 from '../tracker/Workspace.ts';
import { ControlService }                                    from './ControlService.ts';

const AT = '2026-11-03T10:00:00+01:00';

const scratchDirectories: string[] = [];

afterEach(() => {
  for (const directory of scratchDirectories.splice(0)) removeScratchDirectory(directory);
});

function filingCommand(network: readonly string[]): ControlCommandOf<'ticket-add'> {
  return {
    kind:          'ticket-add',
    title:         'Example basket page',
    type:          'bug',
    dependsOn:     [],
    epics:         [],
    network:       [...network],
    introducedBy:  null,
    foundInReview: null,
    bodyText:      '## Report\nAlex Example saw the basket empty itself.\n',
  };
}

const COMPLETE_BODY = '## Acceptance\n\nA1. The basket keeps its items.\n\n## Brief\nWork belongs in: apps/web/src/basket/.\n';

function boardWithOneTicket(
  ticket = ticketFixture({ id: '001', status: 'committed' }),
  pipeline: Pipeline | undefined = undefined,
): { board: Board; change: BoardTransaction } {
  const root = createScratchDirectory('ticket-controls');
  scratchDirectories.push(root);
  const workspace = workspacePathsFor(root);
  mkdirSync(localStoreLayoutOf(workspace).ticketRecordsFolder, { recursive: true });
  const { board } = boardFixture({ tickets: [ticket], ...(pipeline === undefined ? {} : { pipeline }) });
  const change = {
    board, workspace, at: AT, records: createLocalRecordAllocation(workspace, board, NO_UNREADABLE_RECORDS, NO_LISTED_TICKET_LOCATIONS), unreadableRecords: NO_UNREADABLE_RECORDS
  } as unknown as BoardTransaction;
  return { board, change };
}

test('a filing naming a domain that is not public is refused before the ticket is filed, so no ticket is left behind', () => {
  const { board, change } = boardWithOneTicket();
  expect(refusalDetailOf(() => ControlService.apply(filingCommand(['example.com', 'localhost']), change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'network-domain-not-public', ticketId: '002', domains: ['localhost'] });
  expect(board.tickets().map((ticket) => ticket.frontmatter.id)).toEqual(['001']);
});

test('a filing naming only blank domains is refused as no change before the ticket is filed', () => {
  const { board, change } = boardWithOneTicket();
  expect(refusalDetailOf(() => ControlService.apply(filingCommand([' ']), change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'network-unchanged', ticketId: '002', domains: [] });
  expect(board.tickets().map((ticket) => ticket.frontmatter.id)).toEqual(['001']);
});

test('a filing naming public domains files the ticket with its network set, normalised', () => {
  const { board, change } = boardWithOneTicket();
  ControlService.apply(filingCommand(['Example.COM']), change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('002')?.frontmatter.network).toEqual(['example.com']);
});

test('a filing naming an entity in a forge without entities is refused before the ticket is filed', () => {
  const { board, change } = boardWithOneTicket();
  expect(refusalDetailOf(() => ControlService.apply({ ...filingCommand([]), entity: 'web' }, change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({
      reason: 'unknown-entity', ticketId: '002', entity: 'web', entityKeys: []
    });
  expect(board.tickets().map((ticket) => ticket.frontmatter.id)).toEqual(['001']);
});

test('a filing naming an entity of the pipeline files the ticket in it, logging only the filing', () => {
  const { board, change } = boardWithOneTicket(undefined, entityPipelineFixture());
  const applied = ControlService.apply({ ...filingCommand([]), entity: 'web' }, change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('002')?.frontmatter.entity).toBe('web');
  expect(applied.result.logged.map((record) => record.kind)).toEqual(['ticket-filed']);
});

test('ticket ready in a forge with entities refuses every named draft without one, naming each, and readies nothing', () => {
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', status: 'draft' }), entityPipelineFixture());
  board.fileTicket(ticketFixture({ id: '002', status: 'draft', entity: 'web' }), change.at);
  board.fileTicket(ticketFixture({ id: '003', status: 'draft' }), change.at);
  expect(refusalDetailOf(() => ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1', '2', '3'] }, change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'ticket-without-entity', ticketIds: ['001', '003'] });
  expect(board.tickets().map((ticket) => ticket.frontmatter.status)).toEqual(['draft', 'draft', 'draft']);
});

test('ticket submit with ticket review off in a forge with entities refuses a complete draft without one; with review on it waits for review', () => {
  const reviewOff = boardWithOneTicket(ticketFixture({ id: '001', status: 'draft' }), { ...entityPipelineFixture(), approvals: { tickets: false } });
  reviewOff.board.editTicket('001', { body: { text: COMPLETE_BODY, appends: false }, writtenBy: 'command' }, AT);
  expect(refusalDetailOf(() => ControlService.apply({ kind: 'ticket-submit', ticketReferences: ['1'] }, reviewOff.change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'ticket-without-entity', ticketIds: ['001'] });
  expect(reviewOff.board.ticketByReference('001')?.frontmatter.status).toBe('draft');

  const reviewOn = boardWithOneTicket(ticketFixture({ id: '001', status: 'draft' }), entityPipelineFixture());
  reviewOn.board.editTicket('001', { body: { text: COMPLETE_BODY, appends: false }, writtenBy: 'command' }, AT);
  ControlService.apply({ kind: 'ticket-submit', ticketReferences: ['1'] }, reviewOn.change, ECHOED_CONTROL_CONTEXT);
  expect(reviewOn.board.ticketByReference('001')?.frontmatter.status).toBe('ready-for-review');
});

test('ticket ready of a research draft without an entity is refused ticket-without-entity, and of one in the root entity readies it (E84)', () => {
  const researchBody = '## Acceptance\n\nA1. The report names each slow gate.\n\n## Brief\nWork belongs in: docs/research/.\n';
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', type: 'research', status: 'draft' }), entityPipelineFixture());
  board.editTicket('001', { body: { text: researchBody, appends: false }, writtenBy: 'command' }, AT);
  expect(refusalDetailOf(() => ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1'] }, change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'ticket-without-entity', ticketIds: ['001'] });
  expect(board.ticketByReference('001')?.frontmatter.status).toBe('draft');

  const researchInRoot = ticketFixture({
    id: '001', type: 'research', status: 'draft', entity: 'root'
  });
  const inRoot = boardWithOneTicket(researchInRoot, entityPipelineFixture());
  inRoot.board.editTicket('001', { body: { text: researchBody, appends: false }, writtenBy: 'command' }, AT);
  ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1'] }, inRoot.change, ECHOED_CONTROL_CONTEXT);
  expect(inRoot.board.ticketByReference('001')?.frontmatter.status).toBe('committed');
});

test('ticket ready readies a draft with an entity in a forge with entities, and a draft without one in a forge without entities', () => {
  const withEntities = boardWithOneTicket(ticketFixture({ id: '001', status: 'draft', entity: 'web' }), entityPipelineFixture());
  withEntities.board.editTicket('001', { body: { text: COMPLETE_BODY, appends: false }, writtenBy: 'command' }, AT);
  ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1'] }, withEntities.change, ECHOED_CONTROL_CONTEXT);
  expect(withEntities.board.ticketByReference('001')?.frontmatter.status).toBe('committed');

  const withoutEntities = boardWithOneTicket(ticketFixture({ id: '001', status: 'draft' }));
  withoutEntities.board.editTicket('001', { body: { text: COMPLETE_BODY, appends: false }, writtenBy: 'command' }, AT);
  ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1'] }, withoutEntities.change, ECHOED_CONTROL_CONTEXT);
  expect(withoutEntities.board.ticketByReference('001')?.frontmatter).not.toHaveProperty('entity');
  expect(withoutEntities.board.ticketByReference('001')?.frontmatter.status).toBe('committed');
});

test('an assignment stamped with a job is logged as the product owner\'s, and one without as User\'s', () => {
  const { board, change } = boardWithOneTicket(undefined, entityPipelineFixture());
  const command = {
    kind: 'ticket-entity', ticketReference: '#1', entity: 'web', reason: 'The basket page lives in the web app'
  } as const;
  const byProductOwner = ControlService.apply({ ...command, jobId: 'J7' }, change, ECHOED_CONTROL_CONTEXT);
  expect(byProductOwner.result.logged[0]?.fields).toEqual({ entity: 'web', reason: 'The basket page lives in the web app', by: 'product-owner' });

  const byUser = ControlService.apply({ ...command, entity: 'root', reason: 'It changes the lockfile' }, change, ECHOED_CONTROL_CONTEXT);
  expect(byUser.result.logged[0]?.fields).toEqual({ entity: 'root', reason: 'It changes the lockfile', by: 'user' });
  expect(board.ticketByReference('001')?.frontmatter.entity).toBe('root');
});

const OUTSIDE_BODY = '## Acceptance\n\nA1. The basket keeps its items.\n\n## Brief\n'
  + 'Work belongs in: `apps/web/src/Basket.ts`, `scripts/Release.ts:12-30` and `packages/design-system/Button.ts`.\n'
  + 'Out of bounds regardless: `apps/admin/`.\n';

/** The web app crossing into the design system, with the lockfile in its reach. */
function webCrossingPipeline(approvals: Pipeline['approvals'] = {}): Pipeline {
  const pipeline = entityPipelineFixture();
  const entities = pipeline.entities ?? {};
  const { web } = entities;
  if (web === undefined) throw new Error('The entity pipeline fixture names the web app.');
  return { ...pipeline, approvals, entities: { ...entities, web: { ...web, whitelist: ['design-system'], reach: ['/bun.lock'] } } };
}

function draftOfWeb(body: string, pipeline: Pipeline): { board: Board; change: BoardTransaction } {
  const fixture = boardWithOneTicket(ticketFixture({ id: '001', status: 'draft', entity: 'web' }), pipeline);
  fixture.board.editTicket('001', { body: { text: body, appends: false }, writtenBy: 'command' }, AT);
  return fixture;
}

test('E85: ticket ready refuses a draft whose Brief names work outside its entity, naming the paths, and readies nothing', () => {
  const { board, change } = draftOfWeb(OUTSIDE_BODY, webCrossingPipeline());
  expect(refusalDetailOf(() => ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1'] }, change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'work-outside-entity', ticketsOutside: [{ ticketId: '001', entity: 'web', paths: ['/scripts/Release.ts'] }] });
  expect(board.ticketByReference('001')?.frontmatter.status).toBe('draft');
});

test('E85: ticket submit refuses work outside the entity with ticket review on and off, and the draft stays a draft', () => {
  for (const tickets of [true, false]) {
    const { board, change } = draftOfWeb(OUTSIDE_BODY, webCrossingPipeline({ tickets }));
    expect(refusalDetailOf(() => ControlService.apply({ kind: 'ticket-submit', ticketReferences: ['1'] }, change, ECHOED_CONTROL_CONTEXT)), String(tickets))
      .toEqual({ reason: 'work-outside-entity', ticketsOutside: [{ ticketId: '001', entity: 'web', paths: ['/scripts/Release.ts'] }] });
    expect(board.ticketByReference('001')?.frontmatter.status).toBe('draft');
  }
});

test('E85: work in the entity\'s homes, a whitelisted package and its reach readies', () => {
  const body = OUTSIDE_BODY.replace('`scripts/Release.ts:12-30`', '`bun.lock`, `/bun.lock`');
  const { board, change } = draftOfWeb(body, webCrossingPipeline());
  ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1'] }, change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('001')?.frontmatter.status).toBe('committed');
});

test('a forge without entities readies a draft whatever files its Brief names', () => {
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', status: 'draft' }));
  board.editTicket('001', { body: { text: OUTSIDE_BODY, appends: false }, writtenBy: 'command' }, AT);
  ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1'] }, change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('001')?.frontmatter.status).toBe('committed');
});

/** Ticket `001` of the web app with job `J1` of `role` running on it, its stage's entity `jobEntity` when given. */
function finderAt(
  pipeline: Pipeline,
  launch: { role: 'builder' | 'reviewer'; jobEntity?: string; stage?: number },
): { board: Board; change: BoardTransaction } {
  const status = launch.role === 'builder' ? 'in-progress' : 'in-review';
  const fixture = boardWithOneTicket(ticketFixture({ id: '001', status, ...(pipeline.entities === undefined ? {} : { entity: 'web' }) }), pipeline);
  fixture.board.setHephaestusState('running', AT);
  fixture.board.launchJob({
    kind:        launch.role === 'builder' ? 'build' : 'review',
    role:        launch.role,
    ticketIds:   ['001'],
    parentJobId: null,
    attempt:     1,
    target:      'main',
    ...(launch.jobEntity === undefined ? {} : { entity: launch.jobEntity, stage: launch.stage ?? 1 }),
  }, AT);
  return fixture;
}

/** A finding as the Bouncer admits a worker's filing: low, no entity, stamped with the finder job and its tickets. */
function findingOf(bodyText: string): ControlCommandOf<'ticket-add'> {
  return {
    ...filingCommand([]), priority: 'low', bodyText, admission: { filedByJob: 'J1', finderTicketIds: ['001'] }
  };
}

const DESIGN_SYSTEM_FINDING_BODY = '## Acceptance\n\nA1. The button keeps its focus ring.\n\n## Brief\nWork belongs in: `packages/design-system/Button.ts`.\n';

const UNPLACED_FINDING_BODY = '## Acceptance\n\nA1. The basket keeps its items.\n\n## Brief\nThe basket empties itself on a reload.\n';

function withTicketReviewOff(pipeline: Pipeline): Pipeline {
  return { ...pipeline, approvals: { tickets: false } };
}

test('E85: a worker\'s finding naming work of several entities is judged in its finder\'s entity and refused before it is filed, leaving no ticket', () => {
  const { board, change } = finderAt(webCrossingPipeline(), { role: 'builder', jobEntity: 'web' });
  expect(refusalDetailOf(() => ControlService.apply(findingOf(OUTSIDE_BODY), change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'work-outside-entity', ticketsOutside: [{ ticketId: '002', entity: 'web', paths: ['/scripts/Release.ts'] }] });
  expect(board.tickets().map((ticket) => ticket.frontmatter.id)).toEqual(['001']);
});

test('E83: a web builder\'s finding naming the design system\'s file is filed for the design system, and with ticket review off reaches committed', () => {
  const { board, change } = finderAt(withTicketReviewOff(entityPipelineFixture()), { role: 'builder', jobEntity: 'web' });
  ControlService.apply(findingOf(DESIGN_SYSTEM_FINDING_BODY), change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('002')?.frontmatter).toMatchObject({ entity: 'design-system', status: 'committed', dependsOn: ['001'] });
});

test('E83: a finding naming no path is filed for its finder\'s entity, waiting for review with ticket review on', () => {
  const { board, change } = finderAt(entityPipelineFixture(), { role: 'builder', jobEntity: 'web' });
  ControlService.apply(findingOf(UNPLACED_FINDING_BODY), change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('002')?.frontmatter).toMatchObject({ entity: 'web', status: 'ready-for-review' });
});

test('E53: a stage 5 reviewer\'s low finding about a package\'s file is filed committed for the package with ticket review off', () => {
  const { board, change } = finderAt(withTicketReviewOff(webCrossingPipeline()), { role: 'reviewer', jobEntity: 'web', stage: 5 });
  ControlService.apply(findingOf(DESIGN_SYSTEM_FINDING_BODY), change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('002')?.frontmatter).toMatchObject({ entity: 'design-system', status: 'committed', priority: 'low' });
});

test('a finding that would reach committed without an entity is refused ticket-without-entity before it is filed, leaving no ticket', () => {
  const { board, change } = finderAt(withTicketReviewOff(entityPipelineFixture()), { role: 'builder' });
  expect(refusalDetailOf(() => ControlService.apply(findingOf(UNPLACED_FINDING_BODY), change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'ticket-without-entity', ticketIds: ['002'] });
  expect(board.tickets().map((ticket) => ticket.frontmatter.id)).toEqual(['001']);
});

test('a forge without entities files a worker\'s finding with no entity, whatever paths its Brief names', () => {
  const { board, change } = finderAt(withTicketReviewOff(PipelineUtil.minimalPipelineOf()), { role: 'builder' });
  ControlService.apply(findingOf(DESIGN_SYSTEM_FINDING_BODY), change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('002')?.frontmatter).not.toHaveProperty('entity');
  expect(board.ticketByReference('002')?.frontmatter.status).toBe('committed');
});

test('a filed ticket is the ticket the transaction\'s records answered, with the next free id', () => {
  const { board, change } = boardWithOneTicket();
  const answeredTickets: Ticket[] = [];
  const recordingChange: BoardTransaction = {
    ...change,
    records: {
      ...change.records,
      newTicket: (input) => {
        const answered = change.records.newTicket(input);
        answeredTickets.push(answered);
        return answered;
      },
    },
  };

  ControlService.apply(filingCommand([]), recordingChange, ECHOED_CONTROL_CONTEXT);

  expect(answeredTickets.map((ticket) => ticket.frontmatter.id)).toEqual(['002']);
  expect(board.tickets().find((ticket) => ticket.frontmatter.id === '002')).toBe(answeredTickets[0]);
});

/** A readable ticket file holding `id` 006, as the ticket writer stores a draft. */
const TICKET_SIX_TEXT = [
  '---',
  'id: "006"',
  'title: "Example checkout page"',
  'type: "ticket"',
  'status: "draft"',
  'filed: "2026-09-18T09:00:00+02:00"',
  'updated: "2026-09-18T09:00:00+02:00"',
  'started: null',
  'finished: null',
  'delivered: null',
  'abandonedAt: null',
  'task: null',
  '---',
  '',
].join('\n');

/** Ticket `001` on the Board, beside three ticket files the store cannot read, listed and keyed as the local adapter keys them. */
function boardBesideUnreadableTicketFiles(): BoardTransaction {
  const { change } = boardWithOneTicket();
  const { ticketRecordsFolder } = localStoreLayoutOf(change.workspace);
  writeFileSync(join(ticketRecordsFolder, '004-broken-by-hand.md'), 'A hand edit that lost the frontmatter.\n');
  writeFileSync(join(ticketRecordsFolder, '007.md'), 'A hand edit that lost the frontmatter.\n');
  writeFileSync(join(ticketRecordsFolder, '005-renamed-by-hand.md'), TICKET_SIX_TEXT);
  return { ...change, unreadableRecords: { ...NO_UNREADABLE_RECORDS, tickets: listTickets(change.workspace).unreadable } };
}

function operationRefusalOf(attempt: () => unknown): OperationRefusal {
  try {
    attempt();
  } catch (error) {
    if (error instanceof OperationRefusal) return error;
    throw error;
  }
  throw new Error('the command was not refused');
}

test.each([
  ['4', '004-broken-by-hand.md'],
  ['#7', '007.md'],
  ['005', '005-renamed-by-hand.md'],
])('a reference %s to a ticket file the store cannot read is unrepaired malformed-ticket-file naming %s', (reference, fileName) => {
  const change     = boardBesideUnreadableTicketFiles();
  const unreadable = change.unreadableRecords.tickets.find(({ location }) => location === join(localStoreLayoutOf(change.workspace).ticketRecordsFolder, fileName));
  if (unreadable === undefined) throw new Error(`the store listed no unreadable ${fileName}`);

  const refusal = operationRefusalOf(() => ControlService.apply({ kind: 'ticket-ready', ticketReferences: [reference] }, change, ECHOED_CONTROL_CONTEXT));

  expect(refusal.status).toBe('unrepaired');
  expect(refusal.detail).toEqual({
    kind: 'malformed-ticket-file', filePath: unreadable.location, line: unreadable.line, problem: unreadable.problem
  });
});

test('a reference to the id a renamed file holds finds no ticket: the file answers only for the number its name carries', () => {
  const change = boardBesideUnreadableTicketFiles();

  const refusal = operationRefusalOf(() => ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['6'] }, change, ECHOED_CONTROL_CONTEXT));

  expect(refusal.status).toBe('refused');
  expect(refusal.detail).toEqual({ kind: 'no-readable-ticket', reference: '6' });
});

test('ticket-deliver-by-hand with a live Hephaestus the context names is refused hephaestus-owns-the-lifecycle, asked for its data folder, and writes nothing', () => {
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', status: 'reviewed' }));
  const askedDataFolders: string[] = [];
  const liveHephaestusContext = {
    ...ECHOED_CONTROL_CONTEXT,
    liveHephaestusOf: (dataFolder: string) => {
      askedDataFolders.push(dataFolder);
      return { url: 'http://127.0.0.1:4100', hephaestusLockFilePath: '/example-agency/.agent-progress/hephaestus/lock-3.json' };
    },
  };
  const ticketsBefore = board.tickets();

  const refusal = operationRefusalOf(() => ControlService.apply({ kind: 'ticket-deliver-by-hand', ticketReference: '1' }, change, liveHephaestusContext));

  expect(refusal.status).toBe('refused');
  const hephaestusLockFilePath = '/example-agency/.agent-progress/hephaestus/lock-3.json';
  expect(refusal.detail).toEqual({ kind: 'hephaestus-owns-the-lifecycle', url: 'http://127.0.0.1:4100', hephaestusLockFilePath });
  expect(askedDataFolders).toEqual([change.workspace.trackerDirectory]);
  expect(board.tickets()).toEqual(ticketsBefore);
  expect(board.logRecordsSoFar()).toEqual([]);
});

test('ticket-deliver-by-hand with no live Hephaestus delivers the ticket', () => {
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', status: 'reviewed' }));

  ControlService.apply({
    kind: 'ticket-deliver-by-hand', ticketReference: '1', branch: 'ticket-001', commit: 'abc1234'
  }, change, ECHOED_CONTROL_CONTEXT);

  expect(board.ticketByReference('1')?.frontmatter.status).toBe('delivered');
});

/** Two finder tickets in review and the tracks `checkout` and `search`; `checkout` is frozen by an open merge ticket when asked. */
function findersOn(finderEpics: readonly (string | null)[], checkoutIsMerging = false): { board: Board; change: BoardTransaction } {
  const root = createScratchDirectory('ticket-controls');
  scratchDirectories.push(root);
  const workspace = workspacePathsFor(root);
  mkdirSync(localStoreLayoutOf(workspace).ticketRecordsFolder, { recursive: true });
  const finders = finderEpics.map((epicKey, index) => ticketFixture({ id: `00${index + 1}`, status: 'in-review', ...(epicKey === null ? {} : { epics: [epicKey] }) }));
  const mergeTicket = ticketFixture({
    id: '009', status: 'in-progress', epics: ['checkout'], trackMerge: 'merge-to-main'
  });
  const { board } = boardFixture({
    tickets: checkoutIsMerging ? [...finders, mergeTicket] : finders,
    epics:   [epicFixture({ key: 'checkout', track: { kind: 'normal' } }), epicFixture({ key: 'search', slot: 2, track: { kind: 'normal' } })],
  });
  const change = {
    board, workspace, at: AT, records: createLocalRecordAllocation(workspace, board, NO_UNREADABLE_RECORDS, NO_LISTED_TICKET_LOCATIONS), unreadableRecords: NO_UNREADABLE_RECORDS
  } as unknown as BoardTransaction;
  return { board, change };
}

function findingOfFinders(finderTicketIds: readonly string[]): ControlCommandOf<'ticket-add'> {
  return { ...filingCommand([]), priority: 'low', admission: { filedByJob: 'J1', finderTicketIds: [...finderTicketIds] } };
}

test('a finding of finders all on one track goes on that track, as its primary epic', () => {
  const { board, change } = findersOn(['checkout', 'checkout']);
  const filing = ControlService.apply(findingOfFinders(['001', '002']), change, ECHOED_CONTROL_CONTEXT).result as { ticket: Ticket };
  expect(board.ticketLineOf(filing.ticket.frontmatter.id)).toEqual({ kind: 'track', epicKey: 'checkout' });
});

test.each([
  ['finders on two tracks', ['checkout', 'search'], false],
  ['a finder on the main line beside one on a track', ['checkout', null], false],
  ['finders on a track that is merging to main', ['checkout', 'checkout'], true],
] as const)('a finding of %s goes to the main line', (_case, finderEpics, checkoutIsMerging) => {
  const { board, change } = findersOn(finderEpics, checkoutIsMerging);
  const filing = ControlService.apply(findingOfFinders(['001', '002']), change, ECHOED_CONTROL_CONTEXT).result as { ticket: Ticket };
  expect(board.ticketLineOf(filing.ticket.frontmatter.id)).toEqual({ kind: 'main-line' });
});

test('a filing onto a track that is no track is refused not-a-track, leaving no ticket', () => {
  const { board, change } = findersOn([]);
  board.addEpic({ key: 'plain', title: 'Example plain epic', body: '' }, AT);
  expect(refusalDetailOf(() => ControlService.apply({ ...filingCommand([]), track: 'plain' }, change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'not-a-track', epicKey: 'plain' });
  expect(board.tickets()).toEqual([]);
});

test('a filing that proposes a track whose key is already a track is refused, leaving no ticket', () => {
  const { board, change } = findersOn([]);
  const proposal = { epicKey: 'checkout', title: 'Example checkout', kind: 'normal' as const };
  expect(refusalDetailOf(() => ControlService.apply({ ...filingCommand([]), trackProposal: proposal }, change, ECHOED_CONTROL_CONTEXT)).reason)
    .toBe('track-proposal-names-a-track');
  expect(board.tickets()).toEqual([]);
});

test.each([
  ['another track', { track: 'search' }, ['search', 'checkout']],
  ['a new track', { trackProposal: { epicKey: 'wish-list', title: 'Example wish list', kind: 'normal' as const } }, ['checkout', 'wish-list']],
] as const)('a filing with a track epic that asks for %s is refused ticket-on-two-tracks, leaving no ticket', (_case, line, epicKeys) => {
  const { board, change } = findersOn([]);
  expect(refusalDetailOf(() => ControlService.apply({ ...filingCommand([]), epics: ['checkout'], ...line }, change, ECHOED_CONTROL_CONTEXT)))
    .toEqual({ reason: 'ticket-on-two-tracks', ticketId: '001', epicKeys });
  expect(board.tickets()).toEqual([]);
});

test('a filing with a track proposal keeps the proposal on the draft and makes no epic', () => {
  const { board, change } = findersOn([]);
  const proposal = {
    epicKey: 'wish-list', title: 'Example wish list', kind: 'normal' as const, reason: 'The lists reach main together'
  };
  const filing   = ControlService.apply({ ...filingCommand([]), trackProposal: proposal }, change, ECHOED_CONTROL_CONTEXT).result as { ticket: Ticket };
  expect(board.ticketByReference(filing.ticket.frontmatter.id)?.frontmatter.trackProposal).toEqual(proposal);
  expect(board.epicByKey('wish-list')).toBeUndefined();
});
