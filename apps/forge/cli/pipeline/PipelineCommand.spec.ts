/**
 * The `pipeline` verbs over a scratch tracker: each builds its command and writes the setup record through the lock, the constitution arrives
 * byte for byte, and a usage mistake or a Board refusal exits 1 with every file as it was.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join }                                    from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
}                                             from 'bun:test';
import type { PipelineSetup }                       from '../../src/domain/tracker-model/@types/PipelineSetup.ts';
import { localStoreLayoutOf }                       from '../../src/services/tracker/LocalStoreLayout.ts';
import { workspacePathsFor }                        from '../../src/services/tracker/Workspace.ts';
import { BOARD_CONSTITUTION_PATH, boardCopyPathOf } from '../../src/shared/constants/BoardDocuments.ts';
import { type RecordedGitStage, useRecordedGit }    from '../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                   from '../../src/testing/ScratchWorkspace.ts';
import { describeWhenGitIsRecorded }                from '../../src/testing/ToolGuard.ts';
import { runCommandLine }                           from '../Main.ts';
import { createCapturedCommandContext }             from '../testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }   from '../testing/InitializedScratchRepository.ts';
import { MAIN_WITHOUT_A_CONSTITUTION }              from '../testing/RecordedGitStages.ts';

const FROZEN_NOW = new Date('2026-11-12T09:00:00Z');

const CONSTITUTION_TEXT = '# Example Agency\r\n\r\n- Keep the basket page fast.\r\n';

let repositoryDirectory = '';

function setupFilePath(): string {
  return localStoreLayoutOf(workspacePathsFor(repositoryDirectory)).pipelineSetupRecordPath;
}

function storedFiles(): string[] {
  const workspace = workspacePathsFor(repositoryDirectory);
  return [localStoreLayoutOf(workspace).progressRecordPath, localStoreLayoutOf(workspace).logRecordPath, localStoreLayoutOf(workspace).pipelineSetupRecordPath]
    .map((filePath) => (existsSync(filePath) ? readFileSync(filePath, 'utf8') : ''));
}

async function runWithExitCode(
  commandLineArguments: readonly string[],
  standardInputText?: string,
): Promise<{ exitCode: number; context: ReturnType<typeof createCapturedCommandContext> }> {
  const context = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW, ...(standardInputText === undefined ? {} : { standardInputText }) });
  const exitCode = await runCommandLine(commandLineArguments, context);
  return { exitCode, context };
}

async function run(commandLineArguments: readonly string[], standardInputText?: string): Promise<ReturnType<typeof createCapturedCommandContext>> {
  const { context, exitCode } = await runWithExitCode(commandLineArguments, standardInputText);
  expect(exitCode, `\`pipeline ${commandLineArguments.join(' ')}\` failed: ${context.errorText()}`).toBe(0);
  return context;
}

/** `pipeline setup` reads main's `CONSTITUTION.md`, which the scratch repository's main line does not hold. */
async function runSetup(commandLineArguments: readonly string[]): Promise<ReturnType<typeof createCapturedCommandContext>> {
  return recordedGit.playStage(MAIN_WITHOUT_A_CONSTITUTION, async () => run(commandLineArguments));
}

function storedSetup(): PipelineSetup {
  return JSON.parse(readFileSync(setupFilePath(), 'utf8')) as PipelineSetup;
}

async function setupAtDesign(): Promise<void> {
  await runSetup(['pipeline', 'setup', '--agent', process.execPath, '--billing', 'subscription']);
  for (const step of ['research', 'constitution']) await run(['pipeline', 'continue', 's1', step]);
}

const recordedGit = useRecordedGit();

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('pipeline-verbs', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('the pipeline verbs', () => {
  test('pipeline setup opens S1 billed as named, launches its pipeline agent, prints the record under --json, and logs both', async () => {
    const context = await runSetup(['pipeline', 'setup', '--billing', 'api', '--max-budget-usd', '15', '--agent', process.execPath, '--json']);

    const printed = JSON.parse(context.outputText()) as { setup: PipelineSetup; logged: { kind: string }[] };
    expect(printed.setup).toMatchObject({
      setupId: 'S1', mode: 'setup', billing: { mode: 'api', maxBudgetUsd: 15 }, agentJobId: 'J1'
    });
    expect(printed.logged.map((record) => record.kind)).toEqual(['pipeline-setup-opened', 'job-launched']);
    expect(storedSetup().setupId).toBe('S1');
  });

  test('pipeline setup with the agent alone opens at billing, and pipeline billing and pipeline continue move the stored record', async () => {
    await runSetup(['pipeline', 'setup', '--agent', process.execPath]);
    expect(storedSetup()).toMatchObject({ billing: null, currentStep: 'billing', agentJobId: null });

    await run(['pipeline', 'billing', 'S1', 'api', '--max-budget-usd', '30']);
    await run(['pipeline', 'continue', 'S1', 'billing']);
    await run(['pipeline', 'continue', 'S1', 'research']);

    const stepStates = {
      agent: 'done', billing: 'done', research: 'done', constitution: 'in-progress'
    };
    expect(storedSetup()).toMatchObject({ billing: { mode: 'api', maxBudgetUsd: 30 }, currentStep: 'constitution', stepStates });
  });

  test('pipeline constitution stores the text of a file byte for byte, and of standard input with --file -', async () => {
    await setupAtDesign();
    const constitutionFile = join(repositoryDirectory, 'constitution-draft.md');
    writeFileSync(constitutionFile, CONSTITUTION_TEXT);

    await run(['pipeline', 'constitution', 'S1', '--revision', '0', '--file', 'constitution-draft.md']);
    expect(storedSetup().constitution?.markdown).toBe(CONSTITUTION_TEXT);

    await run(['pipeline', 'constitution', 'S1', '--revision', '1', '--file', '-', '--sources', 'installed-default'], '# Piped\n');
    expect(storedSetup().constitution).toMatchObject({ markdown: '# Piped\n', revision: 2, draftedFrom: { contributing: false, research: false, installedDefault: true } });
  });

  test('--file - in a terminal is refused at exit 1 with nothing written, for User\'s text and the agent\'s payload; an empty file still clears the text', async () => {
    await setupAtDesign();
    writeFileSync(join(repositoryDirectory, 'constitution-draft.md'), CONSTITUTION_TEXT);
    writeFileSync(join(repositoryDirectory, 'empty.md'), '');
    await run(['pipeline', 'constitution', 'S1', '--revision', '0', '--file', 'constitution-draft.md']);
    const before = storedFiles();

    for (const commandLine of [
      ['pipeline', 'constitution', 'S1', '--revision', '1', '--file', '-'],
      ['pipeline', 'draft-constitution', 'S1', '--file', '-'],
    ]) {
      const context = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW, standardInputIsTerminal: true });
      expect(await runCommandLine(commandLine, context), commandLine.join(' ')).toBe(1);
      expect(context.errorText()).toContain('--file - reads standard input, and standard input is a terminal');
    }
    expect(storedFiles()).toEqual(before);

    await run(['pipeline', 'constitution', 'S1', '--revision', '1', '--file', 'empty.md']);
    expect(storedSetup().constitution).toMatchObject({ markdown: '', revision: 2 });
  });

  test('edit opens the draft on the applied version, update applies it next, discard drops one, and rollback applies an earlier version next', async () => {
    await run(['gate', 'none']);

    const edited = JSON.parse((await run(['pipeline', 'edit', '--revision', '0', '--json', '--', '{"kind": "set-review-phase", "enabled": true}'])).outputText()) as {
      draft: { baseVersionNumber: number; revision: number; changes: { changeNumber: number; editKinds: string[]; through: string }[] };
    };
    expect(edited.draft).toMatchObject({ baseVersionNumber: 1, revision: 1, changes: [{ changeNumber: 1, editKinds: ['set-review-phase'], through: 'command-line' }] });
    expect(JSON.parse((await run(['pipeline', 'versions', '--json'])).outputText())).toMatchObject({ draft: { baseVersionNumber: 1, revision: 1, changeCount: 1 } });

    const stale = await runWithExitCode(['pipeline', 'edit', '--revision', '0', '--', '{"kind": "set-ticket-route", "route": "spec-then-plan"}']);
    expect([stale.exitCode, stale.context.errorText()]).toEqual([1, expect.stringContaining('at revision 1, not 0')]);

    await run(['pipeline', 'update']);
    const afterUpdate = JSON.parse((await run(['pipeline', 'versions', '--json'])).outputText()) as { versions: unknown[]; draft: unknown };
    expect(afterUpdate.versions).toMatchObject([{ versionNumber: 1 }, {
      versionNumber: 2, application: 'update-pipeline', appliedThrough: 'command-line', appliedBy: 'USER'
    }]);
    expect(afterUpdate.draft).toBeNull();
    expect(existsSync(localStoreLayoutOf(workspacePathsFor(repositoryDirectory)).pipelineDraftRecordPath)).toBe(false);

    const unchanged = await runWithExitCode(['pipeline', 'update']);
    expect([unchanged.exitCode, unchanged.context.errorText()]).toEqual([1, expect.stringContaining('has no draft')]);

    const twoEdits = [{ kind: 'set-review-phase', enabled: false }, { kind: 'set-code-approver', codeApprover: 'you-approve-the-code' }];
    await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify(twoEdits)]);
    expect((await run(['pipeline', 'discard'])).outputText()).toContain('Pipeline draft dropped with 1 change');

    await run(['pipeline', 'rollback', '1']);
    const rolledBack = JSON.parse((await run(['pipeline', 'versions', '--json'])).outputText()) as { versions: unknown[] };
    expect(rolledBack.versions).toMatchObject([{ versionNumber: 1 }, { versionNumber: 2 }, { versionNumber: 3, application: 'rollback', rolledBackTo: 1 }]);
    expect(JSON.parse((await run(['gate', 'list', '--json'])).outputText())).not.toHaveProperty('review');
    const toTheApplied = await runWithExitCode(['pipeline', 'rollback', '3']);
    expect([toTheApplied.exitCode, toTheApplied.context.errorText()]).toEqual([1, expect.stringContaining('Version 3 is the applied pipeline already')]);
  });

  test('pipeline update of a constitution main lacks says it waits for the Airlock\'s commit, and applies no version yet', async () => {
    await run(['gate', 'none']);
    await recordedGit.playStage(MAIN_WITHOUT_A_CONSTITUTION, async () => run(['pipeline', 'write', 'constitution', '--', '# Example Agency']));

    const update = await recordedGit.playStage(MAIN_WITHOUT_A_CONSTITUTION, async () => run(['pipeline', 'update']));

    expect(update.outputText()).toContain('waits for the main line\'s Airlock to commit its board documents');
    expect(JSON.parse((await run(['pipeline', 'versions', '--json'])).outputText())).toMatchObject({ versions: [{ versionNumber: 1 }] });
  });

  test('pipeline write names a step\'s copy by its step, which forge\'s default refuses until the draft holds a copy', async () => {
    await run(['gate', 'none']);
    const argumentOfTheCopy = (argument: string): string => argument.replace(BOARD_CONSTITUTION_PATH, boardCopyPathOf('builder'));
    const mainWithoutACopy: RecordedGitStage = MAIN_WITHOUT_A_CONSTITUTION.map((step) => ({ ...step, gitArguments: step.gitArguments.map(argumentOfTheCopy) }));
    const before = storedFiles();

    const refused = await recordedGit.playStage(mainWithoutACopy, async () => runWithExitCode(['pipeline', 'write', 'builder', '--', '# Example Agency']));
    const unnamed = await runWithExitCode(['pipeline', 'write', 'merger', '--', '# Example Agency']);

    expect([refused.exitCode, refused.context.errorText()]).toEqual([1, expect.stringContaining('are forge\'s default, which is read only')]);
    expect([unnamed.exitCode, unnamed.context.errorText()]).toEqual([1, expect.stringContaining('a step\'s copy (spec, ticket, plan, builder, reviewer, re-review)')]);
    expect(storedFiles()).toEqual(before);
  });

  test('pipeline edit is refused beside an open setup record, whose draft its own Apply applies', async () => {
    await setupAtDesign();
    const before = storedFiles();

    const refused = await runWithExitCode(['pipeline', 'edit', '--revision', '0', '--', '{"kind": "set-review-phase", "enabled": true}']);

    expect(refused.exitCode).toBe(1);
    expect(refused.context.errorText()).toContain('S1');
    expect(storedFiles()).toEqual(before);
  });

  test('pipeline check queues the gates the draft adds, and with none refuses no-gate-to-check at exit 1 with nothing written', async () => {
    await setupAtDesign();
    const before = storedFiles();

    const refused = await runWithExitCode(['pipeline', 'check', 's1']);
    expect(refused.exitCode).toBe(1);
    expect(refused.context.errorText()).toContain('nothing to check');
    expect(storedFiles()).toEqual(before);

    const gateAdded = {
      edits: [
        { field: 'gate:test', value: { name: 'test', run: 'bun test' }, summary: 'Adds the test gate' },
        { field: 'phase-order:build', value: ['test'], summary: 'Runs it in the build phase' },
      ],
    };
    await run(['pipeline', 'propose', 'S1', '--', JSON.stringify(gateAdded)]);
    await run(['pipeline', 'check', 's1']);
    expect(storedSetup().check).toEqual({
      draftRevision: 1, gateNames: ['test'], state: 'queued', result: null, reason: null
    });
  });

  test('pipeline answer refuses a question the record does not hold, at exit 1 with nothing written', async () => {
    await setupAtDesign();
    const before = storedFiles();

    const { exitCode, context } = await runWithExitCode(['pipeline', 'answer', 'S1', 'Q4', 'a']);

    expect(exitCode).toBe(1);
    expect(context.errorText()).toContain('Q4');
    expect(storedFiles()).toEqual(before);
  });

  test('usage mistakes exit 1 with nothing written', async () => {
    await setupAtDesign();
    const before = storedFiles();

    for (const commandLine of [
      ['pipeline', 'setup', '--billing', 'credit'],
      ['pipeline', 'setup', '--billing', 'subscription'],
      ['pipeline', 'setup', '--agent', process.execPath, '--max-budget-usd', '5'],
      ['pipeline', 'continue', 'S1', 'deploy'],
      ['pipeline', 'answer', 'S1', 'Q1'],
      ['pipeline', 'constitution', 'S1', '--revision', '1'],
      ['pipeline', 'edit', '--revision', '0', '--', '{"kind": "rename-gate"}'],
      ['pipeline', 'edit', '--revision', '0', '--', '{not json'],
      ['pipeline', 'edit', '--', '{"kind": "set-review-phase", "enabled": true}'],
      ['pipeline', 'rollback', 'first'],
      ['pipeline', 'check', 'S1', 'extra'],
      ['pipeline', 'rename', 'S1'],
    ]) {
      const { exitCode } = await runWithExitCode(commandLine);
      expect(exitCode, commandLine.join(' ')).toBe(1);
    }
    expect(storedFiles()).toEqual(before);
    const unknownKind = await runWithExitCode(['pipeline', 'edit', '--revision', '0', '--', '{"kind": "rename-gate"}']);
    expect(unknownKind.context.errorText()).toContain('The pipeline-edit command\'s edits[0].kind is missing or is not of its shape.');
  });

  test('outside a job the pipeline agent\'s verbs name the record first and apply its moves; a misshapen payload writes nothing', async () => {
    await setupAtDesign();
    const constitution = JSON.stringify({
      markdown: CONSTITUTION_TEXT,
      sources:  [{
        lineText: '- Keep the basket page fast.', occurrence: 1, kind: 'contributing', path: 'CONTRIBUTING.md'
      }],
    });
    const proposal = '{"edits": [{"field": "review", "value": {"name": "Review"}, "summary": "Review every ticket."}]}';

    await run(['pipeline', 'draft-constitution', 's1', '--file', '-'], constitution);
    await run(['pipeline', 'propose', 'S1', '--', proposal]);
    await run(['pipeline', 'ready', 'S1', 'design']);

    const setup = storedSetup();
    expect(setup.constitution?.markdown).toBe(CONSTITUTION_TEXT);
    expect(setup.edits).toMatchObject([{
      editId: 'E1', by: 'agent', field: 'review', summary: 'Review every ticket.'
    }]);
    expect(setup.readyToContinue).toEqual(['design']);

    const before = storedFiles();
    for (const commandLine of [
      ['pipeline', 'finding', 'S1', '--', '{"topic": "note"}'],
      ['pipeline', 'ask', 'S1', '--', '{"step": "design", "question": "Which?", "options": ["Bun", "Other"], "recommended": ["a"]}'],
      ['pipeline', 'propose', 'S1', '--', '{"edits": [{"field": "phases", "value": {}, "summary": "All."}]}'],
      ['pipeline', 'ready', 'S1', 'apply'],
      ['pipeline', 'finding', '--', '{"topic": "note", "label": "No CI"}'],
    ]) {
      const { exitCode } = await runWithExitCode(commandLine);
      expect(exitCode, commandLine.join(' ')).toBe(1);
    }
    expect(storedFiles()).toEqual(before);
  });

  test('under a job, pipeline setup naming its agent is refused verb-not-relayable at exit 1 with nothing written or relayed', async () => {
    const before = storedFiles();
    const hatchDirectory = join(repositoryDirectory, 'example-hatch');
    const context = {
      ...createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW }),
      job: {
        jobId: 'J4', hatchDirectory, replyTries: 1, replyIntervalMilliseconds: 1
      },
    };

    expect(await runCommandLine(['pipeline', 'setup', '--agent', process.execPath], context)).toBe(1);
    expect(context.errorText()).toContain('pipeline setup` cannot run under job J4');
    expect(existsSync(hatchDirectory)).toBe(false);
    expect(storedFiles()).toEqual(before);
  });

  test('pipeline setup over a record of an older format starts it over first, then opens and launches the new one', async () => {
    writeFileSync(setupFilePath(), `${JSON.stringify({
      formatVersion: 2, setupId: 'S1', mode: 'setup', currentStep: 'research'
    })}\n`);
    const context = await runSetup(['pipeline', 'setup', '--agent', process.execPath, '--billing', 'subscription', '--json']);

    const printed = JSON.parse(context.outputText()) as { setup: PipelineSetup; logged: { kind: string }[] };
    expect(printed.logged.map((record) => record.kind)).toEqual(['pipeline-setup-discarded', 'pipeline-setup-opened', 'job-launched']);
    expect(storedSetup()).toMatchObject({ setupId: printed.setup.setupId, mode: 'setup', agentJobId: 'J1' });
  });

  test('pipeline start-over removes the record, and pipeline update then refuses with no draft to apply', async () => {
    await runSetup(['pipeline', 'setup', '--agent', process.execPath]);

    await run(['pipeline', 'start-over', 'S1']);
    expect(existsSync(setupFilePath())).toBe(false);

    const { exitCode, context } = await runWithExitCode(['pipeline', 'update']);
    expect(exitCode).toBe(1);
    expect(context.errorText()).not.toBe('');
  });
});
