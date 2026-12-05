/**
 * The profile a review job launches under when its step gives it no snapshot of the code. What matters: it neither reads nor writes the
 * ticket's worktree and writes only its Hatch folder, so it gets no code and can make no fix, and it may still ask User.
 */
import { join } from 'node:path';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { Board }                                     from '../../domain/tracker-model/Board.ts';
import { PipelineUtil }                                   from '../../domain/tracker-model/utils/PipelineUtil.ts';
import { WorktreesFolder }                                from '../../shared/WorktreesFolder.ts';
import { boardFixture, ticketFixture }                    from '../../testing/BoardFixtures.ts';
import { fakeAgentAdapter }                               from '../../testing/FakeAgentAdapter.ts';
import { useRecordedGit }                                 from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import type { JobLaunchContext }                          from './@types/JobLaunchContext.ts';
import { LaunchProfile }                                  from './LaunchProfile.ts';
import type { SessionPlace }                              from './SessionPlace.ts';

const AT = '2026-12-05T10:00:00+01:00';

useRecordedGit();

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) removeScratchDirectory(folder);
});

/** A board whose review step has "A snapshot of the code" off. */
function boardWithACodeLessReviewer(): Board {
  const { board } = boardFixture({ pipeline: PipelineUtil.minimalPipelineOf(), tickets: [ticketFixture({ id: '001', status: 'in-review' })] });
  const applied = board.appliedPipeline();
  if (applied === null) throw new Error('the example board has no applied pipeline');
  applied.definition.reviewPhase.reviewer.readsTheCode = false;
  return board;
}

describe('a review job whose step gives it no snapshot of the code', () => {
  test('neither reads nor writes the ticket\'s worktree, writes only its Hatch folder, and may still ask User', () => {
    const rootDirectory = createScratchDirectory('launch-profile');
    folders.push(rootDirectory);
    const context = {
      workspace:     { rootDirectory, trackerDirectory: join(rootDirectory, '.example-tracker') },
      monitorFolder: join(rootDirectory, 'example-monitor'),
      homeDirectory: join(rootDirectory, 'example-home'),
      agentAdapter:  fakeAgentAdapter(),
    } as unknown as JobLaunchContext;
    const board = boardWithACodeLessReviewer();
    const { job } = board.launchJob({
      kind: 'review', role: 'reviewer', ticketIds: ['001'], parentJobId: null, attempt: 1, target: 'main'
    }, AT);
    const sessionFolder = join(WorktreesFolder.worktreesRootOf(rootDirectory), 'sessions', job.id);
    const place: SessionPlace = {
      checkout: sessionFolder, workingDirectory: sessionFolder, holdsRepository: false, projectFolderFromStart: ''
    };
    const hatchDirectory = join(rootDirectory, 'example-hatch');
    const ticketWorktree = WorktreesFolder.ticketWorktreeOf(rootDirectory, '001');

    const profile = LaunchProfile.launchProfileOf(context, board, job, place, hatchDirectory);

    expect(profile.deniedReadableRoots).toContain(ticketWorktree);
    expect(profile.deniedWritableRoots).toContain(ticketWorktree);
    expect(profile.writableRoots).toEqual([hatchDirectory]);
    expect(profile.askUser).toBe(true);
  });
});
