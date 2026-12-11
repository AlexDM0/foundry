/**
 * A ticket's hooks end to end on the real Talos, git playing recorded flow stages: after its build a script hook says yes, the next could
 * not run, its program missing from the machine, and waits for User, who moves the ticket past it; the ticket is delivered. A hook whose
 * line ends at once says no on the wakes Hephaestus's own watch gives, none forced, its findings what it wrote to standard error. The drive
 * pass spec of the same name plays the hooks behind recorded Talos stages, where the second runs again.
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

/** A program no machine holds, so the hook's run could not run before anything started. */
const MISSING_PROGRAM = 'example-missing-smoke-test';

function scriptHookOf(name: string, command: string): HookFields {
  return { ...PipelineDefinitionUtil.newHookFieldsOf('script', name), command, whenItSaysNo: { kind: 'halts-for-you' } } as HookFields;
}

const HOOK_EDITS = [
  { kind: 'add-hook', hookPoint: 'after-the-build', hook: scriptHookOf('First check', 'true first-check') },
  { kind: 'add-hook', hookPoint: 'after-the-build', hook: scriptHookOf('Smoke test', MISSING_PROGRAM) },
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

/** The endings of the hook's runs, as the board's log holds them. */
function hookRunEndingFields(hookId: string): Record<string, unknown>[] {
  const records = readFileSync(join(repositoryDirectory, '.forge', 'log.jsonl'), 'utf8').split('\n').filter((line) => line !== '')
    .map((line) => JSON.parse(line) as { kind: string; jobId?: string; fields: Record<string, unknown> });
  const runIds = records.filter((record) => record.kind === 'job-launched' && record.fields['hookId'] === hookId).map((record) => record.jobId);
  return records.filter((record) => record.kind === 'job-ended' && runIds.includes(record.jobId)).map((record) => record.fields);
}

/** The outcomes of the hook's runs, as the board's log holds them. */
function hookRunEndings(hookId: string): unknown[] {
  return hookRunEndingFields(hookId).map((fields) => fields['outcome']);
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

test('a script hook says yes, the next could not run and waits for User, who moves the ticket past it, and the ticket is delivered', async () => {
  await run(['gate', 'add', 'checks', '--', 'true']);
  await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify(HOOK_EDITS)]);
  await run(['pipeline', 'update']);
  await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles', ...READY_TICKET_BODY_ARGUMENTS]);
  await run(['ticket', 'ready', TICKET_ID]);

  const drivePass = await drivePassPlaying(buildingSession());
  await passUntil(drivePass, () => hookRunEndings('hook-2').length > 0, 'the smoke test\'s run ended');
  expect(hookRunEndings('hook-1')).toEqual(['said-yes']);
  expect(hookRunEndings('hook-2')).toEqual(['could-not-run']);

  await run(['ticket', 'move-past-hook', TICKET_ID, 'hook-2', '--reason', 'Smoke tested by hand']);
  await passUntil(drivePass, () => storedTicketStateIn(repositoryDirectory, TICKET_ID)['status'] === 'delivered', 'the ticket delivered');
  expect(hookRunEndings('hook-2')).toEqual(['could-not-run']);
}, 180_000);

test('a script hook whose line ends at once says no on wakes that are not forced, its findings what it wrote to standard error', async () => {
  await run(['gate', 'add', 'checks', '--', 'true']);
  const checkEdit = { kind: 'add-hook', hookPoint: 'after-the-build', hook: scriptHookOf('Missing file check', `ls ${MISSING_PROGRAM}`) };
  await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify([checkEdit])]);
  await run(['pipeline', 'update']);
  await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles', ...READY_TICKET_BODY_ARGUMENTS]);
  await run(['ticket', 'ready', TICKET_ID]);

  const drivePass = await drivePassPlaying(buildingSession());
  await waitUntil(async () => {
    drivePass.wake();
    await drivePass.idle();
    return hookRunEndings('hook-1').length > 0;
  }, () => `the check's run ended:\n${hephaestusLog.join('\n')}`);
  const [ending] = hookRunEndingFields('hook-1');
  expect(ending).toMatchObject({ outcome: 'said-no', cause: 'exit-status-1' });
  expect(String(ending?.['findings'])).toContain(MISSING_PROGRAM);
}, 180_000);
