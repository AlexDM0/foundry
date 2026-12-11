/**
 * The real-system spec of the folder opener, run only by `bun run record folder-opener` on a Mac: it opens a scratch folder in the Finder,
 * which shows a window, and asks for a folder that is gone. Each answer is recorded under its situation.
 */
import { join } from 'node:path';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  test
} from 'bun:test';

import { realProcessRun, type ProcessRun }           from '../../lib/process-run/ProcessRun.ts';
import { environmentCopy }                           from '../../services/Environment.ts';
import { recordAnswer }                              from '../../testing/BoundaryRecordings.ts';
import { runCallShapeOf, situationCallShapeOf }      from '../../testing/RecordedRuns.ts';
import { createScratchDirectory, removeScratchPath } from '../../testing/ScratchRoot.ts';

import { createFolderOpener }                                          from './FolderOpener.ts';
import { RECORDING_NAME_OF_FOLDER_OPENER, type FolderOpenerSituation } from './testing/RecordedFolderOpener.ts';

const GONE_FOLDER_NAME = 'gone-ticket-folder';

let scratchFolder = '';

beforeAll(() => {
  scratchFolder = createScratchDirectory('folder-opener');
});

afterAll(() => {
  removeScratchPath(scratchFolder);
});

/** Runs the real `open` and records each answer under the situation and the call shape the opener made. */
function recordingProcessRun(situation: FolderOpenerSituation): Pick<ProcessRun, 'run'> {
  const processRun = realProcessRun(environmentCopy);
  return {
    run: async (request) => {
      const answer = await processRun.run(request);
      recordAnswer(RECORDING_NAME_OF_FOLDER_OPENER, situationCallShapeOf(situation, runCallShapeOf(request.program, request.programArguments)), answer);
      return answer;
    },
  };
}

describe('the Finder, asked to open a folder', () => {
  test('opens a folder that is there', async () => {
    expect(await createFolderOpener({ processRun: recordingProcessRun('opened') })(scratchFolder)).toBe('opened');
  });

  test('is never asked for a folder that is gone, since process-run answers first', async () => {
    expect(await createFolderOpener({ processRun: recordingProcessRun('folder-gone') })(join(scratchFolder, GONE_FOLDER_NAME))).toBe('folder-gone');
  });
});
