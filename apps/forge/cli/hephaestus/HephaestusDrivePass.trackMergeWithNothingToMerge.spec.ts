/**
 * A track's Merge to main with nothing to merge: the main line did not move since the track's branch was made, so the line merge finds the
 * main tip held, and the merge-to-main ticket's builder has nothing to change. It matters because that ticket alone delivers the track's
 * tickets: its build passes Customs with no commit, its review's round commit is its one commit, and it lands. Only the sessions and the
 * lines' ends are fakes.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { type FakeAgentStep, fakeResultLine, fakeStartedLine } from '../../src/testing/FakeAgentAdapter.ts';
import { reviewerReportOf }                                    from '../../src/testing/FakeReportingSessions.ts';
import { nativePlatformPorts }                                 from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                      from '../../src/testing/RecordedGit.ts';
import {
  RECORDED_FLOW_PLACEHOLDERS,
  RECORDED_FLOW_TRACK,
  RECORDED_FLOW_TRACK_BRANCH,
  REPLAYED_OBJECT_IDS
} from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateTextIn }                           from '../testing/StoredTicketState.ts';

const BUILDER_REPORT_TITLE = 'builder report';
const REVIEWER_REPORT_TITLE = 'reviewer report';
/** The Acceptance items of the merge-to-main ticket's body, which its builder's and its reviewer's reports account for. */
const MERGE_TICKET_ACCEPTANCE_LABELS = ['A1', 'A2', 'A3', 'A4'];

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({ recordedGit, world, assistant: 'off' });
const { buildCase, run } = drive;

beforeEach(async () => {
  await drive.reset();
  await run(['unpause']);
});

afterEach(() => {
  drive.removeCaseFolders();
});

function ticketStatus(ticketId: string): string | null {
  return /"status": "([^"]+)"/.exec(storedTicketStateTextIn(buildCase.repositoryDirectory, ticketId))?.[1] ?? null;
}

/**
 * The track ticket's builder commits on the track. The merge-to-main ticket's builder runs a command that changes nothing and reports
 * built, which moves the replay to the stage of a worktree that still stands at the track's tip; its reviewer changes nothing.
 */
function buildersOfTheTrack(): FakeAgentStep[] {
  const command = 'build on the track';
  world.scriptShell(command, (workingDirectory) => {
    if (workingDirectory.includes('/ticket-001')) recordedGit.enterFlowStage('track tree changed', buildCase.repositoryDirectory);
    if (workingDirectory.includes('/ticket-002')) recordedGit.enterFlowStage('nothing to merge built', buildCase.repositoryDirectory);
  });
  const stepsReporting = (report: string): FakeAgentStep[] => [
    { kind: 'print', line: fakeStartedLine('fake-builder-session') },
    { kind: 'shell', command },
    { kind: 'print', line: report },
    { kind: 'await-line' },
  ];
  const mergeTicketReport = drive.builderReport({ acceptance: MERGE_TICKET_ACCEPTANCE_LABELS.map((item) => ({ item, state: 'met', evidence: 'Example probe' })) });
  const mergeTicketReviewer: FakeAgentStep[] = [
    { kind: 'print', line: fakeStartedLine('fake-review-session') },
    { kind: 'print', line: fakeResultLine(reviewerReportOf(MERGE_TICKET_ACCEPTANCE_LABELS)) },
    { kind: 'await-line' },
  ];
  buildCase.afterEachLaunchPlan = (request) => {
    const buildsTheMergeTicket = request.workingDirectory.includes('/ticket-002');
    buildCase.sessionStepsOfReportTitle = buildsTheMergeTicket
      ? { [BUILDER_REPORT_TITLE]: stepsReporting(mergeTicketReport), [REVIEWER_REPORT_TITLE]: mergeTicketReviewer }
      : {};
  };
  return stepsReporting(drive.builderReport());
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a track\'s Merge to main with nothing to merge end to end', () => {
  test('the merge-to-main ticket\'s builder commits nothing, its build passes Customs at once, and its landing delivers the track', async () => {
    recordedGit.enterFlowStage('track hooks tracker ready', buildCase.repositoryDirectory);
    await run(['gate', 'add', 'checks', '--', 'true']);
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles', '--new-track', RECORDED_FLOW_TRACK, '--track-title', 'Example roles']);

    const drivePass = await drive.drivePassPlaying(buildersOfTheTrack());
    await drive.passUntil(drivePass, () => ticketStatus('001') === 'reviewed', 'the ticket landed on its track');

    await run(['track', 'merge', RECORDED_FLOW_TRACK]);
    await drive.passUntil(drivePass, () => ticketStatus('002') === 'delivered', 'the merge-to-main ticket landed');
    expect(ticketStatus('001')).toBe('delivered');
    expect(drive.loggedEntries('job-interrupted').map((entry) => entry.fields['cause'])).toEqual([]);
    const roundCommit = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP];
    expect(drive.loggedEntries('track-merged-to-main').map((entry) => entry.fields)).toEqual([{ commit: roundCommit, ticketIds: ['002', '001'] }]);
    expect(recordedGit.flowCalls()).toContainEqual(['branch', '-d', RECORDED_FLOW_TRACK_BRANCH]);
  });
});
