/**
 * A build job's code behind the Talos boundary, `src/testing/RecordedTalosStages.ts` playing the session and gates: each step is a job state,
 * each operational failure opens its own incident or decision rather than a failed pass, and a root tracker without entities asks git exactly the
 * frozen calls.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join }                                    from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { ChildLaunch }                                        from '../../src/domain/talos/ChildLaunch.ts';
import { DEFAULT_BOUND_TURNS_OF_STEP }                             from '../../src/domain/tracker-model/constants/PipelineDefaults.ts';
import type { AgentLaunchRequest }                                 from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import type { NetworkDomainGuard }                                 from '../../src/lib/agent-launch/WorkerProfile.ts';
import { SANDBOX_EXEC_PATH }                                       from '../../src/lib/gate-confinement/DarwinSeatbelt.ts';
import type { BoardChildren }                                      from '../../src/services/hephaestus/BoardChildren.ts';
import { HatchInbox }                                              from '../../src/services/hephaestus/HatchInbox.ts';
import { localStoreLayoutOf }                                      from '../../src/services/tracker/LocalStoreLayout.ts';
import { highestStoredVersionNumberOf, pipelineVersionFilePathOf } from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                        from '../../src/services/tracker/Workspace.ts';
import { JOB_ID_VARIABLE }                                         from '../../src/shared/Environment.ts';
import { LINE_TIME_BOUND_MILLISECONDS, WIND_DOWN_GRACE_CALLS }     from '../../src/shared/constants/HephaestusLimits.ts';
import { createScratchDrivePass, seatbeltThatApplies }             from '../../src/testing/DrivePassHarness.ts';
import {
  type FakeAgentStep,
  FAKE_HEAD_PLACEHOLDER,
  fakeAgentAdapter,
  fakeAssistantTurnLine,
  fakeStartedLine
} from '../../src/testing/FakeAgentAdapter.ts';
import { FAKE_CONFINER_ARGV, FAKE_MISSING_TOOLS_REASON, fakeGateConfinement } from '../../src/testing/FakeGateConfinement.ts';
import { type LoggedGitCall, callsBesideTheKeptRefs, startGitCallLog }        from '../../src/testing/GitCallLog.ts';
import { inheritedEnvironment }                                               from '../../src/testing/InheritedEnvironment.ts';
import { detailsLoggerOf }                                                    from '../../src/testing/LoggedDetails.ts';
import { nativePlatformPorts }                                                from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                                     from '../../src/testing/RecordedGit.ts';
import {
  RECORDED_FLOW_MAIN_LINE,
  RECORDED_FLOW_PLACEHOLDERS,
  RECORDED_FLOW_TICKET_BRANCH,
  REPLAYED_OBJECT_IDS
} from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { runScratchRoot }                                    from '../../src/testing/ScratchWorkspace.ts';
import { spawningShellRequestOf }                            from '../../src/testing/SpawningShellRequest.ts';
import { childFilesIn, talosChildReadingsWith }              from '../../src/testing/TalosChildReadings.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { waitUntil }                                         from '../../src/testing/WaitUntil.ts';
import { createBuildJobDrive, RED_TESTS_LINE, SPEC_CLOCK }   from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedProgressOf }                                  from '../testing/StoredProgress.ts';
import { storedTicketStateTextIn }                           from '../testing/StoredTicketState.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({ recordedGit, world, assistant: 'on' });
const { buildCase } = drive;
const {
  run,
  setReviewPhase,
  setAgentSettings,
  setAgentStepPairNow,
  passUntil,
  jobFolderOf,
  loggedEntries,
  firstBuildJobId,
  buildJobEnding,
  builderReport,
  commitInTicketWorktree,
  buildingSession,
  airlockAgentResolvingTheConflict,
  launchCapturingAdapterOf,
} = drive;

let ticketIsFiled = false;

/** Filed once a case has set its pipeline up, as it first drives a pass, so the ticket's own version holds the case's gates. */
async function fileTheTicketOnce(): Promise<void> {
  if (ticketIsFiled) return;
  ticketIsFiled = true;
  await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
}

async function drivePassPlaying(...parameters: Parameters<typeof drive.drivePassPlaying>): ReturnType<typeof drive.drivePassPlaying> {
  await fileTheTicketOnce();
  return await drive.drivePassPlaying(...parameters);
}

async function passUntilLanded(gateVerb: readonly string[]): Promise<void> {
  await run(gateVerb);
  const drivePass = await drivePassPlaying(buildingSession());
  await passUntil(drivePass, () => loggedEntries('job-ended').some((entry) => entry.fields['outcome'] === 'landed'), 'the landing');
}

const WORKTREES_FOLDER = '.forge-worktrees';
const FROZEN_ROOT_TRACKER_GIT_CALLS_PATH = join(import.meta.dir, 'FrozenRootTrackerGitCalls.json');

/** The children as Hephaestus reads them, through Talos's adapter over the case's platform ports. */
function childReadings(): BoardChildren {
  return talosChildReadingsWith(buildCase.ports, requireWorkspace(buildCase.repositoryDirectory).trackerDirectory);
}

function openIncidentKinds(): string[] {
  return (storedProgressOf(buildCase.repositoryDirectory).incidents ?? []).map((incident) => incident.kind);
}

function ticketText(): string {
  return storedTicketStateTextIn(buildCase.repositoryDirectory, '001');
}

/** The launch Talos took for the line folder's first instance. */
function lineLaunchIn(lineFolder: string): ChildLaunch {
  const launch = world.launchOf(lineFolder, 1);
  if (launch === null) throw new Error(`no line was launched in ${lineFolder}`);
  return launch;
}

beforeEach(async () => {
  await drive.reset();
  await run(['unpause']);
  ticketIsFiled = false;
});

afterEach(() => {
  drive.removeCaseFolders();
});

/**
 * Each flow the frozen replay runs, under its name in `FrozenRootTrackerGitCalls.json`, taken by running its case at 7210f3c1 (the first two)
 * or ede42a12, the last commit before entities. Retake one the same way from the commit before a change meant to move a root tracker's git,
 * never from this run. A review round stops at the reviewer's running session: its pass commits, which no flow stage records.
 */
const FROZEN_ROOT_TRACKER_FLOWS = {
  'no gate':                             async () => await passUntilLanded(['gate', 'none']),
  'one gate in every phase':             async () => await passUntilLanded(['gate', 'add', 'checks', '--', 'true']),
  'a conflict with the moved main line': async () => {
    buildCase.afterEachHoldPhase = (board) => {
      if (!board.logRecordsSoFar().some((record) => record.kind === 'merge-queued')) return;
      buildCase.afterEachHoldPhase = () => undefined;
      recordedGit.enterFlowStage('branch conflicting with main', buildCase.repositoryDirectory);
    };
    buildCase.sessionStepsOfReportTitle = { 'airlock agent report': airlockAgentResolvingTheConflict() };
    // The resolved merge is gated before it lands; its spawn options are a pure answer, so the native one stands in for the recorded table.
    const { spawnOptionsFor } = nativePlatformPorts().processSupervision;
    buildCase.ports = { ...buildCase.ports, processSupervision: { ...buildCase.ports.processSupervision, spawnOptionsFor } };
    await passUntilLanded(['gate', 'add', 'checks', '--', 'true']);
  },
  'a red handoff': async () => {
    await run(['gate', 'add', 'tests', '--', RED_TESTS_LINE]);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');
  },
  'a review round up to the reviewer\'s report': async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await setReviewPhase('Security pass', { model: 'sonnet', effort: 'high' });
    const drivePass = await drivePassPlaying(buildingSession());
    const reviewJobId = (): string | undefined => storedProgressOf(buildCase.repositoryDirectory).jobs?.find((job) => job.kind === 'review')?.id;
    await passUntil(drivePass, () => buildCase.launchRequests.some((request) => request.environment[JOB_ID_VARIABLE] === reviewJobId()), 'the reviewer launch');
  },
} as const satisfies Record<string, () => Promise<void>>;

const FROZEN_ROOT_TRACKER_FLOW_NAMES = Object.keys(FROZEN_ROOT_TRACKER_FLOWS) as (keyof typeof FROZEN_ROOT_TRACKER_FLOWS)[];

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a build job end to end', () => {
  test('with no review phase a gated build goes straight to the merge queue, and no reviewer or review bar is ever made', async () => {
    await run(['gate', 'none']);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => loggedEntries('merge-queued').length > 0, 'the merge queuing');
    await passUntil(drivePass, () => loggedEntries('job-ended').some((entry) => entry.fields['outcome'] === 'landed'), 'the landing');

    expect(buildJobEnding()).toMatchObject({ outcome: 'built' });
    expect(loggedEntries('job-launched').map((entry) => entry.fields['kind'])).not.toContain('review');
    expect(loggedEntries('review-bar-started')).toEqual([]);
    expect(storedProgressOf(buildCase.repositoryDirectory).tasks.some((task) => task.reviewOf !== undefined)).toBe(false);
    expect(loggedEntries('decision-opened')).toEqual([]);
    expect(existsSync(join(jobFolderOf(firstBuildJobId()), 'gate-1'))).toBe(false);
  });

  const frozenClaim = 'a tracker at its repository\'s root with %s asks git exactly the calls forge asked before a tracker could sit in a folder';
  test.each(FROZEN_ROOT_TRACKER_FLOW_NAMES)(frozenClaim, async (flowName) => {
    const gitCalls = startGitCallLog({ [buildCase.repositoryDirectory]: '<repository>', [buildCase.monitorFolder]: '<monitor>', [runScratchRoot()]: '<scratch root>' });
    try {
      await FROZEN_ROOT_TRACKER_FLOWS[flowName]();
    } finally {
      gitCalls.stop();
    }

    const frozenCalls = JSON.parse(readFileSync(FROZEN_ROOT_TRACKER_GIT_CALLS_PATH, 'utf8')) as Record<string, LoggedGitCall[]>;
    expect(callsBesideTheKeptRefs(gitCalls.distinctCalls())).toEqual(frozenCalls[flowName] ?? []);
  });

  test('prepares, installs, launches, verifies, gates, finishes the ticket with nothing written into it and gets a review job launched', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'prepare', 'install', '--', 'true']);
    await setReviewPhase('Security pass', { model: 'sonnet', effort: 'high' });
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => storedProgressOf(buildCase.repositoryDirectory).jobs?.some((job) => job.kind === 'review') === true, 'the review launch');
    const launchedKindOf = (request: AgentLaunchRequest): unknown => loggedEntries('job-launched')
      .find((entry) => entry.jobId === request.environment[JOB_ID_VARIABLE])?.fields['kind'];
    await passUntil(drivePass, () => buildCase.launchRequests.some((request) => launchedKindOf(request) === 'review'), 'the reviewer launch');
    const settingsOfKind = (kind: string): unknown[] => buildCase.launchRequests
      .filter((request) => launchedKindOf(request) === kind).map((request) => [request.model, request.effort]);
    expect(settingsOfKind('build')).toEqual([['opus', 'medium']]);
    expect(settingsOfKind('review')).toEqual([['sonnet', 'high']]);
    expect(loggedEntries('review-bar-started').map((entry) => entry.fields['name'])).toEqual(['Review 1 #001 — Export the example roles (Security pass)']);

    expect(buildCase.buildStates).toEqual(['launching', 'preparing', 'running', 'in-customs', 'gating', 'ended']);
    expect(buildJobEnding()).toMatchObject({ outcome: 'built' });
    expect(storedProgressOf(buildCase.repositoryDirectory).jobs?.find((job) => job.kind === 'review')).toMatchObject({ role: 'reviewer', attempt: 1, ticketIds: ['001'] });
    expect(ticketText()).toContain('"status": "in-review"');
    expect(ticketText()).not.toContain('Example spec proves it');
    expect(ticketText()).not.toContain('Example probe');

    const recordedWorktree = join(RECORDED_FLOW_PLACEHOLDERS.REPOSITORY, WORKTREES_FOLDER, RECORDED_FLOW_TICKET_BRANCH);
    expect(recordedGit.flowCalls()).toContainEqual(['worktree', 'add', '-b', RECORDED_FLOW_TICKET_BRANCH, recordedWorktree, RECORDED_FLOW_MAIN_LINE]);
    const jobFolder = jobFolderOf(firstBuildJobId());
    for (const [folder, networkDenied] of [['install', false], ['gate-1', true]] as const) {
      const launch = lineLaunchIn(join(jobFolder, folder));
      expect(launch.kind).toBe('line');
      expect(launch.timeBoundMilliseconds).toBe(LINE_TIME_BOUND_MILLISECONDS);
      expect(launch.argv[0]).toBe(SANDBOX_EXEC_PATH);
      expect(readFileSync(join(jobFolder, folder, 'process-sandbox.sb'), 'utf8').includes('(deny network-outbound')).toBe(networkDenied);
    }
    expect(childReadings().livenessOf(jobFolder, 1)).toMatchObject({ verdict: 'ended', end: { reason: 'exited', exitCode: 0 } });
    expect(loggedEntries('gate-ran').map((entry) => entry.fields)).toEqual([expect.objectContaining({ outcome: 'passed', cached: false })]);
    expect(existsSync(join(requireWorkspace(buildCase.repositoryDirectory).trackerDirectory, 'gates'))).toBe(false);
  });

  test('installs each prepare step once as a process of its own, in list order, never as one joined line, and gates with none again', async () => {
    world.scriptLine('echo first-step', { exitCode: 0 });
    world.scriptLine('echo second-step', { exitCode: 0 });
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'prepare', 'install', '--', 'echo first-step']);
    await run(['gate', 'prepare', 'generate', '--', 'echo second-step']);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

    expect(buildJobEnding()).toMatchObject({ outcome: 'built' });
    const jobFolder = jobFolderOf(firstBuildJobId());
    for (const folder of ['install', 'install2']) {
      expect(childReadings().livenessOf(join(jobFolder, folder), 1)).toMatchObject({ verdict: 'ended', end: { reason: 'exited', exitCode: 0 } });
    }
    expect(childReadings().livenessOf(join(jobFolder, 'gate-prepare'), 1)).toMatchObject({ verdict: 'unlaunched' });
    expect(world.linesRun().filter((line) => line.endsWith('-step'))).toEqual(['echo first-step', 'echo second-step']);
  });

  test('runs the gates in order, the first red one stopping the rest, each in its in folder with its own network and writes', async () => {
    await run(['gate', 'add', 'types', '--network', 'registry.example.com', '--writes', '~/.cache/example-types', '--', 'true']);
    await run(['gate', 'add', 'tests', '--', 'echo expected 2, received 3; exit 1']);
    await run(['gate', 'add', 'lint', '--', 'true']);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

    expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'red-resumes-spent' });
    const jobFolder = jobFolderOf(firstBuildJobId());
    expect(readFileSync(join(jobFolder, 'gate.log'), 'utf8')).toBe('tests\nexpected 2, received 3\n');
    expect(readFileSync(join(jobFolder, 'gate-failure.md'), 'utf8')).toContain('expected 2, received 3');
    expect(existsSync(join(jobFolder, 'gate-3'))).toBe(false);
    const typesProfile = readFileSync(join(jobFolder, 'gate-1', 'process-sandbox.sb'), 'utf8');
    expect(typesProfile.includes('(deny network-outbound')).toBe(false);
    expect(typesProfile).toContain('.cache/example-types');
    expect(readFileSync(join(jobFolder, 'gate-2', 'process-sandbox.sb'), 'utf8').includes('(deny network-outbound')).toBe(true);
  });

  test('a report claiming one gate on HEAD and another on an older commit fails Customs naming the stale one, and no gate runs', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'add', 'types', '--', 'true']);
    const staleClaims = [{ name: 'checks', commit: FAKE_HEAD_PLACEHOLDER }, { name: 'types', commit: REPLAYED_OBJECT_IDS[RECORDED_FLOW_PLACEHOLDERS.MAIN_TIP] }];
    const drivePass = await drivePassPlaying(buildingSession('tree changed', builderReport({ gates: staleClaims })));
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

    expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'red-resumes-spent' });
    expect(readFileSync(join(jobFolderOf(firstBuildJobId()), 'gate-failure.md'), 'utf8')).toContain('V15');
    expect(buildCase.buildStates).not.toContain('gating');
    expect(loggedEntries('gate-ran')).toEqual([]);
    expect(existsSync(join(jobFolderOf(firstBuildJobId()), 'gate-1'))).toBe(false);
  });

  test('a red gate resumes the builder\'s own session by its id twice, told of the restart, and the third red parks the ticket for User', async () => {
    await run(['gate', 'add', 'tests', '--', 'echo expected 2, received 3; exit 1']);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

    const jobId = firstBuildJobId();
    const jobFolder = jobFolderOf(jobId);
    // The same job's next child instances are its resumes: the adapter resumes a job's own session id (ClaudeCodeAdapter.spec.ts).
    expect([1, 2, 3, 4].map((instance) => world.launchOf(jobFolder, instance) !== null)).toEqual([true, true, true, false]);
    expect(loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'build')).toHaveLength(1);
    expect(loggedEntries('job-resumed').map((entry) => entry.fields['cause'])).toEqual(['handoff-red', 'handoff-red']);
    expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'red-resumes-spent' });
    expect(ticketText()).toContain('parked:red-resumes-spent');
    expect(readFileSync(join(jobFolder, 'red-handoff.json'), 'utf8')).toContain('"resume": 3');
    const { progressRecordPath } = localStoreLayoutOf(requireWorkspace(buildCase.repositoryDirectory));
    const progress = JSON.parse(readFileSync(progressRecordPath, 'utf8')) as { tasks: { ticket: string | null }[] };
    expect(Object.keys(progress.tasks.find((task) => task.ticket === '001') ?? {})).not.toContain('greenTree');
  });

  test('a resumed session runs on the model and effort its first launch recorded, whatever the pipeline says now', async () => {
    await run(['gate', 'add', 'tests', '--', RED_TESTS_LINE]);
    await setAgentSettings({ builder: { model: 'fable', effort: 'xhigh' } });
    buildCase.afterEachLaunchPlan = (request) => {
      if (request.environment[JOB_ID_VARIABLE] === firstBuildJobId()) setAgentStepPairNow('builder', { model: 'haiku', effort: 'low' });
    };
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

    const jobId = firstBuildJobId();
    const buildLaunches = buildCase.launchRequests.filter((request) => request.environment[JOB_ID_VARIABLE] === jobId);
    expect(buildLaunches.map((request) => [request.resume, request.model, request.effort])).toEqual([
      [false, 'fable', 'xhigh'],
      [true, 'fable', 'xhigh'],
      [true, 'fable', 'xhigh'],
    ]);
    expect(JSON.parse(readFileSync(join(jobFolderOf(jobId), 'launch-settings.json'), 'utf8'))).toEqual({ version: 1, model: 'fable', effort: 'xhigh' });
    const workspace = requireWorkspace(buildCase.repositoryDirectory);
    expect(readFileSync(pipelineVersionFilePathOf(workspace, highestStoredVersionNumberOf(workspace)), 'utf8')).toContain('"haiku"');
  });

  test('a resume whose recorded pair cannot be read launches nothing, and opens system-file-unreadable on the job, naming the file', async () => {
    await run(['gate', 'add', 'tests', '--', RED_TESTS_LINE]);
    buildCase.afterEachLaunchPlan = (request) => {
      if (request.environment[JOB_ID_VARIABLE] === firstBuildJobId()) writeFileSync(join(jobFolderOf(firstBuildJobId()), 'launch-settings.json'), '{"model": ');
    };
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => openIncidentKinds().includes('system-file-unreadable'), 'the unreadable pair\'s incident');

    const jobId = firstBuildJobId();
    expect(buildCase.launchRequests.filter((request) => request.environment[JOB_ID_VARIABLE] === jobId)).toHaveLength(1);
    const incident = (storedProgressOf(buildCase.repositoryDirectory).incidents ?? []).find((opened) => opened.kind === 'system-file-unreadable');
    expect(incident).toMatchObject({ jobId, facts: { file: `jobs/${jobId}/launch-settings.json` } });
    expect(buildCase.hephaestusLog.join('\n')).toContain(`Job ${jobId} did not launch: its launch reads jobs/${jobId}/launch-settings.json, which cannot be read`);
  });

  test('a launch refused on an unreadable file is not tried again while its incident stands, and a fresh agent ends the job replaced', async () => {
    await run(['gate', 'add', 'tests', '--', RED_TESTS_LINE]);
    buildCase.afterEachLaunchPlan = (request) => {
      if (request.environment[JOB_ID_VARIABLE] === firstBuildJobId()) writeFileSync(join(jobFolderOf(firstBuildJobId()), 'launch-settings.json'), '{"model": ');
    };
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => openIncidentKinds().includes('system-file-unreadable'), 'the unreadable pair\'s incident');
    for (let i = 0; i < 2; i += 1) {
      drivePass.wake(true);
      await drivePass.idle();
    }

    const jobId = firstBuildJobId();
    expect(buildCase.hephaestusLog.filter((line) => line.startsWith(`Job ${jobId} did not launch`))).toHaveLength(1);
    const incident = (storedProgressOf(buildCase.repositoryDirectory).incidents ?? []).find((opened) => opened.kind === 'system-file-unreadable');
    await run(['job', 'fresh', jobId, '--incident', incident?.id ?? '']);
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');
    expect(buildJobEnding()).toMatchObject({ outcome: 'replaced' });
  });

  test('a changed pipeline is gated without a restart, and the row records the build phase and the hash of its gates', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'add', 'types', '--', 'true']);
    const listed = JSON.parse((await run(['gate', 'list', '--json'])).outputText()) as { phaseHashes: { build: string } };
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

    expect(buildJobEnding()).toMatchObject({ outcome: 'built' });
    type StoredRow = { ticket: string | null; pipelineHash?: string; greenPhase?: string; greenTree?: string };
    const progress = JSON.parse(readFileSync(localStoreLayoutOf(requireWorkspace(buildCase.repositoryDirectory)).progressRecordPath, 'utf8')) as { tasks: StoredRow[] };
    expect(progress.tasks.find((task) => task.ticket === '001')).toMatchObject({ pipelineHash: listed.phaseHashes.build, greenPhase: 'build' });
    const gatedTree = loggedEntries('gate-ran').at(-1)?.fields['tree'];
    expect(gatedTree).toEqual(expect.any(String));
    expect(progress.tasks.find((task) => task.ticket === '001')?.greenTree).toBe(gatedTree as string);
  });
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'Hatch folder watches', () => {
  test('each launch asks for a watch of the Hatch folder it made, the build job\'s included', async () => {
    await run(['gate', 'none']);
    await fileTheTicketOnce();
    const watchedHatchFolders: string[] = [];
    const drivePass = createScratchDrivePass({
      platformPorts:        { ...buildCase.ports, gateConfinement: seatbeltThatApplies() },
      processStarts:        world.processStarts,
      workspace:            requireWorkspace(buildCase.repositoryDirectory),
      now:                  SPEC_CLOCK,
      talosConnection:      () => world.connectionFor(requireWorkspace(buildCase.repositoryDirectory).trackerDirectory),
      agentAdapter:         launchCapturingAdapterOf(fakeAgentAdapter(buildingSession())),
      monitorFolder:        buildCase.monitorFolder,
      inheritedEnvironment: inheritedEnvironment(),
      mainLine:             RECORDED_FLOW_MAIN_LINE,
      log:                  detailsLoggerOf(buildCase.hephaestusLog),
      watchHatchFolder:     (hatchDirectory) => watchedHatchFolders.push(hatchDirectory),
    });
    await passUntil(drivePass, () => loggedEntries('job-launched').some((entry) => entry.fields['kind'] === 'build'), 'the build launch');

    const { rootDirectory } = requireWorkspace(buildCase.repositoryDirectory);
    const launchedJobIds = loggedEntries('job-launched').map((entry) => String(entry.jobId));
    expect(watchedHatchFolders).toContain(HatchInbox.hatchDirectoryOf(rootDirectory, firstBuildJobId()));
    expect(new Set(watchedHatchFolders)).toEqual(new Set(launchedJobIds.map((jobId) => HatchInbox.hatchDirectoryOf(rootDirectory, jobId))));
    await drivePass.stop();
  });
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a network guard that cannot start', () => {
  const guardOfTheBuilder = (): NetworkDomainGuard | null | undefined => buildCase.launchRequests
    .find((request) => request.environment[JOB_ID_VARIABLE] === firstBuildJobId())?.profile.networkDomainGuard;
  const builderLaunched = (): boolean => guardOfTheBuilder() !== undefined;
  const unstartableCases: readonly [string, (trackerDirectory: string) => readonly string[], string][] = [
    ['a Hephaestus command with no entry script', () => [process.execPath], 'the entry script is not in Hephaestus\'s command'],
    ['an entry script inside the repository', (trackerDirectory) => [process.execPath, join(trackerDirectory, 'example-entry.ts')], 'lies inside the repository'],
  ];
  test.each(unstartableCases)('with %s launches the builder with no guard path and logs one line naming the job, the ticket and why', async (_name, commandOf, reason) => {
    await run(['gate', 'none']);
    await fileTheTicketOnce();
    await run(['ticket', 'network', '001', 'registry.example.com']);
    const { trackerDirectory } = requireWorkspace(buildCase.repositoryDirectory);
    writeFileSync(join(trackerDirectory, 'example-entry.ts'), '');
    const drivePass = createScratchDrivePass({
      platformPorts:        { ...buildCase.ports, gateConfinement: seatbeltThatApplies() },
      processStarts:        world.processStarts,
      workspace:            requireWorkspace(buildCase.repositoryDirectory),
      now:                  SPEC_CLOCK,
      talosConnection:      () => world.connectionFor(requireWorkspace(buildCase.repositoryDirectory).trackerDirectory),
      programCommand:       commandOf(trackerDirectory),
      agentAdapter:         launchCapturingAdapterOf(fakeAgentAdapter(buildingSession())),
      monitorFolder:        buildCase.monitorFolder,
      inheritedEnvironment: inheritedEnvironment(),
      mainLine:             RECORDED_FLOW_MAIN_LINE,
      log:                  detailsLoggerOf(buildCase.hephaestusLog),
    });
    await passUntil(drivePass, builderLaunched, 'the build launch');

    expect(guardOfTheBuilder()).toMatchObject({ allowedDomains: ['registry.example.com'], programPath: null });
    const guardLines = buildCase.hephaestusLog.filter((line) => line.startsWith('The network guard of job '));
    expect(guardLines).toEqual([expect.stringContaining(`${firstBuildJobId()} (#001) cannot start`)]);
    expect(guardLines[0]).toContain(reason);
    await drivePass.stop();
  });

  test('a startable guard logs nothing about the guard and runs the runtime with the entry script first', async () => {
    await run(['gate', 'none']);
    await fileTheTicketOnce();
    await run(['ticket', 'network', '001', 'registry.example.com']);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, builderLaunched, 'the build launch');

    expect(guardOfTheBuilder()?.programPath).toBe(process.execPath);
    expect(guardOfTheBuilder()?.arguments.slice(-3)).toEqual(['bash-domains', '--allow', 'registry.example.com']);
    expect(buildCase.hephaestusLog.filter((line) => line.startsWith('The network guard of job '))).toEqual([]);
    await drivePass.stop();
  });
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'unforced wakes', () => {
  // Steps a pass makes possible by itself change nothing a later observation sees, so only the pass itself can carry them on.
  test('with no install line and the Assistant quiet, unforced wakes carry a readied ticket\'s job from launching to running', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await fileTheTicketOnce();
    await run(['ticket', 'hold', '001']);
    const drivePass = await drivePassPlaying([{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'await-line' }, { kind: 'await-line' }]);
    const assistantIsQuiet = (): boolean => storedProgressOf(buildCase.repositoryDirectory).jobs?.some((job) => job.kind === 'assistant' && job.eventCursor.sequence > 0) === true;
    await passUntil(drivePass, assistantIsQuiet, 'the Assistant session starting');
    await run(['ticket', 'unhold', '001']);
    await waitUntil(async () => {
      drivePass.wake();
      await drivePass.idle();
      return buildCase.buildStates.includes('running');
    }, 'the unforced wakes reaching running');
    expect(buildCase.buildStates.slice(0, 3)).toEqual(['launching', 'preparing', 'running']);
  });
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'operational failures', () => {
  test('an install line that fails opens setup-failed, and the ticket launches nothing while it is open', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await run(['gate', 'prepare', 'install', '--', 'false']);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => openIncidentKinds().includes('setup-failed'), 'the setup-failed incident');
    expect(buildJobEnding()).toMatchObject({ outcome: 'stopped', cause: 'setup-failed' });
    await passUntil(drivePass, () => true, 'one more pass');
    expect(storedProgressOf(buildCase.repositoryDirectory).jobs?.some((job) => job.kind === 'build')).toBe(false);
  });

  const cannotRunEnds = [['exits 127', { exitCode: 127 }], ['exits 126', { exitCode: 126 }]] as const;
  test.each(cannotRunEnds)('a checks process that %s opens gate-cannot-run, never a failed pass', async (_name, cannotRunEnd) => {
    world.scriptLine('example-checks', cannotRunEnd);
    await run(['gate', 'add', 'checks', '--', 'example-checks']);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => openIncidentKinds().includes('gate-cannot-run'), 'the gate-cannot-run incident');
    expect(buildJobEnding()).toMatchObject({ outcome: 'stopped', cause: 'gate-cannot-run' });
  });

  test('an unavailable answer starts no gate child and opens sandbox-unavailable, naming the step and the reason', async () => {
    const marker = join(buildCase.monitorFolder, 'gate-ran.txt');
    await run(['gate', 'add', 'checks', '--', `touch '${marker}'`]);
    const drivePass = await drivePassPlaying(buildingSession(), fakeGateConfinement('unavailable', 'confined'));
    await passUntil(drivePass, () => openIncidentKinds().includes('sandbox-unavailable'), 'the sandbox-unavailable incident');
    expect(buildJobEnding()).toMatchObject({ outcome: 'stopped', cause: 'sandbox-unavailable' });
    expect(world.linesRun()).not.toContain(`touch '${marker}'`);
    expect(world.launchOf(join(jobFolderOf(firstBuildJobId()), 'gate-1'), 1)).toBeNull();
    expect((storedProgressOf(buildCase.repositoryDirectory).incidents ?? [])[0]).toMatchObject({ facts: { step: 'gate-1', reason: FAKE_MISSING_TOOLS_REASON } });
    expect(loggedEntries('gate-ran')).toEqual([]);
  });

  test('the pass that records a refused line asks for the pass that opens its incident, since a sweep alone skips an unchanged fingerprint', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const drivePass = await drivePassPlaying(buildingSession(), fakeGateConfinement('unavailable', 'confined'));
    const refusalFilePresent = () => buildJobEnding() === undefined && existsSync(join(jobFolderOf(firstBuildJobId()), 'sandbox-refusal.json'));
    await passUntil(drivePass, () => refusalFilePresent() || openIncidentKinds().includes('sandbox-unavailable'), 'the refused line');
    expect(openIncidentKinds()).toEqual(['sandbox-unavailable']);
  });

  test('an unavailable answer refuses the install line before any session starts', async () => {
    await run(['gate', 'prepare', 'install', '--', 'true']);
    await run(['gate', 'add', 'checks', '--', 'true']);
    const drivePass = await drivePassPlaying(buildingSession(), fakeGateConfinement('unavailable', 'confined'));
    await passUntil(drivePass, () => openIncidentKinds().includes('sandbox-unavailable'), 'the sandbox-unavailable incident');
    expect((storedProgressOf(buildCase.repositoryDirectory).incidents ?? [])[0]).toMatchObject({ facts: { step: 'install' } });
    expect(world.launchOf(join(jobFolderOf(firstBuildJobId()), 'install'), 1)).toBeNull();
  });

  test('unconfined-by-design runs the line unchanged in the job worktree, and no refusal is logged', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const confinement = fakeGateConfinement('unconfined-by-design');
    const drivePass = await drivePassPlaying(buildingSession(), confinement);
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job\'s end');
    const launch = lineLaunchIn(join(jobFolderOf(firstBuildJobId()), 'gate-1'));
    expect(launch.argv).toEqual([...spawningShellRequestOf(buildCase.ports.shellLine, 'true', join(jobFolderOf(firstBuildJobId()), 'gate-1-line-status')).argv]);
    expect(launch.workingDirectory).toBe(join(requireWorkspace(buildCase.repositoryDirectory).rootDirectory, WORKTREES_FOLDER, 'ticket-001'));
    expect(openIncidentKinds()).toEqual([]);
    expect(buildCase.hephaestusLog.filter((line) => line.includes('did not run'))).toEqual([]);
    expect(buildCase.hephaestusLog.filter((line) => line.includes('unconfined by design')).length).toBeGreaterThan(0);
  });

  test('a planted confined adapter wraps the line a gate runs', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const drivePass = await drivePassPlaying(buildingSession(), fakeGateConfinement('confined'));
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job\'s end');
    expect(lineLaunchIn(join(jobFolderOf(firstBuildJobId()), 'gate-1')).argv.slice(0, FAKE_CONFINER_ARGV.length)).toEqual([...FAKE_CONFINER_ARGV]);
  });

  test('a report saying blocked opens blocked', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const drivePass = await drivePassPlaying(buildingSession('tree changed', builderReport({ outcome: 'blocked', blockedReason: 'The example service is down' })));
    await passUntil(drivePass, () => openIncidentKinds().includes('blocked'), 'the blocked incident');
    expect(buildJobEnding()).toMatchObject({ outcome: 'blocked' });
  });

  test('no checks line opens checks-not-set and launches nothing', async () => {
    const drivePass = await drivePassPlaying(buildingSession());
    const checksNotSetIsOpen = (): boolean => (storedProgressOf(buildCase.repositoryDirectory).decisions ?? []).some((decision) => decision.kind === 'checks-not-set');
    await passUntil(drivePass, checksNotSetIsOpen, 'the checks-not-set decision');
    await passUntil(drivePass, () => true, 'one more pass');
    expect(loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'build')).toEqual([]);
  });
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'failed passes', () => {
  test('an attribution trailer fails the pass with cause attribution and shows the attribution-found notice', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const drivePass = await drivePassPlaying(buildingSession('tree changed with trailer'));
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');
    expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'attribution' });
    expect(drivePass.state().notices).toContainEqual({ kind: 'attribution-found', ticketId: '001' });
  });

  test('a session that Customs ends in the hold that verified it gets its input closed, and its child ends', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const drivePass = await drivePassPlaying(buildingSession('tree changed with trailer'));
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');
    expect(buildCase.buildStates.slice(-2)).toEqual(['in-customs', 'ended']);
    const sessionFolder = jobFolderOf(firstBuildJobId());
    await waitUntil(() => childReadings().livenessOf(sessionFolder, 1).verdict === 'ended', () => `the ended job's child ending:\n${buildCase.hephaestusLog.join('\n')}`);
    const entries = childReadings().eventsAfter(sessionFolder, 1, 0) as readonly { origin: string; line: string }[];
    const clientLines = entries.filter((entry) => entry.origin === 'client');
    expect(clientLines.map((entry) => entry.line)).toContain(JSON.stringify({ act: 'close' }));
  });

  test('a commit changing .claude/ fails the pass on V13, opens branch-touches-agent-config and launches no review while it is open', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const drivePass = await drivePassPlaying([
      { kind: 'print', line: fakeStartedLine('fake-session') },
      commitInTicketWorktree('agent config changed'),
      { kind: 'print', line: builderReport() },
      { kind: 'await-line' },
    ]);
    const agentConfigDecisionIsOpen = (): boolean => (storedProgressOf(buildCase.repositoryDirectory).decisions ?? [])
      .some((decision) => decision.kind === 'branch-touches-agent-config' && decision.ticketIds.includes('001'));
    // The worktree observation can open the decision a pass before the session's report ends the job.
    await passUntil(drivePass, () => agentConfigDecisionIsOpen() && buildJobEnding() !== undefined, 'the branch-touches-agent-config decision and the ending');
    expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'branch-touches-agent-config' });
    await passUntil(drivePass, () => true, 'one more pass');
    expect(loggedEntries('job-launched').filter((entry) => entry.fields['kind'] !== 'build' && entry.fields['kind'] !== 'assistant')).toEqual([]);
    expect(agentConfigDecisionIsOpen()).toBe(true);
  });

  test('a session ending without a report ends failed with cause no-report', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const drivePass = await drivePassPlaying([{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'exit', code: 0 }]);
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');
    expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'no-report' });
  });

  test('at the call budget the wind-down message is sent, and past the grace calls the job stops and out-of-calls opens', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    const turnLine = (index: number): FakeAgentStep => ({ kind: 'print', line: fakeAssistantTurnLine(`message-${index}`) });
    const turns = (from: number, count: number): FakeAgentStep[] => Array.from({ length: count }, (_unused, i) => turnLine(from + i));
    const budget = DEFAULT_BOUND_TURNS_OF_STEP.builder;
    const drivePass = await drivePassPlaying([
      { kind: 'print', line: fakeStartedLine('fake-session') },
      { kind: 'await-line' },
      ...turns(0, budget),
      { kind: 'await-line' },
      ...turns(budget, WIND_DOWN_GRACE_CALLS),
      { kind: 'await-line' },
    ]);
    await passUntil(drivePass, () => openIncidentKinds().includes('out-of-calls'), 'the out-of-calls incident');
    const events = readFileSync(childFilesIn(jobFolderOf(firstBuildJobId()), 1).eventLogPath, 'utf8');
    expect(events).toContain('Example wind-down message');
    await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the stopped job ending');
    expect(buildJobEnding()).toMatchObject({ outcome: 'stopped', cause: 'out-of-calls' });
  });
});
