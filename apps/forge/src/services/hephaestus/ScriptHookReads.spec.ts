/**
 * A script hook reads its files only through the one call that serves a run, made when its run starts: each file is written read only to
 * the run's own folder of read copies and handed by path, damaged and unmatched names are named and not handed, a held ticket starts no
 * run, the constitution comes from the main line, and the copies of runs no longer live go first while another live run's stay.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync
} from 'node:fs';
import { join } from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { Job }                                       from '../../domain/tracker-model/@types/Job.ts';
import type { MainConstitutionReading }                   from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { FilesForRunReading, FilesForRunRequest }    from '../../domain/tracker-model/@types/TicketArtifact.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { type ScriptHookReadsSource, ScriptHookReads }    from './ScriptHookReads.ts';

const TICKET = '007';
const MAIN_TIP = 'd'.repeat(40);
const WRITE_BITS = 0o222;
const RUN = 'J9';
const REQUEST = Object.freeze({
  runIdentity: RUN, ticketNumber: TICKET, readNames: ['plan.md', 'notes-*.md'], readsConstitution: false, mainLineTip: MAIN_TIP
});

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

const READ_TWO_FILES: FilesForRunReading = {
  files: [
    {
      fileName: 'plan.md', version: 'a'.repeat(64), content: bytesOf('the plan'), keptByForge: false
    },
    {
      fileName: 'notes-1.md', version: 'b'.repeat(64), content: bytesOf('a note'), keptByForge: false
    },
  ],
  unmatched: ['risks.md'],
  damaged:   ['spec.md'],
  heldBy:    null,
};

function liveJob(id: string, ticketIds: string[], childInstance: number): Job {
  return {
    id,
    kind:               'build',
    role:               'builder',
    ticketIds,
    parentJobId:        null,
    attempt:            1,
    target:             'main',
    state:              'running',
    childInstance,
    eventCursor:        { instance: childInstance, sequence: 0 },
    answeredRequestIds: [],
    crashResumes:       0,
  };
}

let dataFolder = '';
let requests: FilesForRunRequest[] = [];

function sourceWith(options: { reading?: FilesForRunReading; held?: boolean; jobs?: Job[]; constitution?: MainConstitutionReading } = {}): ScriptHookReadsSource {
  return {
    board: {
      ticketIdsWithAnUnusableRecord: () => (options.held === true ? [TICKET] : []),
      jobs:                          () => options.jobs ?? [],
    },
    ticketArtifacts: {
      readFilesForRun: async (request) => {
        requests.push(request);
        return await Promise.resolve(options.reading ?? READ_TWO_FILES);
      },
    },
    mainLineReads:     { mainConstitutionAt: () => options.constitution ?? { verdict: 'absent' } },
    trackerDataFolder: dataFolder,
  };
}

function readCopiesFolderOf(runName: string): string {
  return join(dataFolder, 'tickets', 'read-copies', TICKET, runName);
}

beforeEach(() => {
  dataFolder = createScratchDirectory('script-hook-reads');
  requests = [];
});

afterEach(() => {
  removeScratchDirectory(dataFolder);
});

describe('the files a script hook reads', () => {
  test('are read at the start through the one call, written read only to the run\'s folder, and handed by path', async () => {
    const reading = await ScriptHookReads.readsOf(sourceWith(), REQUEST, 1);
    const folder = readCopiesFolderOf(`${RUN}-1`);
    expect(requests).toEqual([{ ticketNumber: TICKET, namedFiles: ['plan.md', 'notes-*.md'] }]);
    expect(reading).toEqual({
      verdict: 'written', paths: [join(folder, 'plan.md'), join(folder, 'notes-1.md')], damaged: ['spec.md'], unmatched: ['risks.md']
    });
    expect(readFileSync(join(folder, 'plan.md'), 'utf8')).toBe('the plan');
    expect(statSync(join(folder, 'plan.md')).mode & WRITE_BITS).toBe(0);
  });

  test('a ticket held by its record or its storage starts no run and reads nothing', async () => {
    expect(await ScriptHookReads.readsOf(sourceWith({ held: true }), REQUEST, 1)).toEqual({ verdict: 'ticket-held' });
    expect(requests).toEqual([]);
    const heldByTheCall: FilesForRunReading = {
      files: [], unmatched: [], damaged: [], heldBy: { verdict: 'unreachable', reason: 'the storage is gone' }
    };
    expect(await ScriptHookReads.readsOf(sourceWith({ reading: heldByTheCall }), REQUEST, 1)).toEqual({ verdict: 'ticket-held' });
    expect(existsSync(readCopiesFolderOf(`${RUN}-1`))).toBe(false);
  });

  test('Reads that name `meta.json` ask for the ticket\'s record, alone or beside named files, and hand it as one more copy', async () => {
    const recordReading: FilesForRunReading = {
      files: [{
        fileName: 'meta.json', version: 'c'.repeat(64), content: bytesOf('{"entries": []}'), keptByForge: true
      }],
      unmatched: [],
      damaged:   [],
      heldBy:    null,
    };
    const reading = await ScriptHookReads.readsOf(sourceWith({ reading: recordReading }), { ...REQUEST, readNames: [], readsKeptByForge: ['meta.json'] }, 1);
    expect(requests).toEqual([{ ticketNumber: TICKET, namedFiles: [], keptByForge: ['meta.json'] }]);
    expect(reading).toEqual({
      verdict: 'written', paths: [join(readCopiesFolderOf(`${RUN}-1`), 'meta.json')], damaged: [], unmatched: []
    });
    await ScriptHookReads.readsOf(sourceWith(), { ...REQUEST, readsKeptByForge: ['meta.json'] }, 2);
    expect(requests.at(-1)).toEqual({ ticketNumber: TICKET, namedFiles: ['plan.md', 'notes-*.md'], keptByForge: ['meta.json'] });
  });

  test('a hook that reads nothing makes no call and no folder', async () => {
    expect(await ScriptHookReads.readsOf(sourceWith(), { ...REQUEST, readNames: [] }, 1)).toEqual({
      verdict: 'written', paths: [], damaged: [], unmatched: []
    });
    expect(requests).toEqual([]);
    expect(existsSync(join(dataFolder, 'tickets', 'read-copies', TICKET, `${RUN}-1`))).toBe(false);
  });

  test('the constitution is read at the main line\'s tip and handed as one more copy; absent, it is named as matching nothing', async () => {
    const constitution: MainConstitutionReading = { verdict: 'read', constitution: { path: 'forge/constitution.md', markdown: '# Rules\n', blob: 'e'.repeat(40) } };
    const withConstitution = { ...REQUEST, readNames: [], readsConstitution: true };
    const reading = await ScriptHookReads.readsOf(sourceWith({ constitution }), withConstitution, 1);
    const copyPath = join(readCopiesFolderOf(`${RUN}-1`), 'constitution.md');
    expect(reading).toEqual({
      verdict: 'written', paths: [copyPath], damaged: [], unmatched: []
    });
    expect(readFileSync(copyPath, 'utf8')).toBe('# Rules\n');
    expect(await ScriptHookReads.readsOf(sourceWith(), withConstitution, 2)).toEqual({
      verdict: 'written', paths: [], damaged: [], unmatched: ['constitution.md']
    });
  });

  test('the copies of an earlier instance and of runs no longer live go first; another live run\'s copies stay', async () => {
    for (const runName of [`${RUN}-1`, 'J2-1', 'J3-2']) mkdirSync(readCopiesFolderOf(runName), { recursive: true });
    const jobs = [liveJob(RUN, [TICKET], 2), liveJob('J3', [TICKET], 2), liveJob('J2', ['008'], 1)];
    expect((await ScriptHookReads.readsOf(sourceWith({ jobs }), REQUEST, 2)).verdict).toBe('written');
    expect(existsSync(readCopiesFolderOf(`${RUN}-1`))).toBe(false);
    expect(existsSync(readCopiesFolderOf('J2-1'))).toBe(false);
    expect(existsSync(readCopiesFolderOf('J3-2'))).toBe(true);
    expect(existsSync(readCopiesFolderOf(`${RUN}-2`))).toBe(true);
  });

  test('a run whose copies cannot be written is told why', async () => {
    const unsafe = {
      ...READ_TWO_FILES,
      files: [{
        fileName: '../escape.md', version: null, content: bytesOf('x'), keptByForge: true
      }]
    };
    const reading = await ScriptHookReads.readsOf(sourceWith({ reading: unsafe }), REQUEST, 1);
    expect(reading).toEqual({ verdict: 'unwritable', reason: '"../escape.md" is not a name a read copy can have' });
  });

  test('the end of a run removes the copies of each of its instances and no other run\'s', async () => {
    await ScriptHookReads.readsOf(sourceWith(), REQUEST, 1);
    mkdirSync(readCopiesFolderOf('J3-1'), { recursive: true });
    ScriptHookReads.removeReadsOf(dataFolder, REQUEST, 1);
    expect(existsSync(readCopiesFolderOf(`${RUN}-1`))).toBe(false);
    expect(existsSync(readCopiesFolderOf('J3-1'))).toBe(true);
  });
});
