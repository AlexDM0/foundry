/**
 * The closing walk's bring-up before the approval, behind the Talos boundary on the landed constitution: the main line moved while the review
 * ran, so the approval waits for User's choice, and User asks to have the branch brought up to date. The agent that last had the code, the
 * reviewer, merges the main line in its own session, the review's gates run again on the merge, and only then does the approval start;
 * User's approval lands the merge as it is. A red on the merge returns it to that agent up to its gate step's count; past it the bring-up is
 * abandoned, the branch goes back to the reviewed commit and the approval starts there.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { GateFields }         from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }  from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { AgentLaunchRequest } from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import type { DrivePass }          from '../../src/services/hephaestus/DrivePass.ts';
import { readPipelineVersions }    from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }        from '../../src/services/tracker/Workspace.ts';
import {
  FAKE_HEAD_PLACEHOLDER,
  fakeResultLine,
  fakeStartedLine,
  type FakeAgentStep
} from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS }   from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { CLOSING_TICKET_ID }                                 from '../testing/ClosingWalk.ts';
import { createClosingWalkToTheBuild }                       from '../testing/ClosingWalkToTheBuild.ts';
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

/** A gate of the review's gate step, which runs on the review's commit and again on the bring-up's merge; its line ends green. */
const REVIEW_GATE: GateFields = {
  name: 'checks', folder: null, command: 'bun run check', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: [],
};

const BRINGS_THE_MAIN_LINE_IN = 'merge the main line in';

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

/**
 * The review's gate line ends green; its first run, once the reviewer's session ended, is where another ticket lands on the main line, after
 * the review's catch-up found the branch holding it, so the ticket reaches Approve the code one commit behind.
 */
function scriptTheReviewGateWhileTheMainLineMoves(): void {
  let mainLineMoved = false;
  world.scriptLine(REVIEW_GATE.command, {
    readsSeen: () => {
      if (mainLineMoved) return;
      mainLineMoved = true;
      recordedGit.enterFlowStage('constitution main moved during the review', buildCase.repositoryDirectory);
    },
  });
}

/** The bring-up's agent merges the main line in, in the ticket's worktree only, and reports the merge resolved with no file of its own. */
function agentMergingTheMainLine(): FakeAgentStep[] {
  world.scriptShell(BRINGS_THE_MAIN_LINE_IN, (workingDirectory) => {
    if (workingDirectory.includes('/ticket-')) recordedGit.enterFlowStage('constitution main brought up', buildCase.repositoryDirectory);
  });
  const report = {
    role: 'reviewer', outcome: 'resolved', headCommit: FAKE_HEAD_PLACEHOLDER, resolvedFiles: [], notes: 'Merged the main line; nothing conflicted.', reportKind: null,
  };
  return [
    { kind: 'print', line: fakeStartedLine('fake-review-session') },
    { kind: 'shell', command: BRINGS_THE_MAIN_LINE_IN },
    { kind: 'print', line: fakeResultLine(report) },
    { kind: 'await-line' },
  ];
}

/** How many times a red of the review's gate step returns the work, in the version the ticket runs on. */
function reviewGateStepResumesAllowed(): number {
  const reading = readPipelineVersions(requireWorkspace(buildCase.repositoryDirectory));
  const definition = reading.verdict === 'readable' ? reading.versions.at(-1)?.definition : undefined;
  if (definition === undefined) throw new Error(`no applied version: ${reading.verdict}`);
  return PipelineDefinitionUtil.redResumesAllowedOf(PipelineDefinitionUtil.gateStepOfPhase(definition, 'review').whenAGateFails);
}

/** The walk to Approve the code with the review held and the main line one commit ahead, the approval waiting for User's choice. */
async function untilTheApprovalWaitsOneCommitBehind(): Promise<DrivePass> {
  const pass = await closingWalk.walkToTheBuild([{ kind: 'define-gate', gate: REVIEW_GATE, placeInGateStep: 'review-gates' }]);
  scriptTheReviewGateWhileTheMainLineMoves();
  buildCase.sessionStepsOfReportTitle = {
    ...buildCase.sessionStepsOfReportTitle,
    'builder report':       drive.buildingSession('constitution tree changed'),
    'reviewer report':      drive.reviewerHoldingEveryClaim(),
    'airlock agent report': agentMergingTheMainLine(),
  };
  await drive.passUntil(pass, () => loggedFieldsOf('job-ended').some((fields) => fields['outcome'] === 'reviewed'), 'the review held');
  await drive.passUntil(pass, () => true, 'a pass at Approve the code, the branch one commit behind');
  expect(drive.loggedEntries('code-review-started')).toEqual([]);
  return pass;
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the closing walk\'s bring-up before the approval', () => {
  test('User\'s bring-up resumes the reviewer to merge the moved main line, the review\'s gates run again, and the approval lands the merge', async () => {
    const pass = await untilTheApprovalWaitsOneCommitBehind();
    await run(['code', 'bring-up', CLOSING_TICKET_ID]);
    await drive.passUntil(pass, () => loggedFieldsOf('job-ended').some((fields) => fields['outcome'] === 'brought-up-to-date'), 'the branch brought up to date');
    const [reviewLaunch] = buildCase.launchRequests.filter((request) => reportTitleOf(request) === 'reviewer report');
    const [bringUpLaunch] = buildCase.launchRequests.filter((request) => reportTitleOf(request) === 'airlock agent report');
    expect(bringUpLaunch?.sessionId).toBe(reviewLaunch?.sessionId);
    expect(drive.loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'bring-up').map((entry) => entry.fields['role'])).toEqual(['reviewer']);
    expect(loggedFieldsOf('pipeline-step-ran').filter((fields) => fields['stepName'] === REVIEW_GATE.name).map((fields) => fields['ending'])).toEqual(['passed', 'passed']);

    await run(['code', 'approve', CLOSING_TICKET_ID]);
    await drive.passUntil(pass, () => ticketStatus() === 'delivered', 'the landing of the brought-up branch');
    expect(recordedGit.flowCalls()).toContainEqual(['merge', '--ff-only', '--quiet', RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP]);
    expect(drive.loggedEntries('job-ended').map((entry) => entry.fields['outcome'])).toEqual([
      'committed', 'closed', 'closed', 'closed', 'built', 'reviewed', 'brought-up-to-date', 'landed',
    ]);
  });

  test('a review gate red on the bring-up\'s merge returns it to the reviewer up to its count, then abandons it and the approval starts as before', async () => {
    const pass = await untilTheApprovalWaitsOneCommitBehind();
    world.scriptLine(REVIEW_GATE.command, { exitCode: 1, output: 'expected 2, received 3\n' });

    await run(['code', 'bring-up', CLOSING_TICKET_ID]);
    await drive.passUntil(pass, () => drive.loggedEntries('code-review-started').length > 0, 'the approval started after the bring-up was abandoned');
    const resumesAllowed = reviewGateStepResumesAllowed();
    const bringUpLaunches = buildCase.launchRequests.filter((request) => reportTitleOf(request) === 'airlock agent report');
    const [reviewLaunch] = buildCase.launchRequests.filter((request) => reportTitleOf(request) === 'reviewer report');
    expect(bringUpLaunches).toHaveLength(resumesAllowed + 1);
    expect(bringUpLaunches.every((request) => request.sessionId === reviewLaunch?.sessionId)).toBe(true);
    const reviewGateEndings = loggedFieldsOf('pipeline-step-ran').filter((fields) => fields['stepName'] === REVIEW_GATE.name).map((fields) => fields['ending']);
    expect(reviewGateEndings).toEqual(['passed', ...Array.from({ length: resumesAllowed + 1 }, () => 'failed')]);

    const reviewedTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP];
    expect(loggedFieldsOf('job-ended').at(-1)).toMatchObject({ outcome: 'bring-up-abandoned', cause: 'red-past-its-count' });
    const mergedTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP];
    expect(loggedFieldsOf('code-bring-up-abandoned')).toEqual([expect.objectContaining({ because: 'red-past-its-count', resetTo: reviewedTip, leftAt: mergedTip })]);
    expect(recordedGit.flowCalls()).toContainEqual(['reset', '--hard', '--quiet', RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP]);
    expect(loggedFieldsOf('code-review-started')).toEqual([expect.objectContaining({ commit: reviewedTip, how: 'bring-up-abandoned', commitsBehind: 1 })]);
  });
});
