/**
 * The drive stage 8's integration twins walk a setup on: a scratch board on recorded git shared with its processes, a real scratch Talos,
 * and Hephaestus passes whose fake sessions are real child processes. A spec calls it once at its top level, beside `useRecordedGit`.
 */
import { afterEach, beforeEach, expect } from 'bun:test';

import type { AgentLaunchRequest }                                                from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import type { PlatformPorts }                                                     from '../../src/lib/platform-ports/PlatformPortsFor.ts';
import type { DrivePass }                                                         from '../../src/services/hephaestus/DrivePass.ts';
import { requireWorkspace }                                                       from '../../src/services/tracker/Workspace.ts';
import { createScratchDrivePass, type ScratchBoardTalos, startScratchBoardTalos } from '../../src/testing/DrivePassHarness.ts';
import { type FakeAgentStep, fakeAgentAdapter }                                   from '../../src/testing/FakeAgentAdapter.ts';
import { inheritedEnvironment }                                                   from '../../src/testing/InheritedEnvironment.ts';
import { detailsLoggerOf }                                                        from '../../src/testing/LoggedDetails.ts';
import { nativePlatformPorts }                                                    from '../../src/testing/NativePlatformPorts.ts';
import { stopProcessesReachingInto }                                              from '../../src/testing/ProcessesInFolder.ts';
import type { RecordedGit }                                                       from '../../src/testing/RecordedGit.ts';
import { RECORDED_FLOW_MAIN_LINE }                                                from '../../src/testing/RecordedGitFlow.ts';
import {
  portsResolvingTheRecordedGit,
  type SharedRecordedGitFlow,
  shareRecordedGitFlow,
  withRecordedGitFirstOnPath
} from '../../src/testing/RecordedGitProgram.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../src/testing/ScratchWorkspace.ts';
import { waitUntil }                                      from '../../src/testing/WaitUntil.ts';
import { runCommandLine }                                 from '../Main.ts';
import { HephaestusWording }                              from '../hephaestus/HephaestusWording.ts';
import { createCapturedCommandContext }                   from './CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }         from './InitializedScratchRepository.ts';
import type { SetupWalkDrive }                            from './SetupWalk.ts';

const SPEC_CLOCK = (): Date => new Date('2026-09-18T20:11:03Z');

/** `stopThePass` runs first at each case's end, so no pass outlives the folders it drives. */
export function useRealTalosSetupDrive(recordedGit: RecordedGit, stopThePass: () => Promise<void>): SetupWalkDrive {
  const nativePorts = nativePlatformPorts();
  let ports: PlatformPorts = nativePorts;
  let recordedFlow: SharedRecordedGitFlow | null = null;
  let repositoryDirectory = '';
  let monitorFolder = '';
  let hephaestusLog: string[] = [];
  let boardTalos: ScratchBoardTalos | null = null;
  let launchRequests: AgentLaunchRequest[] = [];

  function requireRecordedFlow(): SharedRecordedGitFlow {
    if (recordedFlow === null) throw new Error('the case shares no recorded git flow');
    return recordedFlow;
  }

  beforeEach(async () => {
    repositoryDirectory = await createInitializedRecordedGitRepository('board-setup', ['--project', 'Example Agency'], SPEC_CLOCK, recordedGit);
    monitorFolder = createScratchDirectory('h');
    hephaestusLog = [];
    launchRequests = [];
    recordedGit.enterFlowStage('tracker ready', repositoryDirectory);
    recordedFlow = shareRecordedGitFlow(recordedGit);
    ports = portsResolvingTheRecordedGit(nativePorts, recordedFlow);
  });

  afterEach(async () => {
    await stopThePass();
    boardTalos = null;
    await stopProcessesReachingInto(repositoryDirectory);
    removeScratchDirectory(monitorFolder);
    removeScratchDirectory(repositoryDirectory);
    const flowOfTheCase = requireRecordedFlow();
    recordedFlow = null;
    flowOfTheCase.requireEveryCallAnswered();
  });

  async function run(commandLineArguments: readonly string[]): Promise<void> {
    const context  = createCapturedCommandContext({ currentDirectory: repositoryDirectory, now: SPEC_CLOCK, platformPorts: ports });
    const exitCode = await runCommandLine(commandLineArguments, context);
    expect(exitCode, `\`${commandLineArguments.join(' ')}\` failed: ${context.errorText()}`).toBe(0);
  }

  async function drivePassPlaying(steps: readonly FakeAgentStep[]): Promise<DrivePass> {
    const workspace = requireWorkspace(repositoryDirectory);
    boardTalos ??= await startScratchBoardTalos({
      workspace, platformPorts: ports, monitorFolder, log: detailsLoggerOf(hephaestusLog)
    });
    const adapter = fakeAgentAdapter(steps);
    return createScratchDrivePass({
      platformPorts:   ports,
      workspace,
      now:             SPEC_CLOCK,
      talosConnection: boardTalos.connection,
      agentAdapter:    {
        ...adapter,
        planOf: (request) => {
          launchRequests.push(request);
          return adapter.planOf(request);
        },
      },
      monitorFolder,
      inheritedEnvironment: withRecordedGitFirstOnPath(inheritedEnvironment(), requireRecordedFlow()),
      mainLine:             RECORDED_FLOW_MAIN_LINE,
      decisionWordingOf:    (draft) => HephaestusWording.decisionWordingOf(draft, fakeAgentAdapter()),
      redHandoffMessageOf:  HephaestusWording.redHandoffMessageOf,
      nextGatesLinesOf:     HephaestusWording.nextGatesLinesOf,
      launchTextOf:         (job, facts) => HephaestusWording.launchTextOf(job, facts, adapter.promptFills),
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

  return {
    repositoryDirectory: () => repositoryDirectory,
    ports:               () => ports,
    launchRequests:      () => launchRequests,
    run,
    drivePassPlaying,
    passUntil,
  };
}
