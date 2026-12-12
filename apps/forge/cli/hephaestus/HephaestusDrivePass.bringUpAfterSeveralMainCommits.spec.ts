/**
 * An abandoned bring-up after its merge of a main line that moved by three commits during the review: what it takes off the branch is its one
 * merge commit, never the main line's own commits, which the main line keeps; the branch goes back to the reviewed commit, three behind.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS }   from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { type BringUpStages, createBringUpWalk }             from '../testing/BringUpWalk.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { CLOSING_TICKET_ID }                                 from '../testing/ClosingWalk.ts';
import { createClosingWalkToTheBuild }                       from '../testing/ClosingWalkToTheBuild.ts';
import { createSetupWalk, setupWalkDriveOf }                 from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);
const closingWalk = createClosingWalkToTheBuild(drive, world, walk);
const { loggedFieldsOf } = closingWalk;
const bringUpWalk = createBringUpWalk(drive, world, recordedGit, closingWalk);

const SEVERAL_MAIN_COMMITS_STAGES: BringUpStages = { movedDuringTheReview: 'several main commits moved during the review', broughtUp: 'several main commits brought up' };
const MAIN_LINE_COMMITS_DURING_THE_REVIEW = 3;

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'an abandoned bring-up after a merge of several main line commits', () => {
  test('counts its one merge commit as taken off, not the main line\'s three, and the approval starts on the reviewed commit three behind', async () => {
    const pass = await bringUpWalk.untilTheApprovalWaitsBehind(SEVERAL_MAIN_COMMITS_STAGES);
    expect(drive.loggedEntries('code-bring-up-asked')).toEqual([]);
    await bringUpWalk.bringUpGatedRedUntilAbandoned(pass, CLOSING_TICKET_ID);

    const reviewedTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP];
    const mergedTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP];
    expect(loggedFieldsOf('code-bring-up-asked')).toEqual([expect.objectContaining({ commitsBehind: MAIN_LINE_COMMITS_DURING_THE_REVIEW })]);
    expect(loggedFieldsOf('job-ended').at(-1)).toMatchObject({ outcome: 'bring-up-abandoned', cause: 'red-past-its-count', commit: mergedTip });
    expect(loggedFieldsOf('code-bring-up-abandoned')).toEqual([{
      review: 1, jobId: expect.any(String), because: 'red-past-its-count', resetTo: reviewedTip, leftAt: mergedTip, commitsTakenOff: 1, droppedPaths: []
    }]);
    expect(recordedGit.flowCalls()).toContainEqual(['reset', '--hard', '--quiet', RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP]);
    expect(loggedFieldsOf('code-review-started')).toEqual([
      expect.objectContaining({ commit: reviewedTip, how: 'bring-up-abandoned', commitsBehind: MAIN_LINE_COMMITS_DURING_THE_REVIEW }),
    ]);
  });
});
