/**
 * Filing, readying and submitting tickets and their networks. A relayed filing's hold is stored even when it refuses, so what a
 * filing cannot set is refused before the ticket is filed. A finding joins its
 * finders' track only when every finder is on that one track and it is not merging to main, else one track would wait on another.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import { afterEach, expect, test } from 'bun:test';
import { TicketStateFile }         from '../../adapters/ticket-states/TicketStateFile.ts';

import type { PipelineDefinition }  from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Ticket }              from '../../domain/tracker-model/@types/Ticket.ts';
import type { TicketRecordReading } from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { Board }               from '../../domain/tracker-model/Board.ts';
import type { ControlCommandOf }    from '../../shared/@types/ControlCommand.ts';
import { OperationRefusal }         from '../../shared/OperationRefusal.ts';
import {
  boardFixture,
  epicFixture,
  refusalDetailOf,
  ticketFixture
} from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                         from '../../testing/EchoedControlContext.ts';
import { NO_UNREADABLE_RECORDS }                          from '../../testing/FixtureRecordAllocation.ts';
import { definitionWith, switchedDefinitionOf }           from '../../testing/PipelineRecordsOfDefinition.ts';
import { commitResolved, revisionMissing }                from '../../testing/RecordedAirlockGit.ts';
import { useRecordedGit }                                 from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import type { BoardTransaction }                          from '../tracker/BoardTransaction.ts';
import { createLocalRecordAllocation }                    from '../tracker/LocalRecordAllocation.ts';
import { localStoreLayoutOf }                             from '../tracker/LocalStoreLayout.ts';
import { listTickets }                                    from '../tracker/TicketStore.ts';
import { workspacePathsFor }                              from '../tracker/Workspace.ts';
import { ControlService }                                 from './ControlService.ts';

const AT = '2026-11-03T10:00:00+01:00';

const scratchDirectories: string[] = [];

const recordedGit = useRecordedGit();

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

function boardWithOneTicket(
  ticket = ticketFixture({ id: '001', status: 'committed' }),
  pipeline: PipelineDefinition | undefined = undefined,
  ticketRecordReadings: ReadonlyMap<string, TicketRecordReading> = new Map(),
): { board: Board; change: BoardTransaction } {
  const root = createScratchDirectory('ticket-controls');
  scratchDirectories.push(root);
  const workspace = workspacePathsFor(root);
  mkdirSync(localStoreLayoutOf(workspace).ticketStateRecordsFolder, { recursive: true });
  const { board } = boardFixture({ tickets: [ticket], ticketRecordReadings, ...(pipeline === undefined ? {} : { definition: pipeline }) });
  const change = {
    board, workspace, at: AT, records: createLocalRecordAllocation(workspace, board, NO_UNREADABLE_RECORDS), unreadableRecords: NO_UNREADABLE_RECORDS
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

const OUTSIDE_BODY = '## Acceptance\n\nA1. The basket keeps its items.\n\n## Brief\n'
  + 'Work belongs in: `apps/web/src/Basket.ts`, `scripts/Release.ts:12-30` and `packages/design-system/Button.ts`.\n'
  + 'Out of bounds regardless: `apps/admin/`.\n';

test('ticket ready readies a draft whatever files its Brief names', () => {
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', status: 'draft' }));
  board.editTicket('001', { body: { text: OUTSIDE_BODY, appends: false }, writtenBy: 'command' }, AT);
  ControlService.apply({ kind: 'ticket-ready', ticketReferences: ['1'] }, change, ECHOED_CONTROL_CONTEXT);
  expect(board.ticketByReference('001')?.frontmatter.status).toBe('committed');
});

/** Ticket `001` with job `J1` of `role` running on it. */
function finderAt(pipeline: PipelineDefinition, launch: { role: 'builder' | 'reviewer' }): { board: Board; change: BoardTransaction } {
  const status = launch.role === 'builder' ? 'in-progress' : 'in-review';
  const fixture = boardWithOneTicket(ticketFixture({ id: '001', status }), pipeline);
  fixture.board.setHephaestusState('running', AT);
  fixture.board.launchJob({
    kind:        launch.role === 'builder' ? 'build' : 'review',
    role:        launch.role,
    ticketIds:   ['001'],
    parentJobId: null,
    attempt:     1,
    target:      'main',
  }, AT);
  return fixture;
}

/** A finding as the Bouncer admits a worker's filing: low, stamped with the finder job and its tickets. */
function findingOf(bodyText: string): ControlCommandOf<'ticket-add'> {
  return {
    ...filingCommand([]), priority: 'low', bodyText, admission: { filedByJob: 'J1', finderTicketIds: ['001'] }
  };
}

const DESIGN_SYSTEM_FINDING_BODY = '## Acceptance\n\nA1. The button keeps its focus ring.\n\n## Brief\nWork belongs in: `packages/design-system/Button.ts`.\n';

function withTicketReviewOff(pipeline: PipelineDefinition): PipelineDefinition {
  return switchedDefinitionOf({ ticketApprovalIsOn: false }, pipeline);
}

test('a worker\'s finding with ticket review off is filed committed, whatever paths its Brief names', () => {
  const { board, change } = finderAt(withTicketReviewOff(definitionWith()), { role: 'builder' });
  ControlService.apply(findingOf(DESIGN_SYSTEM_FINDING_BODY), change, ECHOED_CONTROL_CONTEXT);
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

/** A readable state of another number than the file it is put in, as the store writes a draft. */
const TICKET_SIX_TEXT = TicketStateFile.contentsOf(ticketFixture({ id: '006', status: 'draft' }));

/** Ticket `001` on the Board, beside three ticket files the store cannot read, listed and keyed as the local adapter keys them. */
function boardBesideUnreadableTicketFiles(): BoardTransaction {
  const { change } = boardWithOneTicket();
  const { ticketStateRecordsFolder } = localStoreLayoutOf(change.workspace);
  writeFileSync(join(ticketStateRecordsFolder, '004.json'), 'A hand edit that is no JSON.\n');
  writeFileSync(join(ticketStateRecordsFolder, '007.json'), 'A hand edit that is no JSON.\n');
  writeFileSync(join(ticketStateRecordsFolder, '005.json'), TICKET_SIX_TEXT);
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
  ['4', '004.json'],
  ['#7', '007.json'],
  ['005', '005.json'],
])('a reference %s to a ticket file the store cannot read is unrepaired malformed-ticket-file naming %s', (reference, fileName) => {
  const change     = boardBesideUnreadableTicketFiles();
  const unreadable = change.unreadableRecords.tickets.find(({ location }) => location === join(localStoreLayoutOf(change.workspace).ticketStateRecordsFolder, fileName));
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

const NAMED_COMMIT = 'abc1234';
const RESOLVED_NAMED_COMMIT = 'a'.repeat(40);

test('ticket-deliver-by-hand with no live Hephaestus delivers the ticket, and records the commit it names, resolved, as a by-hand end', async () => {
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', status: 'reviewed' }), undefined, new Map([
    ['001', { verdict: 'read', record: { formatVersion: 1, ticketNumber: '001', entries: [] } }],
  ]));

  await recordedGit.playStage([commitResolved(NAMED_COMMIT, RESOLVED_NAMED_COMMIT)], async () => {
    ControlService.apply({
      kind: 'ticket-deliver-by-hand', ticketReference: '1', branch: 'ticket-001', commit: NAMED_COMMIT
    }, change, ECHOED_CONTROL_CONTEXT);
  });

  expect(board.ticketByReference('1')?.frontmatter.status).toBe('delivered');
  expect(board.queuedArtifactWrites().tickets.flatMap((ticket) => ticket.entries)).toEqual([expect.objectContaining({
    entry: 'commit-recorded', moment: 'end', madeBy: { kind: 'by-hand', move: 'delivered-by-hand', userId: 'USER' }, commit: RESOLVED_NAMED_COMMIT
  })]);
});

test('ticket-deliver-by-hand ends User\'s open review of the code at the branch\'s commit', async () => {
  const branchCommit = 'b'.repeat(40);
  const reviewOfTheCode = {
    kind: 'person', rowId: 'approve-the-code', review: 1, userId: 'USER'
  } as const;
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', status: 'in-review', branch: 'ticket-001' }), undefined, new Map([
    ['001', {
      verdict: 'read',
      record:  {
        formatVersion: 1,
        ticketNumber:  '001',
        entries:       [{
          entry: 'commit-recorded', moment: 'start', madeBy: reviewOfTheCode, commit: RESOLVED_NAMED_COMMIT, returnedBy: null, at: AT
        }],
      },
    }],
  ]));

  await recordedGit.playStage([commitResolved('refs/heads/ticket-001', branchCommit)], async () => {
    ControlService.apply({ kind: 'ticket-deliver-by-hand', ticketReference: '1' }, change, ECHOED_CONTROL_CONTEXT);
  });

  expect(board.queuedArtifactWrites().tickets.flatMap((ticket) => ticket.entries)).toEqual([expect.objectContaining({
    entry: 'commit-recorded', moment: 'end', madeBy: reviewOfTheCode, commit: branchCommit
  })]);
});

test('a commit named by hand that the repository does not hold is refused before the change', async () => {
  const { board, change } = boardWithOneTicket(ticketFixture({ id: '001', status: 'reviewed' }));

  const refusal = await recordedGit.playStage([revisionMissing(NAMED_COMMIT)], async () => operationRefusalOf(() => ControlService.apply({
    kind: 'ticket-abandon', ticketReference: '1', commit: NAMED_COMMIT, reason: 'Example reason'
  }, change, ECHOED_CONTROL_CONTEXT)));

  expect(refusal.detail).toEqual({ kind: 'commit-does-not-resolve', ticketId: '001', commit: NAMED_COMMIT });
  expect(board.ticketByReference('1')?.frontmatter.status).toBe('reviewed');
});

/** Two finder tickets in review and the tracks `checkout` and `search`; `checkout` is frozen by an open merge ticket when asked. */
function findersOn(finderEpics: readonly (string | null)[], checkoutIsMerging = false): { board: Board; change: BoardTransaction } {
  const root = createScratchDirectory('ticket-controls');
  scratchDirectories.push(root);
  const workspace = workspacePathsFor(root);
  mkdirSync(localStoreLayoutOf(workspace).ticketStateRecordsFolder, { recursive: true });
  const finders = finderEpics.map((epicKey, index) => ticketFixture({ id: `00${index + 1}`, status: 'in-review', ...(epicKey === null ? {} : { epics: [epicKey] }) }));
  const mergeTicket = ticketFixture({
    id: '009', status: 'in-progress', epics: ['checkout'], trackMerge: 'merge-to-main'
  });
  const { board } = boardFixture({
    tickets: checkoutIsMerging ? [...finders, mergeTicket] : finders,
    epics:   [epicFixture({ key: 'checkout', track: { kind: 'normal' } }), epicFixture({ key: 'search', slot: 2, track: { kind: 'normal' } })],
  });
  const change = {
    board, workspace, at: AT, records: createLocalRecordAllocation(workspace, board, NO_UNREADABLE_RECORDS), unreadableRecords: NO_UNREADABLE_RECORDS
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
