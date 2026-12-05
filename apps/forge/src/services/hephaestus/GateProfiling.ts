/**
 * Hephaestus's gate profiles: each queued run is one gate in one phase, run once in a fresh detached worktree of main on a gate run slot no
 * real gate wants. Its lines run under Talos outside the hold, taken only to record `running` and the end, which the open setup's agent
 * hears of. At a Hephaestus's start, the lines an earlier Hephaestus left are stopped before their worktrees go.
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join }                               from 'node:path';
import type { HephaestusLog }                 from '../../adapters/@types/HephaestusLogRecord.ts';

import { GateProfileOutputIngestion }                                                     from '../../adapters/gate-profile-output/GateProfileOutputIngestion.ts';
import { createGateProfileOutputWriter }                                                  from '../../adapters/gate-profile-output/GateProfileOutputWriter.ts';
import type { TurboConfigurationProblem }                                                 from '../../adapters/turbo-configuration/@types/TurboConfigurationProblem.ts';
import type { GateProfileRun, GateProfileRunEnd, GateProfileRunEnding }                   from '../../domain/tracker-model/@types/GateProfile.ts';
import type { GateOutcome, PipelineStepRun }                                              from '../../domain/tracker-model/@types/Job.ts';
import { BOARD_SETTINGS_FORMAT_VERSION, type GateId }                                     from '../../domain/tracker-model/@types/Pipeline.ts';
import type { ResearchFindingRecording }                                                  from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                                                     from '../../domain/tracker-model/Board.ts';
import { BoardRefusal }                                                                   from '../../domain/tracker-model/BoardRefusal.ts';
import { AppliedPipelineUtil }                                                            from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { GitProcess }                                                                     from '../../lib/git/GitProcess.ts';
import { GitWorktrees, REAL_WORKTREE_REMOVAL_PRIMITIVES, type WorktreeRemovalPrimitives } from '../../lib/git/GitWorktrees.ts';
import type { PlatformPorts }                                                             from '../../lib/platform-ports/PlatformPortsFor.ts';
import type { SetupMessage }                                                              from '../../shared/@types/ControlContext.ts';
import { profileEndedToTheSetupAgent }                                                    from '../control/SetupAgentMessages.ts';
import { CachingChecks, type CachingSuggestion, type RecordedGateTime }                   from '../lifecycle/CachingChecks.ts';
import { type GateLineRun, type GateLineRefusal, type GateLinesRun }                      from '../lifecycle/GateLineRun.ts';
import type { GateLineConfiner, LineRunner }                                              from '../lifecycle/GateRun.ts';
import { projectLocationOf }                                                              from '../tracker/ProjectLocation.ts';
import type { Workspace }                                                                 from '../tracker/Workspace.ts';
import type { GateRunSlots }                                                              from './GateRunSlots.ts';

/** The profile worktrees' folder under the worktrees root, one `<profileRunId>` worktree each; Hephaestus owns it. */
export const GATE_PROFILE_WORKTREES_FOLDER = 'gate-profiles';

/** The profiles' output under the data folder, one `<profileRunId>.ndjson` each appended outside the hold, beside each run's folder of lines. */
export const GATE_PROFILE_RUNS_FOLDER = 'gate-profile-runs';

/** One appended piece of a run's output, numbered from 1 in the order it was appended: the number is a stream client's cursor. */
export interface GateProfileOutputLine {
  lineNumber: number;
  text:       string;
}

/** A run's output after a cursor, re-read from where the last call stopped on each call. */
export type GateProfileOutputFollower = () => GateProfileOutputLine[];

const OUTCOME_ENDINGS: Readonly<Record<GateOutcome, Exclude<GateProfileRunEnding, 'timed-out'>>> = {
  'passed':     'passed',
  'failed':     'red',
  'cannot-run': 'cannot-run',
};

export interface GateProfileHold {
  board: Board;
  at:    string;
}

export interface GateProfilingContext {
  workspace:              Workspace;
  worktreesRoot:          string;
  mainLine:               string;
  platformPorts:          Pick<PlatformPorts, 'shellLine'>;
  gateSlots:              Pick<GateRunSlots, 'tryAcquireAfterRealGates' | 'release'>;
  /** The environment a profile's lines run in, whose search path holds the tools its steps run. */
  gateEnvironment:        (profiledSteps: Pick<GateProfileRun, 'prepare'> & { gates: GateProfileRun['gate'][] }) => Readonly<Record<string, string>>;
  /** Confines each line of the run in the profile's worktree, as a gate of Hephaestus's is confined. */
  confinedLineIn:         (worktreePath: string, profileRunId: string) => GateLineConfiner;
  hold:                   <Result>(mutate: (hold: GateProfileHold) => Result) => Promise<Result>;
  /** Asks for a pass, so the next queued run may take the freed slot. */
  wake:                   () => void;
  log:                    HephaestusLog;
  runGateLines:           typeof GateLineRun.runOnce;
  runLine:                LineRunner;
  /** Sends `stop` to every live line under the folder and waits, bounded, for their ends. */
  stopLiveLinesUnder:     (folder: string) => Promise<void>;
  removalPrimitives?:     WorktreeRemovalPrimitives;
  /** An unreadable turbo configuration as the stored value of its research finding names it. */
  findingSentenceOf:      (problem: TurboConfigurationProblem) => string;
  /** Words the end of a benchmark of the open setup's draft for its pipeline agent; absent tells the agent nothing. */
  setupMessageWordingOf?: (message: SetupMessage) => string;
}

export interface GateProfiling {
  /** After a pass: stops the line of each run User asked to stop, and starts the queued runs a free slot allows, in queue order. */
  followRuns:    (board: Board) => void;
  /** Before the first pass: the lines left running are stopped, a run left running reads `stopped`, and every profile worktree is removed. */
  settleAtStart: () => Promise<void>;
  /** Hephaestus stops: each run's line is stopped, and each run's end is recorded. */
  stopAll:       () => Promise<void>;
  /** Resolves once no run of this Hephaestus is going. */
  idle:          () => Promise<void>;
}

interface RunInThisProcess {
  promise:        Promise<void>;
  /** Aborted at a stop: the line running then is stopped, and no further line launches. */
  stopController: AbortController;
}

/** One finding of topic `note` per caching suggestion: the kind is its label, and it names values, never words. */
function cachingFindingOf(suggestion: CachingSuggestion, findingSentenceOf: GateProfilingContext['findingSentenceOf']): ResearchFindingRecording {
  const note = { topic: 'note', label: suggestion.kind, script: null } as const;
  switch (suggestion.kind) {
    case 'no-caching-tool':
      return { ...note, value: suggestion.slowGates.map((gate) => gate.name).join(', '), sourcePaths: [] };
    case 'per-worktree-cache':
      return { ...note, value: suggestion.cacheFolder, sourcePaths: [] };
    case 'task-inputs-unseen':
      return { ...note, value: suggestion.task, sourcePaths: [...suggestion.folders] };
    case 'gate-not-through-turbo':
      return { ...note, value: suggestion.gate, sourcePaths: [] };
    case 'turbo-configuration-unreadable':
      return { ...note, value: findingSentenceOf(suggestion.problem), sourcePaths: [suggestion.file] };
  }
}

function sameFinding(recording: ResearchFindingRecording, other: ResearchFindingRecording): boolean {
  return recording.topic === other.topic && recording.label === other.label && recording.value === other.value
    && JSON.stringify(recording.sourcePaths) === JSON.stringify(other.sourcePaths);
}

/**
 * The caching checks over every time the draft's profiles recorded so far of a gate the open draft still runs as profiled, each new
 * suggestion a finding of the record. A record that takes no move now, such as one whose Apply waits, gets none: the profile's end is
 * recorded all the same.
 */
function recordCachingFindings(
  board: Board, repositoryRoot: string, run: Readonly<GateProfileRun>, at: string, findingSentenceOf: GateProfilingContext['findingSentenceOf'],
): void {
  const setup = board.pipelineSetup();
  const draft = board.pipelineSetupDraft();
  if (setup === null || draft === null || !run.fromDraft) return;
  const gates = AppliedPipelineUtil.runGatesOf({ definition: draft.definition, boardSettings: { formatVersion: BOARD_SETTINGS_FORMAT_VERSION } });
  // A time an earlier setup's draft recorded of a gate since changed would judge the gate the draft holds now.
  const stillRunAsProfiled = (profiled: Readonly<GateProfileRun>): boolean => gates.some((gate) => gate.name === profiled.gate.name
    && gate.run === profiled.gate.run && (gate.in ?? null) === (profiled.gate.in ?? null));
  const recordedTimes: RecordedGateTime[] = board.gateProfileRuns()
    .filter((profiled) => profiled.fromDraft && profiled.elapsedMilliseconds !== null && stillRunAsProfiled(profiled))
    .map((profiled) => ({ name: profiled.gate.name, milliseconds: profiled.elapsedMilliseconds ?? 0 }));
  for (const suggestion of CachingChecks.cachingSuggestionsOf(repositoryRoot, gates, recordedTimes)) {
    const recording = cachingFindingOf(suggestion, findingSentenceOf);
    const recorded = board.pipelineSetup()?.findings ?? [];
    if (recorded.some((finding) => sameFinding(recording, finding))) continue;
    try {
      board.recordFinding(setup.setupId, recording, at);
    } catch (refusal) {
      if (refusal instanceof BoardRefusal) return;
      throw refusal;
    }
  }
}

/** A gate Talos stopped at its time bound timed out; its time is the line's run time, a sleep not counted. `null`: no line ran. */
function endingOf(run: GateLinesRun | GateLineRefusal | null): GateProfileRunEnd {
  const cannotRun: GateProfileRunEnd = { ending: 'cannot-run', elapsedMilliseconds: 0, cacheReport: null };
  if (run === null || 'verdict' in run) return cannotRun;
  const [gate] = run.gates;
  if (gate === undefined) return cannotRun;
  return {
    ending:              gate.stoppedAtTimeBound ? 'timed-out' : OUTCOME_ENDINGS[gate.outcome],
    elapsedMilliseconds: Math.round(gate.milliseconds),
    cacheReport:         gate.cacheReport,
  };
}

/**
 * The profiled gate's line, with its run time and the profiled gate's id, when it ran; a draft's gate may share its run name with another
 * gate of a version. A profile's prepare steps are not the pipeline's runs and record none.
 */
function profiledStepRunsOf(run: GateLinesRun | GateLineRefusal | null, gateId: GateId): PipelineStepRun[] {
  const stepRun = run === null || 'verdict' in run ? null : run.gates[0]?.stepRun ?? null;
  return stepRun === null ? [] : [{ ...stepRun, gateId }];
}

function createGateProfiling(context: GateProfilingContext): GateProfiling {
  const runsInThisProcess = new Map<string, RunInThisProcess>();
  const { workspace, worktreesRoot, platformPorts } = context;
  const worktreesFolder = join(worktreesRoot, GATE_PROFILE_WORKTREES_FOLDER);
  const outputFolder = join(workspace.trackerDirectory, GATE_PROFILE_RUNS_FOLDER);
  const removalPrimitives = context.removalPrimitives ?? REAL_WORKTREE_REMOVAL_PRIMITIVES;
  // Git runs at the repository's root, and the lines in the project's folder of each checkout.
  const { repositoryRoot, projectPrefix } = projectLocationOf(workspace.rootDirectory);

  function removeWorktree(worktreePath: string): void {
    const removal = GitWorktrees.removeWithRetry({ repositoryDirectory: repositoryRoot, worktreePath, force: 'force' }, removalPrimitives);
    if (removal.verdict === 'left') context.log({ kind: 'gate-profile-worktree-left-over', worktreePath, problem: removal.problem });
  }

  function appendOutput(profileRunId: string, text: string): void {
    createGateProfileOutputWriter(outputFilePathOf(workspace.trackerDirectory, profileRunId)).append(text);
  }

  function runFolderOf(profileRunId: string): string {
    return join(outputFolder, profileRunId);
  }

  /** Never throws: a failure is logged and the run waits for the next start's sweep. */
  async function runProfile(run: Readonly<GateProfileRun>, holder: string, running: RunInThisProcess): Promise<void> {
    const worktreePath = join(worktreesFolder, run.profileRunId);
    const stopSignal = running.stopController.signal;
    try {
      const marked = await context.hold(({ board }) => board.markGateProfileRunning(run.profileRunId));
      if (marked.changed === false) return;
      mkdirSync(worktreesFolder, { recursive: true });
      mkdirSync(outputFolder, { recursive: true });
      const added = GitProcess.run(repositoryRoot, ['worktree', 'add', '--quiet', '--detach', worktreePath, context.mainLine]);
      const lines = GitProcess.succeeded(added)
        ? await context.runGateLines({
          shellLine:      platformPorts.shellLine,
          environment:    context.gateEnvironment({ prepare: run.prepare, gates: [run.gate] }),
          confinedLineOf: context.confinedLineIn(worktreePath, run.profileRunId),
          runLine:        (lineRequest) => context.runLine({ ...lineRequest, stopSignal }),
          childFolder:    runFolderOf(run.profileRunId),
          prepare:        run.prepare,
          gates:          [{ ...run.gate }],
          directory:      worktreePath,
          projectPrefix,
          grantsWrites:   false,
          onOutputLine:   (line) => appendOutput(run.profileRunId, `${line}\n`),
        })
        : null;
      const outputWriter = createGateProfileOutputWriter(outputFilePathOf(workspace.trackerDirectory, run.profileRunId));
      if (lines === null) outputWriter.appendGitFailure(GitProcess.failureOf(added, ['worktree', 'add']));
      else if ('verdict' in lines) outputWriter.appendRefusal(lines.refusal);
      const end = endingOf(lines);
      await context.hold(({ board, at }) => {
        // A run this Hephaestus ended as it stopped has no result, as one User stopped has none.
        if (stopSignal.aborted) board.stopGateProfile(run.profileRunId, at);
        const ended = board.endGateProfile(run.profileRunId, end, at);
        if (ended.run.state === 'stopped') return;
        recordCachingFindings(board, repositoryRoot, ended.run, at, context.findingSentenceOf);
        board.recordPipelineStepsRan(profiledStepRunsOf(lines, run.gateId), run.phase, at);
        if (context.setupMessageWordingOf !== undefined) profileEndedToTheSetupAgent(board, ended.run, context.setupMessageWordingOf, at);
      });
    } catch (failure) {
      context.log({ kind: 'gate-profile-failed', profileRunId: run.profileRunId, thrownMessage: failure instanceof Error ? failure.message : String(failure) });
    } finally {
      context.gateSlots.release(holder);
      if (existsSync(worktreePath)) removeWorktree(worktreePath);
      runsInThisProcess.delete(run.profileRunId);
      context.wake();
    }
  }

  function followRuns(board: Board): void {
    const runs = board.gateProfileRuns();
    for (const run of runs) {
      const running = runsInThisProcess.get(run.profileRunId);
      if (running !== undefined && run.stopRequested) running.stopController.abort();
    }
    for (const run of runs) {
      if (run.state !== 'queued' || runsInThisProcess.has(run.profileRunId)) continue;
      mkdirSync(outputFolder, { recursive: true });
      const holder = runFolderOf(run.profileRunId);
      if (!context.gateSlots.tryAcquireAfterRealGates(holder)) return;
      const running: RunInThisProcess = { promise: Promise.resolve(), stopController: new AbortController() };
      runsInThisProcess.set(run.profileRunId, running);
      running.promise = runProfile(run, holder, running);
    }
  }

  async function settleAtStart(): Promise<void> {
    await context.stopLiveLinesUnder(outputFolder);
    await context.hold(({ board, at }) => board.stopGateProfilesLeftRunning(at));
    if (!existsSync(worktreesFolder)) return;
    for (const name of readdirSync(worktreesFolder)) removeWorktree(join(worktreesFolder, name));
  }

  async function stopAll(): Promise<void> {
    for (const running of runsInThisProcess.values()) running.stopController.abort();
    await idle();
  }

  async function idle(): Promise<void> {
    await Promise.all([...runsInThisProcess.values()].map((running) => running.promise));
  }

  return {
    followRuns, settleAtStart, stopAll, idle
  };
}

function outputFilePathOf(trackerDirectory: string, profileRunId: string): string {
  return join(trackerDirectory, GATE_PROFILE_RUNS_FOLDER, `${profileRunId}.ndjson`);
}

/**
 * Follows `<data>/gate-profile-runs/<P>.ndjson` after line `afterLineNumber`. Each call reads only the bytes appended since the last one; a
 * line that cannot be read keeps its number and is not sent: it is one piece of shown output, which nothing decides on. The first such line
 * after `afterLineNumber` is logged once per follower, since each stream request and reconnect follows the file again from its start.
 */
function outputFollowerOf(trackerDirectory: string, profileRunId: string, afterLineNumber: number, log: HephaestusLog): GateProfileOutputFollower {
  const outputFilePath = outputFilePathOf(trackerDirectory, profileRunId);
  const ingestion = new GateProfileOutputIngestion(outputFilePath);
  let lineNumber = 0;
  let unreadableFileLogged = false;
  let unreadableLineLogged = false;
  return () => {
    const reading = ingestion.read();
    if (reading.verdict === 'absent') return [];
    if (reading.verdict === 'unreadable') {
      if (!unreadableFileLogged) log({ kind: 'gate-profile-output-unreadable', outputFilePath, problem: reading.problem });
      unreadableFileLogged = true;
      return [];
    }
    const lines: GateProfileOutputLine[] = [];
    for (const lineReading of reading.lines) {
      lineNumber += 1;
      if (lineNumber <= afterLineNumber) continue;
      if (lineReading.verdict === 'readable') {
        lines.push({ lineNumber, text: lineReading.text });
      } else if (!unreadableLineLogged) {
        log({
          kind: 'gate-profile-output-line-unreadable', outputFilePath, lineNumber, problem: lineReading.problem
        });
        unreadableLineLogged = true;
      }
    }
    return lines;
  };
}

export const GateProfiling = Object.freeze({ createGateProfiling, outputFollowerOf });
