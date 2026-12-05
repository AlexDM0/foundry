/**
 * A ticket's list of artifacts over an in-memory storage: its own document first, what forge keeps, a withdrawn file, a damaged one, and a
 * hook's files named by their hook, delivered or not, at the place of its hook point.
 */
import { describe, expect, test } from 'bun:test';

import type { TicketRecordEntry }              from '../../domain/tracker-model/@types/TicketRecord.ts';
import { ArtifactVersionUtil }                 from '../../shared/utils/ArtifactVersionUtil.ts';
import { ticketPipelineViewFixture }           from '../../testing/BoardFixtures.ts';
import { createInMemoryTicketArtifactStorage } from '../../testing/InMemoryTicketArtifactStorage.ts';
import { listTicketArtifacts }                 from './TicketArtifactListing.ts';
import { createTicketArtifacts }               from './TicketArtifacts.ts';

const TICKET = '001';
const AT = '2026-12-02T09:00:00+01:00';
const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

function versionEntryOf(fileName: string, text: string, rowId: string): TicketRecordEntry {
  return {
    entry:       'artifact-version',
    fileName,
    version:     ArtifactVersionUtil.versionOfText(text),
    byteCount:   text.length,
    at:          AT,
    deliveredBy: {
      kind: 'agent', rowId, runIdentity: 'run-1', jobId: 'J1'
    },
  };
}

describe('a ticket\'s list of artifacts', () => {
  test('lists the own document first, then meta.json, then each row\'s files, a withdrawn one kept and one not delivered yet', async () => {
    const storage = createInMemoryTicketArtifactStorage();
    const artifacts = createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => storage.adapterId });
    const view = ticketPipelineViewFixture();
    view.buildPhase.builder.delivers = [{ fileName: 'summary.md', expects: { kind: 'exactly-one' } }, { fileName: 'notes-*.md', expects: { kind: 'any-number', atMost: null } }];
    const files = { 'ticket.md': 'The ticket.', 'notes-a.md': 'A note.' };
    await artifacts.performArtifactWrites({
      tickets: [{
        ticketNumber: TICKET,
        startsRecord: true,
        versions:     Object.entries(files).map(([fileName, text]) => ({ fileName, version: ArtifactVersionUtil.versionOfText(text), content: bytesOf(text) })),
        entries:      [
          versionEntryOf('ticket.md', files['ticket.md'], 'ticket'),
          versionEntryOf('notes-a.md', files['notes-a.md'], 'builder'),
          {
            entry: 'artifact-withdrawn', fileName: 'notes-a.md', rowId: 'builder', runIdentity: 'run-2', at: AT
          },
        ],
      }],
      removedTickets: [],
    }, { standingOfFile: () => 'at-its-step', commitHold: () => undefined });

    const listing = await listTicketArtifacts(artifacts, {
      ticketNumber: TICKET, status: 'in-progress', hookPoint: null, view, hooks: []
    });
    if (listing.verdict !== 'listed') throw new Error('expected a listing');
    expect(listing.entries.map((entry) => [entry.fileName, entry.standing, entry.group])).toEqual([
      ['ticket.md', 'delivered', 'ticket'],
      ['meta.json', 'delivered', 'ticket'],
      ['notes-a.md', 'withdrawn', 'build'],
      ['summary.md', 'not-delivered-yet', 'build'],
    ]);
    expect(listing.entries[0]?.stepStanding).toBe('past-its-step');
    expect(listing.entries.find((entry) => entry.fileName === 'notes-a.md')?.earlierVersions).toHaveLength(1);
  });

  test('a file no entry names any more stays under the row that delivered it, and two spellings of one name are one file', async () => {
    const storage = createInMemoryTicketArtifactStorage();
    const artifacts = createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => storage.adapterId });
    const view = ticketPipelineViewFixture();
    view.buildPhase.builder.delivers = [{ fileName: 'report.md', expects: { kind: 'exactly-one' } }];
    const files = { 'Summary.md': 'First.', 'summary.md': 'Second.' };
    await artifacts.performArtifactWrites({
      tickets: [{
        ticketNumber: TICKET,
        startsRecord: true,
        versions:     Object.entries(files).map(([fileName, text]) => ({ fileName, version: ArtifactVersionUtil.versionOfText(text), content: bytesOf(text) })),
        entries:      [versionEntryOf('Summary.md', files['Summary.md'], 'builder'), versionEntryOf('summary.md', files['summary.md'], 'builder')],
      }],
      removedTickets: [],
    }, { standingOfFile: () => 'at-its-step', commitHold: () => undefined });

    const listing = await listTicketArtifacts(artifacts, {
      ticketNumber: TICKET, status: 'in-review', hookPoint: null, view, hooks: []
    });
    if (listing.verdict !== 'listed') throw new Error('expected a listing');
    const summaries = listing.entries.filter((entry) => entry.fileName.toLowerCase() === 'summary.md');
    expect(summaries.map((entry) => [entry.fileName, entry.group, entry.deliveringRowId, entry.keptByForge, entry.earlierVersions.length]))
      .toEqual([['Summary.md', 'build', 'builder', false, 1]]);
  });

  test('a ticket with no record is held', async () => {
    const storage = createInMemoryTicketArtifactStorage();
    const artifacts = createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => storage.adapterId });
    expect(await listTicketArtifacts(artifacts, {
      ticketNumber: TICKET, status: 'draft', hookPoint: null, view: ticketPipelineViewFixture(), hooks: []
    }))
      .toEqual({ verdict: 'held', reading: { verdict: 'absent' } });
  });

  test('names a hook as the deliverer of its files, the delivered one and the one not delivered yet, under its hook point\'s phase', async () => {
    const storage = createInMemoryTicketArtifactStorage();
    const artifacts = createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => storage.adapterId });
    const view = ticketPipelineViewFixture();
    const text = 'The scan.';
    await artifacts.performArtifactWrites({
      tickets: [{
        ticketNumber: TICKET,
        startsRecord: true,
        versions:     [{ fileName: 'scan.md', version: ArtifactVersionUtil.versionOfText(text), content: bytesOf(text) }],
        entries:      [versionEntryOf('scan.md', text, 'hook-1')],
      }],
      removedTickets: [],
    }, { standingOfFile: () => 'at-its-step', commitHold: () => undefined });

    const listing = await listTicketArtifacts(artifacts, {
      ticketNumber: TICKET,
      status:       'in-review',
      hookPoint:    null,
      view,
      hooks:        [
        {
          hookId: 'hook-1', hookPoint: 'after-the-build', hookPointStanding: 'passed', delivers: [{ fileName: 'scan.md', expects: { kind: 'exactly-one' } }]
        },
        {
          hookId: 'hook-2', hookPoint: 'after-the-merge', hookPointStanding: 'ahead', delivers: [{ fileName: 'changelog-note.md', expects: { kind: 'exactly-one' } }]
        },
      ],
    });
    if (listing.verdict !== 'listed') throw new Error('expected a listing');
    const hookFiles = listing.entries.filter((entry) => entry.deliveringRowId === 'hook-1' || entry.deliveringRowId === 'hook-2');
    expect(hookFiles.map((entry) => [entry.fileName, entry.standing, entry.group, entry.stepStanding, entry.deliversEntry?.fileName])).toEqual([
      ['scan.md', 'delivered', 'build', 'past-its-step', 'scan.md'],
      ['changelog-note.md', 'not-delivered-yet', 'after-the-merge', 'before-its-step', 'changelog-note.md'],
    ]);
    const order = listing.entries.map((entry) => entry.fileName);
    expect(order.indexOf('scan.md')).toBeLessThan(order.indexOf('changelog-note.md'));
  });

  test('a hook\'s file is at its step while the ticket waits at the hook\'s hook point', async () => {
    const storage = createInMemoryTicketArtifactStorage();
    const artifacts = createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => storage.adapterId });
    await artifacts.performArtifactWrites({
      tickets: [{
        ticketNumber: TICKET, startsRecord: true, versions: [], entries: []
      }],
      removedTickets: [],
    }, { standingOfFile: () => 'at-its-step', commitHold: () => undefined });

    const listing = await listTicketArtifacts(artifacts, {
      ticketNumber: TICKET,
      status:       'in-progress',
      hookPoint:    'after-the-build',
      view:         ticketPipelineViewFixture(),
      hooks:        [{
        hookId: 'hook-1', hookPoint: 'after-the-build', hookPointStanding: 'waiting-here', delivers: [{ fileName: 'scan.md', expects: { kind: 'exactly-one' } }]
      }],
    });
    if (listing.verdict !== 'listed') throw new Error('expected a listing');
    expect(listing.entries.find((entry) => entry.fileName === 'scan.md')?.stepStanding).toBe('at-its-step');
  });
});
