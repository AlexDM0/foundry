/**
 * A ticket's hooks behind the Talos boundary: a script hook says yes, the next could not run until User runs it again; a line that ends at once
 * ends at an unforced wake; a hook alone at its point keeps the report of its yes; a hook reading the code runs in a snapshot and its no waits
 * for User's accepted red; an agent hook whose instructions the main line holds gets no secret and lets the ticket land. Only the lines' ends
 * and the sessions are fakes.
 */
import { existsSync } from 'node:fs';
import { join }       from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { DraftEdit, HookFields }                               from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }                                   from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { jobFolderIn }                                              from '../../src/services/hephaestus/HephaestusFiles.ts';
import { requireWorkspace }                                         from '../../src/services/tracker/Workspace.ts';
import { fakeResultLine, fakeStartedLine }                          from '../../src/testing/FakeAgentAdapter.ts';
import { nativePlatformPorts }                                      from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                           from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_HOOK_INSTRUCTIONS, RECORDED_FLOW_MAIN_LINE } from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                                   from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }        from '../../src/testing/ToolGuard.ts';
import { waitUntil }                                                from '../../src/testing/WaitUntil.ts';
import { createBuildJobDrive }                                      from '../testing/BuildJobDrive.ts';
import { fileReadyTicket }                                          from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateTextIn }                                  from '../testing/StoredTicketState.ts';

/** The last word of a script hook's command is its line's key: the recorded Talos ends the line as the spec scripted that word. */
const FIRST_CHECK_WORD = 'first-check';
const SMOKE_TEST_WORD = 'smoke-test';
const CODE_CHECK_WORD = 'code-check';

/** An agent hook that reads no code, whose instructions the main line of the stage "hook instructions committed" holds. */
const ROLES_CHECK_HOOK = { ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Roles check'), whenItSaysNo: { kind: 'halts-for-you' } } as HookFields;

/** A script hook beside the agent hook that gets the board's one secret, so the board names a secret the agent hook could be given. */
const DEPLOY_CHECK_WORD = 'deploy-check';
const DEPLOY_TOKEN_SECRET = 'EXAMPLE_DEPLOY_TOKEN';
const DEPLOY_CHECK_HOOK = { ...scriptHookOf('Deploy check', DEPLOY_CHECK_WORD), secrets: [DEPLOY_TOKEN_SECRET] } as HookFields;

/** What the code check prints and delivers when it says no. */
const CODE_CHECK_OUTPUT = 'Example code check: the roles sheet has no header row.\n';
const CODE_CHECK_REPORT = { 'code-check-report.md': '# Example code check\n\nThe roles sheet has no header row.\n' };

/** A hook that reads a snapshot of the code handed over, delivers its report and halts the ticket for User when it says no. */
const CODE_CHECK_HOOK = {
  ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Code check'),
  command:      `true ${CODE_CHECK_WORD}`,
  codeAccess:   'snapshot',
  delivers:     [{ fileName: 'code-check-report.md', expects: { kind: 'exactly-one' } }],
  whenItSaysNo: { kind: 'halts-for-you' },
} as HookFields;

/** A hook alone after the build that hands its report over and says yes, so its ticket leaves the hook point in the hold that takes the report. */
const FITTING_CHECK_WORD = 'fitting-check';
const FITTING_CHECK_REPORT = { 'fitting-report.md': '# Example fitting check\n\nThe hem holds.\n' };
const FITTING_CHECK_HOOK = {
  ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Fitting check'),
  command:      `true ${FITTING_CHECK_WORD}`,
  delivers:     [{ fileName: 'fitting-report.md', expects: { kind: 'exactly-one' } }],
  whenItSaysNo: { kind: 'halts-for-you' },
} as HookFields;

function scriptHookOf(name: string, lastWord: string): HookFields {
  return { ...PipelineDefinitionUtil.newHookFieldsOf('script', name), command: `true ${lastWord}`, whenItSaysNo: { kind: 'halts-for-you' } } as HookFields;
}

const HOOK_EDITS: DraftEdit[] = [
  { kind: 'add-hook', hookPoint: 'after-the-build', hook: scriptHookOf('First check', FIRST_CHECK_WORD) },
  { kind: 'add-hook', hookPoint: 'after-the-build', hook: scriptHookOf('Smoke test', SMOKE_TEST_WORD) },
];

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

function ticketStatus(): string | null {
  return /"status": "([^"]+)"/.exec(storedTicketStateTextIn(buildCase.repositoryDirectory, '001'))?.[1] ?? null;
}

function hookRunIdsOf(hookId: string): (string | undefined)[] {
  return drive.loggedEntries('job-launched').filter((entry) => entry.fields['hookId'] === hookId).map((entry) => entry.jobId);
}

function hookRunEndings(hookId: string): unknown[] {
  const runIds = drive.loggedEntries('job-launched').filter((entry) => entry.fields['hookId'] === hookId).map((entry) => entry.jobId);
  return drive.loggedEntries('job-ended').filter((entry) => runIds.includes(entry.jobId ?? '')).map((entry) => entry.fields['outcome']);
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a ticket\'s hooks end to end', () => {
  test('a script hook says yes, the next could not run and waits for User, who runs it again, and the ticket lands', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith(HOOK_EDITS);
    world.scriptLine(FIRST_CHECK_WORD, {});
    world.scriptLine(SMOKE_TEST_WORD, { endsAtItsTimeBound: true });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => hookRunEndings('hook-2').length > 0, 'the smoke test\'s run ended');
    expect(hookRunEndings('hook-1')).toEqual(['said-yes']);
    expect(hookRunEndings('hook-2')).toEqual(['could-not-run']);
    expect(ticketStatus()).toBe('in-progress');

    world.scriptLine(SMOKE_TEST_WORD, {});
    await run(['ticket', 'rerun-hook', '001', 'hook-2', '--reason', 'The staging server is back']);
    await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered');
    expect(hookRunEndings('hook-2')).toEqual(['could-not-run', 'said-yes']);
    expect(drive.loggedEntries('hook-run-again-asked').map((entry) => entry.fields)).toEqual([
      expect.objectContaining({ hookId: 'hook-2', by: 'USER', reason: 'The staging server is back' }),
    ]);
  });

  test('a script hook\'s run whose line ended before its launching pass settled ends at the next wake that is not forced', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith(HOOK_EDITS.slice(0, 1));
    world.scriptLine(FIRST_CHECK_WORD, {});
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => hookRunIdsOf('hook-1').length > 0, 'the first check\'s run launched');
    expect(hookRunEndings('hook-1')).toEqual([]);
    await waitUntil(async () => {
      drivePass.wake();
      await drivePass.idle();
      return hookRunEndings('hook-1').length > 0;
    }, 'the first check\'s run ended at a wake that is not forced');
    expect(hookRunEndings('hook-1')).toEqual(['said-yes']);
  });

  test('a hook alone at its point hands its report over and says yes, and the report is kept though the ticket leaves the point in that hold', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: FITTING_CHECK_HOOK }]);
    world.scriptLine(FITTING_CHECK_WORD, { deliveredFiles: FITTING_CHECK_REPORT });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered past the fitting check');
    expect(hookRunEndings('hook-1')).toEqual(['said-yes']);
    const [runId] = hookRunIdsOf('hook-1');
    expect(drive.loggedEntries('artifact-handed-over').map((entry) => entry.fields)).toEqual([
      expect.objectContaining({ jobId: runId, rowId: 'hook-1', stored: ['fitting-report.md'] }),
    ]);
    expect(drive.loggedEntries('crashed-staying-off')).toEqual([]);
  });

  test('a hook that reads the code runs in a snapshot of the commit handed over, says no with its output and its file, and the ticket lands '
    + 'once User accepts the red', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: CODE_CHECK_HOOK }]);
    world.scriptLine(CODE_CHECK_WORD, { exitCode: 1, output: CODE_CHECK_OUTPUT, deliveredFiles: CODE_CHECK_REPORT });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => hookRunEndings('hook-1').length > 0, 'the code check\'s run ended');
    const [runId] = hookRunIdsOf('hook-1');
    const runEnding = drive.loggedEntries('job-ended').find((entry) => entry.jobId === runId)?.fields;
    expect(runEnding).toMatchObject({ outcome: 'said-no', cause: 'exit-status-1', findings: ['Example code check: the roles sheet has no header row.'] });
    expect(drive.loggedEntries('artifact-handed-over').map((entry) => entry.fields)).toEqual([
      expect.objectContaining({ jobId: runId, rowId: 'hook-1', stored: ['code-check-report.md'] }),
    ]);
    const workspace = requireWorkspace(buildCase.repositoryDirectory);
    const snapshot = join(workspace.rootDirectory, '.forge-worktrees', 'sessions', String(runId), 'code');
    expect(world.launchOf(join(jobFolderIn(workspace.trackerDirectory, String(runId)), 'script-hook'), 1)?.workingDirectory).toBe(snapshot);
    expect(ticketStatus()).toBe('in-progress');

    await run(['ticket', 'accept-red', '001', 'hook-1', '--reason', 'The header row comes with the next ticket']);
    await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered');
    expect(existsSync(snapshot)).toBe(false);
    expect(drive.loggedEntries('hook-red-accepted').map((entry) => entry.fields)).toEqual([
      expect.objectContaining({
        hookId: 'hook-1', jobId: runId, by: 'USER', reason: 'The header row comes with the next ticket'
      }),
    ]);
  });

  test('an agent hook whose instructions the main line holds applies at once, reads them there, gets no secret where a script hook beside it gets one, '
    + 'and its yes lets the ticket land', async () => {
    recordedGit.enterFlowStage('hook instructions committed', buildCase.repositoryDirectory);
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith([
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: ROLES_CHECK_HOOK },
      { kind: 'add-hook', hookPoint: 'after-the-build', hook: DEPLOY_CHECK_HOOK },
    ]);
    world.scriptLine(DEPLOY_CHECK_WORD, {});
    buildCase.sessionStepsOfReportTitle = {
      'hook agent report': [
        { kind: 'print', line: fakeStartedLine('fake-hook-session') },
        { kind: 'print', line: fakeResultLine({ verdict: 'yes', findings: [], gatesNotRun: [] }) },
        { kind: 'await-line' },
      ],
    };
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession('hook instructions tree changed'));
    await drive.passUntil(drivePass, () => ticketStatus() === 'delivered', 'the ticket delivered past the agent hook');
    expect(hookRunEndings('hook-1')).toEqual(['said-yes']);
    const hookLaunch = buildCase.launchRequests.find((request) => (request.reportSchema as { title?: string } | null)?.title === 'hook agent report');
    expect(recordedGit.flowCalls()).toContainEqual(['show', `${RECORDED_FLOW_MAIN_LINE}:${RECORDED_FLOW_HOOK_INSTRUCTIONS.path}`]);
    expect(hookLaunch?.workingDirectory).toMatch(/\/\.forge-worktrees\/sessions\/J2$/u);
    const { trackerDirectory } = requireWorkspace(buildCase.repositoryDirectory);
    const [hookRunId] = hookRunIdsOf('hook-1');
    const [deployCheckRunId] = hookRunIdsOf('hook-2');
    expect(world.launchOf(join(jobFolderIn(trackerDirectory, String(deployCheckRunId)), 'script-hook'), 1)?.environmentFromTalos)
      .toEqual({ [DEPLOY_TOKEN_SECRET]: DEPLOY_TOKEN_SECRET });
    const agentHookLaunch = world.launchOf(jobFolderIn(trackerDirectory, String(hookRunId)), 1);
    expect(agentHookLaunch?.environmentFromTalos).toEqual({});
    expect(Object.keys(agentHookLaunch?.environment ?? {})).not.toContain(DEPLOY_TOKEN_SECRET);
  });
});
