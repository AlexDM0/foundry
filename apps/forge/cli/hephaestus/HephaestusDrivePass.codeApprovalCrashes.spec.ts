/**
 * The approval of the code's crash rows end to end, behind the Talos boundary: a bring-up launched in a hold of a Hephaestus that died before
 * its spawn is launched once by the next Hephaestus's first pass after its regroup, brings the branch up and starts the review on its merge.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { BringUps }                                                                 from '../../src/services/hephaestus/BringUps.ts';
import { writeTracker }                                                             from '../../src/services/tracker/TrackerPipeline.ts';
import { requireWorkspace }                                                         from '../../src/services/tracker/Workspace.ts';
import { fakeResultLine, fakeStartedLine, FAKE_HEAD_PLACEHOLDER }                   from '../../src/testing/FakeAgentAdapter.ts';
import type { FakeAgentStep }                                                       from '../../src/testing/FakeAgentAdapter.ts';
import { LIVE_HOLDERS_LOCK_TAKER }                                                  from '../../src/testing/LockTakers.ts';
import { nativePlatformPorts }                                                      from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                                           from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_PLACEHOLDERS, REPLAYED_OBJECT_IDS } from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                                                   from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }                        from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive, SPEC_CLOCK }                                          from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                                          from '../testing/ReadyTicketFiling.ts';
import { storedProgressOf }                                                         from '../testing/StoredProgress.ts';

const { TICKET_TIP, MERGED_TIP } = RECORDED_FLOW_PLACEHOLDERS;
const BRING_UP_MERGE_COMMAND = 'merge the main line in';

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

/** The bring-up's agent merges the main line in, with nothing to resolve, and reports in the Airlock agent's form. */
function bringUpAgentMergingTheMainLine(): FakeAgentStep[] {
  world.scriptShell(BRING_UP_MERGE_COMMAND, (workingDirectory) => {
    if (workingDirectory.includes('/ticket-')) recordedGit.enterFlowStage('brought up by its agent', buildCase.repositoryDirectory);
  });
  const report = {
    role: 'builder', outcome: 'resolved', headCommit: FAKE_HEAD_PLACEHOLDER, resolvedFiles: [], notes: 'Example notes', reportKind: null
  };
  return [
    { kind: 'print', line: fakeStartedLine('fake-bring-up-session') },
    { kind: 'shell', command: BRING_UP_MERGE_COMMAND },
    { kind: 'print', line: fakeResultLine(report) },
    { kind: 'await-line' },
  ];
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'the approval of the code\'s crash rows end to end', () => {
  test('a bring-up whose launch hold was written by a Hephaestus that died before its spawn is launched once by the next one\'s first pass', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'approval', 'merge', 'on']);
    drive.enterStageOnceGating('behind at approve the code');
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    const diedPass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(diedPass, () => recordedGit.flowCalls().some((call) => call.join(' ') === `rev-list --count ${TICKET_TIP}..refs/heads/master`), 'the branch read behind');
    await run(['code', 'bring-up', '001']);
    let bringUpJobId = '';
    await writeTracker({
      lockTaker: LIVE_HOLDERS_LOCK_TAKER,
      workspace: requireWorkspace(buildCase.repositoryDirectory),
      at:        SPEC_CLOCK().toISOString(),
      now:       SPEC_CLOCK,
      mutate:    (change) => {
        bringUpJobId = change.board.launchJob(BringUps.bringUpLaunchOf(change.board, '001', RECORDED_FLOW_MAIN_LINE), change.at).job.id;
      },
    });

    buildCase.sessionStepsOfReportTitle = { 'airlock agent report': bringUpAgentMergingTheMainLine() };
    const restartedPass = await drive.drivePassPlaying(drive.buildingSession());
    // A worktree job still launching is no respawn: the first pass after the regroup prepares its worktree and launches it.
    expect((await restartedPass.regroup()).respawnJobIds).toEqual([]);
    await drive.passUntil(restartedPass, () => drive.loggedEntries('code-review-started').length === 1, 'the review started after the bring-up');

    expect(drive.loggedEntries('code-review-started').map((entry) => entry.fields)).toEqual([
      expect.objectContaining({ how: 'brought-up-to-date', commit: REPLAYED_OBJECT_IDS[MERGED_TIP] }),
    ]);
    expect(drive.loggedEntries('job-launched').filter((entry) => entry.jobId === bringUpJobId)).toHaveLength(1);
    expect(buildCase.hephaestusLog.filter((line) => line.startsWith(`Launched child instance 1 of job ${bringUpJobId} `))).toHaveLength(1);
    const bringUpEnding = drive.loggedEntries('job-ended').find((entry) => entry.jobId === bringUpJobId)?.fields;
    expect(bringUpEnding).toMatchObject({ outcome: 'brought-up-to-date', commit: REPLAYED_OBJECT_IDS[MERGED_TIP] });
    expect(storedProgressOf(buildCase.repositoryDirectory).jobs?.some((job) => job.id === bringUpJobId)).toBe(false);
  });
});
