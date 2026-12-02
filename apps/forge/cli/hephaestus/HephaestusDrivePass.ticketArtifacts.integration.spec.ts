/**
 * A ticket's artifacts end to end on the real Talos, git playing recorded flow stages, run to delivery: the builder's own session writes its
 * files into its job folder and runs `artifact hand-over` twice, first with `risks.md` missing, then without `notes-a.md`, which is
 * withdrawn; the run ends with every expected file there and the ticket delivered with them. The drive pass spec of the same name plays the
 * same scenario behind recorded Talos stages.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join }                     from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { DrivePass }                                                         from '../../src/services/hephaestus/DrivePass.ts';
import { requireWorkspace }                                                       from '../../src/services/tracker/Workspace.ts';
import { HATCH_DIRECTORY_VARIABLE, HATCH_REPLY_INTERVAL_VARIABLE }                from '../../src/shared/Environment.ts';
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
import { READY_TICKET_BODY_ARGUMENTS }                    from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                            from '../testing/StoredTicketState.ts';
import {
  artifactFolderOfJob,
  builderDeliversEdits,
  expectTheDeliveredArtifacts,
  HANDED_OVER_TEXTS,
  SCENARIO_TICKET_ID,
  TICKET_DOCUMENT_TEXT
} from '../testing/TicketArtifactsScenario.ts';
import { HephaestusWording } from './HephaestusWording.ts';

const recordedGit = useRecordedGit();
const nativePorts = nativePlatformPorts();

const SPEC_CLOCK = (): Date => new Date('2026-09-18T20:11:03Z');
const CLAIMED_GATE_NAMES = ['checks'];
const AGENT_PROGRESS_SCRIPT = join(import.meta.dir, '..', '..', 'agent-progress.ts');
/** Long enough a wait for each reply that the session's verb outlasts the spec's passes. */
const REPLY_INTERVAL_MILLISECONDS = 500;

let ports = nativePorts;
let recordedFlow: SharedRecordedGitFlow | null = null;
let repositoryDirectory = '';
let monitorFolder = '';
let hephaestusLog: string[] = [];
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

function printedIntoTheFolder(fileName: string, text: string): string {
  return `printf '${text.replaceAll('\n', '\\n')}' > "$${HATCH_DIRECTORY_VARIABLE}/artifacts/${fileName}"`;
}

/** The session's own run of the verb under its job, its answer kept beside the folder for the spec to read. */
function handOverAnsweredInto(answerFileName: string): string {
  return `${HATCH_REPLY_INTERVAL_VARIABLE}=${REPLY_INTERVAL_MILLISECONDS} ${shellQuoted(process.execPath)} ${shellQuoted(AGENT_PROGRESS_SCRIPT)} artifact hand-over`
    + ` > "$${HATCH_DIRECTORY_VARIABLE}/${answerFileName}" 2>&1`;
}

function builderHandingOverTwice(): FakeAgentStep[] {
  const report = fakeResultLine({
    role:              'builder',
    outcome:           'built',
    headCommit:        FAKE_HEAD_PLACEHOLDER,
    acceptance:        [{ item: 'A1', state: 'met', evidence: 'Example spec proves it' }],
    alsoFixed:         [],
    gates:             CLAIMED_GATE_NAMES.map((name) => ({ name, commit: FAKE_HEAD_PLACEHOLDER })),
    blockedReason:     null,
    cannotBuildReason: null,
  });
  const firstHandOver = [
    printedIntoTheFolder('summary.md', HANDED_OVER_TEXTS.summary),
    printedIntoTheFolder('notes-a.md', HANDED_OVER_TEXTS.notes),
    printedIntoTheFolder('scratch.txt', HANDED_OVER_TEXTS.scratch),
    handOverAnsweredInto('first-answer.txt'),
  ].join(' && ');
  const secondHandOver = [
    `rm "$${HATCH_DIRECTORY_VARIABLE}/artifacts/notes-a.md"`,
    printedIntoTheFolder('risks.md', HANDED_OVER_TEXTS.risks),
    handOverAnsweredInto('second-answer.txt'),
  ].join(' && ');
  return [
    { kind: 'print', line: fakeStartedLine('fake-session') },
    { kind: 'shell', command: COMMIT_IN_TICKET_WORKTREE },
    { kind: 'shell', command: firstHandOver },
    { kind: 'shell', command: secondHandOver },
    { kind: 'print', line: report },
    { kind: 'await-line' },
  ];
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
    agentAdapter:         fakeAgentAdapter(steps),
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

function answerOf(answerFileName: string): string {
  const answerPath = join(artifactFolderOfJob(repositoryDirectory, 'J1'), '..', answerFileName);
  return existsSync(answerPath) ? readFileSync(answerPath, 'utf8') : '';
}

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('build-job', ['--project', 'Example Agency'], SPEC_CLOCK, recordedGit);
  recordedGit.enterFlowStage('tracker ready', repositoryDirectory);
  recordedFlow = shareRecordedGitFlow(recordedGit);
  ports = portsResolvingTheRecordedGit(nativePorts, recordedFlow);
  monitorFolder = createScratchDirectory('h');
  hephaestusLog = [];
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

test('a builder hands its files over twice on the real Talos, one is withdrawn, and the ticket is delivered with its files', async () => {
  await run(['gate', 'add', 'checks', '--', 'true']);
  await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify(builderDeliversEdits(repositoryDirectory))]);
  await run(['pipeline', 'update']);
  await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles', ...READY_TICKET_BODY_ARGUMENTS]);
  await run(['artifact', 'edit', SCENARIO_TICKET_ID, 'ticket.md', '--text', TICKET_DOCUMENT_TEXT]);
  await run(['ticket', 'ready', SCENARIO_TICKET_ID]);

  const drivePass = await drivePassPlaying(builderHandingOverTwice());
  await passUntil(drivePass, () => storedTicketStateIn(repositoryDirectory, SCENARIO_TICKET_ID)['status'] === 'delivered', 'the ticket delivered');

  expect(answerOf('first-answer.txt')).toContain('Missing: risks.md.');
  expect(answerOf('first-answer.txt')).toContain('Ignored, the step delivers no such file: scratch.txt.');
  expect(answerOf('second-answer.txt')).toContain('Withdrawn, no longer in the folder: notes-a.md');
  await expectTheDeliveredArtifacts(repositoryDirectory, SPEC_CLOCK);
}, 180_000);
