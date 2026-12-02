/**
 * The pipeline record end to end on the real system: the board's Talos from its binary, the fake agent and real gate processes, git
 * playing recorded flow stages in every process. A draft updated to the next version switches the review on, a ticket filed under it is
 * built and goes on to the reviewer that version names, and a rollback applies the earlier content as one more version. The delivery itself is
 * `HephaestusDrivePass.pipelineRecord.spec.ts`'s, behind recorded Talos stages.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join }                      from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { PipelineDefinition }                                                from '../../src/domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                                                 from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { AgentAdapter }                                                      from '../../src/lib/agent-launch/AgentAdapter.ts';
import type { AgentLaunchRequest }                                                from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import type { DrivePass }                                                         from '../../src/services/hephaestus/DrivePass.ts';
import { highestStoredVersionNumberOf, readPipelineVersions }                     from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                                                       from '../../src/services/tracker/Workspace.ts';
import { JOB_ID_VARIABLE }                                                        from '../../src/shared/Environment.ts';
import { createScratchDrivePass, type ScratchBoardTalos, startScratchBoardTalos } from '../../src/testing/DrivePassHarness.ts';
import {
  type FakeAgentStep,
  FAKE_HEAD_PLACEHOLDER,
  fakeAgentAdapter,
  fakeResultLine,
  fakeStartedLine
} from '../../src/testing/FakeAgentAdapter.ts';
import { inheritedEnvironment }                                                              from '../../src/testing/InheritedEnvironment.ts';
import { detailsLoggerOf }                                                                   from '../../src/testing/LoggedDetails.ts';
import { nativePlatformPorts }                                                               from '../../src/testing/NativePlatformPorts.ts';
import { stopProcessesReachingInto }                                                         from '../../src/testing/ProcessesInFolder.ts';
import { useRecordedGit }                                                                    from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_SESSION_COMMIT, RECORDED_FLOW_SESSION_FILE } from '../../src/testing/RecordedGitFlow.ts';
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
import { fileReadyTicket }                                from '../testing/ReadyTicketFiling.ts';
import { storedLogTextOf }                                from '../testing/StoredLogText.ts';
import { HephaestusWording }                              from './HephaestusWording.ts';

const recordedGit = useRecordedGit();
const nativePorts = nativePlatformPorts();

const SPEC_CLOCK = (): Date => new Date('2026-09-18T20:11:03Z');
const CLAIMED_GATE_NAMES = ['checks'];
const REVIEW_PHASE_EDITS = [
  { kind: 'set-review-phase', enabled: true },
  {
    kind: 'save-agent-step', stepKey: 'reviewer', name: 'Security pass', model: 'sonnet', effort: 'high'
  },
];

let ports = nativePorts;
let recordedFlow: SharedRecordedGitFlow | null = null;
let repositoryDirectory = '';
let monitorFolder = '';
let hephaestusLog: string[] = [];
let launchRequests: AgentLaunchRequest[] = [];
let boardTalos: ScratchBoardTalos | null = null;

function requireRecordedFlow(): SharedRecordedGitFlow {
  if (recordedFlow === null) throw new Error('the case shares no recorded git flow');
  return recordedFlow;
}

async function run(commandLineArguments: readonly string[]) {
  const context  = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: SPEC_CLOCK, platformPorts: ports });
  const exitCode = await runCommandLine(commandLineArguments, context);
  expect(exitCode, `\`${commandLineArguments.join(' ')}\` failed: ${context.errorText()}`).toBe(0);
  return context;
}

const shellQuoted = (argument: string): string => `'${argument}'`;

/** The session file written and committed by the recorded git's session commit, in the ticket worktree only. */
const COMMIT_IN_TICKET_WORKTREE = [
  `case "$PWD" in */ticket-*) printf '${RECORDED_FLOW_SESSION_FILE.text.replace('\n', '\\n')}' > ${RECORDED_FLOW_SESSION_FILE.path}`,
  ...RECORDED_FLOW_SESSION_COMMIT.map((call) => `git ${call.gitArguments.map(shellQuoted).join(' ')}`),
].join(' && ').concat(';; esac');

function buildingSession(): FakeAgentStep[] {
  const report = fakeResultLine({
    role:              'builder',
    outcome:           'built',
    headCommit:        FAKE_HEAD_PLACEHOLDER,
    acceptance:        [{ item: 'A1', state: 'met', evidence: 'Example spec proves it' }, { item: 'A2', state: 'met', evidence: 'Example probe' }],
    alsoFixed:         [],
    gates:             CLAIMED_GATE_NAMES.map((name) => ({ name, commit: FAKE_HEAD_PLACEHOLDER })),
    handoff:           'Example handoff by Alex Example: the example holds.',
    blockedReason:     null,
    cannotBuildReason: null,
  });
  return [{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'shell', command: COMMIT_IN_TICKET_WORKTREE }, { kind: 'print', line: report }, { kind: 'await-line' }];
}

/** A reviewer only waits, so it never commits on the commit the builder made. */
function launchCapturingAdapterOf(adapter: AgentAdapter): AgentAdapter {
  return {
    ...adapter,
    planOf: (request) => {
      launchRequests.push(request);
      const isReviewer = (request.reportSchema as { title?: string } | null)?.title === 'reviewer report';
      return isReviewer ? fakeAgentAdapter([{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'await-line' }]).planOf(request) : adapter.planOf(request);
    },
  };
}

async function drivePassPlaying(steps: readonly FakeAgentStep[]): Promise<DrivePass> {
  const workspace = requireWorkspace(repositoryDirectory);
  boardTalos ??= await startScratchBoardTalos({
    workspace, platformPorts: ports, monitorFolder, log: detailsLoggerOf(hephaestusLog)
  });
  return createScratchDrivePass({
    platformPorts:        ports,
    workspace,
    now:                  SPEC_CLOCK,
    talosConnection:      boardTalos.connection,
    agentAdapter:         launchCapturingAdapterOf(fakeAgentAdapter(steps)),
    monitorFolder,
    inheritedEnvironment: withRecordedGitFirstOnPath(inheritedEnvironment(), requireRecordedFlow()),
    mainLine:             RECORDED_FLOW_MAIN_LINE,
    decisionWordingOf:    (draft) => HephaestusWording.decisionWordingOf(draft, fakeAgentAdapter()),
    redHandoffMessageOf:  HephaestusWording.redHandoffMessageOf,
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

function launchedKindOf(request: AgentLaunchRequest): unknown {
  return storedLogTextOf(repositoryDirectory).split('\n').filter((line) => line !== '')
    .map((line) => JSON.parse(line) as { kind: string; jobId?: string; fields: Record<string, unknown> })
    .find((entry) => entry.kind === 'job-launched' && entry.jobId === request.environment[JOB_ID_VARIABLE])?.fields['kind'];
}

function definitionOfVersion(versionNumber: number): PipelineDefinition {
  const reading = readPipelineVersions(requireWorkspace(repositoryDirectory));
  const version = reading.verdict === 'readable' ? reading.versions.find((candidate) => candidate.versionNumber === versionNumber) : undefined;
  if (version === undefined) throw new Error(`No readable version ${versionNumber} is stored.`);
  return version.definition;
}

function ticketFileText(): string {
  const ticketsFolder = join(requireWorkspace(repositoryDirectory).trackerDirectory, 'tickets');
  const [fileName = ''] = readdirSync(ticketsFolder).filter((name) => name.startsWith('001-'));
  return readFileSync(join(ticketsFolder, fileName), 'utf8');
}

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('build-job', ['--project', 'Example Agency'], SPEC_CLOCK, recordedGit);
  recordedGit.enterFlowStage('tracker ready', repositoryDirectory);
  recordedFlow = shareRecordedGitFlow(recordedGit);
  ports = portsResolvingTheRecordedGit(nativePorts, recordedFlow);
  monitorFolder = createScratchDirectory('h');
  hephaestusLog = [];
  launchRequests = [];
  await run(['unpause']);
});

afterEach(async () => {
  boardTalos = null;
  await stopProcessesReachingInto(repositoryDirectory);
  removeScratchDirectory(monitorFolder);
  removeScratchDirectory(repositoryDirectory);
  const flowOfTheCase = requireRecordedFlow();
  recordedFlow = null;
  flowOfTheCase.requireEveryCallAnswered();
});

test('a draft updated to the next version reviews a ticket filed under it on the real Talos, and a rollback applies the earlier content again', async () => {
  await run(['gate', 'add', 'checks', '--', 'true']);
  await run(['gate', 'prepare', 'install', '--', 'true']);
  const earlier = highestStoredVersionNumberOf(requireWorkspace(repositoryDirectory));
  await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify(REVIEW_PHASE_EDITS)]);
  await run(['pipeline', 'update']);
  const updated = earlier + 1;
  expect(definitionOfVersion(updated).reviewPhase.enabled).toBe(true);
  await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
  expect(ticketFileText()).toMatch(new RegExp(`^pipelineVersion: ${updated}$`, 'm'));

  const drivePass = await drivePassPlaying(buildingSession());
  await passUntil(drivePass, () => launchRequests.some((request) => launchedKindOf(request) === 'review'), 'the reviewer launch');
  const reviewLaunch = launchRequests.find((request) => launchedKindOf(request) === 'review');
  expect([reviewLaunch?.model, reviewLaunch?.effort]).toEqual(['sonnet', 'high']);

  await run(['pipeline', 'rollback', String(earlier)]);
  expect(PipelineDefinitionUtil.definitionsAreEqual(definitionOfVersion(updated + 1), definitionOfVersion(earlier))).toBe(true);
  expect(ticketFileText()).toMatch(new RegExp(`^pipelineVersion: ${updated}$`, 'm'));
}, 120_000);
