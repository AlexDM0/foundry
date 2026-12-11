/**
 * The folder opener over its recording. What matters: a plain folder is opened by `open -a Finder .` run in the folder, so the path is no
 * argument; a folder that is gone answers `folder-gone`; and a path that is not a plain folder, also one through a link to a package, runs
 * nothing at all.
 */
import { mkdirSync, symlinkSync } from 'node:fs';
import { join }                   from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { ProgramRunRequest }                    from '../../lib/process-run/ProcessRun.ts';
import { runCallShapeOf }                            from '../../testing/RecordedRuns.ts';
import { createScratchDirectory, removeScratchPath } from '../../testing/ScratchRoot.ts';

import { createFolderOpener, FOLDER_OPENING_ARGUMENTS, OPEN_PROGRAM_PATH } from './FolderOpener.ts';
import { recordedFolderOpenerRun }                                         from './testing/RecordedFolderOpener.ts';

let scratchFolder = '';

beforeEach(() => {
  scratchFolder = createScratchDirectory('folder-opener');
});

afterEach(() => {
  removeScratchPath(scratchFolder);
});

describe('opening a folder', () => {
  test('runs open in the folder, with the Finder and no path among its arguments, and answers opened', async () => {
    const processRun = recordedFolderOpenerRun('opened');
    const requests: ProgramRunRequest[] = [];
    const openFolder = createFolderOpener({
      processRun: {
        run: (request) => {
          requests.push(request);
          return processRun.run(request);
        },
      },
    });
    expect(await openFolder(scratchFolder)).toBe('opened');
    expect(processRun.callShapesAnswered()).toEqual([runCallShapeOf(OPEN_PROGRAM_PATH, FOLDER_OPENING_ARGUMENTS)]);
    expect(requests.map((request) => request.workingDirectory)).toEqual([scratchFolder]);
  });

  test('answers folder-gone for a folder that is not there', async () => {
    expect(await createFolderOpener({ processRun: recordedFolderOpenerRun('folder-gone') })(join(scratchFolder, 'gone-ticket-folder'))).toBe('folder-gone');
  });

  test('runs nothing for a path that is not a plain folder', async () => {
    const processRun = recordedFolderOpenerRun('opened');
    const openFolder = createFolderOpener({ processRun });
    expect(await Promise.all(['relative/folder', '/Applications/Example.app', `${scratchFolder}/../elsewhere`].map(openFolder)))
      .toEqual(['not-a-plain-folder', 'not-a-plain-folder', 'not-a-plain-folder']);
    expect(processRun.callShapesAnswered()).toEqual([]);
  });

  test('runs nothing for a plain name that links to a package, which open would run', async () => {
    const packageFolder = join(scratchFolder, 'Example.app');
    const linkedTicketFolder = join(scratchFolder, 'linked-ticket-folder');
    mkdirSync(packageFolder);
    symlinkSync(packageFolder, linkedTicketFolder);
    const processRun = recordedFolderOpenerRun('opened');
    expect(await createFolderOpener({ processRun })(linkedTicketFolder)).toBe('not-a-plain-folder');
    expect(processRun.callShapesAnswered()).toEqual([]);
  });
});
