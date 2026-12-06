/**
 * The stage's end to end, behind the Talos boundary: a hook done by User waits for two files a script hook made until both are signed off
 * at their current version, one changed after its sign-off asked again; a no that halts goes on by User's accept with a reason; a move by
 * hand passes a hook done by User; a hook that reads `meta.json` sees what was recorded before it. Only the line's end and the session are fakes.
 */

import { readFileSync } from 'node:fs';
import { basename }     from 'node:path';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import type { DraftEdit, HookFields }                        from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { PipelineDefinitionUtil }                            from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { nativePlatformPorts }                               from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                    from '../../src/testing/RecordedGit.ts';
import { useRecordedTalosStages }                            from '../../src/testing/RecordedTalosStages.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT } from '../../src/testing/ToolGuard.ts';
import { runCommandLine }                                    from '../Main.ts';
import { createBuildJobDrive, SPEC_CLOCK, type LoggedEntry } from '../testing/BuildJobDrive.ts';
import { createCapturedCommandContext }                      from '../testing/CapturedCommandContext.ts';
import { fileReadyTicket }                                   from '../testing/ReadyTicketFiling.ts';
import { storedTicketStateIn }                               from '../testing/StoredTicketState.ts';

/** The last word of a script hook's command is its line's key: the recorded Talos ends the line as the spec scripted that word. */
const REPORT_WORD = 'write-report';

const DELIVERED_FILES = { 'report.md': '# Example report\n\nThe build holds.\n', 'checklist.md': '- [x] Alex Example read the build.\n' };

const SIGN_OFF_HOOK_ID = 'hook-2';

function reportHookFields(): HookFields {
  return {
    ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Write the report'),
    command:      `true ${REPORT_WORD}`,
    delivers:     Object.keys(DELIVERED_FILES).map((fileName) => ({ fileName, expects: { kind: 'exactly-one' } as const })),
    whenItSaysNo: { kind: 'halts-for-you' },
  } as HookFields;
}

/** The last word of a script hook's command whose no halts for User, delivering nothing. */
const CHECK_WORD = 'run-example-check';

function haltingCheckFields(): HookFields {
  return {
    ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Run the example check'),
    command:      `true ${CHECK_WORD}`,
    whenItSaysNo: { kind: 'halts-for-you' },
  } as HookFields;
}

function signOffHookFields(): HookFields {
  return {
    ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Look at the report'),
    mustSignOff: Object.keys(DELIVERED_FILES).map((fileName) => ({ kind: 'delivered-file' as const, fileName })),
  };
}

/** The last word of a script hook's command that reads the ticket's record. */
const RECORD_WORD = 'read-the-record';

function recordReadingHookFields(): HookFields {
  return {
    ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Read the record'),
    command: `true ${RECORD_WORD}`,
    reads:   [{ kind: 'kept-by-forge', file: 'meta.json' }],
  } as HookFields;
}

const HOOK_EDITS: DraftEdit[] = [
  { kind: 'add-hook', hookPoint: 'after-the-build', hook: reportHookFields() },
  { kind: 'add-hook', hookPoint: 'after-the-build', hook: signOffHookFields() },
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

function ticketState(): Record<string, unknown> {
  return storedTicketStateIn(buildCase.repositoryDirectory, '001');
}

function waitsAtItsHookPoint(): boolean {
  return ticketState()['hookPoint'] !== undefined;
}

function signOffsLogged(): unknown[] {
  return drive.loggedEntries('sign-off').map((entry) => entry.fields);
}

function endedRunsOfHook1(): LoggedEntry[] {
  const runIds = drive.loggedEntries('job-launched').filter((entry) => entry.fields['hookId'] === 'hook-1').map((entry) => entry.jobId);
  return drive.loggedEntries('job-ended').filter((entry) => runIds.includes(entry.jobId ?? ''));
}

function reportHookPassed(): boolean {
  return endedRunsOfHook1().some((entry) => entry.fields['outcome'] === 'said-yes');
}

/** A command User runs that forge refuses: its exit code and what it printed on the error stream. */
async function refusedRun(commandLineArguments: readonly string[]): Promise<{ exitCode: number; errorText: string }> {
  const context = createCapturedCommandContext({ currentDirectory: buildCase.repositoryDirectory, now: SPEC_CLOCK, platformPorts: buildCase.ports });
  const exitCode = await runCommandLine(commandLineArguments, context);
  return { exitCode, errorText: context.errorText() };
}

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'a ticket at an approval end to end', () => {
  test('waits for two files, goes on only when both are signed off at their current version, and is asked again for the one that changed', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith(HOOK_EDITS);
    world.scriptLine(REPORT_WORD, { deliveredFiles: DELIVERED_FILES });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, reportHookPassed, 'the report hook said yes');
    await drive.passUntil(drivePass, () => true, 'a pass at the hook done by User');
    expect(waitsAtItsHookPoint()).toBe(true);
    expect(ticketState()['status']).toBe('in-progress');

    await run(['ticket', 'sign-off', '001', 'report.md']);
    await drive.passUntil(drivePass, () => true, 'a pass after one sign-off');
    expect(waitsAtItsHookPoint()).toBe(true);

    await run(['artifact', 'edit', '001', 'report.md', '--text', '# Example report\n\nThe build holds, read again.\n']);
    await run(['ticket', 'sign-off', '001', 'checklist.md']);
    await drive.passUntil(drivePass, () => true, 'a pass with the report changed after its sign-off');
    expect(waitsAtItsHookPoint()).toBe(true);

    await run(['ticket', 'sign-off', '001', 'report.md']);
    await drive.passUntil(drivePass, () => ticketState()['status'] === 'delivered', 'the ticket delivered');
    expect(signOffsLogged()).toEqual([
      expect.objectContaining({ approval: SIGN_OFF_HOOK_ID, file: 'report.md' }),
      expect.objectContaining({ approval: SIGN_OFF_HOOK_ID, file: 'checklist.md' }),
      expect.objectContaining({ approval: SIGN_OFF_HOOK_ID, file: 'report.md' }),
    ]);
    const [first, , last] = signOffsLogged() as { version: string }[];
    expect(first?.version).not.toBe(last?.version);
  });

  test('a no that halts for User shows its output and waits; its accept needs a reason and is logged with who accepted which red', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: haltingCheckFields() }]);
    world.scriptLine(CHECK_WORD, { exitCode: 1, output: 'Checking the example roles\nThe example check failed\n' });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => endedRunsOfHook1().length > 0, 'the check said no');
    const [red] = endedRunsOfHook1();
    expect(red?.fields).toMatchObject({ outcome: 'said-no', findings: ['Checking the example roles', 'The example check failed'] });
    await drive.passUntil(drivePass, () => true, 'a pass halted at the check');
    expect(waitsAtItsHookPoint()).toBe(true);

    expect((await refusedRun(['ticket', 'accept-red', '001', 'hook-1'])).exitCode).toBe(1);
    await run(['ticket', 'accept-red', '001', 'hook-1', '--reason', 'The example check is known to fail on this branch']);
    expect(drive.loggedEntries('hook-red-accepted').map((entry) => entry.fields)).toEqual([expect.objectContaining({
      hookId: 'hook-1', jobId: red?.jobId, by: 'USER', reason: 'The example check is known to fail on this branch'
    })]);
    await drive.passUntil(drivePass, () => ticketState()['status'] === 'delivered', 'the ticket delivered past its red');
  });

  test('a move by hand past a hook done by User passes it without its sign-offs, logged with who and why', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith(HOOK_EDITS);
    world.scriptLine(REPORT_WORD, { deliveredFiles: DELIVERED_FILES });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, reportHookPassed, 'the report hook said yes');
    await drive.passUntil(drivePass, () => true, 'a pass at the hook done by User');
    expect(waitsAtItsHookPoint()).toBe(true);

    await run(['ticket', 'move-past-approval', '001', '--reason', 'Read the report with the example team']);
    await drive.passUntil(drivePass, () => ticketState()['status'] === 'delivered', 'the ticket delivered past the hook done by User');
    expect(signOffsLogged()).toEqual([]);
    const movesPast = drive.loggedEntries('hook-moved-past').map((entry) => entry.fields);
    expect(movesPast).toEqual([expect.objectContaining({ hookId: SIGN_OFF_HOOK_ID, by: 'USER', reason: 'Read the report with the example team' })]);
  });

  test('a hook that names meta.json is launched with the entries written before its start: the builder\'s commits, and not its own run', async () => {
    await run(['gate', 'add', 'checks', '--', 'true']);
    await drive.updatePipelineWith([{ kind: 'add-hook', hookPoint: 'after-the-build', hook: recordReadingHookFields() }]);
    const recordsSeen: string[] = [];
    world.scriptLine(RECORD_WORD, {
      readsSeen: (readPaths) => {
        recordsSeen.push(...readPaths.filter((path) => basename(path) === 'meta.json').map((path) => readFileSync(path, 'utf8')));
      },
    });
    await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Export the example roles']);

    const drivePass = await drive.drivePassPlaying(drive.buildingSession());
    await drive.passUntil(drivePass, () => ticketState()['status'] === 'delivered', 'the ticket delivered past the hook that read its record');
    expect(recordsSeen).toHaveLength(1);
    const { entries } = (JSON.parse(recordsSeen[0] ?? '{}') as { entries: { entry: string; moment?: string; madeBy?: { kind: string; rowId: string } }[] });
    const commitEntries = entries.filter((entry) => entry.entry === 'commit-recorded').map((entry) => [entry.moment, entry.madeBy?.kind, entry.madeBy?.rowId]);
    expect(commitEntries).toEqual([['start', 'step', 'builder'], ['end', 'step', 'builder']]);
  });
});
