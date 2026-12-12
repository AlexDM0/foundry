/**
 * The closing walk's review that does not hold, behind the Talos boundary on the landed constitution: the reviewer's own session is resumed
 * to fix its findings, its fix is gated again and reviewed by no one else while under the re-review threshold, and User's approval of the
 * code lands the fix. The work never goes back to the builder.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { GateFields }                                       from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { DEFAULT_AGENT_PAIR_OF_STEP, DEFAULT_STEP_NAME_OF_STEP } from '../../src/domain/tracker-model/constants/PipelineDefaults.ts';
import type { AgentLaunchRequest }                               from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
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

/** A gate of the review's gate step, which runs on each review's commit, the fix's among them; its line ends green. */
const REVIEW_GATE: GateFields = {
  name: 'checks', folder: null, command: 'bun run check', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: [],
};

/** The lowest threshold a board may set, which the fix's two code lines pass. */
const LOWEST_RE_REVIEW_THRESHOLD_LINES = 1;

const FINDING = {
  class: 'acceptance-gap', severity: 'acceptance-fails', file: 'reviewer-fixed.txt', summary: 'The sheet names no role.', evidence: 'reading',
} as const;

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

function isReviewerLaunch(request: AgentLaunchRequest): boolean {
  return (request.reportSchema as { title?: string } | null)?.title === 'reviewer report';
}

function reviewerLaunches(): AgentLaunchRequest[] {
  return buildCase.launchRequests.filter(isReviewerLaunch);
}

function reviewEndedAs(outcome: string): boolean {
  return drive.loggedEntries('job-ended').some((entry) => entry.fields['outcome'] === outcome);
}

/** The first review finds the ticket's Acceptance item failing and changes nothing; it waits for its input to close. */
function reviewerFindingAGap(): FakeAgentStep[] {
  const report = {
    role: 'reviewer', headCommit: FAKE_HEAD_PLACEHOLDER, claims: [{ item: 'A1', result: 'does-not-hold', note: 'No row names its role.' }], findings: [],
  };
  return [{ kind: 'print', line: fakeStartedLine('fake-review-session') }, { kind: 'print', line: fakeResultLine(report) }, { kind: 'await-line' }];
}

/** The same reviewer resumed: it commits its fix in the ticket's worktree and finds the item holding, its finding fixed on that commit. */
function reviewerFixingItsFinding(fixStage: 'constitution reviewer fix committed' | 'constitution reviewer fix over the threshold committed'): FakeAgentStep[] {
  const report = {
    role:       'reviewer',
    headCommit: FAKE_HEAD_PLACEHOLDER,
    claims:     [{ item: 'A1', result: 'holds', note: 'Each row names its role.' }],
    findings:   [{ ...FINDING, outcome: 'fixed', commit: FAKE_HEAD_PLACEHOLDER }],
  };
  return [
    { kind: 'print', line: fakeStartedLine('fake-review-session') },
    drive.commitInTicketWorktree(fixStage),
    { kind: 'print', line: fakeResultLine(report) },
    { kind: 'await-line' },
  ];
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the closing walk\'s reviewer that fixes its own findings', () => {
  test('a review that does not hold resumes its own reviewer, whose fix is gated again and lands at User\'s approval, the builder launched once', async () => {
    const pass = await closingWalk.walkToTheBuild([{ kind: 'define-gate', gate: REVIEW_GATE, placeInGateStep: 'review-gates' }]);
    world.scriptLine(REVIEW_GATE.command, {});
    buildCase.sessionStepsOfReportTitle = {
      ...buildCase.sessionStepsOfReportTitle,
      'builder report':  drive.buildingSession('constitution tree changed'),
      'reviewer report': reviewerFindingAGap(),
    };
    buildCase.afterEachLaunchPlan = (request) => {
      if (isReviewerLaunch(request) && reviewEndedAs('does-not-hold')) {
        buildCase.sessionStepsOfReportTitle = { ...buildCase.sessionStepsOfReportTitle, 'reviewer report': reviewerFixingItsFinding('constitution reviewer fix committed') };
      }
    };
    await drive.passUntil(pass, () => drive.loggedEntries('code-review-started').length > 0, 'the review of the fix at Approve the code');

    const [firstReview, fixingReview] = reviewerLaunches();
    expect(reviewerLaunches()).toHaveLength(2);
    expect(fixingReview?.sessionId).toBe(firstReview?.sessionId);
    expect(drive.loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'build')).toHaveLength(1);
    expect(loggedFieldsOf('review-recorded').map((fields) => fields['verdict'])).toEqual(['does-not-hold', 'released']);
    const reviewGateRuns = loggedFieldsOf('pipeline-step-ran').filter((fields) => fields['stepName'] === REVIEW_GATE.name);
    expect(reviewGateRuns.map((fields) => fields['ending'])).toEqual(['passed', 'passed']);

    await run(['code', 'approve', CLOSING_TICKET_ID]);
    await drive.passUntil(pass, () => ticketStatus() === 'delivered', 'the landing of the fix');
    expect(recordedGit.flowCalls()).toContainEqual(['merge', '--ff-only', '--quiet', RECORDED_FLOW_PLACEHOLDERS.REVIEWER_FIX_TIP]);
    expect(drive.loggedEntries('job-ended').map((entry) => entry.fields['outcome'])).toEqual([
      'committed', 'closed', 'closed', 'closed', 'built', 'does-not-hold', 'reviewed', 'landed',
    ]);
  });

  test('a fix over the re-review threshold gets a fresh reviewer, who is then the most recent, and its round lands at User\'s approval', async () => {
    const pass = await closingWalk.walkToTheBuild([
      { kind: 'define-gate', gate: REVIEW_GATE, placeInGateStep: 'review-gates' },
      {
        kind:           'save-agent-step',
        stepKey:        're-review',
        name:           DEFAULT_STEP_NAME_OF_STEP['re-review'],
        ...DEFAULT_AGENT_PAIR_OF_STEP['re-review'],
        thresholdLines: LOWEST_RE_REVIEW_THRESHOLD_LINES,
      },
    ]);
    world.scriptLine(REVIEW_GATE.command, {});
    buildCase.sessionStepsOfReportTitle = {
      ...buildCase.sessionStepsOfReportTitle,
      'builder report':  drive.buildingSession('constitution tree changed'),
      'reviewer report': reviewerFindingAGap(),
    };
    buildCase.afterEachLaunchPlan = (request) => {
      if (!isReviewerLaunch(request)) return;
      const nextReviewer = reviewEndedAs('round-granted') ? drive.reviewerHoldingEveryClaim()
        : reviewEndedAs('does-not-hold') ? reviewerFixingItsFinding('constitution reviewer fix over the threshold committed') : null;
      if (nextReviewer !== null) buildCase.sessionStepsOfReportTitle = { ...buildCase.sessionStepsOfReportTitle, 'reviewer report': nextReviewer };
    };
    await drive.passUntil(pass, () => drive.loggedEntries('code-review-started').length > 0, 'the fresh review of the fix at Approve the code');

    const [firstReview, fixingReview, freshReview] = reviewerLaunches();
    expect(reviewerLaunches()).toHaveLength(3);
    expect(fixingReview?.sessionId).toBe(firstReview?.sessionId);
    expect(freshReview?.sessionId).not.toBe(firstReview?.sessionId);
    expect(loggedFieldsOf('review-recorded').map((fields) => fields['verdict'])).toEqual(['does-not-hold', 'round-requested', 'released']);

    await run(['code', 'approve', CLOSING_TICKET_ID]);
    await drive.passUntil(pass, () => ticketStatus() === 'delivered', 'the landing of the fresh round');
    expect(recordedGit.flowCalls()).toContainEqual(['merge', '--ff-only', '--quiet', RECORDED_FLOW_PLACEHOLDERS.RE_REVIEWED_TIP]);
    expect(drive.loggedEntries('job-ended').map((entry) => entry.fields['outcome'])).toEqual([
      'committed', 'closed', 'closed', 'closed', 'built', 'does-not-hold', 'round-granted', 'reviewed', 'landed',
    ]);
  });
});
