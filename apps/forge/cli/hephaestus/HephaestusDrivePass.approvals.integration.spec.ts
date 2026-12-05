/**
 * The stage's end to end on the real Talos, git playing recorded flow stages: after its build a script hook writes two files, and a hook
 * done by User halts the ticket until both are signed off at their current version; the one changed after its sign-off is asked again. The
 * drive pass spec of the same name plays the hook behind recorded Talos stages.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { HookFields }                                                        from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }                                                 from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { DrivePass }                                                         from '../../src/services/hephaestus/DrivePass.ts';
import { requireWorkspace }                                                       from '../../src/services/tracker/Workspace.ts';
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
import { HephaestusWording }                              from './HephaestusWording.ts';

const recordedGit = useRecordedGit();
const nativePorts = nativePlatformPorts();

const SPEC_CLOCK = (): Date => new Date('2026-09-18T20:11:03Z');
const CLAIMED_GATE_NAMES = ['checks'];
const TICKET_ID = '001';

const DELIVERED_FILE_NAMES = ['report.md', 'checklist.md'];

/** The hook's line runs its program with no shell, in its deliveries folder, so it makes the two files there with `touch`. */
const WRITE_THE_FILES = `touch ${DELIVERED_FILE_NAMES.join(' ')}`;

const HOOK_EDITS = [
  {
    kind:      'add-hook',
    hookPoint: 'after-the-build',
    hook:      {
      ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Write the report'),
      command:      WRITE_THE_FILES,
      delivers:     DELIVERED_FILE_NAMES.map((fileName) => ({ fileName, expects: { kind: 'exactly-one' } })),
      whenItSaysNo: { kind: 'halts-for-you' },
    } as HookFields,
  },
  {
    kind:      'add-hook',
    hookPoint: 'after-the-build',
    hook:      {
      ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Look at the report'),
      mustSignOff: DELIVERED_FILE_NAMES.map((fileName) => ({ kind: 'delivered-file', fileName })),
    } as HookFields,
  },
];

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

function buildingSession(): FakeAgentStep[] {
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
  return [{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'shell', command: COMMIT_IN_TICKET_WORKTREE }, { kind: 'print', line: report }, { kind: 'await-line' }];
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

/** The board's log records of a kind, as stored. */
function loggedOf(kind: string): { jobId?: string; fields: Record<string, unknown> }[] {
  return readFileSync(join(repositoryDirectory, '.forge', 'log.jsonl'), 'utf8').split('\n').filter((line) => line !== '')
    .map((line) => JSON.parse(line) as { kind: string; jobId?: string; fields: Record<string, unknown> })
    .filter((record) => record.kind === kind);
}

function waitsAtItsHookPoint(): boolean {
  return storedTicketStateIn(repositoryDirectory, TICKET_ID)['hookPoint'] !== undefined;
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

test('a ticket waits at a hook done by User for two files, is asked again for the one that changed, and goes on once both are signed off', async () => {
  await run(['gate', 'add', 'checks', '--', 'true']);
  await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify(HOOK_EDITS)]);
  await run(['pipeline', 'update']);
  await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles', ...READY_TICKET_BODY_ARGUMENTS]);
  await run(['ticket', 'ready', TICKET_ID]);

  const drivePass = await drivePassPlaying(buildingSession());
  await passUntil(drivePass, () => loggedOf('job-ended').some((record) => record.fields['outcome'] === 'said-yes'), 'the report hook said yes');
  await passUntil(drivePass, () => true, 'a pass at the hook done by User');
  expect(waitsAtItsHookPoint()).toBe(true);

  await run(['ticket', 'sign-off', TICKET_ID, 'report.md']);
  await run(['artifact', 'edit', TICKET_ID, 'report.md', '--text', 'The build holds, read again.']);
  await run(['ticket', 'sign-off', TICKET_ID, 'checklist.md']);
  await passUntil(drivePass, () => true, 'a pass with the report changed after its sign-off');
  expect(waitsAtItsHookPoint()).toBe(true);

  await run(['ticket', 'sign-off', TICKET_ID, 'report.md']);
  await passUntil(drivePass, () => storedTicketStateIn(repositoryDirectory, TICKET_ID)['status'] === 'delivered', 'the ticket delivered');
  expect(loggedOf('sign-off').map((record) => record.fields['file'])).toEqual(['report.md', 'checklist.md', 'report.md']);
}, 180_000);
