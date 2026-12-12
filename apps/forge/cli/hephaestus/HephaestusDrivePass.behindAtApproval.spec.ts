/**
 * A ticket behind the main line at Approve the code end to end, behind the Talos boundary: the main line moved past its fork point while it
 * built, so it stands choosing, its review not started, through wakes that are not forced. User's own merge of the main line in its worktree
 * moves only its branch, which the next unforced wake notices: the review starts on the merge, and User's approval lands it.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { fakeStartedLine }                                   from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS }   from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { waitUntil }                                         from '../../src/testing/WaitUntil.ts';
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                               from '../testing/StoredTicketState.ts';

const { TICKET_TIP, MERGED_TIP } = RECORDED_FLOW_PLACEHOLDERS;
const UNFORCED_WAKES_WHILE_BEHIND = 3;
const BUILDER_COMMIT_COMMAND = 'commit while the main line moves';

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

/** A builder whose commit lands in a repository whose main line moved past the branch's fork point meanwhile. */
function builderWhileTheMainLineMoves(): ReturnType<typeof drive.buildingSession> {
  world.scriptShell(BUILDER_COMMIT_COMMAND, (workingDirectory) => {
    if (workingDirectory.includes('/ticket-')) recordedGit.enterFlowStage('behind at approve the code', buildCase.repositoryDirectory);
  });
  return [
    { kind: 'print', line: fakeStartedLine('fake-session') },
    { kind: 'shell', command: BUILDER_COMMIT_COMMAND },
    { kind: 'print', line: drive.builderReport() },
    { kind: 'await-line' },
  ];
}

function reviewStarts(): Record<string, unknown>[] {
  return drive.loggedEntries('code-review-started').map((entry) => entry.fields);
}

function branchWasReadBehind(): boolean {
  return recordedGit.flowCalls().some((call) => call.join(' ') === `rev-list --count ${TICKET_TIP}..refs/heads/master`);
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a ticket behind the main line at Approve the code end to end', () => {
  test('stands choosing through unforced wakes; User\'s own merge of the main line is noticed at the next one, its review starts and it lands', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'approval', 'merge', 'on']);
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    const drivePass = await drive.drivePassPlaying(builderWhileTheMainLineMoves());
    await drive.passUntil(drivePass, branchWasReadBehind, 'the branch read one commit behind at Approve the code');
    for (let i = 0; i < UNFORCED_WAKES_WHILE_BEHIND; i += 1) {
      drivePass.wake();
      await drivePass.idle();
    }
    expect(reviewStarts()).toEqual([]);

    recordedGit.enterFlowStage('main merged in by User', buildCase.repositoryDirectory);
    await waitUntil(async () => {
      drivePass.wake();
      await drivePass.idle();
      return reviewStarts().length === 1;
    }, 'the review started at a wake that is not forced');
    expect(reviewStarts()).toEqual([expect.objectContaining({ how: 'up-to-date', commit: REPLAYED_OBJECT_IDS[MERGED_TIP], commitsBehind: 0 })]);

    await run(['code', 'approve', '001']);
    await drive.passUntil(drivePass, () => storedTicketStateIn(buildCase.repositoryDirectory, '001')['status'] === 'delivered', 'the ticket delivered');
    expect(drive.loggedEntries('merge-landed').map((entry) => entry.fields['commit'])).toEqual([REPLAYED_OBJECT_IDS[MERGED_TIP]]);
  });
});
