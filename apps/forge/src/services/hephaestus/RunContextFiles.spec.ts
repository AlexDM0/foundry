/**
 * The ticket's files a run is given at its launch, read through the one call that serves a run. What matters: a file of text reaches the
 * run as labelled data and any other as the path of a copy it can only read; a damaged file and a name that matches nothing are named and
 * the run still starts; a ticket whose record cannot be read holds the run; the ticket's own text is not given twice; a hook reads its Context.
 */
import { readdirSync, statSync } from 'node:fs';
import { join }                  from 'node:path';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { TicketRecordWriter }                             from '../../adapters/ticket-record/TicketRecordWriter.ts';
import type { Job }                                       from '../../domain/tracker-model/@types/Job.ts';
import type { TicketRecordEntry }                         from '../../domain/tracker-model/@types/TicketRecord.ts';
import type { Board }                                     from '../../domain/tracker-model/Board.ts';
import { ArtifactVersionUtil }                            from '../../shared/utils/ArtifactVersionUtil.ts';
import { boardWithAppliedVersions }                       from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, ticketFixture }          from '../../testing/BoardFixtures.ts';
import { createInMemoryTicketArtifactStorage }            from '../../testing/InMemoryTicketArtifactStorage.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { createTicketArtifacts, type TicketArtifacts }    from '../artifact-storage/TicketArtifacts.ts';
import { NO_RUN_CONTEXT, RunContextFiles }                from './RunContextFiles.ts';

const AT = '2026-12-02T10:00:00.000Z';
const TICKET_ID = '001';
const OWN_TEXT = '## Acceptance\n\nA1. The export holds.\n';
const NOTES_TEXT = '# Notes\n\nAlex Example asked for a sheet.\n';
const PICTURE_BYTES = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x00, 0x01);

const BUILDER_JOB = {
  id: 'J4', kind: 'build', role: 'builder', ticketIds: [TICKET_ID], childInstance: 2
} as unknown as Job;

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

function versionEntryOf(fileName: string, content: Uint8Array): TicketRecordEntry {
  return {
    entry:       'artifact-version',
    fileName,
    version:     ArtifactVersionUtil.versionOf(content),
    byteCount:   content.byteLength,
    at:          AT,
    deliveredBy: { kind: 'person', rowId: 'ticket', userId: 'USER' },
  };
}

/**
 * The ticket step delivers its text, notes, a picture and a summary no one delivered; the storage holds the first three. The builder's
 * Context names all four unless a case gives its own, and the reviewer's all four.
 */
type StoredBytesOf = (fileName: string, content: Uint8Array) => Uint8Array;

const EVERY_TICKET_FILE = ['ticket.md', 'notes.md', 'sketch.png', 'summary.md'];

async function worldOf(
  storedBytesOf: StoredBytesOf = (_fileName, content) => content, liveJobs: readonly Job[] = [], builderContext: readonly string[] = EVERY_TICKET_FILE,
): Promise<{ board: Board; ticketArtifacts: TicketArtifacts }> {
  const version = pipelineVersionFixture();
  version.definition.buildPhase.builder.context = builderContext.map((fileName) => ({ kind: 'delivered-file', fileName }));
  version.definition.reviewPhase.reviewer.context = EVERY_TICKET_FILE.map((fileName) => ({ kind: 'delivered-file', fileName }));
  version.definition.ticketPhase.ticket.delivers = [
    { fileName: 'ticket.md', expects: { kind: 'exactly-one' } },
    { fileName: 'notes.md', expects: { kind: 'exactly-one' } },
    { fileName: 'sketch.png', expects: { kind: 'exactly-one' } },
    { fileName: 'summary.md', expects: { kind: 'exactly-one' } },
  ];
  const files: [string, Uint8Array][] = [['ticket.md', new TextEncoder().encode(OWN_TEXT)], ['notes.md', new TextEncoder().encode(NOTES_TEXT)], ['sketch.png', PICTURE_BYTES]];
  const entries = files.map(([fileName, content]) => versionEntryOf(fileName, content));
  const storage = createInMemoryTicketArtifactStorage({ adapterId: 'files' });
  for (const [fileName, content] of files) {
    await storage.writeArtifactVersion({
      ticketNumber: TICKET_ID, fileName, version: ArtifactVersionUtil.versionOf(content), content: storedBytesOf(fileName, content)
    });
  }
  await storage.writeTicketRecord({ ticketNumber: TICKET_ID, content: TicketRecordWriter.contentsOf(TICKET_ID, entries) });
  const { board } = boardWithAppliedVersions([version], {
    tickets:              [ticketFixture({ id: TICKET_ID, status: 'in-progress', pipelineVersion: 1 })],
    ticketRecordReadings: new Map([[TICKET_ID, { verdict: 'read', record: { formatVersion: 1, ticketNumber: TICKET_ID, entries } }]]),
    jobs:                 [...liveJobs],
  });
  return { board, ticketArtifacts: createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => 'files' }) };
}

function scratchFolder(): string {
  const folder = createScratchDirectory('run-context-files');
  scratchFolders.push(folder);
  return folder;
}

describe('a builder\'s context', () => {
  test('gives a file of text as labelled data and any other as the path of a read-only copy, and names what no step delivered', async () => {
    const { board, ticketArtifacts } = await worldOf();
    const trackerDataFolder = scratchFolder();

    const context = await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder
    });

    if (context === 'ticket-held') throw new Error('the ticket is not held');
    expect(context.textFiles).toEqual([{ fileName: 'notes.md', version: ArtifactVersionUtil.versionOf(new TextEncoder().encode(NOTES_TEXT)), text: NOTES_TEXT }]);
    expect(context.readCopies.map((copy) => copy.fileName)).toEqual(['sketch.png']);
    const [copy] = context.readCopies;
    expect(copy?.path.startsWith(join(trackerDataFolder, 'tickets', 'read-copies', TICKET_ID, 'J4-2'))).toBe(true);
    expect(statSync(copy?.path ?? '').mode & 0o222).toBe(0);
    expect([context.damaged, context.unmatched, context.notCopied]).toEqual([[], ['summary.md'], []]);
  });

  test('reads only the files its step\'s Context names, and names no file it does not name as matching nothing', async () => {
    const { board, ticketArtifacts } = await worldOf(undefined, [], ['ticket.md', 'notes.md']);

    const context = await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder: scratchFolder()
    });

    if (context === 'ticket-held') throw new Error('the ticket is not held');
    expect(context.textFiles.map((file) => file.fileName)).toEqual(['notes.md']);
    expect([context.readCopies, context.unmatched]).toEqual([[], []]);
  });

  test('reads nothing of a Context entry only the route not taken delivers', async () => {
    const { board, ticketArtifacts } = await worldOf(undefined, [], ['ticket.md', 'spec.md', 'plan.md']);

    const context = await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder: scratchFolder()
    });

    expect(context).toEqual(NO_RUN_CONTEXT);
  });

  test('removes the copies an ended run of the ticket left, and keeps its own', async () => {
    const { board, ticketArtifacts } = await worldOf();
    const trackerDataFolder = scratchFolder();
    const endedRun = { ...BUILDER_JOB, childInstance: 1 } as unknown as Job;
    await RunContextFiles.runContextOf({
      board, job: endedRun, ticketArtifacts, trackerDataFolder
    });

    await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder
    });

    expect(readdirSync(join(trackerDataFolder, 'tickets', 'read-copies', TICKET_ID))).toEqual(['J4-2']);
  });

  test('keeps the copies of another live run of the ticket', async () => {
    const liveReviewer = {
      ...BUILDER_JOB, id: 'J5', kind: 'review', role: 'reviewer', childInstance: 1
    } as unknown as Job;
    const { board, ticketArtifacts } = await worldOf(undefined, [liveReviewer]);
    const trackerDataFolder = scratchFolder();
    await RunContextFiles.runContextOf({
      board, job: liveReviewer, ticketArtifacts, trackerDataFolder
    });

    await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder
    });

    expect(readdirSync(join(trackerDataFolder, 'tickets', 'read-copies', TICKET_ID)).sort()).toEqual(['J4-2', 'J5-1']);
  });

  test('names a damaged file and gives it not, and the run still starts', async () => {
    const { board, ticketArtifacts } = await worldOf((fileName, content) => (fileName === 'notes.md' ? new TextEncoder().encode('Changed by hand.\n') : content));

    const context = await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder: scratchFolder()
    });

    if (context === 'ticket-held') throw new Error('the ticket is not held');
    expect(context.damaged).toEqual(['notes.md']);
    expect(context.textFiles).toEqual([]);
  });

  test('is held while the ticket\'s record cannot be read', async () => {
    const { board } = await worldOf();
    const storage = createInMemoryTicketArtifactStorage({ adapterId: 'files' });
    await storage.writeTicketRecord({ ticketNumber: TICKET_ID, content: new TextEncoder().encode('not JSON') });
    const ticketArtifacts = createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => 'files' });

    expect(await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder: scratchFolder()
    })).toBe('ticket-held');
  });

  test('is held while the board holds the ticket\'s record as unusable, whatever its step reads', async () => {
    const { ticketArtifacts } = await worldOf();
    const { board } = boardWithAppliedVersions([pipelineVersionFixture()], {
      tickets:              [ticketFixture({ id: TICKET_ID, status: 'draft', pipelineVersion: 1 })],
      ticketRecordReadings: new Map([[TICKET_ID, { verdict: 'damaged', problem: { code: 'seal-differs' } }]]),
    });
    const specAgent = { ...BUILDER_JOB, kind: 'document-agent', role: 'spec-agent' } as unknown as Job;

    expect(await RunContextFiles.runContextOf({
      board, job: specAgent, ticketArtifacts, trackerDataFolder: scratchFolder()
    })).toBe('ticket-held');
  });

  test('a launch tried again gives the run its copies anew', async () => {
    const { board, ticketArtifacts } = await worldOf();
    const trackerDataFolder = scratchFolder();
    await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder
    });

    const context = await RunContextFiles.runContextOf({
      board, job: BUILDER_JOB, ticketArtifacts, trackerDataFolder
    });

    if (context === 'ticket-held') throw new Error('the ticket is not held');
    expect([context.readCopies.map((copy) => copy.fileName), context.notCopied]).toEqual([['sketch.png'], []]);
  });

  test('a job of no step reads nothing', async () => {
    const { board, ticketArtifacts } = await worldOf();
    const assistant = { ...BUILDER_JOB, kind: 'assistant', role: 'assistant' } as unknown as Job;

    expect(RunContextFiles.runContextIsEmpty(await RunContextFiles.runContextOf({
      board, job: assistant, ticketArtifacts, trackerDataFolder: scratchFolder()
    }) as Exclude<Awaited<ReturnType<typeof RunContextFiles.runContextOf>>, 'ticket-held'>)).toBe(true);
  });
});

describe('a hook\'s agent\'s context', () => {
  const HOOK_AGENT_JOB = {
    id: 'J7', kind: 'agent-hook', role: 'hook-agent', ticketIds: [TICKET_ID], childInstance: 1, hookId: 'hook-1'
  } as unknown as Job;

  test('reads exactly the names its Context gives when it starts, the ticket\'s own text among them, since nothing shows it elsewhere', async () => {
    const { board, ticketArtifacts } = await worldOf();

    const context = await RunContextFiles.runContextOf({
      board, job: HOOK_AGENT_JOB, ticketArtifacts, trackerDataFolder: scratchFolder(), hookContext: ['ticket.md', 'sketch.png']
    });

    if (context === 'ticket-held') throw new Error('the ticket is not held');
    expect(context.textFiles.map((file) => [file.fileName, file.text])).toEqual([['ticket.md', OWN_TEXT]]);
    expect(context.readCopies.map((copy) => copy.fileName)).toEqual(['sketch.png']);
    expect([context.damaged, context.unmatched]).toEqual([[], []]);
  });

  test('names a damaged file and a name that matches nothing, and the run still starts', async () => {
    const { board, ticketArtifacts } = await worldOf((fileName, content) => (fileName === 'notes.md' ? new TextEncoder().encode('Changed by hand.\n') : content));

    const context = await RunContextFiles.runContextOf({
      board, job: HOOK_AGENT_JOB, ticketArtifacts, trackerDataFolder: scratchFolder(), hookContext: ['notes.md', 'report.html']
    });

    if (context === 'ticket-held') throw new Error('the ticket is not held');
    expect([context.textFiles, context.damaged, context.unmatched]).toEqual([[], ['notes.md'], ['report.html']]);
  });

  test('reads nothing when its Context names no file', async () => {
    const { board, ticketArtifacts } = await worldOf();

    const context = await RunContextFiles.runContextOf({
      board, job: HOOK_AGENT_JOB, ticketArtifacts, trackerDataFolder: scratchFolder(), hookContext: []
    });

    expect(context).toEqual(NO_RUN_CONTEXT);
  });
});
