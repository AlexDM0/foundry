/**
 * Three reviews of the code end to end, behind the Talos boundary. User's commit after the first sign-off asks the code again; the second
 * sign-off meets a main line that changed User's file, whose conflict the Airlock agent resolves, naming the file it resolved, past the
 * threshold, so the code is asked again after the merge. After the third sign-off the ticket lands as signed where the main line held
 * still, and where it moved, the main line is merged in again and the merge's gates judge it before it lands.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { DrivePass }                                                               from '../../src/services/hephaestus/DrivePass.ts';
import { fakeResultLine, fakeStartedLine, FAKE_HEAD_PLACEHOLDER }                       from '../../src/testing/FakeAgentAdapter.ts';
import type { FakeAgentStep }                                                           from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                                                          from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                                               from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PERSON_COMMIT, RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS } from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                                                       from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }                            from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                                                          from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                                              from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                                                          from '../testing/StoredTicketState.ts';

type ObjectPlaceholderName = Exclude<keyof typeof RECORDED_FLOW_PLACEHOLDERS, 'REPOSITORY'>;

function replayedIdOf(placeholderName: ObjectPlaceholderName): string {
  return REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS[placeholderName]];
}
const RESOLVE_COMMAND = `resolve ${RECORDED_FLOW_PERSON_COMMIT.path}`;

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({ recordedGit, world, assistant: 'off' });
const { buildCase, run } = drive;

beforeEach(async () => {
  await drive.reset();
  await run(['unpause']);
  // The resolved merge is gated before it lands; its spawn options are a pure answer, so the native one stands in for the recorded table.
  const { spawnOptionsFor } = nativePlatformPorts().processSupervision;
  buildCase.ports = { ...buildCase.ports, processSupervision: { ...buildCase.ports.processSupervision, spawnOptionsFor } };
});

afterEach(() => {
  drive.removeCaseFolders();
});

/** The Airlock agent's resolution of User's file, which moves the recorded git on to the committed merge; in the ticket worktree only. */
function airlockAgentResolvingUsersFile(): FakeAgentStep[] {
  world.scriptShell(RESOLVE_COMMAND, (workingDirectory) => {
    if (workingDirectory.includes('/ticket-')) recordedGit.enterFlowStage('signed person conflict resolved', buildCase.repositoryDirectory);
  });
  const report = {
    role: 'builder', outcome: 'resolved', headCommit: FAKE_HEAD_PLACEHOLDER, resolvedFiles: [RECORDED_FLOW_PERSON_COMMIT.path], notes: 'Example notes', reportKind: null
  };
  return [
    { kind: 'print', line: fakeStartedLine('fake-airlock-session') },
    { kind: 'shell', command: RESOLVE_COMMAND },
    { kind: 'print', line: fakeResultLine(report) },
    { kind: 'await-line' },
  ];
}

function reviewStarts(): Record<string, unknown>[] {
  return drive.loggedEntries('code-review-started').map((entry) => entry.fields);
}

function asksAgain(): Record<string, unknown>[] {
  return drive.loggedEntries('code-asked-again').map((entry) => entry.fields);
}

function ticketIsDelivered(): boolean {
  return storedTicketStateIn(buildCase.repositoryDirectory, '001')['status'] === 'delivered';
}

/** The ticket through its three reviews: each signed off by `code approve`, the last at the Airlock agent's merge. */
async function throughThreeReviews(): Promise<DrivePass> {
  await run(['gate', 'add', 'checks', '--', 'true']);
  await run(['gate', 'approval', 'merge', 'on']);
  await drive.updatePipelineWith([{
    kind: 'save-approval-step', stepKey: 'approve-the-code', name: 'Approve the code', askedAgainAfterMergeThresholdLines: 1
  }]);
  await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
  const drivePass = await drive.drivePassPlaying(drive.buildingSession());
  await drive.passUntil(drivePass, () => reviewStarts().length === 1, 'the first review started');
  await run(['code', 'approve', '001']);

  recordedGit.enterFlowStage('person committed after the sign-off', buildCase.repositoryDirectory);
  await drive.passUntil(drivePass, () => reviewStarts().length === 2, 'the second review started');
  await run(['code', 'approve', '001']);

  buildCase.sessionStepsOfReportTitle = { 'airlock agent report': airlockAgentResolvingUsersFile() };
  recordedGit.enterFlowStage('signed person commit conflicting with main', buildCase.repositoryDirectory);
  await drive.passUntil(drivePass, () => reviewStarts().length === 3, 'the third review started');
  await run(['code', 'approve', '001']);
  return drivePass;
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'three reviews of the code end to end', () => {
  test('ask the code again after User\'s commit past the sign-off and after the agent\'s resolution at the merge, each review numbered and signed', async () => {
    const drivePass = await throughThreeReviews();
    await drive.passUntil(drivePass, ticketIsDelivered, 'the ticket delivered');

    const reviewedCommits = [[1, replayedIdOf('TICKET_TIP')], [2, replayedIdOf('PERSON_TIP')], [3, replayedIdOf('MERGED_TIP')]];
    expect(reviewStarts().map((fields) => [fields['review'], fields['commit']])).toEqual(reviewedCommits);
    expect(asksAgain()).toEqual([
      expect.objectContaining({
        review: 2, because: 'changed-after-the-sign-off', signedCommit: replayedIdOf('TICKET_TIP'), putBeforeUser: replayedIdOf('PERSON_TIP')
      }),
      expect.objectContaining({
        review: 3, because: 'agent-change-at-the-merge', signedCommit: replayedIdOf('PERSON_TIP'), mergeCommit: replayedIdOf('MERGED_TIP'), thresholdLines: 1
      }),
    ]);
    const codeSignOffs = drive.loggedEntries('sign-off').filter((entry) => entry.fields['file'] === null).map((entry) => entry.fields['version']);
    expect(codeSignOffs).toEqual([replayedIdOf('TICKET_TIP'), replayedIdOf('PERSON_TIP'), replayedIdOf('MERGED_TIP')]);
  });

  test('after the new sign-off lands as signed with no gate run where the main line did not move', async () => {
    const drivePass = await throughThreeReviews();
    const gateRunsBeforeTheLanding = drive.loggedEntries('gate-ran').length;
    await drive.passUntil(drivePass, ticketIsDelivered, 'the ticket delivered');

    expect(drive.loggedEntries('merge-landed').map((entry) => entry.fields['commit'])).toEqual([replayedIdOf('MERGED_TIP')]);
    expect(drive.loggedEntries('gate-ran')).toHaveLength(gateRunsBeforeTheLanding);
  });

  test('after the new sign-off merges the moved main line in again and gates the merge before it lands', async () => {
    const drivePass = await throughThreeReviews();
    recordedGit.enterFlowStage('main moved after the new sign-off', buildCase.repositoryDirectory);
    await drive.passUntil(drivePass, ticketIsDelivered, 'the ticket delivered');

    expect(drive.loggedEntries('merge-landed').map((entry) => entry.fields['commit'])).toEqual([replayedIdOf('REMERGED_TIP')]);
    expect(drive.loggedEntries('gate-ran').map((entry) => entry.fields['tree'])).toContain(replayedIdOf('REMERGED_TREE'));
    expect(asksAgain()).toHaveLength(2);
  });
});
