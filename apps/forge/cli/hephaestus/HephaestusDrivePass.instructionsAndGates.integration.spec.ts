/**
 * Stage 6's end to end on the real Talos, git playing recorded flow stages: a board's copy of the builder's instructions on the main line
 * is the builder's role brief; a real red build gate returns the work to the builder at most Build gates' count; and Build gates set to
 * halt wait for User at their first red. The drive pass spec of the same name plays the same cases behind recorded Talos stages.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { GateFailureAction }                                                 from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { AgentLaunchRequest }                                                from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import type { DrivePass }                                                         from '../../src/services/hephaestus/DrivePass.ts';
import { jobFolderIn }                                                            from '../../src/services/hephaestus/HephaestusFiles.ts';
import { storedPipelineRecordsOf }                                                from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                                       from '../../src/services/tracker/Workspace.ts';
import { createScratchDrivePass, type ScratchBoardTalos, startScratchBoardTalos } from '../../src/testing/DrivePassHarness.ts';
import {
  type FakeAgentStep,
  FAKE_HEAD_PLACEHOLDER,
  fakeAgentAdapter,
  fakeResultLine,
  fakeStartedLine
} from '../../src/testing/FakeAgentAdapter.ts';
import { inheritedEnvironment }      from '../../src/testing/InheritedEnvironment.ts';
import { detailsLoggerOf }           from '../../src/testing/LoggedDetails.ts';
import { nativePlatformPorts }       from '../../src/testing/NativePlatformPorts.ts';
import { stopProcessesReachingInto } from '../../src/testing/ProcessesInFolder.ts';
import { useRecordedGit }            from '../../src/testing/RecordedGit.ts';
import {
  RECORDED_FLOW_BUILDER_COPY,
  RECORDED_FLOW_MAIN_LINE,
  RECORDED_FLOW_SESSION_COMMIT,
  RECORDED_FLOW_SESSION_FILE
} from '../../src/testing/RecordedGitFlow.ts';
import {
  portsResolvingTheRecordedGit,
  type SharedRecordedGitFlow,
  shareRecordedGitFlow,
  withRecordedGitFirstOnPath
} from '../../src/testing/RecordedGitProgram.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../src/testing/ScratchWorkspace.ts';
import { waitUntil }                                      from '../../src/testing/WaitUntil.ts';
import { runCommandLine }                                 from '../Main.ts';
import { createCapturedCommandContext }                   from '../testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }         from '../testing/InitializedScratchRepository.ts';
import { READY_TICKET_BODY_ARGUMENTS }                    from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                            from '../testing/StoredTicketState.ts';
import { HephaestusWording }                              from './HephaestusWording.ts';

const recordedGit = useRecordedGit();
const nativePorts = nativePlatformPorts();

const SPEC_CLOCK = (): Date => new Date('2026-09-18T20:11:03Z');
const TICKET_ID = '001';
const RED_GATE_NAME = 'tests';
const RED_GATE_LINE = 'echo expected 2, received 3; exit 1';
const END_TO_END_BOUND_MILLISECONDS = 180_000;

let ports = nativePorts;
let recordedFlow: SharedRecordedGitFlow | null = null;
let repositoryDirectory = '';
let monitorFolder = '';
let hephaestusLog: string[] = [];
let boardTalos: ScratchBoardTalos | null = null;
let launchRequests: AgentLaunchRequest[] = [];

function requireRecordedFlow(): SharedRecordedGitFlow {
  if (recordedFlow === null) throw new Error('the case shares no recorded git flow');
  return recordedFlow;
}

async function run(commandLineArguments: readonly string[]): Promise<void> {
  const context  = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: SPEC_CLOCK, platformPorts: ports });
  const exitCode = await runCommandLine(commandLineArguments, context);
  expect(exitCode, `\`${commandLineArguments.join(' ')}\` failed: ${context.errorText()}`).toBe(0);
}

const shellQuoted = (argument: string): string => `'${argument}'`;

/** The session file written and committed once, in the ticket worktree only: a resumed session finds it and commits nothing more. */
const SESSION_FILE_WRITE = `printf '${RECORDED_FLOW_SESSION_FILE.text.replace('\n', '\\n')}' > ${RECORDED_FLOW_SESSION_FILE.path}`;
const COMMIT_ONCE_IN_TICKET_WORKTREE = [
  `case "$PWD" in */ticket-*) test -e ${RECORDED_FLOW_SESSION_FILE.path} || { ${SESSION_FILE_WRITE}`,
  ...RECORDED_FLOW_SESSION_COMMIT.map((call) => `git ${call.gitArguments.map(shellQuoted).join(' ')}`),
].join(' && ').concat('; };; esac');

function buildingSession(): FakeAgentStep[] {
  const report = fakeResultLine({
    role:              'builder',
    outcome:           'built',
    headCommit:        FAKE_HEAD_PLACEHOLDER,
    acceptance:        [{ item: 'A1', state: 'met', evidence: 'Example spec proves it' }],
    alsoFixed:         [],
    gates:             [{ name: RED_GATE_NAME, commit: FAKE_HEAD_PLACEHOLDER }],
    blockedReason:     null,
    cannotBuildReason: null,
  });
  return [
    { kind: 'print', line: fakeStartedLine('fake-session') },
    { kind: 'shell', command: COMMIT_ONCE_IN_TICKET_WORKTREE },
    { kind: 'print', line: report },
    { kind: 'await-line' },
  ];
}

async function drivePassPlaying(steps: readonly FakeAgentStep[]): Promise<DrivePass> {
  const workspace = requireWorkspace(repositoryDirectory);
  boardTalos ??= await startScratchBoardTalos({
    workspace, platformPorts: ports, monitorFolder, log: detailsLoggerOf(hephaestusLog)
  });
  const adapter = fakeAgentAdapter(steps);
  return createScratchDrivePass({
    platformPorts:   ports,
    workspace,
    now:             SPEC_CLOCK,
    talosConnection: boardTalos.connection,
    agentAdapter:    {
      ...adapter,
      planOf: (request) => {
        launchRequests.push(request);
        return adapter.planOf(request);
      },
    },
    monitorFolder,
    inheritedEnvironment: withRecordedGitFirstOnPath(inheritedEnvironment(), requireRecordedFlow()),
    mainLine:             RECORDED_FLOW_MAIN_LINE,
    decisionWordingOf:    (draft) => HephaestusWording.decisionWordingOf(draft, fakeAgentAdapter()),
    redHandoffMessageOf:  HephaestusWording.redHandoffMessageOf,
    launchTextOf:         (job, facts) => HephaestusWording.launchTextOf(job, facts, adapter.promptFills),
    log:                  detailsLoggerOf(hephaestusLog),
  });
}

async function passUntil(drivePass: DrivePass, holds: () => boolean, what: string): Promise<void> {
  await waitUntil(async () => {
    drivePass.wake(true);
    await drivePass.idle();
    return holds();
  }, () => `${what}:\n${hephaestusLog.join('\n')}`);
}

interface LoggedRecord {
  kind:   string;
  jobId?: string;
  fields: Record<string, unknown>;
}

function loggedRecords(kind: string): LoggedRecord[] {
  return readFileSync(join(repositoryDirectory, '.forge', 'log.jsonl'), 'utf8').split('\n').filter((line) => line !== '')
    .map((line) => JSON.parse(line) as LoggedRecord).filter((record) => record.kind === kind);
}

function buildJobId(): string {
  return loggedRecords('job-launched').find((record) => record.fields['kind'] === 'build')?.jobId ?? '';
}

function buildJobEnding(): Record<string, unknown> | undefined {
  return loggedRecords('job-ended').find((record) => record.jobId === buildJobId())?.fields;
}

async function setBuildGatesFailing(whenAGateFails: GateFailureAction): Promise<void> {
  const { versionsReading } = storedPipelineRecordsOf(requireWorkspace(repositoryDirectory));
  const buildGates = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1)?.definition.buildPhase.buildGates : undefined;
  if (buildGates === undefined) throw new Error('No version is applied to edit.');
  const edits = [{
    kind: 'save-gate-step', stepKey: 'build-gates', name: buildGates.name, placedGateIds: buildGates.placedGateIds, whenAGateFails
  }];
  await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify(edits)]);
  await run(['pipeline', 'update']);
}

async function fileReadyTicket(): Promise<void> {
  await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles', ...READY_TICKET_BODY_ARGUMENTS]);
  await run(['ticket', 'ready', TICKET_ID]);
}

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('build-job', ['--project', 'Example Agency'], SPEC_CLOCK, recordedGit);
  monitorFolder = createScratchDirectory('h');
  hephaestusLog = [];
  launchRequests = [];
});

/** The recorded git shared with the case's processes from `stage` on, its ports resolving that git. */
async function startTheFlowAt(stage: 'tracker ready' | 'builder copy committed'): Promise<void> {
  recordedGit.enterFlowStage(stage, repositoryDirectory);
  recordedFlow = shareRecordedGitFlow(recordedGit);
  ports = portsResolvingTheRecordedGit(nativePorts, recordedFlow);
  await run(['unpause']);
}

afterEach(async () => {
  boardTalos = null;
  await stopProcessesReachingInto(repositoryDirectory);
  removeScratchDirectory(monitorFolder);
  removeScratchDirectory(repositoryDirectory);
  const flowOfTheCase = requireRecordedFlow();
  recordedFlow = null;
  flowOfTheCase.requireEveryCallAnswered();
});

test('a board\'s copy of the builder\'s instructions on the main line is the builder\'s role brief', async () => {
  await startTheFlowAt('builder copy committed');
  const copyPath = join(repositoryDirectory, RECORDED_FLOW_BUILDER_COPY.path);
  mkdirSync(dirname(copyPath), { recursive: true });
  writeFileSync(copyPath, RECORDED_FLOW_BUILDER_COPY.text);
  await run(['gate', 'add', 'checks', '--', 'true']);
  await fileReadyTicket();

  const drivePass = await drivePassPlaying([{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'await-line' }]);
  await passUntil(drivePass, () => launchRequests.length > 0, 'the builder\'s launch');

  expect(launchRequests[0]?.roleBrief).toBe(RECORDED_FLOW_BUILDER_COPY.text);
}, END_TO_END_BOUND_MILLISECONDS);

test('a real red build gate returns the work to the builder at most Build gates\' count, then the ticket waits for User', async () => {
  await startTheFlowAt('tracker ready');
  await run(['gate', 'add', RED_GATE_NAME, '--', RED_GATE_LINE]);
  await setBuildGatesFailing({ kind: 'returns-the-work', atMostTimes: 1 });
  await fileReadyTicket();

  const drivePass = await drivePassPlaying(buildingSession());
  await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

  expect(loggedRecords('job-resumed').map((record) => record.fields['cause'])).toEqual(['handoff-red']);
  expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'red-resumes-spent' });
  expect(storedTicketStateIn(repositoryDirectory, TICKET_ID)['hold']).toBe('parked:red-resumes-spent');
}, END_TO_END_BOUND_MILLISECONDS);

test('Build gates set to halt for User make the ticket wait at the first real red, with the gate\'s output, returning no work', async () => {
  await startTheFlowAt('tracker ready');
  await run(['gate', 'add', RED_GATE_NAME, '--', RED_GATE_LINE]);
  await setBuildGatesFailing({ kind: 'halts-for-you' });
  await fileReadyTicket();

  const drivePass = await drivePassPlaying(buildingSession());
  await passUntil(drivePass, () => buildJobEnding() !== undefined, 'the build job ending');

  expect(loggedRecords('job-resumed')).toEqual([]);
  expect(buildJobEnding()).toMatchObject({ outcome: 'failed', cause: 'gate-halts-for-you' });
  expect(storedTicketStateIn(repositoryDirectory, TICKET_ID)['hold']).toBe('parked:gate-halts-for-you');
  const gateLog = join(jobFolderIn(join(repositoryDirectory, '.forge'), buildJobId()), 'gate.log');
  expect(existsSync(gateLog) ? readFileSync(gateLog, 'utf8') : '').toContain('expected 2, received 3');
}, END_TO_END_BOUND_MILLISECONDS);
