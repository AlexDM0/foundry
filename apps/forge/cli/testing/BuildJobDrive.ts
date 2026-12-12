/**
 * The drive of a build job behind the Talos boundary that the build job specs share: a scratch board at the flow stage `tracker ready`, a
 * Hephaestus pass over `src/testing/RecordedTalosStages.ts`, fake sessions that commit and report, and the reads a case makes of the store.
 * A spec calls `createBuildJobDrive` once at its top level, beside the hooks of `useRecordedGit` and `useRecordedTalosStages` it is given.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join }                                  from 'node:path';

import { expect } from 'bun:test';

import type { Job, JobState }                          from '../../src/domain/tracker-model/@types/Job.ts';
import type { DraftEdit }                              from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { AgentPair }                              from '../../src/domain/tracker-model/@types/Ticket.ts';
import type { Board }                                  from '../../src/domain/tracker-model/Board.ts';
import type { AgentStepKey }                           from '../../src/domain/tracker-model/constants/PipelineDefaults.ts';
import type { AgentAdapter }                           from '../../src/lib/agent-launch/AgentAdapter.ts';
import type { AgentLaunchRequest }                     from '../../src/lib/agent-launch/AgentLaunchRequest.ts';
import type { GateConfinement }                        from '../../src/lib/gate-confinement/GateConfinement.ts';
import type { DrivePass }                              from '../../src/services/hephaestus/DrivePass.ts';
import { jobFolderIn }                                 from '../../src/services/hephaestus/HephaestusFiles.ts';
import { highestStoredVersionNumberOf }                from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }                            from '../../src/services/tracker/Workspace.ts';
import { createScratchDrivePass, seatbeltThatApplies } from '../../src/testing/DrivePassHarness.ts';
import {
  type FakeAgentStep,
  FAKE_HEAD_PLACEHOLDER,
  fakeAgentAdapter,
  fakeResultLine,
  fakeStartedLine
} from '../../src/testing/FakeAgentAdapter.ts';
import { reviewerReportOf }     from '../../src/testing/FakeReportingSessions.ts';
import { inheritedEnvironment } from '../../src/testing/InheritedEnvironment.ts';
import { detailsLoggerOf }      from '../../src/testing/LoggedDetails.ts';
import type { RecordedGit }     from '../../src/testing/RecordedGit.ts';
import {
  RECORDED_FLOW_COMMITS,
  RECORDED_FLOW_CONFLICT,
  RECORDED_FLOW_MAIN_LINE,
  type RecordedFlowCommitStageName,
  type RecordedFlowStageName
} from '../../src/testing/RecordedGitFlow.ts';
import type { RecordedTalosStages }                                  from '../../src/testing/RecordedTalosStages.ts';
import { createScratchDirectory, removeScratchDirectory }            from '../../src/testing/ScratchWorkspace.ts';
import { appliedAgentStepNameOf, writeNextPipelineVersion }          from '../../src/testing/StoredPipelineRecords.ts';
import { waitUntil }                                                 from '../../src/testing/WaitUntil.ts';
import { runCommandLine }                                            from '../Main.ts';
import { HephaestusWording }                                         from '../hephaestus/HephaestusWording.ts';
import { type CapturedCommandContext, createCapturedCommandContext } from './CapturedCommandContext.ts';
import { createInitializedRecordedGitRepository }                    from './InitializedScratchRepository.ts';
import { storedLogTextOf }                                           from './StoredLogText.ts';

export const SPEC_CLOCK = (): Date => new Date('2026-09-18T20:11:03Z');
export const RED_TESTS_LINE = 'echo expected 2, received 3; exit 1';
/** Every gate name a spec here adds, claimed on HEAD by default: a claim for a gate the board lacks is ignored. */
export const CLAIMED_GATE_NAMES = ['checks', 'types', 'tests', 'lint'];
/** The Acceptance items of the ticket body template that `ticket add` files, which the builder's and the reviewer's reports account for. */
const FILED_TICKET_ACCEPTANCE_LABELS = ['A1', 'A2'];
/** The worktree each of two tickets builds in, and the flow stage its builder's commit moves the recorded git on to. */
const COMMIT_STAGE_OF_TWO_TICKET_WORKTREES: readonly (readonly [string, RecordedFlowCommitStageName])[] = [
  ['/ticket-001', 'tree changed'],
  ['/ticket-002', 'second tree changed'],
];

/** What one case of a build job spec holds; the drive's reset starts each case afresh, and a case may replace any of it. */
export interface BuildJobCase {
  repositoryDirectory:        string;
  ports:                      RecordedTalosStages['ports'];
  monitorFolder:              string;
  hephaestusLog:              string[];
  buildStates:                string[];
  launchRequests:             AgentLaunchRequest[];
  afterEachLaunchPlan:        (request: AgentLaunchRequest) => void;
  afterEachHoldPhase:         (board: Board) => void;
  sessionStepsOfReportTitle:  Readonly<Record<string, readonly FakeAgentStep[]>>;
  jobsNotingStateAssignments: WeakSet<object>;
}

export interface LoggedEntry {
  kind:   string;
  jobId?: string;
  fields: Record<string, unknown>;
}

export interface BuildJobDriveSettings {
  readonly recordedGit:          RecordedGit;
  readonly world:                RecordedTalosStages;
  /** Whether the board's Assistant is on; a new board has it off. */
  readonly assistant:            'on' | 'off';
  /** The launch's texts as forge words them, for a spec that reads a role brief; the harness's example texts where absent. */
  readonly wording?:             'forge';
  /** Awaited before each drive pass the drive makes, so a case's setup that must follow its gates, as filing its ticket, runs first. */
  readonly beforeEachDrivePass?: () => Promise<void>;
}

export function createBuildJobDrive({
  recordedGit, world, assistant, wording, beforeEachDrivePass
}: BuildJobDriveSettings) {
  const buildCase: BuildJobCase = {
    repositoryDirectory:        '',
    ports:                      world.ports,
    monitorFolder:              '',
    hephaestusLog:              [],
    buildStates:                [],
    launchRequests:             [],
    afterEachLaunchPlan:        () => undefined,
    afterEachHoldPhase:         () => undefined,
    sessionStepsOfReportTitle:  {},
    jobsNotingStateAssignments: new WeakSet<object>(),
  };

  async function reset(): Promise<void> {
    buildCase.ports = world.ports;
    world.scriptLine(RED_TESTS_LINE, { exitCode: 1, output: 'expected 2, received 3\n' });
    buildCase.repositoryDirectory = await createInitializedRecordedGitRepository('build-job', ['--project', 'Example Agency'], SPEC_CLOCK, recordedGit);
    recordedGit.enterFlowStage('tracker ready', buildCase.repositoryDirectory);
    buildCase.monitorFolder = createScratchDirectory('h');
    buildCase.hephaestusLog = [];
    buildCase.buildStates = [];
    buildCase.launchRequests = [];
    buildCase.afterEachLaunchPlan = () => undefined;
    buildCase.afterEachHoldPhase = () => undefined;
    buildCase.sessionStepsOfReportTitle = {};
    buildCase.jobsNotingStateAssignments = new WeakSet<object>();
  }

  function removeCaseFolders(): void {
    removeScratchDirectory(buildCase.monitorFolder);
    removeScratchDirectory(buildCase.repositoryDirectory);
  }

  async function run(commandLineArguments: readonly string[]): Promise<CapturedCommandContext> {
    const context  = createCapturedCommandContext({ currentDirectory: buildCase.repositoryDirectory, now: SPEC_CLOCK, platformPorts: buildCase.ports });
    const exitCode = await runCommandLine(commandLineArguments, context);
    expect(exitCode, `\`${commandLineArguments.join(' ')}\` failed: ${context.errorText()}`).toBe(0);
    return context;
  }

  function trackerDirectory(): string {
    return requireWorkspace(buildCase.repositoryDirectory).trackerDirectory;
  }

  function noteBuildState(state: string): void {
    if (buildCase.buildStates.at(-1) !== state) buildCase.buildStates.push(state);
  }

  /** Turns the job's `state` into an accessor, so every move the hold makes is noted however briefly the job stands in it. */
  function noteEveryStateAssignmentOf(job: Readonly<Job>): void {
    let { state } = job;
    Object.defineProperty(job, 'state', {
      enumerable:   true,
      configurable: true,
      get:          () => state,
      set:          (movedState: JobState) => {
        state = movedState;
        noteBuildState(movedState);
      },
    });
    buildCase.jobsNotingStateAssignments.add(job);
  }

  /**
   * Every state the first build job moved through, each recorded once in order; `ended` once it left the board. Each hold reads a fresh
   * board, so the job's stored state is read once, where the hold first shows it, and every move after that is noted as it is assigned.
   */
  function recordBuildStateChanges(_phase: string, board: Board): void {
    const buildJob = board.jobs().find((job) => job.kind === 'build' && job.attempt === 1);
    if (buildJob === undefined) {
      if (buildCase.buildStates.length > 0) noteBuildState('ended');
      return;
    }
    if (!buildCase.jobsNotingStateAssignments.has(buildJob)) {
      noteBuildState(buildJob.state);
      noteEveryStateAssignmentOf(buildJob);
    }
  }

  /**
   * A session whose report title a case names in `sessionStepsOfReportTitle` plays those steps. Any other reviewer only waits: played at once,
   * it would end before a spec reads its launch.
   */
  function launchCapturingAdapterOf(adapter: AgentAdapter): AgentAdapter {
    return {
      ...adapter,
      planOf: (request) => {
        buildCase.launchRequests.push(request);
        buildCase.afterEachLaunchPlan(request);
        const reportTitle = (request.reportSchema as { title?: string } | null)?.title ?? '';
        const namedSteps = buildCase.sessionStepsOfReportTitle[reportTitle];
        if (namedSteps !== undefined) return fakeAgentAdapter(namedSteps).planOf(request);
        const isReviewer = reportTitle === 'reviewer report';
        return isReviewer ? fakeAgentAdapter([{ kind: 'print', line: fakeStartedLine('fake-session') }, { kind: 'await-line' }]).planOf(request) : adapter.planOf(request);
      },
    };
  }

  /** The draft's edits, made on a draft no case leaves open, applied as the next version by `pipeline update`. */
  async function updatePipelineWith(edits: readonly DraftEdit[]): Promise<void> {
    await run(['pipeline', 'edit', '--revision', '0', '--', JSON.stringify(edits)]);
    await run(['pipeline', 'update']);
  }

  /** The review phase switched on, its reviewer named and paired as asked, through the draft. */
  async function setReviewPhase(reviewerName: string, reviewerPair: Readonly<AgentPair>): Promise<void> {
    await updatePipelineWith([
      { kind: 'set-review-phase', enabled: true },
      {
        kind: 'save-agent-step', stepKey: 'reviewer', name: reviewerName, model: reviewerPair.model, effort: reviewerPair.effort
      },
    ]);
  }

  /** Each agent step's model and effort, through the draft; the step keeps its name. */
  async function setAgentSettings(pairOfStep: Readonly<Partial<Record<AgentStepKey, AgentPair>>>): Promise<void> {
    const workspace = requireWorkspace(buildCase.repositoryDirectory);
    await updatePipelineWith(Object.entries(pairOfStep).map(([stepKey, pair]) => ({
      kind: 'save-agent-step', stepKey: stepKey as AgentStepKey, name: appliedAgentStepNameOf(workspace, stepKey as AgentStepKey), model: pair.model, effort: pair.effort,
    })));
  }

  /**
   * An agent step's pair changed while a pass runs, where no command can wait for the board: the next version is written as `pipeline update`
   * writes it.
   */
  function setAgentStepPairNow(stepKey: AgentStepKey, pair: Readonly<AgentPair>): void {
    const workspace = requireWorkspace(buildCase.repositoryDirectory);
    writeNextPipelineVersion(workspace, {
      kind: 'save-agent-step', stepKey, name: appliedAgentStepNameOf(workspace, stepKey), model: pair.model, effort: pair.effort,
    });
  }

  /** A board whose Assistant is on, which a new board has off: it is switched on once the case applied a version. */
  async function turnTheAssistantOn(): Promise<void> {
    if (highestStoredVersionNumberOf(requireWorkspace(buildCase.repositoryDirectory)) > 0) await run(['gate', 'assistant', 'on']);
  }

  async function drivePassPlaying(steps: readonly FakeAgentStep[], gateConfinement: GateConfinement = seatbeltThatApplies()): Promise<DrivePass> {
    await beforeEachDrivePass?.();
    if (assistant === 'on') await turnTheAssistantOn();
    return createScratchDrivePass({
      platformPorts:        { ...buildCase.ports, gateConfinement },
      processStarts:        world.processStarts,
      workspace:            requireWorkspace(buildCase.repositoryDirectory),
      now:                  SPEC_CLOCK,
      talosConnection:      () => world.connectionFor(trackerDirectory()),
      agentAdapter:         launchCapturingAdapterOf(fakeAgentAdapter(steps)),
      monitorFolder:        buildCase.monitorFolder,
      inheritedEnvironment: inheritedEnvironment(),
      mainLine:             RECORDED_FLOW_MAIN_LINE,
      decisionWordingOf:    (draft) => HephaestusWording.decisionWordingOf(draft, fakeAgentAdapter()),
      redHandoffMessageOf:  HephaestusWording.redHandoffMessageOf,
      nextGatesLinesOf:     HephaestusWording.nextGatesLinesOf,
      ...(wording === 'forge' ? { launchTextOf: (job, facts) => HephaestusWording.launchTextOf(job, facts, fakeAgentAdapter().promptFills) } : {}),
      log:                  detailsLoggerOf(buildCase.hephaestusLog),
      afterHoldPhase:       (phase, board) => {
        recordBuildStateChanges(phase, board);
        buildCase.afterEachHoldPhase(board);
      },
    });
  }

  function jobFolderOf(jobId: string): string {
    return jobFolderIn(trackerDirectory(), jobId);
  }

  function loggedEntries(kind: string): LoggedEntry[] {
    return storedLogTextOf(buildCase.repositoryDirectory).split('\n').filter((line) => line !== '')
      .map((line) => JSON.parse(line) as LoggedEntry).filter((entry) => entry.kind === kind);
  }

  function firstBuildJobId(): string {
    return String(loggedEntries('job-launched').find((entry) => entry.fields['kind'] === 'build')?.jobId);
  }

  function buildJobEnding(): Record<string, unknown> | undefined {
    return loggedEntries('job-ended').find((entry) => entry.jobId === firstBuildJobId())?.fields;
  }

  /** Passes until `holds`; `afterEachPass` observes the board once each pass is idle and its holds are written. */
  async function passUntil(drivePass: DrivePass, holds: () => boolean, what: string, afterEachPass: () => void = () => undefined): Promise<void> {
    await waitUntil(async () => {
      drivePass.wake(true);
      await drivePass.idle();
      afterEachPass();
      return holds();
    }, () => {
      const gateFolder = join(jobFolderOf(firstBuildJobId()), 'gate');
      const gateLog = existsSync(gateFolder) ? readdirSync(gateFolder).map((name) => `${name}: ${readFileSync(join(gateFolder, name), 'utf8')}`).join('\n') : '';
      return `${what} (states ${buildCase.buildStates.join(' > ')}, ending ${JSON.stringify(buildJobEnding())}):\n${buildCase.hephaestusLog.join('\n')}\n${gateLog}`;
    });
  }

  function builderReport(fields: Record<string, unknown> = {}): string {
    return fakeResultLine({
      role:              'builder',
      outcome:           'built',
      headCommit:        FAKE_HEAD_PLACEHOLDER,
      acceptance:        [{ item: 'A1', state: 'met', evidence: 'Example spec proves it' }, { item: 'A2', state: 'met', evidence: 'Example probe' }],
      alsoFixed:         [],
      gates:             CLAIMED_GATE_NAMES.map((name) => ({ name, commit: FAKE_HEAD_PLACEHOLDER })),
      blockedReason:     null,
      cannotBuildReason: null,
      ...fields,
    });
  }

  /**
   * The session's commit, which moves the recorded git on to the flow stage of that commit. In the ticket worktree only: the Assistant session
   * plays the same steps in the main checkout, where a commit would move the target.
   */
  function commitInTicketWorktree(stage: RecordedFlowCommitStageName): FakeAgentStep {
    const { path, message } = RECORDED_FLOW_COMMITS[stage];
    const command = `commit ${path}: ${message}`;
    world.scriptShell(command, (workingDirectory) => {
      if (workingDirectory.includes('/ticket-')) recordedGit.enterFlowStage(stage, buildCase.repositoryDirectory);
    });
    return { kind: 'shell', command };
  }

  /** Commits a file, reports, then waits for its input to close, as a builder whose session Hephaestus ends after the report. */
  function buildingSession(commitStage: RecordedFlowCommitStageName = 'tree changed', report = builderReport()): FakeAgentStep[] {
    return [
      { kind: 'print', line: fakeStartedLine('fake-session') },
      commitInTicketWorktree(commitStage),
      { kind: 'print', line: report },
      { kind: 'await-line' },
    ];
  }

  /**
   * A builder of each of two tickets: its commit moves the recorded git on to the stage of its own ticket's commit, then `afterCommit` gets
   * that stage; it reports and waits for its input to close.
   */
  function buildingSessionOfTwoTickets(afterCommit: (stage: RecordedFlowCommitStageName) => void = () => undefined): FakeAgentStep[] {
    const command = 'commit in the ticket worktree';
    world.scriptShell(command, (workingDirectory) => {
      const commitStage = COMMIT_STAGE_OF_TWO_TICKET_WORKTREES.find(([worktree]) => workingDirectory.includes(worktree))?.[1];
      if (commitStage === undefined) return;
      recordedGit.enterFlowStage(commitStage, buildCase.repositoryDirectory);
      afterCommit(commitStage);
    });
    return [
      { kind: 'print', line: fakeStartedLine('fake-session') },
      { kind: 'shell', command },
      { kind: 'print', line: builderReport() },
      { kind: 'await-line' },
    ];
  }

  /** A reviewer that makes no commit and finds every Acceptance item holding, then waits for its input to close. */
  function reviewerHoldingEveryClaim(): FakeAgentStep[] {
    return [
      { kind: 'print', line: fakeStartedLine('fake-review-session') },
      { kind: 'print', line: fakeResultLine(reviewerReportOf(FILED_TICKET_ACCEPTANCE_LABELS)) },
      { kind: 'await-line' },
    ];
  }

  /** The Airlock agent's resolution, which moves the recorded git on to the committed merge. In the ticket worktree only, as a builder's commit. */
  function resolveConflictInTicketWorktree(): FakeAgentStep {
    const command = `resolve ${RECORDED_FLOW_CONFLICT.path}`;
    world.scriptShell(command, (workingDirectory) => {
      if (workingDirectory.includes('/ticket-')) recordedGit.enterFlowStage('conflict resolved', buildCase.repositoryDirectory);
    });
    return { kind: 'shell', command };
  }

  function airlockAgentResolvingTheConflict(): FakeAgentStep[] {
    const report = {
      role: 'builder', outcome: 'resolved', headCommit: FAKE_HEAD_PLACEHOLDER, resolvedFiles: [RECORDED_FLOW_CONFLICT.path], notes: 'Example notes', reportKind: null
    };
    return [
      { kind: 'print', line: fakeStartedLine('fake-airlock-session') },
      resolveConflictInTicketWorktree(),
      { kind: 'print', line: fakeResultLine(report) },
      { kind: 'await-line' },
    ];
  }

  /**
   * Enters `stage` once a hold shows the builder's job gating, past its Customs, so its ticket's branch is read there at Approve the code: a
   * main line that moves while the builder works is a foreign ref its Customs refuses.
   */
  function enterStageOnceGating(stage: RecordedFlowStageName): void {
    buildCase.afterEachHoldPhase = (board) => {
      if (!board.jobs().some((job) => job.kind === 'build' && job.state === 'gating')) return;
      buildCase.afterEachHoldPhase = () => undefined;
      recordedGit.enterFlowStage(stage, buildCase.repositoryDirectory);
    };
  }

  async function passUntilLanded(gateVerb: readonly string[]): Promise<void> {
    await run(gateVerb);
    const drivePass = await drivePassPlaying(buildingSession());
    await passUntil(drivePass, () => loggedEntries('job-ended').some((entry) => entry.fields['outcome'] === 'landed'), 'the landing');
  }

  return {
    buildCase,
    reset,
    removeCaseFolders,
    run,
    noteBuildState,
    noteEveryStateAssignmentOf,
    recordBuildStateChanges,
    launchCapturingAdapterOf,
    updatePipelineWith,
    setReviewPhase,
    setAgentSettings,
    setAgentStepPairNow,
    turnTheAssistantOn,
    drivePassPlaying,
    passUntil,
    jobFolderOf,
    loggedEntries,
    firstBuildJobId,
    buildJobEnding,
    builderReport,
    commitInTicketWorktree,
    buildingSession,
    buildingSessionOfTwoTickets,
    reviewerHoldingEveryClaim,
    resolveConflictInTicketWorktree,
    airlockAgentResolvingTheConflict,
    passUntilLanded,
    enterStageOnceGating,
  };
}

export type BuildJobDrive = ReturnType<typeof createBuildJobDrive>;
