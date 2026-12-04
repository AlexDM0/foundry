/**
 * Forge's side of the storage port, over in-memory storages and a stub of the standing: which version is current by the record, content
 * and a record checked on every read and answered as verdicts, the files a run is served, and the writes of a hold with their checks and
 * their order. A storage the ticket's pipeline names but this machine lacks, or one that cannot be reached, holds the ticket.
 */
import { describe, expect, test } from 'bun:test';

import type { ArtifactStepStandingKind, QueuedArtifactWrites, QueuedTicketArtifactWrites } from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type { ArtifactDeliverer, TicketRecordEntry }                                       from '../../domain/tracker-model/@types/TicketRecord.ts';
import { ArtifactVersionUtil }                                                             from '../../shared/utils/ArtifactVersionUtil.ts';
import { createInMemoryTicketArtifactStorage }                                             from '../../testing/InMemoryTicketArtifactStorage.ts';
import type { TicketArtifactStorage }                                                      from './TicketArtifactStorage.ts';
import {
  createTicketArtifacts,
  LARGEST_STORED_FILE_BYTES,
  type ArtifactWritesOfAHold,
  type KeptCommitsDrop,
  type TicketArtifacts
} from './TicketArtifacts.ts';

const TICKET = '003';
const OTHER_TICKET = '004';
const AT = '2026-12-02T09:00:00+01:00';
const STORAGE_ID = 'in-memory';
const AGENT_OF_THE_PLAN: ArtifactDeliverer = {
  kind: 'agent', rowId: 'plan', runIdentity: 'run-1', jobId: 'job-1'
};

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);
const textOf = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
const versionOf = (text: string): string => ArtifactVersionUtil.versionOfText(text);

interface Scene {
  storage:   TicketArtifactStorage;
  artifacts: TicketArtifacts;
  calls:     string[];
}

const UNFILED_TICKET = '005';

/** Two filed tickets on an in-memory storage whose every later call is noted, so a spec can read the order of the writes. */
async function sceneOf(storageIdOfTicket: (ticketNumber: string) => string = () => STORAGE_ID, storage = createInMemoryTicketArtifactStorage()): Promise<Scene> {
  const filing = createTicketArtifacts({ storages: [storage], storageIdOfTicket: () => storage.adapterId });
  const filedTickets = [TICKET, OTHER_TICKET].map((ticketNumber) => ({
    ticketNumber, startsRecord: true, versions: [], entries: []
  }));
  await filing.performArtifactWrites({ tickets: filedTickets, removedTickets: [] }, { standingOfFile: () => 'at-its-step', commitHold: () => undefined });
  const calls: string[] = [];
  const noted = new Proxy(storage, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver) as unknown;
      if (typeof value !== 'function') return value;
      return (...callArguments: unknown[]) => {
        const [request] = callArguments;
        const fileName = typeof request === 'object' && request !== null && 'fileName' in request ? ` ${String(request.fileName)}` : '';
        calls.push(`${String(property)}${fileName}`);
        return (value as (...forwarded: unknown[]) => unknown)(...callArguments);
      };
    },
  });
  return { storage, artifacts: createTicketArtifacts({ storages: [noted], storageIdOfTicket }), calls };
}

function versionEntry(fileName: string, text: string, deliveredBy: ArtifactDeliverer = AGENT_OF_THE_PLAN): TicketRecordEntry {
  return {
    entry: 'artifact-version', fileName, version: versionOf(text), byteCount: bytesOf(text).byteLength, at: AT, deliveredBy
  };
}

function withdrawalEntry(fileName: string): TicketRecordEntry {
  return {
    entry: 'artifact-withdrawn', fileName, rowId: 'plan', runIdentity: 'run-2', at: AT
  };
}

function delivery(ticketNumber: string, files: Readonly<Record<string, string>>, extraEntries: readonly TicketRecordEntry[] = []): QueuedTicketArtifactWrites {
  return {
    ticketNumber,
    startsRecord: false,
    versions:     Object.entries(files).map(([fileName, text]) => ({ fileName, version: versionOf(text), content: bytesOf(text) })),
    entries:      [...Object.entries(files).map(([fileName, text]) => versionEntry(fileName, text)), ...extraEntries],
  };
}

const FIRST_COMMIT = 'a'.repeat(40);
const SECOND_COMMIT = 'b'.repeat(40);

function commitEntry(moment: 'start' | 'end', commit: string): TicketRecordEntry {
  return {
    entry:  'commit-recorded',
    moment,
    madeBy: {
      kind: 'step', rowId: 'builder', runIdentity: 'run-1', round: 1, jobId: 'job-1'
    },
    commit,
    returnedBy: null,
    at:         AT,
  };
}

function holdOf(standing: ArtifactStepStandingKind = 'at-its-step', calls: string[] = []): ArtifactWritesOfAHold {
  return { standingOfFile: () => standing, commitHold: () => { calls.push('commitHold'); } };
}

async function deliver(scene: Scene, queued: QueuedTicketArtifactWrites): Promise<void> {
  expect(await scene.artifacts.performArtifactWrites({ tickets: [queued], removedTickets: [] }, holdOf())).toEqual({ verdict: 'written' });
}

describe('reading a file', () => {
  test('without a version it reads the current one, and with one it reads any version the record names', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'plan.md': 'first plan' }));
    await deliver(scene, delivery(TICKET, { 'plan.md': 'second plan' }));

    const current = await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'plan.md' });
    expect(current.verdict === 'read' ? [current.version, textOf(current.content)] : current).toEqual([versionOf('second plan'), 'second plan']);
    const earlier = await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'plan.md', version: versionOf('first plan') });
    expect(earlier.verdict === 'read' ? textOf(earlier.content) : earlier).toBe('first plan');
  });

  test('a file never delivered and a version the record does not name read as not delivered', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'plan.md': 'plan' }));
    expect(await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'spec.md' })).toEqual({ verdict: 'not-delivered' });
    expect(await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'plan.md', version: versionOf('other') })).toEqual({ verdict: 'not-delivered' });
    expect(await scene.artifacts.readArtifact({ ticketNumber: OTHER_TICKET, fileName: 'plan.md' })).toEqual({ verdict: 'not-delivered' });
  });

  test('a ticket whose record is gone reads as its record unusable, never as not delivered', async () => {
    const scene = await sceneOf();
    expect(await scene.artifacts.readArtifact({ ticketNumber: UNFILED_TICKET, fileName: 'plan.md' })).toEqual({ verdict: 'record-unusable', reading: { verdict: 'absent' } });
  });

  test('a withdrawn file reads as withdrawn, and its versions stay readable', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'notes-a.md': 'notes' }));
    await deliver(scene, { ...delivery(TICKET, {}), entries: [withdrawalEntry('notes-a.md')] });
    expect(await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'notes-a.md' })).toEqual({ verdict: 'withdrawn', lastVersion: versionOf('notes') });
    const kept = await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'notes-a.md', version: versionOf('notes') });
    expect(kept.verdict).toBe('read');
  });

  test('stored content that does not hash to its version, or no content under it, reads as damaged', async () => {
    const scene = await sceneOf();
    await scene.storage.writeArtifactVersion({
      ticketNumber: TICKET, fileName: 'plan.md', version: versionOf('plan'), content: bytesOf('changed by hand')
    });
    await deliver(scene, { ...delivery(TICKET, {}), entries: [versionEntry('plan.md', 'plan'), versionEntry('spec.md', 'spec')] });

    const differing = { verdict: 'damaged', problem: { code: 'content-differs-from-version', version: versionOf('plan') } } as const;
    const missing = { verdict: 'damaged', problem: { code: 'no-content-under-the-version', version: versionOf('spec') } } as const;
    expect(await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'plan.md' })).toEqual(differing);
    expect(await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'spec.md' })).toEqual(missing);
  });

  test('a record changed by hand reads as damaged, and every file of the ticket as its record unusable', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'plan.md': 'plan' }));
    const stored = await scene.storage.readStoredTicketRecord(TICKET);
    const storedText = stored.verdict === 'read' ? textOf(stored.content) : '';
    await scene.storage.writeTicketRecord({ ticketNumber: TICKET, content: bytesOf(storedText.replace('"byteCount": 4', '"byteCount": 5')) });

    const damagedRecord = { verdict: 'damaged', problem: { code: 'seal-differs' } } as const;
    expect(await scene.artifacts.readTicketRecord(TICKET)).toEqual(damagedRecord);
    expect(await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'plan.md' })).toEqual({ verdict: 'record-unusable', reading: damagedRecord });
  });

  test('a storage that is not installed or cannot be reached answers unreachable, and has no folder to open', async () => {
    const notInstalled = await sceneOf(() => 'remote');
    const notInstalledAnswer = { verdict: 'unreachable', reason: 'the storage "remote" is not installed on this machine' } as const;
    expect(await notInstalled.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'plan.md' })).toEqual(notInstalledAnswer);
    expect(notInstalled.artifacts.locationOf(TICKET)).toBeNull();

    const unreachable = await sceneOf(undefined, createInMemoryTicketArtifactStorage({ reachability: { verdict: 'unreachable', reason: 'offline' } }));
    expect(await unreachable.artifacts.readTicketRecord(TICKET)).toEqual({ verdict: 'unreachable', reason: 'offline' });
  });
});

describe('the files of a run', () => {
  test('each current file a name matches is served once, at its version, a name\'s letter case and a star matching too', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'Plan.md': 'plan', 'notes-a.md': 'a', 'notes-b.md': 'b' }));
    const notesEntry = versionEntry('code-approval-notes-1.md', '', { kind: 'kept-by-forge', rowId: 'approve-code' });
    await deliver(scene, { ...delivery(TICKET, { 'code-approval-notes-1.md': '' }), entries: [notesEntry] });

    const reading = await scene.artifacts.readFilesForRun({ ticketNumber: TICKET, namedFiles: ['plan.md', 'notes-*.md', 'notes-a.md', 'code-approval-notes-*.md'] });
    expect(reading.heldBy).toBeNull();
    expect(reading.files.map((file) => [file.fileName, file.version, textOf(file.content), file.keptByForge])).toEqual([
      ['code-approval-notes-1.md', versionOf(''), '', true],
      ['notes-a.md', versionOf('a'), 'a', false],
      ['notes-b.md', versionOf('b'), 'b', false],
      ['Plan.md', versionOf('plan'), 'plan', false],
    ].sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
    expect(reading.unmatched).toEqual([]);
  });

  test('a name that matches no current file is unmatched, a withdrawn file among them, and a damaged file is named and not served', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'notes-a.md': 'a' }));
    await deliver(scene, { ...delivery(TICKET, {}), entries: [withdrawalEntry('notes-a.md')] });
    await deliver(scene, { ...delivery(TICKET, { 'plan.md': 'plan' }), entries: [versionEntry('spec.md', 'spec'), versionEntry('plan.md', 'plan')] });

    const reading = await scene.artifacts.readFilesForRun({ ticketNumber: TICKET, namedFiles: ['spec.md', 'notes-a.md', 'risks.md', 'plan.md'] });
    expect(reading).toEqual({
      files: [{
        fileName: 'plan.md', version: versionOf('plan'), content: bytesOf('plan'), keptByForge: false
      }],
      unmatched: ['notes-a.md', 'risks.md'],
      damaged:   ['spec.md'],
      heldBy:    null,
    });
  });

  test('a ticket whose record is gone is held and serves nothing', async () => {
    expect(await (await sceneOf()).artifacts.readFilesForRun({ ticketNumber: UNFILED_TICKET, namedFiles: ['ticket.md'] })).toEqual({
      files: [], unmatched: [], damaged: [], heldBy: { verdict: 'record-unusable', reading: { verdict: 'absent' } },
    });
  });

  test('the record is served only when named as kept by forge, as stored at the call, with no version', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'plan.md': 'plan' }, [commitEntry('start', FIRST_COMMIT)]));
    const starred = await scene.artifacts.readFilesForRun({ ticketNumber: TICKET, namedFiles: ['*', 'meta.json'] });
    expect(starred.files.map((file) => file.fileName)).toEqual(['plan.md']);
    expect(starred.unmatched).toEqual(['meta.json']);

    await deliver(scene, delivery(TICKET, {}, [commitEntry('end', SECOND_COMMIT)]));
    const reading = await scene.artifacts.readFilesForRun({ ticketNumber: TICKET, namedFiles: [], keptByForge: ['meta.json'] });
    const stored = await scene.storage.readStoredTicketRecord(TICKET);
    expect(reading.files).toEqual([{
      fileName: 'meta.json', version: null, content: stored.verdict === 'read' ? stored.content : new Uint8Array(), keptByForge: true
    }]);
    const served = JSON.parse(textOf(reading.files[0]?.content ?? new Uint8Array())) as { entries: { entry: string; commit?: string }[]; seal: string };
    expect(served.entries.map((entry) => entry.commit ?? entry.entry)).toEqual(['artifact-version', FIRST_COMMIT, SECOND_COMMIT]);
    expect(served.seal).toMatch(/^[0-9a-f]{64}$/u);
    expect(await scene.artifacts.readArtifact({ ticketNumber: TICKET, fileName: 'meta.json' })).toEqual({ verdict: 'not-delivered' });
  });

  test('a damaged record, or a storage not installed, holds the ticket and serves nothing', async () => {
    const scene = await sceneOf();
    await scene.storage.writeTicketRecord({ ticketNumber: TICKET, content: bytesOf('not json') });
    const damaged = await scene.artifacts.readFilesForRun({ ticketNumber: TICKET, namedFiles: ['plan.md'] });
    expect(damaged.heldBy?.verdict).toBe('record-unusable');
    expect(damaged.files).toEqual([]);

    const notInstalled = await (await sceneOf(() => 'remote')).artifacts.readFilesForRun({ ticketNumber: TICKET, namedFiles: ['plan.md'] });
    expect(notInstalled.heldBy).toEqual({ verdict: 'unreachable', reason: 'the storage "remote" is not installed on this machine' });
  });
});

describe('the writes of a hold', () => {
  test('content goes first, then each ticket\'s record whole, then the hold\'s own write, then the removals', async () => {
    const scene = await sceneOf();
    const queue: QueuedArtifactWrites = { tickets: [delivery(TICKET, { 'plan.md': 'plan' }), delivery(OTHER_TICKET, { 'spec.md': 'spec' })], removedTickets: ['005'] };
    expect(await scene.artifacts.performArtifactWrites(queue, holdOf('at-its-step', scene.calls))).toEqual({ verdict: 'written' });
    expect(scene.calls).toEqual([
      'readStoredTicketRecord',
      'readStoredTicketRecord',
      'writeArtifactVersion plan.md',
      'writeArtifactVersion spec.md',
      'writeTicketRecord',
      'writeTicketRecord',
      'commitHold',
      'removeTicket',
    ]);
  });

  test('entries are appended to the record as it stands', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'plan.md': 'plan' }));
    await deliver(scene, delivery(TICKET, { 'spec.md': 'spec' }));
    const reading = await scene.artifacts.readTicketRecord(TICKET);
    expect(reading.verdict === 'read' ? reading.record.entries : reading).toEqual([versionEntry('plan.md', 'plan'), versionEntry('spec.md', 'spec')]);
  });

  test('a file the standing marks before or past its step is refused, and nothing is written', async () => {
    for (const standing of ['before-its-step', 'past-its-step'] as const) {
      const scene = await sceneOf();
      const outcome = await scene.artifacts.performArtifactWrites({ tickets: [delivery(TICKET, { 'plan.md': 'plan' })], removedTickets: [] }, holdOf(standing, scene.calls));
      expect(outcome).toEqual({ verdict: 'not-at-its-step', ticketNumber: TICKET, fileName: 'plan.md' });
      expect(scene.calls).toEqual([]);
    }
  });

  test('a withdrawal is a change to its file and is judged by its standing too', async () => {
    const scene = await sceneOf();
    const standingOfFile = (_ticketNumber: string, fileName: string): ArtifactStepStandingKind => (fileName === 'notes-a.md' ? 'past-its-step' : 'at-its-step');
    const outcome = await scene.artifacts.performArtifactWrites(
      { tickets: [{ ...delivery(TICKET, { 'plan.md': 'plan' }, [withdrawalEntry('notes-a.md')]) }], removedTickets: [] },
      { standingOfFile, commitHold: () => undefined },
    );
    expect(outcome).toEqual({ verdict: 'not-at-its-step', ticketNumber: TICKET, fileName: 'notes-a.md' });
  });

  test('a version over 64 MiB is refused, one of exactly 64 MiB is stored', async () => {
    const scene = await sceneOf();
    const oversized = new Uint8Array(LARGEST_STORED_FILE_BYTES + 1);
    const tooLarge = await scene.artifacts.performArtifactWrites({
      tickets:        [{ ...delivery(TICKET, {}), versions: [{ fileName: 'report.bin', version: ArtifactVersionUtil.versionOf(oversized), content: oversized }] }],
      removedTickets: [],
    }, holdOf('at-its-step', scene.calls));
    expect(tooLarge).toEqual({
      verdict: 'too-large', ticketNumber: TICKET, fileName: 'report.bin', byteCount: LARGEST_STORED_FILE_BYTES + 1
    });
    expect(scene.calls).toEqual([]);

    const largest = oversized.subarray(0, LARGEST_STORED_FILE_BYTES);
    expect(await scene.artifacts.performArtifactWrites({
      tickets:        [{ ...delivery(TICKET, {}), versions: [{ fileName: 'report.bin', version: ArtifactVersionUtil.versionOf(largest), content: largest }] }],
      removedTickets: [],
    }, holdOf())).toEqual({ verdict: 'written' });
  });

  test('a damaged record is never overwritten, and the hold is not written', async () => {
    const scene = await sceneOf();
    await scene.storage.writeTicketRecord({ ticketNumber: TICKET, content: bytesOf('{}') });
    const outcome = await scene.artifacts.performArtifactWrites({ tickets: [delivery(TICKET, { 'plan.md': 'plan' })], removedTickets: [] }, holdOf('at-its-step', scene.calls));
    expect(outcome).toEqual({ verdict: 'record-unusable', ticketNumber: TICKET, reading: { verdict: 'damaged', problem: { code: 'missing', field: 'formatVersion' } } });
    expect(scene.calls).toEqual(['readStoredTicketRecord']);
    expect(await scene.storage.readStoredTicketRecord(TICKET)).toEqual({ verdict: 'read', content: bytesOf('{}') });
  });

  test('a ticket whose record is gone is refused, and no fresh record is started in its place', async () => {
    const scene = await sceneOf();
    const queue = { tickets: [delivery(UNFILED_TICKET, { 'plan.md': 'plan' })], removedTickets: [] };
    const outcome = await scene.artifacts.performArtifactWrites(queue, holdOf('at-its-step', scene.calls));
    expect(outcome).toEqual({ verdict: 'record-unusable', ticketNumber: UNFILED_TICKET, reading: { verdict: 'absent' } });
    expect(scene.calls).toEqual(['readStoredTicketRecord']);
  });

  test('a version that is not the hash of its bytes is refused before anything is written', async () => {
    const scene = await sceneOf();
    const misnamed = { ...delivery(TICKET, {}), versions: [{ fileName: 'plan.md', version: versionOf('plan'), content: bytesOf('other bytes') }] };
    const outcome = await scene.artifacts.performArtifactWrites({ tickets: [misnamed], removedTickets: [] }, holdOf('at-its-step', scene.calls));
    expect(outcome).toEqual({
      verdict: 'version-differs-from-content', ticketNumber: TICKET, fileName: 'plan.md', version: versionOf('plan')
    });
    expect(scene.calls).toEqual([]);
  });

  test('a storage that is not installed stops the writes before any', async () => {
    const scene = await sceneOf(() => 'remote');
    const outcome = await scene.artifacts.performArtifactWrites({ tickets: [delivery(TICKET, { 'plan.md': 'plan' })], removedTickets: [] }, holdOf('at-its-step', scene.calls));
    expect(outcome).toEqual({ verdict: 'unreachable', ticketNumber: TICKET, reason: 'the storage "remote" is not installed on this machine' });
    expect(scene.calls).toEqual([]);
  });

  test('starting a record at filing removes a record a crash left under that number and writes the new one in its place', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, { 'leftover.md': 'leftover' }));
    const filing = await scene.artifacts.performArtifactWrites({ tickets: [{ ...delivery(TICKET, {}), startsRecord: true }], removedTickets: [] }, holdOf());
    expect(filing).toEqual({ verdict: 'written' });
    const reading = await scene.artifacts.readTicketRecord(TICKET);
    expect(reading.verdict === 'read' ? reading.record.entries : reading).toEqual([]);
    expect(await scene.storage.listArtifacts(TICKET)).toEqual({ verdict: 'listed', files: [] });
  });
});

describe('the kept refs of a removed record', () => {
  function holdDropping(dropped: string[], drop: KeptCommitsDrop = 'dropped'): ArtifactWritesOfAHold {
    return {
      ...holdOf(),
      dropKeptCommitsOf: (ticketNumber) => {
        dropped.push(ticketNumber);
        return drop;
      },
    };
  }

  test('a record that names a commit, or cannot be read, has its refs dropped before it is removed; one that names none runs no drop', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, {}, [commitEntry('end', FIRST_COMMIT)]));
    await scene.storage.writeTicketRecord({ ticketNumber: '006', content: bytesOf('not json') });
    const dropped: string[] = [];
    const removal = await scene.artifacts.performArtifactWrites({ tickets: [], removedTickets: [TICKET, OTHER_TICKET, '006', UNFILED_TICKET] }, holdDropping(dropped));
    expect(removal).toEqual({ verdict: 'written' });
    expect(dropped).toEqual([TICKET, '006']);
    expect(scene.calls.filter((call) => call === 'removeTicket')).toHaveLength(4);
  });

  test('a filing that takes the number of a leftover record naming a commit drops its refs before the leftover goes', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, {}, [{
      entry: 'sign-off', subject: { kind: 'code' }, version: FIRST_COMMIT, userId: 'USER', approvalRowId: 'approve-the-code', at: AT
    }]));
    const dropped: string[] = [];
    const filing = { ...delivery(TICKET, {}), startsRecord: true };
    expect(await scene.artifacts.performArtifactWrites({ tickets: [filing, { ...delivery(OTHER_TICKET, {}), startsRecord: true }], removedTickets: [] }, holdDropping(dropped)))
      .toEqual({ verdict: 'written' });
    expect(dropped).toEqual([TICKET]);
  });

  test('a record whose refs could not be dropped stays, and the next filing of its number drops them before it goes', async () => {
    const scene = await sceneOf();
    await deliver(scene, delivery(TICKET, {}, [commitEntry('end', FIRST_COMMIT)]));
    const dropped: string[] = [];
    expect(await scene.artifacts.performArtifactWrites({ tickets: [], removedTickets: [TICKET] }, holdDropping(dropped, 'not-dropped'))).toEqual({ verdict: 'written' });
    expect((await scene.storage.readStoredTicketRecord(TICKET)).verdict).toBe('read');

    const filing = { ...delivery(TICKET, {}), startsRecord: true };
    expect(await scene.artifacts.performArtifactWrites({ tickets: [filing], removedTickets: [] }, holdDropping(dropped))).toEqual({ verdict: 'written' });
    expect(dropped).toEqual([TICKET, TICKET]);
    const refiled = await scene.artifacts.readTicketRecord(TICKET);
    expect(refiled.verdict === 'read' ? refiled.record.entries : null).toEqual([]);
  });
});

describe('the storages', () => {
  test('every installed storage is offered with its reachability', async () => {
    const offline = createInMemoryTicketArtifactStorage({ adapterId: 'offline', reachability: { verdict: 'unreachable', reason: 'offline' } });
    const artifacts = createTicketArtifacts({ storages: [createInMemoryTicketArtifactStorage(), offline], storageIdOfTicket: () => STORAGE_ID });
    expect(await artifacts.installedStorages()).toEqual([
      {
        adapterId: STORAGE_ID, adapterName: 'In memory', description: 'In this process, for specs', reachability: { verdict: 'reachable' }
      },
      {
        adapterId: 'offline', adapterName: 'In memory', description: 'In this process, for specs', reachability: { verdict: 'unreachable', reason: 'offline' }
      },
    ]);
  });
});
