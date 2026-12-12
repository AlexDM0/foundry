/**
 * The closing walk's bring-up before the approval: the main line moved during the review, the reviewer's session merges it, the review's
 * gates run again and the approval then lands the merge; a red past its gate step's count abandons it, and the approval starts as before.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { AgentLaunchRequest }                           from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS }   from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { type BringUpStages, createBringUpWalk }             from '../testing/BringUpWalk.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { CLOSING_TICKET_ID }                                 from '../testing/ClosingWalk.ts';
import { CLOSING_REVIEW_GATE, createClosingWalkToTheBuild }  from '../testing/ClosingWalkToTheBuild.ts';
import { createSetupWalk, setupWalkDriveOf }                 from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const { buildCase, run } = drive;
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);
const closingWalk = createClosingWalkToTheBuild(drive, world, walk);
const { loggedFieldsOf, ticketStatus } = closingWalk;
const bringUpWalk = createBringUpWalk(drive, world, recordedGit, closingWalk);

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

function reportTitleOf(request: AgentLaunchRequest): string {
  return (request.reportSchema as { title?: string } | null)?.title ?? '';
}

const BRING_UP_STAGES: BringUpStages = { movedDuringTheReview: 'constitution main moved during the review', broughtUp: 'constitution main brought up' };

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the closing walk\'s bring-up before the approval', () => {
  test('User\'s bring-up resumes the reviewer to merge the moved main line, the review\'s gates run again, and the approval lands the merge', async () => {
    const pass = await bringUpWalk.untilTheApprovalWaitsBehind(BRING_UP_STAGES);
    await run(['code', 'bring-up', CLOSING_TICKET_ID]);
    await drive.passUntil(pass, () => loggedFieldsOf('job-ended').some((fields) => fields['outcome'] === 'brought-up-to-date'), 'the branch brought up to date');
    const [reviewLaunch] = buildCase.launchRequests.filter((request) => reportTitleOf(request) === 'reviewer report');
    const [bringUpLaunch] = buildCase.launchRequests.filter((request) => reportTitleOf(request) === 'airlock agent report');
    expect(bringUpLaunch?.sessionId).toBe(reviewLaunch?.sessionId);
    expect(drive.loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'bring-up').map((entry) => entry.fields['role'])).toEqual(['reviewer']);
    expect(loggedFieldsOf('pipeline-step-ran').filter((fields) => fields['stepName'] === CLOSING_REVIEW_GATE.name).map((fields) => fields['ending'])).toEqual(['passed', 'passed']);

    await run(['code', 'approve', CLOSING_TICKET_ID]);
    await drive.passUntil(pass, () => ticketStatus() === 'delivered', 'the landing of the brought-up branch');
    expect(recordedGit.flowCalls()).toContainEqual(['merge', '--ff-only', '--quiet', RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP]);
    expect(drive.loggedEntries('job-ended').map((entry) => entry.fields['outcome'])).toEqual([
      'committed', 'closed', 'closed', 'closed', 'built', 'reviewed', 'brought-up-to-date', 'landed',
    ]);
  });

  test('a review gate red on the bring-up\'s merge returns it to the reviewer up to its count, then abandons it and the approval starts as before', async () => {
    const pass = await bringUpWalk.untilTheApprovalWaitsBehind(BRING_UP_STAGES);
    await bringUpWalk.bringUpGatedRedUntilAbandoned(pass, CLOSING_TICKET_ID);
    const resumesAllowed = bringUpWalk.reviewGateStepResumesAllowed();
    const bringUpLaunches = buildCase.launchRequests.filter((request) => reportTitleOf(request) === 'airlock agent report');
    const [reviewLaunch] = buildCase.launchRequests.filter((request) => reportTitleOf(request) === 'reviewer report');
    expect(bringUpLaunches).toHaveLength(resumesAllowed + 1);
    expect(bringUpLaunches.every((request) => request.sessionId === reviewLaunch?.sessionId)).toBe(true);
    const reviewGateEndings = loggedFieldsOf('pipeline-step-ran').filter((fields) => fields['stepName'] === CLOSING_REVIEW_GATE.name).map((fields) => fields['ending']);
    expect(reviewGateEndings).toEqual(['passed', ...Array.from({ length: resumesAllowed + 1 }, () => 'failed')]);

    const reviewedTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP];
    expect(loggedFieldsOf('job-ended').at(-1)).toMatchObject({ outcome: 'bring-up-abandoned', cause: 'red-past-its-count' });
    const mergedTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP];
    expect(loggedFieldsOf('code-bring-up-abandoned')).toEqual([expect.objectContaining({
      because: 'red-past-its-count', resetTo: reviewedTip, leftAt: mergedTip, commitsTakenOff: 1
    })]);
    expect(recordedGit.flowCalls()).toContainEqual(['reset', '--hard', '--quiet', RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP]);
    expect(loggedFieldsOf('code-review-started')).toEqual([expect.objectContaining({ commit: reviewedTip, how: 'bring-up-abandoned', commitsBehind: 1 })]);
  });
});
