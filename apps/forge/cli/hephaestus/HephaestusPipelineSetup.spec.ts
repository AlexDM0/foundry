/**
 * One pipeline setup end to end, in-process: User's `pipeline` verbs, a DrivePass launching the pipeline agent under the fake agent, and the
 * agent's verbs relayed under its job, from the first snapshot to Apply.
 */
import { existsSync, readFileSync } from 'node:fs';
import {
  afterEach,
  beforeEach,
  expect,
  test
} from 'bun:test';

import { PipelineSetupFile }                                         from '../../src/adapters/pipeline/PipelineSetupFile.ts';
import type { PipelineDraftRecord }                                  from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { PipelineSetup }                                        from '../../src/domain/tracker-model/@types/PipelineSetup.ts';
import type { DrivePass }                                            from '../../src/services/hephaestus/DrivePass.ts';
import { HatchInbox }                                                from '../../src/services/hephaestus/HatchInbox.ts';
import { jobFolderIn }                                               from '../../src/services/hephaestus/HephaestusFiles.ts';
import { localStoreLayoutOf }                                        from '../../src/services/tracker/LocalStoreLayout.ts';
import { requireWorkspace }                                          from '../../src/services/tracker/Workspace.ts';
import { createScratchDrivePass }                                    from '../../src/testing/DrivePassHarness.ts';
import { fakeAgentAdapter, fakeStartedLine }                         from '../../src/testing/FakeAgentAdapter.ts';
import { fakeGateConfinement }                                       from '../../src/testing/FakeGateConfinement.ts';
import { detailsLoggerOf }                                           from '../../src/testing/LoggedDetails.ts';
import { nativePlatformPorts }                                       from '../../src/testing/NativePlatformPorts.ts';
import { useRecordedGit }                                            from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_MAIN_LINE }                                   from '../../src/testing/RecordedGitFlow.ts';
import { useRecordedTalosStages }                                    from '../../src/testing/RecordedTalosStages.ts';
import { createScratchDirectory, removeScratchDirectory }            from '../../src/testing/ScratchWorkspace.ts';
import { talosChildReadingsWith }                                    from '../../src/testing/TalosChildReadings.ts';
import { describeWhenRecorded, EVERY_RECORDING_REQUIREMENT }         from '../../src/testing/ToolGuard.ts';
import { waitUntil }                                                 from '../../src/testing/WaitUntil.ts';
import type { CommandContext }                                       from '../CommandContext.ts';
import { runCommandLine }                                            from '../Main.ts';
import { type CapturedCommandContext, createCapturedCommandContext } from '../testing/CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }                    from '../testing/InitializedScratchRepository.ts';
import { storedProgressOf }                                          from '../testing/StoredProgress.ts';
import { HephaestusWording }                                         from './HephaestusWording.ts';

const recordedGit = useRecordedGit();

const SPEC_CLOCK = (): Date => new Date('2026-11-12T09:00:00Z');

const SPEC_STAMP = '2026-11-12T10:00:00+01:00';

const CONSTITUTION_TEXT = '# Example Agency\n\n## Rules\n- Keep the basket page fast.\n';

const MESSAGES_THE_AGENT_READS = 12;

/** The agent's session starts, then reads every message the record's moves send it, until the spec ends. */
const LISTENING_SESSION = fakeAgentAdapter([
  { kind: 'print', line: fakeStartedLine('fake-pipeline-agent') },
  ...Array.from({ length: MESSAGES_THE_AGENT_READS }, () => ({ kind: 'await-line' as const })),
]);

const world = useRecordedTalosStages(nativePlatformPorts());
let repositoryDirectory = '';
let monitorFolder = '';
let hephaestusLog: string[] = [];
let drivePass: DrivePass | null = null;

function userContext(): CapturedCommandContext {
  return createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: SPEC_CLOCK, platformPorts: world.ports });
}

async function run(commandLineArguments: readonly string[], context: CapturedCommandContext = userContext()): Promise<CapturedCommandContext> {
  const exitCode = await runCommandLine(commandLineArguments, context);
  expect(exitCode, `\`${commandLineArguments.join(' ')}\` failed: ${context.errorText()}`).toBe(0);
  return context;
}

/** A command line in the pipeline agent's session: under its job it writes a Hatch request and, with no reply yet, prints `queued`. */
async function relayAsTheAgent(jobId: string, commandLineArguments: readonly string[]): Promise<void> {
  const context: CapturedCommandContext & Required<Pick<CommandContext, 'job'>> = {
    ...userContext(),
    job: {
      jobId, hatchDirectory: HatchInbox.hatchDirectoryOf(repositoryDirectory, jobId), replyTries: 1, replyIntervalMilliseconds: 10
    },
  };
  expect((await run(commandLineArguments, context)).outputText()).toStartWith('queued ');
  drivePass?.wake(true);
  await drivePass?.idle();
}

function setupRecord(): PipelineSetup {
  const reading = PipelineSetupFile.read(localStoreLayoutOf(requireWorkspace(repositoryDirectory)).pipelineSetupRecordPath);
  if (reading.verdict !== 'readable') throw new Error(`no readable setup record: ${JSON.stringify(reading)}`);
  return reading.setup;
}

function setupDraft(): PipelineDraftRecord {
  return JSON.parse(readFileSync(localStoreLayoutOf(requireWorkspace(repositoryDirectory)).pipelineDraftRecordPath, 'utf8')) as PipelineDraftRecord;
}

async function untilTheAgentSessionIsLive(jobId: string): Promise<void> {
  const jobFolder = jobFolderIn(requireWorkspace(repositoryDirectory).trackerDirectory, jobId);
  await waitUntil(async () => {
    drivePass?.wake(true);
    await drivePass?.idle();
    return talosChildReadingsWith(world.ports, requireWorkspace(repositoryDirectory).trackerDirectory).livenessOf(jobFolder, 1).verdict === 'live';
  }, () => `the pipeline agent's session being spawned: ${hephaestusLog.join('\n')}`);
}

beforeEach(async () => {
  repositoryDirectory = await createInitializedRecordedGitRepository('pipeline-setup', ['--project', 'Example Agency'], SPEC_CLOCK, recordedGit);
  recordedGit.enterFlowStage('tracker ready', repositoryDirectory);
  monitorFolder = createScratchDirectory('pipeline-setup-monitor');
  hephaestusLog = [];
  drivePass = createScratchDrivePass({
    platformPorts:     { ...world.ports, gateConfinement: fakeGateConfinement('unconfined-by-design') },
    processStarts:     world.processStarts,
    workspace:         requireWorkspace(repositoryDirectory),
    now:               () => new Date(Date.parse(SPEC_STAMP)),
    formatStamp:       () => SPEC_STAMP,
    talosConnection:   () => world.connectionFor(requireWorkspace(repositoryDirectory).trackerDirectory),
    agentAdapter:      LISTENING_SESSION,
    monitorFolder,
    mainLine:          RECORDED_FLOW_MAIN_LINE,
    log:               detailsLoggerOf(hephaestusLog),
    decisionWordingOf: (draft) => HephaestusWording.decisionWordingOf(draft, LISTENING_SESSION),
    launchTextOf:      (job, facts) => HephaestusWording.launchTextOf(job, facts, LISTENING_SESSION.promptFills),
  });
});

afterEach(async () => {
  await drivePass?.stop();
  drivePass = null;
  removeScratchDirectory(monitorFolder);
  removeScratchDirectory(repositoryDirectory);
});

describeWhenRecorded(EVERY_RECORDING_REQUIREMENT, 'one setup end to end', () => {
  test('the agent\'s relayed finding, question, constitution and proposal and User\'s answer bring S1 to an Apply that waits for its commit', async () => {
    await run(['pipeline', 'setup', '--agent', process.execPath, '--billing', 'subscription']);
    const { agentJobId } = setupRecord();
    if (agentJobId === null) throw new Error('the setup start launched no pipeline agent');
    await untilTheAgentSessionIsLive(agentJobId);
    expect(setupRecord().snapshotCommit).not.toBeNull();

    await relayAsTheAgent(agentJobId, ['pipeline', 'finding', '--', JSON.stringify({
      topic: 'scripts', label: 'Tests', value: 'bun test', sourcePaths: ['package.json']
    })]);
    await relayAsTheAgent(agentJobId, ['pipeline', 'ask', '--', JSON.stringify({
      step: 'research', question: 'Is the test run a gate?', options: ['Yes', 'No'], recommended: ['a']
    })]);
    await run(['pipeline', 'answer', 'S1', 'Q1', 'a']);
    await relayAsTheAgent(agentJobId, ['pipeline', 'ready', 'research']);
    await run(['pipeline', 'continue', 'S1', 'research']);
    await relayAsTheAgent(agentJobId, ['pipeline', 'draft-constitution', '--', JSON.stringify({ markdown: CONSTITUTION_TEXT })]);
    await relayAsTheAgent(agentJobId, ['pipeline', 'ready', 'constitution']);
    await run(['pipeline', 'continue', 'S1', 'constitution']);
    await relayAsTheAgent(agentJobId, ['pipeline', 'propose', '--', JSON.stringify({
      edits: [{
        kind: 'define-gate',
        gate: {
          name: 'test', folder: null, command: 'bun test', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
        },
        placeInGateStep: 'build-gates',
      }],
    })]);
    await relayAsTheAgent(agentJobId, ['pipeline', 'ready', 'pipeline']);
    await run(['pipeline', 'continue', 'S1', 'pipeline']);

    const beforeApply = setupRecord();
    const draft = setupDraft();
    expect(beforeApply.findings.map((finding) => finding.label)).toEqual(['Tests']);
    expect(beforeApply.questions.map((question) => question.answer)).toEqual([expect.objectContaining({ letters: ['a'] })]);
    expect(draft.boardDocumentChanges).toMatchObject([{ document: { kind: 'constitution' }, change: { kind: 'write', markdown: CONSTITUTION_TEXT } }]);
    expect(draft.definition.gates.map((gate) => gate.name)).toContain('test');
    expect(beforeApply.currentStep).toBe('apply');

    await run(['pipeline', 'apply', 'S1', '--revision', String(draft.revision), '--resume']);

    expect(setupRecord().applyRequest).toEqual({
      draftRevision: draft.revision, resumesBoard: true, through: 'command-line', commitJobId: null, state: 'committing', reason: null
    });
    expect(existsSync(localStoreLayoutOf(requireWorkspace(repositoryDirectory)).pipelineRecordPath)).toBe(false);
    expect((storedProgressOf(repositoryDirectory).jobs ?? []).find((job) => job.id === agentJobId)?.kind).toBe('pipeline-agent');
  });
});
