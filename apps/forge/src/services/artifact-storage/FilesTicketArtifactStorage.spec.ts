/**
 * What the files storage does that the port's contract cannot claim: where it keeps a ticket's files, a version's file keeping its name's
 * extension, a temporary file a crash left passed over, a name that would leave the ticket's folder refused, and a folder it cannot write
 * answered as unreachable rather than thrown.
 */
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join }                                   from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { ArtifactVersionUtil }                            from '../../shared/utils/ArtifactVersionUtil.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { createFilesTicketArtifactStorage }               from './FilesTicketArtifactStorage.ts';
import type { TicketArtifactStorage }                     from './TicketArtifactStorage.ts';

const TICKET = '003';
const IDENTITY = { adapterId: 'files', adapterName: 'Files', description: 'On this machine' };

let dataFolder = '';
let storage: TicketArtifactStorage;

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);
const ticketFolder = (): string => join(dataFolder, 'tickets', TICKET);

function versionWrite(fileName: string, text: string): { ticketNumber: string; fileName: string; version: string; content: Uint8Array } {
  return {
    ticketNumber: TICKET, fileName, version: ArtifactVersionUtil.versionOfText(text), content: bytesOf(text)
  };
}

beforeEach(() => {
  dataFolder = createScratchDirectory('files-ticket-artifact-storage');
  storage = createFilesTicketArtifactStorage({ trackerDataFolder: dataFolder }, IDENTITY);
});

afterEach(() => {
  removeScratchDirectory(dataFolder);
});

test('a ticket\'s record is its folder\'s meta.json and each version a file named by the version, with its name\'s extension', async () => {
  const plan = versionWrite('plan.md', 'plan');
  await storage.writeArtifactVersion(plan);
  await storage.writeTicketRecord({ ticketNumber: TICKET, content: bytesOf('{}') });
  expect(readdirSync(ticketFolder()).sort()).toEqual(['artifacts', 'meta.json']);
  expect(readdirSync(join(ticketFolder(), 'artifacts', 'plan.md'))).toEqual([`${plan.version}.md`]);
  expect(storage.storedLocationOf(TICKET)).toBe(ticketFolder());
});

test('the files storage is always reachable', async () => {
  expect(await storage.reachability()).toEqual({ verdict: 'reachable' });
});

test('an extension longer than 16 bytes is left off a version\'s file, and the version still lists and reads', async () => {
  const write = versionWrite('export.averyveryverylongextension', 'export');
  await storage.writeArtifactVersion(write);
  expect(readdirSync(join(ticketFolder(), 'artifacts', write.fileName))).toEqual([write.version]);
  expect(await storage.listArtifacts(TICKET)).toEqual({ verdict: 'listed', files: [{ fileName: write.fileName, versions: [write.version] }] });
});

test('a temporary file a crash left beside a version is passed over by the listing', async () => {
  const plan = versionWrite('plan.md', 'plan');
  await storage.writeArtifactVersion(plan);
  writeFileSync(join(ticketFolder(), 'artifacts', 'plan.md', `${plan.version}.md.4242.abcdefgh.tmp`), 'half');
  expect(await storage.listArtifacts(TICKET)).toEqual({ verdict: 'listed', files: [{ fileName: 'plan.md', versions: [plan.version] }] });
});

test('a name or a ticket number that would leave the ticket\'s folder is refused as unreachable, and nothing is written', async () => {
  for (const fileName of ['..', '.', '', 'a/b.md', 'a\\b.md']) {
    expect((await storage.writeArtifactVersion(versionWrite(fileName, 'x'))).verdict).toBe('unreachable');
  }
  expect((await storage.readStoredTicketRecord('../003')).verdict).toBe('unreachable');
  expect(storage.storedLocationOf('../003')).toBeNull();
  expect(existsSync(join(dataFolder, 'tickets'))).toBe(false);
});

test('a folder it cannot write answers unreachable with the system\'s reason', async () => {
  writeFileSync(join(dataFolder, 'tickets'), 'a file where the folder belongs');
  const outcome = await storage.writeArtifactVersion(versionWrite('plan.md', 'plan'));
  expect(outcome.verdict).toBe('unreachable');
  expect(outcome.verdict === 'unreachable' ? outcome.reason : '').toMatch(/ENOTDIR|EEXIST/);
  expect((await storage.writeTicketRecord({ ticketNumber: TICKET, content: bytesOf('{}') })).verdict).toBe('unreachable');
});
