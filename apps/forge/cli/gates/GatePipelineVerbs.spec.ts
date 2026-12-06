/**
 * The `gate` verbs over a scratch tracker: each edits the one draft and applies it as the next version, recorded as applied from the command
 * line, so no pipeline and `gate none` are told apart, the hashes move with their phase, and a damaged version is refused, never written
 * over, a refused write leaving every file as it was. An older pipeline is `cli/OlderPipelineRefusal.spec.ts`'s.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync
} from 'node:fs';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  test
}                                             from 'bun:test';
import { type AppliedPipelineDocument, AppliedPipelineDocumentUtil }                          from '../../src/adapters/pipeline/utils/AppliedPipelineDocumentUtil.ts';
import { BOARD_SETTINGS_FORMAT_VERSION, type PipelineDefinition, type PipelineVersionRecord } from '../../src/domain/tracker-model/@types/Pipeline.ts';
import { PipelineDefinitionUtil }                                                             from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { platformPortsFor }                                                                   from '../../src/lib/platform-ports/PlatformPortsFor.ts';
import { localStoreLayoutOf }                                                                 from '../../src/services/tracker/LocalStoreLayout.ts';
import { pipelineVersionFilePathOf, readBoardSettings, readPipelineVersions }                 from '../../src/services/tracker/PipelineRecordStore.ts';
import { workspacePathsFor }                                                                  from '../../src/services/tracker/Workspace.ts';
import { PLATFORM_HOST_FACTS }                                                                from '../../src/shared/PlatformHostFacts.ts';
import { defaultSpecPlatformPorts }                                                           from '../../src/testing/DefaultSpecPlatformPorts.ts';
import { useRecordedGit }                                                                     from '../../src/testing/RecordedGit.ts';
import { removeScratchDirectory }                                                             from '../../src/testing/ScratchWorkspace.ts';
import { writePipelineVersion, writePipelineVersionText }                                     from '../../src/testing/StoredPipelineRecords.ts';
import { describeWhenGitIsRecorded }                                                          from '../../src/testing/ToolGuard.ts';
import { createCapturedCommandContext }                                                       from '../testing/CapturedCommandContext.ts';
import { runCommandLineWithHephaestusMoves }                                                  from '../testing/HephaestusTicketMoves.ts';
import { createInitializedRecordedGitRepository }                                             from '../testing/InitializedScratchRepository.ts';
import { fileReadyTicket }                                                                    from '../testing/ReadyTicketFiling.ts';
import { storedLogTextOf }                                                                    from '../testing/StoredLogText.ts';

const FROZEN_NOW = new Date('2026-10-30T09:00:00Z');

/** The flag's name before `--forge-only`, joined from its parts so no tracked line holds the retired name. */
const RETIRED_FORGE_ONLY_FLAG = `--${['over', 'seer-only'].join('')}`;

let repositoryDirectory = '';

const workspace = (): ReturnType<typeof workspacePathsFor> => workspacePathsFor(repositoryDirectory);

const versionsFolder = (): string => join(workspace().trackerDirectory, 'pipeline-versions');

function versionFileNames(): string[] {
  return existsSync(versionsFolder()) ? readdirSync(versionsFolder()).sort() : [];
}

function storedVersions(): readonly PipelineVersionRecord[] {
  const reading = readPipelineVersions(workspace());
  if (reading.verdict !== 'readable') throw new Error(`The versions read ${reading.verdict}.`);
  return reading.versions;
}

function appliedVersion(): PipelineVersionRecord {
  const applied = storedVersions().at(-1);
  if (applied === undefined) throw new Error('No version is applied.');
  return applied;
}

function appliedDefinition(): PipelineDefinition {
  return appliedVersion().definition;
}

function storedBoardSettings(): Record<string, unknown> {
  const reading = readBoardSettings(workspace());
  return reading.verdict === 'readable' ? { ...reading.boardSettings } : {};
}

/** The pipeline the verbs print, made from the applied version and the board settings. */
function storedPipeline(): AppliedPipelineDocument | null {
  const settings = readBoardSettings(workspace());
  const version = appliedVersion();
  return version === null ? null : AppliedPipelineDocumentUtil.documentOf({
    definition:    version.definition,
    boardSettings: settings.verdict === 'readable' ? settings.boardSettings : { formatVersion: BOARD_SETTINGS_FORMAT_VERSION },
  });
}

/** The names of the gates a phase places, in its order. */
function placedNames(phase: 'build' | 'review' | 'merge'): string[] {
  return PipelineDefinitionUtil.gatesOfPhase(appliedDefinition(), phase).map((gate) => gate.name);
}

const draftFilePath = (): string => localStoreLayoutOf(workspace()).pipelineDraftRecordPath;

async function runWithExitCode(commandLineArguments: readonly string[]): Promise<{ exitCode: number; context: ReturnType<typeof createCapturedCommandContext> }> {
  const context  = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: () => FROZEN_NOW });
  const exitCode = await runCommandLineWithHephaestusMoves(commandLineArguments, context);
  return { exitCode, context };
}

async function run(commandLineArguments: readonly string[]): Promise<ReturnType<typeof createCapturedCommandContext>> {
  const { context, exitCode } = await runWithExitCode(commandLineArguments);
  expect(exitCode, `\`agent-progress ${commandLineArguments.join(' ')}\` failed: ${context.errorText()}`).toBe(0);
  return context;
}

interface ListedPipeline {
  pipelineIsSet: boolean;
  contentHash:   string | null;
  phaseHashes:   Record<'build' | 'review' | 'merge', string> | null;
  prepare:       unknown[];
  gates:         { name: string; run: string }[];
}

async function listed(): Promise<ListedPipeline> {
  return JSON.parse((await run(['gate', 'list', '--json'])).outputText()) as Awaited<ReturnType<typeof listed>>;
}

function storedFiles(): string[] {
  const layout = localStoreLayoutOf(workspace());
  const versionPaths = versionFileNames().map((fileName) => join(versionsFolder(), fileName));
  return [layout.progressRecordPath, layout.logRecordPath, layout.pipelineDraftRecordPath, layout.boardSettingsRecordPath, ...versionPaths]
    .map((filePath) => `${filePath}\n${existsSync(filePath) ? readFileSync(filePath, 'utf8') : ''}`);
}

const recordedGit = useRecordedGit();

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('gate-pipeline-verbs', ['--project', 'Example Agency'], () => FROZEN_NOW, recordedGit);
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

describeWhenGitIsRecorded('the gate pipeline verbs', () => {
  test('with no pipeline gate list prints it unset with no gates, and writes no file', async () => {
    expect(await listed()).toEqual({
      pipelineIsSet: false, contentHash: null, phaseHashes: null, prepare: [], gates: []
    });
    expect((await run(['gate', 'list'])).outputText()).toContain('checks-not-set');
    expect(versionFileNames()).toEqual([]);
  });

  test('gate none applies forge\'s default as version 1 on purpose, applied from the command line, logs it once, and gate list prints it set with no gates', async () => {
    await run(['gate', 'none']);

    expect(versionFileNames()).toEqual(['1.json']);
    expect(appliedVersion()).toMatchObject({
      versionNumber: 1, application: 'update-pipeline', appliedThrough: 'command-line', appliedBy: 'USER'
    });
    expect(PipelineDefinitionUtil.definitionsAreEqual(appliedDefinition(), PipelineDefinitionUtil.defaultDefinitionOf())).toBe(true);
    expect(existsSync(draftFilePath())).toBe(false);
    expect(storedLogTextOf(repositoryDirectory).split('\n').filter((line) => line.includes('"pipeline-gates-none"'))).toHaveLength(1);
    expect(storedLogTextOf(repositoryDirectory)).toContain(
      '"kind":"pipeline-version-applied","fields":{"versionNumber":1,"application":"update-pipeline","through":"command-line","changeCount":0}'
    );
    const pipeline = await listed();
    expect(pipeline.pipelineIsSet).toBe(true);
    expect(pipeline.gates).toEqual([]);
  });

  test('gate approval is refused at exit 1 with no pipeline stored, so the switch never lifts checks-not-set', async () => {
    const refusal = await runWithExitCode(['gate', 'approval', 'tickets', 'off']);
    expect(refusal.exitCode).toBe(1);
    expect(refusal.context.errorText()).toContain('No gate pipeline is stored');
    expect(versionFileNames()).toEqual([]);
  });

  test('gate approval tickets off and on write approvals.tickets, log each change, and gate list prints it', async () => {
    await run(['gate', 'none']);
    await run(['gate', 'approval', 'tickets', 'off']);
    expect(versionFileNames()).toEqual(['1.json', '2.json']);
    expect(appliedDefinition().ticketPhase.ticketApproval.enabled).toBe(false);
    expect(JSON.parse((await run(['gate', 'list', '--json'])).outputText())).toMatchObject({ approvals: { tickets: false } });
    expect((await run(['gate', 'list'])).outputText()).toContain('Ticket review: off');

    await run(['gate', 'approval', 'tickets', 'on']);
    expect(appliedDefinition().ticketPhase.ticketApproval.enabled).toBe(true);
    expect(storedLogTextOf(repositoryDirectory).split('\n').filter((line) => line.includes('"pipeline-approval-set"'))).toEqual([
      expect.stringContaining('"state":"off"'),
      expect.stringContaining('"state":"on"'),
    ]);
  });

  test('gate approval merge on and off write approvals.merge, log each change, and gate list prints it, off with no key', async () => {
    await run(['gate', 'none']);
    expect((await run(['gate', 'list'])).outputText()).toContain('Merge approval: off');
    await run(['gate', 'approval', 'merge', 'on']);
    expect(appliedDefinition().mergePhase.codeApprover).toBe('you-approve-the-code');
    expect(JSON.parse((await run(['gate', 'list', '--json'])).outputText())).toMatchObject({ approvals: { merge: true } });
    expect((await run(['gate', 'list'])).outputText()).toContain('Merge approval: on');

    await run(['gate', 'approval', 'merge', 'off']);
    expect(appliedDefinition().mergePhase.codeApprover).toBe('airlock-only');
    expect(storedLogTextOf(repositoryDirectory).split('\n').filter((line) => line.includes('"pipeline-approval-set"'))).toEqual([
      expect.stringContaining('"approval":"merge","state":"on"'),
      expect.stringContaining('"approval":"merge","state":"off"'),
    ]);
  });

  test('gate approval spec and plan write approvals.spec and approvals.plan, log each change, and gate list prints them in the route', async () => {
    await run(['gate', 'none']);
    await run(['gate', 'approval', 'spec', 'off']);
    await run(['gate', 'approval', 'plan', 'off']);
    expect(appliedDefinition().ticketPhase.specApproval.enabled).toBe(false);
    expect(appliedDefinition().ticketPhase.planApproval.enabled).toBe(false);
    expect(storedLogTextOf(repositoryDirectory).split('\n').filter((line) => line.includes('"pipeline-approval-set"'))).toEqual([
      expect.stringContaining('"approval":"spec","state":"off"'),
      expect.stringContaining('"approval":"plan","state":"off"'),
    ]);
    expect((await run(['gate', 'list'])).outputText()).not.toContain('Spec review');

    const applied = appliedVersion();
    const ticketPhase = { ...applied.definition.ticketPhase, route: 'spec-then-plan' as const };
    writePipelineVersion(workspace(), { ...applied, versionNumber: applied.versionNumber + 1, definition: { ...applied.definition, ticketPhase } });
    await run(['gate', 'approval', 'plan', 'on']);
    expect((await run(['gate', 'list'])).outputText()).toContain('Spec review: off\nPlan review: on');
  });

  test('gate approval refuses an approval it does not know at exit 1, and writes nothing', async () => {
    await run(['gate', 'none']);
    const before  = storedFiles();
    const refused = await runWithExitCode(['gate', 'approval', 'build', 'off']);
    expect(refused.exitCode).toBe(1);
    expect(refused.context.errorText()).toContain('Name the approval: tickets, merge, spec or plan.');
    expect(storedFiles()).toEqual(before);
  });

  test('gate add refuses the earlier name of --forge-only as an unknown option, and writes nothing', async () => {
    const before  = storedFiles();
    const refused = await runWithExitCode(['gate', 'add', 'test', RETIRED_FORGE_ONLY_FLAG, '--', 'bun test']);

    expect(refused.exitCode).toBe(1);
    expect(refused.context.errorText()).toContain(RETIRED_FORGE_ONLY_FLAG);
    expect(storedFiles()).toEqual(before);
  });

  test('gate assistant with no pipeline stored writes only the board settings, so the switch never lifts checks-not-set', async () => {
    await run(['gate', 'assistant', 'on']);

    expect(storedBoardSettings()).toEqual({ formatVersion: 1, assistant: true });
    expect(versionFileNames()).toEqual([]);
  });

  test('gate assistant on writes assistant: true and off removes the key, each logged once, and gate list prints the switch, off on a new pipeline', async () => {
    await run(['gate', 'none']);
    expect((await run(['gate', 'list'])).outputText()).toContain('Assistant: off');
    expect(JSON.parse((await run(['gate', 'list', '--json'])).outputText())).toMatchObject({ assistant: false });

    const switchedOn = JSON.parse((await run(['gate', 'assistant', 'on', '--json'])).outputText()) as { pipeline: unknown; contentHash: string; phaseHashes: unknown };
    expect(switchedOn.pipeline).toMatchObject({ gates: [], phases: { build: [], review: [], merge: [] }, assistant: true });
    expect(storedPipeline()).toEqual(switchedOn.pipeline as AppliedPipelineDocument);
    expect(storedBoardSettings()).toEqual({ formatVersion: 1, assistant: true });
    expect(versionFileNames()).toEqual(['1.json']);
    expect((await run(['gate', 'list'])).outputText()).toContain('Assistant: on');
    expect(JSON.parse((await run(['gate', 'list', '--json'])).outputText())).toMatchObject({ assistant: true, contentHash: switchedOn.contentHash });

    expect((await run(['gate', 'assistant', 'off'])).outputText()).toContain('Assistant set off');
    expect(storedBoardSettings()).not.toHaveProperty('assistant');
    expect(storedLogTextOf(repositoryDirectory).split('\n').filter((line) => line.includes('"pipeline-assistant-set"'))).toEqual([
      expect.stringContaining('"fields":{"state":"on"}'),
      expect.stringContaining('"fields":{"state":"off"}'),
    ]);
  });

  test('gate assistant refuses a switch that is not on or off, a missing one and an extra word with its usage, and writes nothing', async () => {
    await run(['gate', 'none']);
    const before = storedFiles();
    for (const words of [['yes'], [], ['on', 'now']]) {
      const refused = await runWithExitCode(['gate', 'assistant', ...words]);
      expect(refused.exitCode, words.join(' ')).toBe(1);
      expect(refused.context.errorText(), words.join(' ')).toContain('gate assistant on|off [--json]');
    }
    expect(storedFiles()).toEqual(before);
  });

  test('gate approval refuses an unknown approval or a switch that is not on or off, and writes nothing', async () => {
    const before = storedFiles();
    for (const words of [['merges', 'on'], ['tickets', 'yes'], ['tickets']]) {
      expect((await runWithExitCode(['gate', 'approval', ...words])).exitCode, words.join(' ')).toBe(1);
    }
    expect(storedFiles()).toEqual(before);
  });

  test('gate prepare, add and remove write the pipeline in run order, a same-named gate replaced where it stands', async () => {
    await run(['gate', 'prepare', 'install', '--', 'bun', 'install']);
    await run(['gate', 'add', 'types', '--defined-by', 'tsconfig.json', '--', 'bun run typecheck']);
    await run(['gate', 'add', 'test', '--in', 'packages/example', '--writes', '~/.cache/example', '--forge-only', '--', 'bun test']);
    await run(['gate', 'add', 'types', '--', 'tsc --noEmit']);
    expect(appliedDefinition().gates).toMatchObject([{ gateId: 'gate-1', name: 'types', command: 'tsc --noEmit' }, {
      gateId: 'gate-2', name: 'test', command: 'bun test', folder: 'packages/example', writesOutsideWorktree: ['~/.cache/example'], forgeOnly: true
    }]);
    expect([placedNames('build'), placedNames('review'), placedNames('merge')]).toEqual([['types', 'test'], ['types', 'test'], ['types', 'test']]);
    await run(['gate', 'remove', 'test']);

    const definition = appliedDefinition();
    expect(definition.prepareSteps).toEqual([{
      prepareStepId: 'prepare-1', name: 'install', folder: null, command: 'bun install', network: { kind: 'does-not-reach' }
    }]);
    expect(definition.gates).toEqual([{
      gateId:                'gate-1',
      name:                  'types',
      folder:                null,
      command:               'tsc --noEmit',
      fixCommand:            null,
      network:               { kind: 'does-not-reach' },
      writesOutsideWorktree: [],
      definedBy:             [],
      forgeOnly:             false,
    }]);
    expect([placedNames('build'), placedNames('review'), placedNames('merge')]).toEqual([['types'], ['types'], ['types']]);
    expect(appliedVersion()).toMatchObject({ versionNumber: 5, identifiersIssued: { hooks: 0, gates: 2, prepareSteps: 1 } });
    expect(existsSync(draftFilePath())).toBe(false);
  });

  test('a gate added while a ticket is in progress is accepted, and the hashes gate list prints follow the pipeline', async () => {
    await run(['gate', 'add', 'test', '--', 'bun test']);
    const before = await listed();
    const added = JSON.parse((await fileReadyTicket(run, ['ticket', 'add', '--type', 'ticket', 'Example checkout page', '--json'])).outputText()) as { id: string };
    await run(['ticket', 'start', added.id]);

    await run(['gate', 'add', 'lint', '--phases', 'merge', '--', 'bun run lint']);

    const after = await listed();
    expect(after.contentHash).not.toBeNull();
    expect(after.contentHash).not.toBe(before.contentHash);
    expect(after.phaseHashes?.merge).not.toBe(before.phaseHashes?.merge);
    expect([after.phaseHashes?.build, after.phaseHashes?.review]).toEqual([before.phaseHashes?.build, before.phaseHashes?.review]);
  });

  test('gate add --phases writes the gate in those phases, and gate order reorders one phase', async () => {
    await run(['gate', 'add', 'types', '--', 'bun run typecheck']);
    await run(['gate', 'add', 'test', '--phases', 'build,merge', '--', 'bun test']);
    await run(['gate', 'add', 'lint', '--phases', 'merge', '--', 'bun run lint']);

    const ordered = JSON.parse((await run(['gate', 'order', 'merge', 'lint', 'types', 'test', '--json'])).outputText()) as { pipeline: unknown; contentHash: string | null };

    expect([placedNames('build'), placedNames('review'), placedNames('merge')]).toEqual([['types', 'test'], ['types'], ['lint', 'types', 'test']]);
    expect(ordered.pipeline).toEqual(storedPipeline());
    expect(ordered.contentHash).toBe((await listed()).contentHash);
    expect(storedLogTextOf(repositoryDirectory)).toContain('"kind":"pipeline-gates-ordered","fields":{"phase":"merge","names":["lint","types","test"]}');
  });

  test('gate list in text names the phases of a gate that runs in only some, and marks a gate in every phase with none', async () => {
    await run(['gate', 'add', 'types', '--', 'bun run typecheck']);
    await run(['gate', 'add', 'test', '--phases', 'build,merge', '--', 'bun test']);
    await run(['gate', 'add', 'lint', '--phases', 'merge', '--', 'bun run lint']);

    const gateLines = (await run(['gate', 'list'])).outputText().split('\n').filter((line) => line.startsWith('  '));

    expect(gateLines).toEqual(['  types: bun run typecheck', '  test (runs in build, merge): bun test', '  lint (runs in merge): bun run lint']);
  });

  test.each([
    ['an unknown phase', ['gate', 'add', 'lint', '--phases', 'build,deploy', '--', 'bun run lint'], 'Name a phase: build, review, merge.'],
    ['a phase named twice', ['gate', 'add', 'lint', '--phases', 'merge,merge', '--', 'bun run lint'], 'Name each phase once in --phases.'],
    ['an order with no phase', ['gate', 'order', 'deploy', 'test'], 'Name a phase: build, review, merge.'],
    ['an order with no gate', ['gate', 'order', 'merge'], 'Name every gate the merge phase runs, in the new order.'],
    ['an order leaving a gate out', ['gate', 'order', 'merge', 'test'], 'The merge phase was not reordered: name each of types, test once, and no other gate.'],
    ['an order naming an unknown gate', ['gate', 'order', 'merge', 'test', 'lint'], 'There is no gate lint: the gates are types, test.'],
  ])('%s is refused at exit 1 with every file left as it was', async (_case, commandLine, named) => {
    await run(['gate', 'add', 'types', '--', 'bun run typecheck']);
    await run(['gate', 'add', 'test', '--', 'bun test']);
    const before = storedFiles();

    const refused = await runWithExitCode(commandLine);

    expect(refused.exitCode).toBe(1);
    expect(refused.context.errorText()).toContain(named);
    expect(storedFiles()).toEqual(before);
  });

  test('an unknown gate, and a write over a damaged version, are refused at exit 1 with every file left as it was', async () => {
    await run(['gate', 'add', 'test', '--', 'bun test']);
    const before = storedFiles();
    const unknown = await runWithExitCode(['gate', 'remove', 'lint']);
    expect(unknown.exitCode).toBe(1);
    expect(unknown.context.errorText()).toContain('There is no gate lint: the gates are test.');
    expect(storedFiles()).toEqual(before);

    writePipelineVersionText(workspace(), 2, '{ "formatVersion": 6 }\n');
    const malformedBefore = storedFiles();
    for (const verb of [['gate', 'none'], ['gate', 'list']]) {
      const refused = await runWithExitCode(verb);
      expect(refused.exitCode, verb.join(' ')).toBe(1);
      expect(refused.context.errorText()).toContain(pipelineVersionFilePathOf(workspace(), 2));
    }
    expect(storedFiles()).toEqual(malformedBefore);
  });

  test.each([
    ['~/.bun, which holds a bin folder', '~/.bun', 'holds a bin folder'],
    ['~/.bun/bin, a bin folder', '~/.bun/bin', 'holds a bin folder'],
    ['a folder holding one on PATH', '~/.local', 'folder on PATH'],
    ['a folder inside one on PATH', '/opt/example-tools/bin-cache', 'folder on PATH'],
    ['a relative path', 'cache', 'absolute or ~/ folder'],
  ])('gate add --writes refuses %s at exit 1 and writes nothing', async (_case, path, named) => {
    mkdirSync(join(repositoryDirectory, 'spec-home', '.bun', 'bin'), { recursive: true });
    const before  = storedFiles();
    const context = createCapturedCommandContext({
      currentDirectory:     repositoryDirectory,
      now:                  () => FROZEN_NOW,
      executableSearchPath: [join(repositoryDirectory, 'spec-home', '.local', 'bin'), '/opt/example-tools'],
    });

    expect(await runCommandLineWithHephaestusMoves(['gate', 'add', 'test', '--writes', '~/.bun/install/cache', '--writes', path, '--', 'bun test'], context)).toBe(1);
    expect(context.errorText()).toContain(named);
    expect(storedFiles()).toEqual(before);
  });

  test('under the win32 path module gate add --writes C:\\cache is stored and reads back', async () => {
    const context = createCapturedCommandContext({
      currentDirectory: repositoryDirectory,
      now:              () => FROZEN_NOW,
      platformPorts:    platformPortsFor('win32', PLATFORM_HOST_FACTS),
    });

    expect(await runCommandLineWithHephaestusMoves(['gate', 'add', 'test', '--writes', 'C:\\cache', '--writes', '~\\AppData\\cache', '--', 'bun test'], context)).toBe(0);
    expect(appliedDefinition().gates).toMatchObject([{ name: 'test', command: 'bun test', writesOutsideWorktree: ['C:\\cache', '~\\AppData\\cache'] }]);
    expect([placedNames('build'), placedNames('review'), placedNames('merge')]).toEqual([['test'], ['test'], ['test']]);
  });

  test('a line longer than the shell line port\'s limit is refused when stored, by gate add and gate prepare, and one at the limit is stored', async () => {
    const specPorts = defaultSpecPlatformPorts();
    const limitedShellLine = { ...specPorts.shellLine, lineLimitCharacters: 12 };
    const context = createCapturedCommandContext({
      currentDirectory: repositoryDirectory,
      now:              () => FROZEN_NOW,
      platformPorts:    { ...specPorts, shellLine: limitedShellLine },
    });
    const before = storedFiles();

    expect(await runCommandLineWithHephaestusMoves(['gate', 'add', 'test', '--', 'bun test --all'], context)).toBe(1);
    expect(await runCommandLineWithHephaestusMoves(['gate', 'prepare', 'install', '--', 'bun install --x'], context)).toBe(1);
    expect(context.errorText()).toContain('The command is 14 characters, and this machine\'s shell runs at most 12; nothing was stored.');
    expect(context.errorText()).toContain('The command is 15 characters, and this machine\'s shell runs at most 12; nothing was stored.');
    expect(storedFiles()).toEqual(before);
    expect(await runCommandLineWithHephaestusMoves(['gate', 'add', 'test', '--', 'bun test --a'], context)).toBe(0);
  });

  test('a command missing after -- is refused with the usage', async () => {
    const refused = await runWithExitCode(['gate', 'add', 'test', 'bun test']);
    expect(refused.exitCode).toBe(1);
    expect(refused.context.errorText()).toContain('Put the command after --.');
    expect(versionFileNames()).toEqual([]);
  });

  test('gate prepare --in and gate add --in store a project folder or a repository folder, and gate list names each', async () => {
    await run(['gate', 'add', 'docs', '--in', 'docs', '--', 'bun run docs']);
    await run(['gate', 'prepare', 'install', '--in', '/', '--', 'bun install --frozen-lockfile']);
    await run(['gate', 'add', 'verify', '--in', '/apps/example', '--', 'bun run verify']);

    const definition = appliedDefinition();
    expect(definition.prepareSteps).toMatchObject([{ name: 'install', command: 'bun install --frozen-lockfile', folder: '/' }]);
    expect(definition.gates).toMatchObject([{ name: 'docs', command: 'bun run docs', folder: 'docs' }, { name: 'verify', command: 'bun run verify', folder: '/apps/example' }]);
    const text = (await run(['gate', 'list'])).outputText();
    expect(text).toContain('  install (in /): bun install --frozen-lockfile');
    expect(text).toContain('  verify (in /apps/example): bun run verify');
  });

  test('a folder that leaves the repository is refused at exit 1 by gate prepare and gate add, and nothing is stored', async () => {
    for (const commandLine of [['gate', 'prepare', 'install', '--in', '../sibling'], ['gate', 'add', 'verify', '--in', '/../sibling']]) {
      const refused = await runWithExitCode([...commandLine, '--', 'bun install']);
      expect(refused.exitCode, commandLine.join(' ')).toBe(1);
      expect(refused.context.errorText()).toContain('leaves both');
    }
    expect(versionFileNames()).toEqual([]);
  });

  test('gate reach stores the repository paths and logs them, none clears them, and gate list prints them', async () => {
    await run(['gate', 'none']);
    await run(['gate', 'reach', '/packages/shared', '/bun.lock']);

    expect(storedBoardSettings()).toMatchObject({ reach: ['/packages/shared', '/bun.lock'] });
    expect(versionFileNames()).toEqual(['1.json']);
    expect(JSON.parse((await run(['gate', 'list', '--json'])).outputText())).toMatchObject({ reach: ['/packages/shared', '/bun.lock'] });
    expect((await run(['gate', 'list'])).outputText()).toContain('Reach: /packages/shared /bun.lock');
    expect(storedLogTextOf(repositoryDirectory)).toContain('"kind":"pipeline-reach-set","fields":{"paths":["/packages/shared","/bun.lock"]}');

    await run(['gate', 'reach', 'none']);
    expect(storedBoardSettings()).not.toHaveProperty('reach');
    expect(storedLogTextOf(repositoryDirectory)).toContain('"kind":"pipeline-reach-set","fields":{"paths":[]}');
  });

  test('gate reach with no pipeline stored writes only the board settings, and is refused for a path that is not the repository\'s or is named twice', async () => {
    await run(['gate', 'reach', '/packages/shared']);
    expect(storedBoardSettings()).toEqual({ formatVersion: 1, reach: ['/packages/shared'] });
    expect(versionFileNames()).toEqual([]);

    await run(['gate', 'none']);
    const before = storedFiles();
    for (const words of [['packages/shared'], ['/'], ['/../sibling'], ['/bun.lock', '/bun.lock'], []]) {
      expect((await runWithExitCode(['gate', 'reach', ...words])).exitCode, words.join(' ')).toBe(1);
    }
    expect(storedFiles()).toEqual(before);
  });
});
