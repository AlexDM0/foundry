/**
 * The tickets' states as a store: one `ticket-states/<number>.json` each, read back as written, a broken one listed as unreadable with its
 * problem, never a throw, numbers never issued twice, and a board of the ticket files before the states refused whole.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import { TicketStateFile }                                from '../../adapters/ticket-states/TicketStateFile.ts';
import type { Ticket }                                    from '../../domain/tracker-model/@types/Ticket.ts';
import { ticketFixture }                                  from '../../testing/BoardFixtures.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { localStoreLayoutOf }                             from './LocalStoreLayout.ts';
import {
  createTicket,
  everyTicketStateFilePathIn,
  listTickets,
  nextTicketId,
  olderTicketStoreFilePathOf,
  readTicket,
  ticketStateFilePathOf
} from './TicketStore.ts';
import { workspacePathsFor, type Workspace } from './Workspace.ts';

const AT = '2026-12-02T10:00:00+01:00';

let workspace: Workspace;

beforeEach(() => {
  workspace = workspacePathsFor(createScratchDirectory('ticket-store'));
  mkdirSync(localStoreLayoutOf(workspace).ticketStateRecordsFolder, { recursive: true });
});

afterEach(() => {
  removeScratchDirectory(workspace.rootDirectory);
});

function store(ticket: Ticket): void {
  writeFileSync(ticketStateFilePathOf(workspace, ticket.frontmatter.id), TicketStateFile.contentsOf(ticket));
}

const NOTHING_SPENT = { tickets: () => [], logRecordsSoFar: () => [] };

describe('a ticket\'s state', () => {
  test('reads back as written, every optional field kept and none added, ordered by number', () => {
    const full: Ticket = {
      frontmatter: {
        ...ticketFixture({ id: '010', status: 'in-progress' }).frontmatter,
        priority:        'high',
        size:            'M',
        model:           'sonnet',
        effort:          'high',
        hold:            '',
        trackProposal:   { epicKey: 'example-export', title: 'Example export', kind: 'normal' },
        branch:          'ticket/010',
        dependsOn:       ['002'],
        epics:           ['example-checkout'],
        network:         ['registry.example.com'],
        filedByJob:      'J7',
        pipelineVersion: 2,
      },
      request: '## Report\n\nThe basket is empty.\n',
    };
    const plain = { ...ticketFixture({ id: '002' }), request: 'Example request.\n' };
    store(full);
    store(plain);

    const listing = listTickets(workspace);
    expect(listing.unreadable).toEqual([]);
    expect(listing.tickets.map((ticket) => ticket.frontmatter.id)).toEqual(['002', '010']);
    expect(listing.tickets[1]).toEqual(full);
    expect(listing.tickets[0]).toEqual({ ...plain, frontmatter: { ...plain.frontmatter, pipelineVersion: null } });
    expect(readTicket(workspace, '#10')?.request).toBe(full.request);
  });

  test('a broken state is listed as unreadable with its problem, the others read', () => {
    store(ticketFixture({ id: '001' }));
    writeFileSync(ticketStateFilePathOf(workspace, '002'), '{"formatVersion": 1');
    writeFileSync(ticketStateFilePathOf(workspace, '003'), TicketStateFile.contentsOf(ticketFixture({ id: '004' })));
    writeFileSync(ticketStateFilePathOf(workspace, '005'), TicketStateFile.contentsOf(ticketFixture({ id: '005' })).replace('"status": "committed"', '"status": "finished"'));

    const listing = listTickets(workspace);
    expect(listing.tickets.map((ticket) => ticket.frontmatter.id)).toEqual(['001']);
    expect(listing.unreadable.map((unreadable) => [unreadable.key, unreadable.problem.code])).toEqual([
      ['002', 'not-json'],
      ['003', 'names-another-ticket'],
      ['005', 'not-a-word-of'],
    ]);
  });

  test('a state of an older format is unreadable as older', () => {
    writeFileSync(ticketStateFilePathOf(workspace, '001'), TicketStateFile.contentsOf(ticketFixture({ id: '001' })).replace('"formatVersion": 1', '"formatVersion": 0'));
    expect(listTickets(workspace).unreadable[0]?.problem).toEqual({ code: 'older-format', field: 'formatVersion', storedVersion: 0 });
  });
});

describe('a new ticket', () => {
  test('takes one past every stored number and every number the hold spent, its request given that number', () => {
    store(ticketFixture({ id: '004' }));
    writeFileSync(ticketStateFilePathOf(workspace, '007'), 'broken');
    const created = createTicket(workspace, NOTHING_SPENT, {
      title: 'Example finding', type: 'bug', requestFor: (ticketId) => `# ${ticketId} — Example finding\n`, at: AT
    });
    expect(created.frontmatter).toMatchObject({
      id: '008', status: 'draft', filed: AT, task: null
    });
    expect(created.request).toBe('# 008 — Example finding\n');
    expect(nextTicketId(workspace, { tickets: () => [created], logRecordsSoFar: () => [] })).toBe('009');
  });

  test('clear --all names every stored state, a broken one among them', () => {
    store(ticketFixture({ id: '001' }));
    writeFileSync(ticketStateFilePathOf(workspace, '002'), 'broken');
    expect(everyTicketStateFilePathIn(workspace)).toEqual([ticketStateFilePathOf(workspace, '001'), ticketStateFilePathOf(workspace, '002')]);
  });
});

describe('a board of the format before the tickets\' states', () => {
  test('is named by its first ticket file or kept content, and a board without either by none', () => {
    expect(olderTicketStoreFilePathOf(workspace)).toBeNull();
    const { olderTicketFilesFolder } = localStoreLayoutOf(workspace);
    mkdirSync(olderTicketFilesFolder, { recursive: true });
    writeFileSync(join(olderTicketFilesFolder, '001-example.md'), '---\nid: "001"\n---\n');
    expect(olderTicketStoreFilePathOf(workspace)).toBe(join(olderTicketFilesFolder, '001-example.md'));
  });
});
