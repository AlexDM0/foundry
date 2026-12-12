/**
 * The closing walk's bring-up before the approval, behind the Talos boundary on the landed constitution: the main line moved while the review
 * ran, so the approval waits for User's choice, and User asks to have the branch brought up to date. The agent that last had the code, the
 * reviewer, merges the main line in its own session, the review's gates run again on the merge, and only then does the approval start;
 * User's approval lands the merge as it is.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { GateFields }         from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { AgentLaunchRequest } from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import {
  FAKE_HEAD_PLACEHOLDER,
  fakeResultLine,
  fakeStartedLine,
  type FakeAgentStep
} from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS }                        from '../../src/testing/RecordedGitFlow.ts';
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

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the closing walk\'s bring-up before the approval', () => {
  test('User\'s bring-up resumes the reviewer to merge the moved main line, the review\'s gates run again, and the approval lands the merge', async () => {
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
});
