/**
 * The hooks after the merge on a track board: a track's ticket lands on the track's branch and runs no hook after the merge there, and once
 * User's Merge to main carries the track to the main line, its merge-to-main ticket built, reviewed and landed, the hook runs for each ticket
 * the merge delivered and the track's branch goes. The case matters because a ticket of a track is delivered only when its track reaches the
 * main line. Only the sessions and the lines' ends are fakes.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { HookFields }                                     from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }                              from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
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

/** The last word of the script hook's command is its line's key: the recorded Talos ends the line as the spec scripted that word. */
const RELEASE_NOTES_WORD = 'release-notes';
const BUILDER_REPORT_TITLE = 'builder report';
const REVIEWER_REPORT_TITLE = 'reviewer report';
/** The Acceptance items of the merge-to-main ticket's body, which its builder's and its reviewer's reports account for. */
const MERGE_TICKET_ACCEPTANCE_LABELS = ['A1', 'A2', 'A3', 'A4'];

/** A script hook after the merge that reads nothing; a hook after the merge never blocks, as the code is on the main line already. */
const RELEASE_NOTES_HOOK = {
  ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Release notes'),
  command:      `true ${RELEASE_NOTES_WORD}`,
  whenItSaysNo: { kind: 'never-blocks' },
} as HookFields;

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

/** How each run of the hook for the ticket ended, `undefined` for a run still going. */
function hookRunEndingsOfTicket(ticketId: string): unknown[] {
  const runIds = drive.loggedEntries('job-launched')
    .filter((entry) => entry.fields['hookId'] === 'hook-1' && (entry.fields['ticketIds'] as string[] | undefined)?.includes(ticketId) === true)
    .map((entry) => entry.jobId);
  return runIds.map((runId) => drive.loggedEntries('job-ended').find((entry) => entry.jobId === runId)?.fields['outcome']);
}

/**
 * Each builder commits in its own worktree: the track ticket's on the track, the merge-to-main ticket's on the track's tip it forked off, since
 * Customs refuses a build with no commit even where the line merge found the main tip held. That ticket's builder and reviewer account for its
 * own Acceptance, and its reviewer changes nothing.
 */
function buildersOfTheTrack(): FakeAgentStep[] {
  const command = 'commit on the track';
  world.scriptShell(command, (workingDirectory) => {
    if (workingDirectory.includes('/ticket-001')) recordedGit.enterFlowStage('track tree changed', buildCase.repositoryDirectory);
    if (workingDirectory.includes('/ticket-002')) recordedGit.enterFlowStage('track merge tree changed', buildCase.repositoryDirectory);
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

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the hooks after the merge on a track board end to end', () => {
  test('a ticket landed on its track runs no hook after the merge, and the track\'s Merge to main runs it for each ticket it delivers', async () => {
    recordedGit.enterFlowStage('track hooks tracker ready', buildCase.repositoryDirectory);
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith([{ kind: 'add-hook', hookPoint: 'after-the-merge', hook: RELEASE_NOTES_HOOK }]);
    world.scriptLine(RELEASE_NOTES_WORD, {});
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles', '--new-track', RECORDED_FLOW_TRACK, '--track-title', 'Example roles']);

    const drivePass = await drive.drivePassPlaying(buildersOfTheTrack());
    await drive.passUntil(drivePass, () => ticketStatus('001') === 'reviewed', 'the ticket landed on its track');
    const trackTip = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP];
    expect(drive.loggedEntries('job-ended').map((entry) => entry.fields)).toContainEqual(expect.objectContaining({ outcome: 'integrated', commit: trackTip }));
    expect(hookRunEndingsOfTicket('001')).toEqual([]);

    await run(['track', 'merge', RECORDED_FLOW_TRACK]);
    const bothRunsEnded = (): boolean => ['001', '002'].every((ticketId) => hookRunEndingsOfTicket(ticketId).filter((ending) => ending !== undefined).length > 0);
    await drive.passUntil(drivePass, bothRunsEnded, 'the hook ran for both tickets');
    expect(hookRunEndingsOfTicket('001')).toEqual(['said-yes']);
    expect(hookRunEndingsOfTicket('002')).toEqual(['said-yes']);
    expect(ticketStatus('001')).toBe('delivered');
    expect(ticketStatus('002')).toBe('delivered');
    const mergeCommit = REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP];
    expect(drive.loggedEntries('track-merged-to-main').map((entry) => entry.fields)).toEqual([{ commit: mergeCommit, ticketIds: ['002', '001'] }]);
    expect(drive.loggedEntries('job-ended').filter((entry) => entry.fields['outcome'] === 'landed').map((entry) => entry.fields['commit'])).toEqual([mergeCommit]);
    expect(recordedGit.flowCalls()).toContainEqual(['branch', '-d', RECORDED_FLOW_TRACK_BRANCH]);
  });
});
