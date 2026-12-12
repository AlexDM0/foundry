/**
 * A constitution changed between a session's launch and its resume, in the closing walk behind the Talos boundary: the builder is launched
 * with the landed constitution, the main line takes a changed one while a Build gate runs red, and the line that resumes the builder's
 * session carries the changed text after its red handoff, since the session was given the earlier one.
 */
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { AgentLaunchRequest }                                    from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import { requireWorkspace }                                           from '../../src/services/tracker/Workspace.ts';
import { fakeStartedLine }                                            from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                                        from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                             from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_CHANGED_CONSTITUTION }                         from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                                     from '../../src/testing/RecordedTalosStages.ts';
import { talosChildReadingsWith }                                     from '../../src/testing/TalosChildReadings.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }          from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive }                                        from '../testing/BuildJobDrive.ts';
import { CLOSING_BUILD_GATE_LINES, createClosingWalkToTheBuild }      from '../testing/ClosingWalkToTheBuild.ts';
import { createSetupWalk, setupWalkDriveOf, SETUP_CONSTITUTION_TEXT } from '../testing/SetupWalk.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const { buildCase } = drive;
const walk = createSetupWalk(setupWalkDriveOf(drive), recordedGit);
const closingWalk = createClosingWalkToTheBuild(drive, world, walk);

const RESUMED_INSTANCE = 2;

/** The rule the changed constitution adds, which only the resumed session is told. */
const ADDED_RULE = RECORDED_FLOW_CHANGED_CONSTITUTION.text.replace(SETUP_CONSTITUTION_TEXT, '').trim();

beforeEach(async () => {
  await drive.reset();
});

afterEach(async () => {
  await walk.stop();
  drive.removeCaseFolders();
});

function builderLaunches(): AgentLaunchRequest[] {
  return buildCase.launchRequests.filter((request) => (request.reportSchema as { title?: string } | null)?.title === 'builder report');
}

/** The lines written to the input of the builder's second instance, the one that resumes its session. */
function resumeLinesWritten(): string[] {
  const { trackerDirectory } = requireWorkspace(buildCase.repositoryDirectory);
  const entries = talosChildReadingsWith(buildCase.ports, trackerDirectory).eventsAfter(drive.jobFolderOf(drive.firstBuildJobId()), RESUMED_INSTANCE, 0);
  if (entries === 'malformed') return [];
  return entries.filter((entry) => entry.origin === 'client').map((entry) => JSON.parse(entry.line) as { act: string; line?: string })
    .flatMap((input) => (input.act === 'write-line' && input.line !== undefined ? [input.line] : []));
}

/** The first Build gate's line runs red, and as it runs the main line takes the changed constitution. */
function scriptTheFirstGateRedWhileTheConstitutionChanges(): void {
  const [firstGateLine = ''] = CLOSING_BUILD_GATE_LINES;
  world.scriptLine(firstGateLine, {
    exitCode:  1,
    output:    'expected 2, received 3\n',
    readsSeen: () => {
      recordedGit.enterFlowStage('constitution changed after the build', buildCase.repositoryDirectory);
    },
  });
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a constitution changed between a session\'s launch and its resume', () => {
  test('the builder\'s resume on a red gate carries the constitution the main line took since its launch, which its launch did not hold', async () => {
    const pass = await closingWalk.walkToTheBuild();
    scriptTheFirstGateRedWhileTheConstitutionChanges();
    buildCase.sessionStepsOfReportTitle = { ...buildCase.sessionStepsOfReportTitle, 'builder report': drive.buildingSession('constitution tree changed') };
    // The resumed session only waits on its input, so the line that resumes it is read as Hephaestus wrote it.
    buildCase.afterEachLaunchPlan = () => {
      if (builderLaunches().length !== RESUMED_INSTANCE) return;
      buildCase.sessionStepsOfReportTitle = {
        ...buildCase.sessionStepsOfReportTitle,
        'builder report': [{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'await-line' }],
      };
    };
    await drive.passUntil(pass, () => resumeLinesWritten().length > 0, 'the line that resumes the builder\'s session');

    const [launch, resume] = builderLaunches();
    expect(launch?.firstMessage).toContain(SETUP_CONSTITUTION_TEXT.trim());
    expect(launch?.firstMessage).not.toContain(ADDED_RULE);
    expect(resume?.sessionId).toBe(launch?.sessionId);
    const [resumeLine = ''] = resumeLinesWritten();
    expect(resumeLine).toContain('Your handoff is red');
    expect(resumeLine).toContain(ADDED_RULE);
  });
});
