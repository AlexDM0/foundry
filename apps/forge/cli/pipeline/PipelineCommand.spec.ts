/**
 * The `pipeline` verbs over a scratch tracker: each builds its command and writes the setup record and its draft through the lock, the
 * constitution arrives in the setup's draft byte for byte, and a usage mistake or a Board refusal exits 1 with every file as it was.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join }                                    from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
}                                             from 'bun:test';
import type { PipelineDraftRecord }                 from '../../src/domain/tracker-model/@types/Pipeline.ts';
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
  const layout = localStoreLayoutOf(workspace);
  return [layout.progressRecordPath, layout.logRecordPath, layout.pipelineSetupRecordPath, layout.pipelineDraftRecordPath]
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

/** A write of the constitution reads main's, which the scratch repository's main line does not hold. */
async function runReadingMain(commandLineArguments: readonly string[], standardInputText?: string): Promise<ReturnType<typeof createCapturedCommandContext>> {
  return recordedGit.playStage(MAIN_WITHOUT_A_CONSTITUTION, async () => run(commandLineArguments, standardInputText));
}

function storedSetup(): PipelineSetup {
  return JSON.parse(readFileSync(setupFilePath(), 'utf8')) as PipelineSetup;
}

function storedDraft(): PipelineDraftRecord {
  return JSON.parse(readFileSync(localStoreLayoutOf(workspacePathsFor(repositoryDirectory)).pipelineDraftRecordPath, 'utf8')) as PipelineDraftRecord;
}

/** The agent's word that a step is done is what lets User's Continue past it; outside a job its verb names the record. */
async function setupAtPipeline(): Promise<void> {
  await run(['pipeline', 'setup', '--agent', process.execPath, '--billing', 'subscription']);
  for (const step of ['research', 'constitution']) {
    await run(['pipeline', 'ready', 'S1', step]);
    await run(['pipeline', 'continue', 's1', step]);
  }
}

const TEST_GATE_PROPOSAL = JSON.stringify({
  edits: [{
    kind: 'define-gate',
    gate: {
      name: 'test', folder: null, command: 'bun test', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
    },
    placeInGateStep: 'build-gates',
  }],
});

const recordedGit = useRecordedGit();

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('pipeline-verbs', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('the pipeline verbs', () => {
  test('pipeline setup opens S1 billed as named, launches its pipeline agent, prints the record under --json, and logs both', async () => {
    // A subscription reads no key, so the start passes Billing whatever this machine's environment holds.
    const context = await run(['pipeline', 'setup', '--billing', 'subscription', '--agent', process.execPath, '--json']);

    const printed = JSON.parse(context.outputText()) as { setup: PipelineSetup; logged: { kind: string }[] };
    expect(printed.setup).toMatchObject({
      setupId: 'S1', billing: { mode: 'subscription' }, agentJobId: 'J1', currentStep: 'research'
    });
    expect(storedDraft()).toMatchObject({ purpose: 'setup', revision: 0 });
    expect(printed.logged.map((record) => record.kind)).toEqual(['pipeline-setup-opened', 'job-launched']);
    expect(storedSetup().setupId).toBe('S1');
  });

  test('pipeline billing names an API billing with its cap per launch, which the stored record keeps', async () => {
    await run(['pipeline', 'setup', '--agent', process.execPath]);

    await run(['pipeline', 'billing', 'S1', 'api', '--max-budget-usd', '15']);

    expect(storedSetup()).toMatchObject({ billing: { mode: 'api', maxBudgetUsd: 15 }, currentStep: 'billing', agentJobId: null });
  });

  test('pipeline setup with the agent alone opens at billing, pipeline billing and pipeline continue move the stored record, and Continue waits for the agent', async () => {
    await run(['pipeline', 'setup', '--agent', process.execPath]);
    expect(storedSetup()).toMatchObject({ billing: null, currentStep: 'billing', agentJobId: null });

    await run(['pipeline', 'billing', 'S1', 'subscription']);
    await run(['pipeline', 'continue', 'S1', 'billing']);
    const before = storedFiles();
    const held = await runWithExitCode(['pipeline', 'continue', 'S1', 'research']);
    expect([held.exitCode, held.context.errorText()]).toEqual([1, expect.stringContaining('research')]);
    expect(storedFiles()).toEqual(before);

    await run(['pipeline', 'ready', 'S1', 'research']);
    await run(['pipeline', 'continue', 'S1', 'research']);
    await run(['pipeline', 'open', 'S1', 'billing']);

    const stepStates = {
      billing: 'done', research: 'done', constitution: 'in-progress', pipeline: 'not-started', apply: 'not-started'
    };
    expect(storedSetup()).toMatchObject({
      billing: { mode: 'subscription' }, currentStep: 'constitution', shownStep: 'billing', stepStates
    });
  });

  test('pipeline write constitution during a setup writes the text of a file into the setup\'s draft byte for byte, and of standard input with --file -', async () => {
    await setupAtPipeline();
    writeFileSync(join(repositoryDirectory, 'constitution-draft.md'), CONSTITUTION_TEXT);

    await runReadingMain(['pipeline', 'write', 'constitution', '--file', 'constitution-draft.md']);
    expect(storedDraft().boardDocumentChanges).toMatchObject([{ document: { kind: 'constitution' }, change: { kind: 'write', markdown: CONSTITUTION_TEXT } }]);

    await runReadingMain(['pipeline', 'write', 'constitution', '--file', '-'], '# Piped\n');
    expect(storedDraft()).toMatchObject({ purpose: 'setup', revision: 2, boardDocumentChanges: [{ change: { kind: 'write', markdown: '# Piped\n' } }] });
  });

  test('--file - in a terminal is refused at exit 1 with nothing written, for User\'s text and the agent\'s payload', async () => {
    await setupAtPipeline();
    const before = storedFiles();

    for (const commandLine of [
      ['pipeline', 'write', 'constitution', '--file', '-'],
      ['pipeline', 'draft-constitution', 'S1', '--file', '-'],
    ]) {
      const context = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW, standardInputIsTerminal: true });
      expect(await runCommandLine(commandLine, context), commandLine.join(' ')).toBe(1);
      expect(context.errorText()).toContain('--file - reads standard input, and standard input is a terminal');
    }
    expect(storedFiles()).toEqual(before);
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

  test('pipeline edit beside an open setup edits the setup\'s draft, whose Apply applies it, and update, discard and rollback are refused', async () => {
    await setupAtPipeline();

    await run(['pipeline', 'edit', '--revision', '0', '--', '{"kind": "set-review-phase", "enabled": true}']);
    expect(storedDraft()).toMatchObject({ purpose: 'setup', revision: 1, changes: [{ by: 'user', editKinds: ['set-review-phase'] }] });

    const before = storedFiles();
    for (const commandLine of [['pipeline', 'update'], ['pipeline', 'discard'], ['pipeline', 'rollback', '1']]) {
      const refused = await runWithExitCode(commandLine);
      expect([refused.exitCode, refused.context.errorText()], commandLine.join(' ')).toEqual([1, expect.stringContaining('S1')]);
    }
    expect(storedFiles()).toEqual(before);
  });

  test('pipeline check queues the gates the draft adds, and with none refuses no-gate-to-check at exit 1 with nothing written', async () => {
    await setupAtPipeline();
    const before = storedFiles();

    const refused = await runWithExitCode(['pipeline', 'check', 's1']);
    expect(refused.exitCode).toBe(1);
    expect(refused.context.errorText()).toContain('nothing to check');
    expect(storedFiles()).toEqual(before);

    await run(['pipeline', 'propose', 'S1', '--', TEST_GATE_PROPOSAL]);
    await run(['pipeline', 'check', 's1']);
    expect(storedSetup().check).toEqual({
      draftRevision: 1, gateNames: ['test'], state: 'queued', result: null, reason: null
    });
  });

  test('pipeline answer refuses a question the record does not hold, at exit 1 with nothing written', async () => {
    await setupAtPipeline();
    const before = storedFiles();

    const { exitCode, context } = await runWithExitCode(['pipeline', 'answer', 'S1', 'Q4', 'a']);

    expect(exitCode).toBe(1);
    expect(context.errorText()).toContain('Q4');
    expect(storedFiles()).toEqual(before);
  });

  test('usage mistakes exit 1 with nothing written', async () => {
    await setupAtPipeline();
    const before = storedFiles();

    for (const commandLine of [
      ['pipeline', 'setup', '--billing', 'credit'],
      ['pipeline', 'setup', '--billing', 'subscription'],
      ['pipeline', 'setup', '--agent', process.execPath, '--max-budget-usd', '5'],
      ['pipeline', 'continue', 'S1', 'deploy'],
      ['pipeline', 'answer', 'S1', 'Q1'],
      ['pipeline', 'constitution', 'S1', '--file', 'constitution-draft.md'],
      ['pipeline', 'advise'],
      ['pipeline', 'open', 'S1', 'design'],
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
    await setupAtPipeline();

    await runReadingMain(['pipeline', 'draft-constitution', 's1', '--file', '-'], JSON.stringify({ markdown: CONSTITUTION_TEXT }));
    await run(['pipeline', 'propose', 'S1', '--', '{"edits": [{"kind": "set-review-phase", "enabled": true}]}']);
    await run(['pipeline', 'ready', 'S1', 'pipeline']);

    expect(storedDraft()).toMatchObject({
      revision:             2,
      boardDocumentChanges: [{ document: { kind: 'constitution' }, change: { kind: 'write', markdown: CONSTITUTION_TEXT } }],
      changes:              [{ by: 'pipeline-agent', editKinds: ['write-board-document'] }, { by: 'pipeline-agent', editKinds: ['set-review-phase'] }],
    });
    expect(storedSetup().readyToContinue).toEqual(['pipeline']);

    const before = storedFiles();
    for (const commandLine of [
      ['pipeline', 'finding', 'S1', '--', '{"topic": "note"}'],
      ['pipeline', 'ask', 'S1', '--', '{"step": "design", "question": "Which?", "options": ["Bun", "Other"], "recommended": ["a"]}'],
      ['pipeline', 'propose', 'S1', '--', '{"edits": [{"field": "phases", "value": {}, "summary": "All."}]}'],
      ['pipeline', 'draft-constitution', 'S1', '--', '{"markdown": "# Rules", "sources": []}'],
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
      formatVersion: 5, setupId: 'S1', mode: 'setup', currentStep: 'research'
    })}\n`);
    const context = await run(['pipeline', 'setup', '--agent', process.execPath, '--billing', 'subscription', '--json']);

    const printed = JSON.parse(context.outputText()) as { setup: PipelineSetup; logged: { kind: string }[] };
    expect(printed.logged.map((record) => record.kind)).toEqual(['pipeline-setup-discarded', 'pipeline-setup-opened', 'job-launched']);
    expect(storedSetup()).toMatchObject({ setupId: printed.setup.setupId, formatVersion: 7, agentJobId: 'J1' });
  });

  test('pipeline start-over removes the record and its draft, and pipeline update then refuses with no draft to apply', async () => {
    await run(['pipeline', 'setup', '--agent', process.execPath]);

    await run(['pipeline', 'start-over', 'S1']);
    expect(existsSync(setupFilePath())).toBe(false);
    expect(existsSync(localStoreLayoutOf(workspacePathsFor(repositoryDirectory)).pipelineDraftRecordPath)).toBe(false);

    const { exitCode, context } = await runWithExitCode(['pipeline', 'update']);
    expect(exitCode).toBe(1);
    expect(context.errorText()).not.toBe('');
  });
});
