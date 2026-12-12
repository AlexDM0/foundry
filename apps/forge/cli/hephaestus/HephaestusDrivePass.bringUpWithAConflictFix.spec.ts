/**
 * An abandoned bring-up whose merge fixed a conflict: the main line moved by two commits during the review, one adding the builder's file its
 * own way, and the agent's merge commit resolves it and passes the soundness check. What the abandon takes off is that one merge commit,
 * the main line's two kept by the main line, and the branch goes back to the reviewed commit.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { nativePlatformPorts }                                                              from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                                                   from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_BRING_UP_CONFLICT, RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS } from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                                                           from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }                                from '../../src/testing/ToolGuard.ts';
import { type BringUpStages, createBringUpWalk }                                            from '../testing/BringUpWalk.ts';
import { createBuildJobDrive }                                                              from '../testing/BuildJobDrive.ts';
import { CLOSING_TICKET_ID }                                                                from '../testing/ClosingWalk.ts';
import { createClosingWalkToTheBuild }                                                      from '../testing/ClosingWalkToTheBuild.ts';
import { createSetupWalk, setupWalkDriveOf }                                                from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);
const closingWalk = createClosingWalkToTheBuild(drive, world, walk);
const { loggedFieldsOf } = closingWalk;
const bringUpWalk = createBringUpWalk(drive, world, recordedGit, closingWalk);

const CONFLICTING_MAIN_STAGES: BringUpStages = { movedDuringTheReview: 'conflicting main moved during the review', broughtUp: 'conflicting main brought up' };
const MAIN_LINE_COMMITS_DURING_THE_REVIEW = 2;

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'an abandoned bring-up whose merge fixed a conflict', () => {
  test('gates the merge that fixed the conflict, then counts that merge commit alone as taken off at its abandon', async () => {
    const pass = await bringUpWalk.untilTheApprovalWaitsBehind(CONFLICTING_MAIN_STAGES, [RECORDED_FLOW_BRING_UP_CONFLICT.path]);
    await bringUpWalk.bringUpGatedRedUntilAbandoned(pass, CLOSING_TICKET_ID);

    const reviewedTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP];
    const mergedTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP];
    expect(loggedFieldsOf('code-bring-up-asked')).toEqual([expect.objectContaining({ commitsBehind: MAIN_LINE_COMMITS_DURING_THE_REVIEW })]);
    expect(recordedGit.flowCalls()).toContainEqual(['-c',
      'core.whitespace=cr-at-eol',
      'diff',
      '--check',
      RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP,
      'HEAD',
      '--',
      RECORDED_FLOW_BRING_UP_CONFLICT.path]);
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
