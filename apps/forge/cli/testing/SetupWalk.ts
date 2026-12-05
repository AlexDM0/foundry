/**
 * The walk of a pipeline setup that stage 8's end to end specs share, on a build job drive: User's `pipeline` verbs, the pipeline agent's
 * verbs relayed under its job through the Hatch, one Hephaestus pass driving both, and its stop and start again between two passes.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join }                     from 'node:path';

import { expect } from 'bun:test';

import { PipelineSetupFile }                                         from '../../src/adapters/pipeline/PipelineSetupFile.ts';
import type { PipelineDraftRecord }                                  from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { DraftEdit }                                            from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { PipelineSetup }                                        from '../../src/domain/tracker-model/@types/PipelineSetup.ts';
import type { AgentLaunchRequest }                                   from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import type { PlatformPorts }                                        from '../../src/lib/platform-ports/PlatformPortsFor.ts';
import type { DrivePass }                                            from '../../src/services/hephaestus/DrivePass.ts';
import { HatchInbox }                                                from '../../src/services/hephaestus/HatchInbox.ts';
import { jobFolderIn }                                               from '../../src/services/hephaestus/HephaestusFiles.ts';
import { PIPELINE_AGENT_SNAPSHOT_FOLDER }                            from '../../src/services/hephaestus/PipelineAgentSessions.ts';
import { localStoreLayoutOf }                                        from '../../src/services/tracker/LocalStoreLayout.ts';
import { requireWorkspace }                                          from '../../src/services/tracker/Workspace.ts';
import { PRODUCT_NAMES }                                             from '../../src/shared/constants/ProductNames.ts';
import { type FakeAgentStep, fakeStartedLine }                       from '../../src/testing/FakeAgentAdapter.ts';
import type { RecordedGit }                                          from '../../src/testing/RecordedGit.ts';
import { talosChildReadingsWith }                                    from '../../src/testing/TalosChildReadings.ts';
import type { CommandContext }                                       from '../CommandContext.ts';
import { runCommandLine }                                            from '../Main.ts';
import type { createBuildJobDrive }                                  from './BuildJobDrive.ts';
import { type CapturedCommandContext, createCapturedCommandContext } from './CapturedCommandContext.ts';

/** What the walk drives a setup on: a scratch board, its commands, and Hephaestus passes over recorded or real Talos. */
export interface SetupWalkDrive {
  repositoryDirectory: () => string;
  ports:               () => PlatformPorts;
  launchRequests:      () => readonly AgentLaunchRequest[];
  run:                 (commandLineArguments: readonly string[]) => Promise<unknown>;
  drivePassPlaying:    (steps: readonly FakeAgentStep[]) => Promise<DrivePass>;
  passUntil:           (drivePass: DrivePass, holds: () => boolean, what: string) => Promise<void>;
}

/** The constitution the pipeline agent drafts, which Apply commits as `forge/constitution.md`. */
export const SETUP_CONSTITUTION_TEXT = '# Example Agency\n\n## Rules\n- Keep the basket page fast.\n';

/** The setup's one record, the first a board opens. */
export const SETUP_ID = 'S1';

const MESSAGES_A_SESSION_READS = 24;

/** Every session starts and then reads the messages Hephaestus sends it until the spec stops the pass, the builder's among them. */
const LISTENING_SESSION: readonly FakeAgentStep[] = [
  { kind: 'print', line: fakeStartedLine('fake-session') },
  ...Array.from({ length: MESSAGES_A_SESSION_READS }, () => ({ kind: 'await-line' as const })),
];

/** The two gates the pipeline agent proposes for Build gates: one in a folder and one that reaches the network. */
const PROPOSED_BUILD_GATES = [
  {
    name: 'types', folder: 'apps', command: 'bun run typecheck', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: []
  },
  {
    name: 'tests', folder: null, command: 'bun test', fixCommand: null, network: { kind: 'reaches', domains: ['registry.npmjs.org'] }, writesOutsideWorktree: [], definedBy: []
  },
];

/** The walk on a build job drive, behind recorded Talos stages. */
export function setupWalkDriveOf(drive: ReturnType<typeof createBuildJobDrive>): SetupWalkDrive {
  const { buildCase } = drive;
  return {
    repositoryDirectory: () => buildCase.repositoryDirectory,
    ports:               () => buildCase.ports,
    launchRequests:      () => buildCase.launchRequests,
    run:                 drive.run,
    drivePassPlaying:    drive.drivePassPlaying,
    passUntil:           drive.passUntil,
  };
}

export function createSetupWalk(drive: SetupWalkDrive, recordedGit: RecordedGit) {
  const { run } = drive;
  let drivePass: DrivePass | null = null;

  function workspace(): ReturnType<typeof requireWorkspace> {
    return requireWorkspace(drive.repositoryDirectory());
  }

  function setupRecord(): PipelineSetup {
    const reading = PipelineSetupFile.read(localStoreLayoutOf(workspace()).pipelineSetupRecordPath);
    if (reading.verdict !== 'readable') throw new Error(`no readable setup record: ${JSON.stringify(reading)}`);
    return reading.setup;
  }

  function setupDraft(): PipelineDraftRecord {
    return JSON.parse(readFileSync(localStoreLayoutOf(workspace()).pipelineDraftRecordPath, 'utf8')) as PipelineDraftRecord;
  }

  function agentJobId(): string {
    const { agentJobId: jobId } = setupRecord();
    if (jobId === null) throw new Error('the setup launched no pipeline agent');
    return jobId;
  }

  async function startPass(): Promise<DrivePass> {
    drivePass ??= await drive.drivePassPlaying(LISTENING_SESSION);
    return drivePass;
  }

  async function passOnce(): Promise<void> {
    drivePass?.wake(true);
    await drivePass?.idle();
  }

  async function passUntil(holds: () => boolean, what: string): Promise<void> {
    await drive.passUntil(await startPass(), holds, what);
  }

  async function untilTheAgentSessionIsLive(): Promise<void> {
    const jobFolder = jobFolderIn(workspace().trackerDirectory, agentJobId());
    await passUntil(() => talosChildReadingsWith(drive.ports(), workspace().trackerDirectory).livenessOf(jobFolder, 1).verdict === 'live', 'the pipeline agent\'s session');
  }

  /** A command line in the pipeline agent's session: under its job it writes a Hatch request, which the next pass serves. */
  async function relayAsTheAgent(commandLineArguments: readonly string[]): Promise<void> {
    const jobId = agentJobId();
    const context: CapturedCommandContext & Required<Pick<CommandContext, 'job'>> = {
      ...createCapturedCommandContext({ currentDirectory: drive.repositoryDirectory(), platformPorts: drive.ports() }),
      job: {
        jobId, hatchDirectory: HatchInbox.hatchDirectoryOf(drive.repositoryDirectory(), jobId), replyTries: 1, replyIntervalMilliseconds: 10
      },
    };
    const exitCode = await runCommandLine(commandLineArguments, context);
    expect(exitCode, `\`${commandLineArguments.join(' ')}\` failed: ${context.errorText()}`).toBe(0);
    expect(context.outputText()).toStartWith('queued ');
    await passOnce();
  }

  /** The agent says the step's work is done, and User presses its Continue. */
  async function continueStep(step: 'research' | 'constitution' | 'pipeline'): Promise<void> {
    await relayAsTheAgent(['pipeline', 'ready', step]);
    await run(['pipeline', 'continue', SETUP_ID, step]);
  }

  /** An empty board's setup opens at Billing with the agent named; Billing's Continue launches the pipeline agent. */
  async function startAtBilling(): Promise<void> {
    await run(['pipeline', 'setup', '--agent', process.execPath]);
    expect(setupRecord()).toMatchObject({ currentStep: 'billing', billing: null, agentJobId: null });
    await run(['pipeline', 'billing', SETUP_ID, 'subscription']);
    await run(['pipeline', 'continue', SETUP_ID, 'billing']);
    await startPass();
    await untilTheAgentSessionIsLive();
  }

  async function walkResearch(): Promise<void> {
    await relayAsTheAgent(['pipeline', 'finding', '--', JSON.stringify({
      topic: 'scripts', label: 'Tests', value: 'bun test', sourcePaths: ['package.json']
    })]);
    await continueStep('research');
  }

  async function draftTheConstitution(): Promise<void> {
    await relayAsTheAgent(['pipeline', 'draft-constitution', '--', JSON.stringify({ markdown: SETUP_CONSTITUTION_TEXT })]);
  }

  async function walkConstitution(): Promise<void> {
    await draftTheConstitution();
    await continueStep('constitution');
  }

  /** The agent proposes the two Build gates, with the further edits a walk names, and User continues to Apply. */
  async function walkPipeline(furtherEdits: readonly DraftEdit[] = []): Promise<void> {
    const edits = [...PROPOSED_BUILD_GATES.map((gate) => ({ kind: 'define-gate', gate, placeInGateStep: 'build-gates' })), ...furtherEdits];
    await relayAsTheAgent(['pipeline', 'propose', '--', JSON.stringify({ edits })]);
    await continueStep('pipeline');
    expect(setupRecord().currentStep).toBe('apply');
  }

  /** "Apply pipeline" with Resume, then passes until the main line's Airlock landed the commit and stage 2 closed the record. */
  async function applyAndLand(): Promise<void> {
    await run(['pipeline', 'apply', SETUP_ID, '--revision', String(setupDraft().revision), '--resume']);
    await passUntil(() => PipelineSetupFile.read(localStoreLayoutOf(workspace()).pipelineSetupRecordPath).verdict === 'absent', 'the Apply landed');
    const snapshot = join(drive.repositoryDirectory(), PRODUCT_NAMES.WORKTREES_FOLDER, PIPELINE_AGENT_SNAPSHOT_FOLDER, SETUP_ID);
    await passUntil(() => !existsSync(snapshot), 'the setup\'s snapshot removed once its pipeline agent stopped');
  }

  /** The paths each commit forge made staged, in the order it made them. */
  function committedPaths(): string[][] {
    return recordedGit.flowCalls().filter((call) => call[0] === 'add' && call[1] === '--').map((call) => call.slice(2));
  }

  /** The subject of each commit forge made, in the order it made them. */
  function commitSubjects(): string[] {
    return recordedGit.flowCalls().filter((call) => call[0] === 'commit').map((call) => call.at(-1) ?? '');
  }

  /** A command User runs that forge refuses: its exit code and its sentence. */
  async function refusalOf(commandLineArguments: readonly string[]): Promise<{ exitCode: number; errorText: string }> {
    const context = createCapturedCommandContext({ currentDirectory: drive.repositoryDirectory(), platformPorts: drive.ports() });
    const exitCode = await runCommandLine(commandLineArguments, context);
    return { exitCode, errorText: context.errorText() };
  }

  async function untilTheFirstBuilderLaunches(): Promise<void> {
    await passUntil(() => drive.launchRequests().some((request) => (request.reportSchema as { title?: string } | null)?.title === 'builder report'), 'the builder\'s launch');
  }

  /** Hephaestus stops; the next pass is a new one, as after a restart. */
  async function stop(): Promise<void> {
    await drivePass?.stop();
    drivePass = null;
  }

  return {
    setupRecord,
    setupDraft,
    startPass,
    relayAsTheAgent,
    continueStep,
    startAtBilling,
    walkResearch,
    draftTheConstitution,
    walkConstitution,
    walkPipeline,
    applyAndLand,
    committedPaths,
    commitSubjects,
    refusalOf,
    untilTheFirstBuilderLaunches,
    untilTheAgentSessionIsLive,
    stop,
  };
}
