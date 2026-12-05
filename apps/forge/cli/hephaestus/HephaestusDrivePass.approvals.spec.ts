/**
 * The stage's end to end, behind the Talos boundary: after its build a script hook makes two files, and a hook done by User halts the ticket
 * for both. It goes on only once both are signed off at their current version: one changed after its sign-off is asked again. Every move is
 * a command User runs; only the line's end and the session are fakes.
 */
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
import { createBuildJobDrive }                               from '../testing/BuildJobDrive.ts';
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

function signOffHookFields(): HookFields {
  return {
    ...PipelineDefinitionUtil.newHookFieldsOf('you', 'Look at the report'),
    mustSignOff: Object.keys(DELIVERED_FILES).map((fileName) => ({ kind: 'delivered-file' as const, fileName })),
  };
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

function reportHookPassed(): boolean {
  const runIds = drive.loggedEntries('job-launched').filter((entry) => entry.fields['hookId'] === 'hook-1').map((entry) => entry.jobId);
  return drive.loggedEntries('job-ended').some((entry) => runIds.includes(entry.jobId ?? '') && entry.fields['outcome'] === 'said-yes');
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
});
