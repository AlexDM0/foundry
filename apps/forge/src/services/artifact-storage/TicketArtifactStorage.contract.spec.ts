/**
 * What any storage of tickets' artifacts must do, through the port alone: content is bytes kept as written, every version stays, a version is
 * never rewritten, a version that is not a hash is refused, tickets and names stay apart, the record is opaque bytes replaced whole, and a
 * removed ticket reads as never written. A later adapter joins `STORAGE_SUBJECTS`; an outage and names that differ in letter case are not claimed.
 */
import { expect } from 'bun:test';

import { ArtifactVersionUtil }                                    from '../../shared/utils/ArtifactVersionUtil.ts';
import { createInMemoryTicketArtifactStorage }                    from '../../testing/InMemoryTicketArtifactStorage.ts';
import { type PortClause, type PortSubject, runPortContract }     from '../../testing/PortContract.ts';
import { createScratchDirectory }                                 from '../../testing/ScratchWorkspace.ts';
import { FILES_ARTIFACT_STORAGE_ID, INSTALLED_ARTIFACT_STORAGES } from './InstalledArtifactStorages.ts';
import type { TicketArtifactStorage }                             from './TicketArtifactStorage.ts';
import { LARGEST_STORED_FILE_BYTES }                              from './TicketArtifacts.ts';

const TICKET = '003';
const OTHER_TICKET = '004';

const LARGEST_FILE_CASE_TIMEOUT_MILLISECONDS = 30_000;

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

function versionWrite(fileName: string, content: Uint8Array, ticketNumber = TICKET): { ticketNumber: string; fileName: string; version: string; content: Uint8Array } {
  return {
    ticketNumber, fileName, version: ArtifactVersionUtil.versionOf(content), content
  };
}

async function readBack(storage: TicketArtifactStorage, ticketNumber: string, fileName: string, version: string): Promise<number[] | 'absent' | 'unreachable'> {
  const reading = await storage.readArtifactVersion({ ticketNumber, fileName, version });
  return reading.verdict === 'read' ? [...reading.content] : reading.verdict;
}

async function listingOf(storage: TicketArtifactStorage, ticketNumber: string): Promise<Record<string, string[]>> {
  const listing = await storage.listArtifacts(ticketNumber);
  if (listing.verdict !== 'listed') throw new Error(`the listing of #${ticketNumber} answered ${listing.verdict}`);
  return Object.fromEntries(listing.files.map((file) => [file.fileName, [...file.versions].sort()]));
}

function filesStorageOnAScratchFolder(): TicketArtifactStorage {
  const files = INSTALLED_ARTIFACT_STORAGES.find((installed) => installed.adapterId === FILES_ARTIFACT_STORAGE_ID);
  if (files === undefined) throw new Error('the files storage is not installed');
  return files.create({ trackerDataFolder: createScratchDirectory('ticket-artifact-storage') });
}

const STORAGE_SUBJECTS: readonly PortSubject<TicketArtifactStorage>[] = [
  { name: 'FilesTicketArtifactStorage on a scratch folder', build: filesStorageOnAScratchFolder },
  { name: 'InMemoryTicketArtifactStorage', build: () => createInMemoryTicketArtifactStorage() },
];

const CLAUSES: readonly PortClause<TicketArtifactStorage>[] = [
  {
    claim: 'a written version reads back byte for byte: empty, not UTF-8, and with a byte order mark',
    check: async (storage) => {
      for (const content of [new Uint8Array(), Uint8Array.of(0xff, 0xfe, 0x00, 0xc3, 0x28), Uint8Array.of(0xef, 0xbb, 0xbf, 0x41)]) {
        const write = versionWrite('plan.md', content);
        expect(await storage.writeArtifactVersion(write)).toEqual({ verdict: 'written' });
        expect(await readBack(storage, TICKET, 'plan.md', write.version)).toEqual([...content]);
      }
    },
  },
  {
    claim: 'every version of a file stays readable after later versions of it are written',
    check: async (storage) => {
      const writes = ['first', 'second', 'third'].map((text) => versionWrite('spec.md', bytesOf(text)));
      for (const write of writes) await storage.writeArtifactVersion(write);
      for (const write of writes) expect(await readBack(storage, TICKET, 'spec.md', write.version)).toEqual([...write.content]);
    },
  },
  {
    claim: 'a second write of a version the storage holds leaves the first bytes as they are',
    check: async (storage) => {
      const first = versionWrite('notes.md', bytesOf('as delivered'));
      await storage.writeArtifactVersion(first);
      expect(await storage.writeArtifactVersion({ ...first, content: bytesOf('something else') })).toEqual({ verdict: 'written' });
      expect(await readBack(storage, TICKET, 'notes.md', first.version)).toEqual([...first.content]);
    },
  },
  {
    claim: 'the listing names each file and each version written for it, and never the record',
    check: async (storage) => {
      const plans = [versionWrite('plan.md', bytesOf('one')), versionWrite('plan.md', bytesOf('two'))];
      const report = versionWrite('report.html', bytesOf('<p>three</p>'));
      for (const write of [...plans, report]) await storage.writeArtifactVersion(write);
      await storage.writeTicketRecord({ ticketNumber: TICKET, content: bytesOf('{}') });
      expect(await listingOf(storage, TICKET)).toEqual({ 'plan.md': plans.map((write) => write.version).sort(), 'report.html': [report.version] });
    },
  },
  {
    claim: 'a version, a file, a record or a ticket never written reads absent, and a ticket never written lists no file',
    check: async (storage) => {
      const written = versionWrite('plan.md', bytesOf('held'));
      await storage.writeArtifactVersion(written);
      expect(await readBack(storage, TICKET, 'plan.md', ArtifactVersionUtil.versionOfText('never'))).toBe('absent');
      expect(await readBack(storage, TICKET, 'spec.md', written.version)).toBe('absent');
      expect(await readBack(storage, OTHER_TICKET, 'plan.md', written.version)).toBe('absent');
      expect(await storage.readStoredTicketRecord(TICKET)).toEqual({ verdict: 'absent' });
      expect(await listingOf(storage, OTHER_TICKET)).toEqual({});
    },
  },
  {
    claim: 'two tickets are apart: one name with one version in two tickets are two stored things',
    check: async (storage) => {
      const content = bytesOf('same');
      await storage.writeArtifactVersion(versionWrite('plan.md', content, TICKET));
      expect(await readBack(storage, OTHER_TICKET, 'plan.md', ArtifactVersionUtil.versionOf(content))).toBe('absent');
      await storage.writeArtifactVersion(versionWrite('plan.md', content, OTHER_TICKET));
      await storage.removeTicket(TICKET);
      expect(await readBack(storage, OTHER_TICKET, 'plan.md', ArtifactVersionUtil.versionOf(content))).toEqual([...content]);
    },
  },
  {
    claim: 'names that differ in dots and dashes stay apart, and a name may be one the storage uses inside',
    check: async (storage) => {
      const names = ['a.b.md', 'a-b.md', '.md', 'artifacts', 'meta.json', 'read-copies'];
      for (const name of names) await storage.writeArtifactVersion(versionWrite(name, bytesOf(`text of ${name}`)));
      expect(Object.keys(await listingOf(storage, TICKET)).sort()).toEqual([...names].sort());
      for (const name of names) {
        expect(await readBack(storage, TICKET, name, ArtifactVersionUtil.versionOfText(`text of ${name}`))).toEqual([...bytesOf(`text of ${name}`)]);
      }
      expect(await storage.readStoredTicketRecord(TICKET)).toEqual({ verdict: 'absent' });
    },
  },
  {
    claim: 'the record reads back as written, byte for byte, with no parsing, and a write replaces it whole',
    check: async (storage) => {
      const notJson = Uint8Array.of(0x7b, 0xff, 0x00);
      expect(await storage.writeTicketRecord({ ticketNumber: TICKET, content: notJson })).toEqual({ verdict: 'written' });
      expect(await storage.readStoredTicketRecord(TICKET)).toEqual({ verdict: 'read', content: notJson });
      await storage.writeTicketRecord({ ticketNumber: TICKET, content: bytesOf('{"short":1}') });
      expect(await storage.readStoredTicketRecord(TICKET)).toEqual({ verdict: 'read', content: bytesOf('{"short":1}') });
    },
  },
  {
    claim: 'removing a ticket leaves its versions and its record absent and touches no other ticket',
    check: async (storage) => {
      const removed = versionWrite('plan.md', bytesOf('gone'));
      const kept = versionWrite('plan.md', bytesOf('kept'), OTHER_TICKET);
      for (const write of [removed, kept]) await storage.writeArtifactVersion(write);
      for (const ticketNumber of [TICKET, OTHER_TICKET]) await storage.writeTicketRecord({ ticketNumber, content: bytesOf(ticketNumber) });
      expect(await storage.removeTicket(TICKET)).toEqual({ verdict: 'written' });
      expect(await readBack(storage, TICKET, 'plan.md', removed.version)).toBe('absent');
      expect(await storage.readStoredTicketRecord(TICKET)).toEqual({ verdict: 'absent' });
      expect(await listingOf(storage, TICKET)).toEqual({});
      expect(await readBack(storage, OTHER_TICKET, 'plan.md', kept.version)).toEqual([...kept.content]);
      expect(await storage.readStoredTicketRecord(OTHER_TICKET)).toEqual({ verdict: 'read', content: bytesOf(OTHER_TICKET) });
    },
  },
  {
    claim: 'a version that is not 64 lowercase hex digits is refused as unreachable, on a write and a read, and nothing is stored',
    check: async (storage) => {
      for (const version of ['abc', ArtifactVersionUtil.versionOfText('plan').toUpperCase(), `${ArtifactVersionUtil.versionOfText('plan')}0`]) {
        expect((await storage.writeArtifactVersion({ ...versionWrite('plan.md', bytesOf('plan')), version })).verdict).toBe('unreachable');
        expect(await readBack(storage, TICKET, 'plan.md', version)).toBe('unreachable');
      }
      expect(await listingOf(storage, TICKET)).toEqual({});
    },
  },
  {
    claim: 'reachability answers reachable, or unreachable with a reason, and the storage names its id, its name and its description',
    check: async (storage) => {
      const reachability = await storage.reachability();
      expect(reachability.verdict === 'reachable' || reachability.reason.length > 0).toBe(true);
      for (const text of [storage.adapterId, storage.adapterName, storage.description]) expect(text.length).toBeGreaterThan(0);
    },
  },
];

const LARGEST_FILE_CLAUSE: readonly PortClause<TicketArtifactStorage>[] = [{
  claim: 'the largest file forge stores reads back byte for byte',
  check: async (storage) => {
    const content = new Uint8Array(LARGEST_STORED_FILE_BYTES).map((_byte, index) => index % 251);
    const write = versionWrite('report.bin', content);
    expect(await storage.writeArtifactVersion(write)).toEqual({ verdict: 'written' });
    const reading = await storage.readArtifactVersion(write);
    expect(reading.verdict === 'read' && Buffer.from(reading.content).equals(Buffer.from(content))).toBe(true);
  },
}];

runPortContract('ticket artifact storage', STORAGE_SUBJECTS, CLAUSES);
runPortContract('ticket artifact storage at its largest file', STORAGE_SUBJECTS, LARGEST_FILE_CLAUSE, LARGEST_FILE_CASE_TIMEOUT_MILLISECONDS);
