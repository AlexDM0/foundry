/**
 * Stage 6's end to end, behind the Talos boundary: a board's copy of the builder's instructions on the main line is the builder's role
 * brief; a red build gate returns the work to the builder at most Build gates' count, then the ticket waits for User; and Build gates set
 * to halt wait for User at their first red, returning no work. Every change is a command User runs; only the lines' ends, git and the
 * sessions are fakes.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join }                          from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { GateFailureAction }                            from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit }                                    from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { storedPipelineRecordsOf }                           from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                  from '../../src/services/tracker/Workspace.ts';
import { fakeStartedLine }                                   from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_BUILDER_COPY }                        from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { createBuildJobDrive, RED_TESTS_LINE }               from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedProgressOf }                                  from '../testing/StoredProgress.ts';
import { storedTicketStateTextIn }                           from '../testing/StoredTicketState.ts';

const recordedGit = useRecordedGit();
const world = useRecordedTalosStages(nativePlatformPorts());
const drive = createBuildJobDrive({
  recordedGit, world, assistant: 'off', wording: 'forge'
});
const {
  buildCase, run, loggedEntries, firstBuildJobId, buildJobEnding, jobFolderOf
} = drive;

beforeEach(async () => {
  await drive.reset();
  await run(['unpause']);
});

afterEach(() => {
  drive.removeCaseFolders();
});

function ticketText(): string {
  return storedTicketStateTextIn(buildCase.repositoryDirectory, '001');
}

/** Build gates saved with their placed gates kept and `whenAGateFails` as given, through the draft and "Update pipeline". */
async function setBuildGatesFailing(whenAGateFails: GateFailureAction): Promise<void> {
  const { versionsReading } = storedPipelineRecordsOf(requireWorkspace(buildCase.repositoryDirectory));
  const buildGates = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1)?.definition.buildPhase.buildGates : undefined;
  if (buildGates === undefined) throw new Error('No version is applied to edit.');
  const edit: DraftEdit = {
    kind: 'save-gate-step', stepKey: 'build-gates', name: buildGates.name, placedGateIds: [...buildGates.placedGateIds], whenAGateFails
  };
  await drive.updatePipelineWith([edit]);
}

/** The red build job's child instances that were launched: its first and each resume after a red. */
function buildLaunchesOf(instances: readonly number[]): boolean[] {
  const jobFolder = jobFolderOf(firstBuildJobId());
  return instances.map((instance) => world.launchOf(jobFolder, instance) !== null);
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'instructions and gates end to end', () => {
  test('a board\'s copy of the builder\'s instructions on the main line is the builder\'s role brief, and its first message holds none', async () => {
    recordedGit.enterFlowStage('builder copy committed', buildCase.repositoryDirectory);
    const copyPath = join(buildCase.repositoryDirectory, RECORDED_FLOW_BUILDER_COPY.path);
    mkdirSync(dirname(copyPath), { recursive: true });
    writeFileSync(copyPath, RECORDED_FLOW_BUILDER_COPY.text);
    await run(['gate', 'add', 'checks', '--', 'true']);
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying([{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'await-line' }]);
    await drive.passUntil(drivePass, () => buildCase.launchRequests.length > 0, 'the builder\'s launch');

    const [builderLaunch] = buildCase.launchRequests;
    expect(builderLaunch?.roleBrief).toBe(RECORDED_FLOW_BUILDER_COPY.text);
    expect(builderLaunch?.firstMessage).not.toContain('Build in small, tested steps.');
    expect(recordedGit.flowCalls()).toContainEqual(['show', `<main tip>:${RECORDED_FLOW_BUILDER_COPY.path}`]);
  });

  test('a red build gate returns the work to the builder at most Build gates\' count, then the ticket waits for User', async () => {
    await run(['gate', 'add', 'tests', '--', RED_TESTS_LINE]);
    await setBuildGatesFailing({ kind: 'returns-the-work', atMostTimes: 1 });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

    expect(buildLaunchesOf([1, 2, 3])).toEqual([true, true, false]);
    expect(loggedEntries('job-resumed').map((entry) => entry.fields['cause'])).toEqual(['handoff-red']);
    expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'red-resumes-spent' });
    expect(ticketText()).toContain('parked:red-resumes-spent');
    expect(JSON.parse(readFileSync(join(jobFolderOf(firstBuildJobId()), 'red-handoff.json'), 'utf8'))).toMatchObject({ resume: 2, resumesAllowed: 1 });
  });

  test('Build gates set to halt for User make the ticket wait at the first red with the gate\'s output, returning no work', async () => {
    await run(['gate', 'add', 'tests', '--', RED_TESTS_LINE]);
    await setBuildGatesFailing({ kind: 'halts-for-you' });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

    expect(buildLaunchesOf([1, 2])).toEqual([true, false]);
    expect(loggedEntries('job-resumed')).toEqual([]);
    expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'gate-halts-for-you' });
    expect(ticketText()).toContain('parked:gate-halts-for-you');
    expect((storedProgressOf(buildCase.repositoryDirectory).decisions ?? []).map((decision) => decision.kind)).toEqual(['parked']);
    expect(readFileSync(join(jobFolderOf(firstBuildJobId()), 'gate.log'), 'utf8')).toBe('tests\nexpected 2, received 3\n');
  });
});
