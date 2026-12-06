/**
 * The delivery pass over a job whose frames were already taken. What matters: a message whose marker exists is not built again, so a pass
 * never reads and encodes the pictures of every message a live job was ever sent; the frames are built only for a send. A hook's agent
 * stopped at its bound in turns is stopped once.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { Job }                                       from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                 from '../../domain/tracker-model/@types/LogRecord.ts';
import { nativePlatformPorts }                            from '../../testing/NativePlatformPorts.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { talosChildReadingsWith }                         from '../../testing/TalosChildReadings.ts';
import type { BoardChildren }                             from './BoardChildren.ts';
import { jobFolderIn }                                    from './HephaestusFiles.ts';
import { JobControlDelivery }                             from './JobControlDelivery.ts';

const EXAMPLE_STAMP = '2026-11-10T09:30:00+01:00';

const RUNNING_PRODUCT_OWNER: Job = {
  id:                 'J3',
  kind:               'product-owner',
  role:               'product-owner',
  ticketIds:          [],
  parentJobId:        null,
  attempt:            1,
  target:             null,
  state:              'running',
  childInstance:      1,
  eventCursor:        { instance: 1, sequence: 0 },
  answeredRequestIds: [],
  crashResumes:       0,
};

const scratchDirectories: string[] = [];

afterEach(() => {
  for (const directory of scratchDirectories.splice(0)) removeScratchDirectory(directory);
});

describe('a pass over messages already taken', () => {
  test('builds no chat line, so the pictures of a taken message are not read again', async () => {
    const trackerDirectory = createScratchDirectory('job-control-delivery');
    scratchDirectories.push(trackerDirectory);
    const markersFolder = join(jobFolderIn(trackerDirectory, RUNNING_PRODUCT_OWNER.id), 'control-frames');
    mkdirSync(markersFolder, { recursive: true });
    writeFileSync(join(markersFolder, 'message-1'), '');
    const messaged: LogRecord = {
      at:     EXAMPLE_STAMP,
      kind:   'job-messaged',
      jobId:  RUNNING_PRODUCT_OWNER.id,
      fields: { text: 'Example message', pictures: [{ pictureId: 'a'.repeat(64), name: 'example.png' }] },
    };
    let chatLinesBuilt = 0;
    await JobControlDelivery.deliverJobControls({
      boardChildren:   talosChildReadingsWith(nativePlatformPorts(), trackerDirectory),
      trackerDirectory,
      board:           { jobs: () => [RUNNING_PRODUCT_OWNER], logRecordsSoFar: () => [messaged] },
      adapter:         { chatLineOf: (message) => { chatLinesBuilt += 1; return message; } },
      windDownMessage: 'Example wind-down',
    });
    expect(chatLinesBuilt).toBe(0);
  });
});

describe('a hook\'s agent stopped at its bound in turns', () => {
  test('is stopped once, after the grace, and asked nothing else', async () => {
    const trackerDirectory = createScratchDirectory('job-control-delivery');
    scratchDirectories.push(trackerDirectory);
    const stoppingHookAgent: Job = {
      ...RUNNING_PRODUCT_OWNER, id: 'J7', kind: 'agent-hook', role: 'hook-agent', ticketIds: ['001'], state: 'stopping', hookId: 'hook-1'
    };
    const stops: string[] = [];
    const inputs: string[] = [];
    const children = {
      jobFolderOf:   (jobId: string) => jobFolderIn(trackerDirectory, jobId),
      livenessOf:    () => ({ verdict: 'live', state: 'running' }),
      stop:          (jobFolder: string) => { stops.push(jobFolder); return Promise.resolve(true); },
      sendInputOnce: (marker: string) => { inputs.push(marker); return Promise.resolve(true); },
    } as unknown as BoardChildren;
    const request = {
      boardChildren:   children,
      trackerDirectory,
      board:           { jobs: () => [stoppingHookAgent], logRecordsSoFar: () => [] },
      adapter:         { chatLineOf: (message: string) => message },
      windDownMessage: 'Example wind-down',
    };
    await JobControlDelivery.deliverJobControls(request);
    await JobControlDelivery.deliverJobControls(request);
    expect([stops, inputs]).toEqual([[jobFolderIn(trackerDirectory, 'J7')], []]);
  });
});
