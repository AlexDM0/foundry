/**
 * Hephaestus's pipeline checks: the open draft's prepare steps and changed gates run twice in a fresh detached worktree with no `writes`,
 * holding a gate run slot no real gate wants, under Talos outside the hold, which only marks the check running and stores its end. Each
 * touched entity has a check of its own, and each edited proto-track one on its track branch's tip; the rest check main's tip.
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join }                               from 'node:path';
import type { HephaestusLog }                 from '../../adapters/@types/HephaestusLogRecord.ts';

import type { PipelineCheckProblem } from '../../adapters/pipeline/PipelineCheckProblemWording.ts';
import type {
  PipelineCheckEnding,
  PipelineCheckResult,
  PipelineCheckStart,
  PipelineSetupLevel
} from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                                                     from '../../domain/tracker-model/Board.ts';
import { CHECK_OUTPUT_LIMIT_CHARACTERS, NO_TOUCHED_GATE_REASON }                          from '../../domain/tracker-model/constants/PipelineSetupVocabulary.ts';
import { GitProcess }                                                                     from '../../lib/git/GitProcess.ts';
import { GitWorktrees, REAL_WORKTREE_REMOVAL_PRIMITIVES, type WorktreeRemovalPrimitives } from '../../lib/git/GitWorktrees.ts';
import type { PlatformPorts }                                                             from '../../lib/platform-ports/PlatformPortsFor.ts';
import type { SetupMessage }                                                              from '../../shared/@types/ControlContext.ts';
import { EntityFoldersUtil }                                                              from '../../shared/utils/EntityFoldersUtil.ts';
import { messagedToTheSetupAgent }                                                        from '../control/PipelineSetupControls.ts';
import type { GateLineConfiner, LineRunner }                                              from '../lifecycle/GateRun.ts';
import type { ProposalRunRecord, ProposalTwiceRun }                                       from '../lifecycle/ProposalTwiceRun.ts';
import { projectLocationOf }                                                              from '../tracker/ProjectLocation.ts';
import type { Workspace }                                                                 from '../tracker/Workspace.ts';
import type { GateRunSlots }                                                              from './GateRunSlots.ts';

/** The check worktrees' folder under the worktrees root, one `<setupId>` worktree each, `<setupId>-<entity>` for an entity's; Hephaestus owns it. */
export const PIPELINE_CHECK_WORKTREES_FOLDER = 'pipeline-checks';

/** The checks' lines under the data folder, one `<checkName>` folder each. */
export const PIPELINE_CHECK_RUNS_FOLDER = 'pipeline-checks';

/** The stored reason of a check whose main line resolved to no commit. */
const MAIN_LINE_UNRESOLVED_REASON = 'main-line-unresolved';

/** The stored reason of a proto-track's check whose track branch resolved to no commit: the track has no branch yet. */
const TRACK_BRANCH_UNRESOLVED_REASON = 'track-branch-unresolved';

export interface PipelineCheckHold {
  board: Board;
  at:    string;
}

export interface PipelineCheckingContext {
  workspace:             Workspace;
  worktreesRoot:         string;
  mainLine:              string;
  /** A proto-track's check runs on the tip of the branch this names. */
  trackBranchOf:         (epicKey: string) => string;
  platformPorts:         Pick<PlatformPorts, 'shellLine'>;
  gateSlots:             Pick<GateRunSlots, 'tryAcquireAfterRealGates' | 'release'>;
  /** The environment a check's lines run in, whose search path holds the tools its steps run. */
  gateEnvironment:       (checkedSteps: Pick<PipelineCheckStart, 'prepare' | 'gates'>) => Readonly<Record<string, string>>;
  /** Confines each line of the check in its worktree, as a gate of Hephaestus's is confined; `checkName` names the check's own profile. */
  confinedLineIn:        (worktreePath: string, checkName: string) => GateLineConfiner;
  hold:                  <Result>(mutate: (hold: PipelineCheckHold) => Result) => Promise<Result>;
  /** Asks for a pass, so a waiting gate may take the freed slot. */
  wake:                  () => void;
  log:                   HephaestusLog;
  runProposalTwice:      typeof ProposalTwiceRun.runProposalTwice;
  runLine:               LineRunner;
  /** Sends `stop` to every live line under the folder and waits, bounded, for their ends. */
  stopLiveLinesUnder:    (folder: string) => Promise<void>;
  /** Words the check's end for the pipeline agent, since only `cli/` holds words. */
  setupMessageWordingOf: (message: SetupMessage) => string;
  /** Why the check could not run, as its stored `cannot-run` reason names it. */
  checkReasonSentenceOf: (problem: PipelineCheckProblem) => string;
  removalPrimitives?:    WorktreeRemovalPrimitives;
}

export interface PipelineChecking {
  /** After a pass: starts the open record's queued check when a slot is free after the real gates. */
  followChecks:  (board: Board) => void;
  /** Before the first pass: the lines left running are stopped, a check left running reads `stopped`, and every check worktree is removed. */
  settleAtStart: () => Promise<void>;
  /** Hephaestus stops: the running check's line is stopped, and the check reads `stopped`. */
  stopAll:       () => Promise<void>;
  /** Resolves once no check of this Hephaestus is going. */
  idle:          () => Promise<void>;
}

/** One queued check: the record's, at the board, one entity or one proto-track. */
interface CheckLevel {
  setupId:   string;
  level:     PipelineSetupLevel;
  /**
   * The worktree's, the profile's and the lines' folder name: the setup id, for an entity its key, and for a proto-track `track-` and its
   * key, escaped as a file name.
   */
  checkName: string;
}

interface CheckInThisProcess {
  promise:        Promise<void>;
  /** Aborted at a stop: the line running then is stopped, and no further line launches. */
  stopController: AbortController;
}

/** The end of the output, which is where a failing gate says why. */
function outputTailOf(output: string): string {
  return output.length <= CHECK_OUTPUT_LIMIT_CHARACTERS ? output : output.slice(-CHECK_OUTPUT_LIMIT_CHARACTERS);
}

const TRACK_CHECK_NAME_WORD = 'track-';

function checkLevelOf(setupId: string, level: PipelineSetupLevel): CheckLevel {
  if (level.kind === 'board') return { setupId, level, checkName: setupId };
  if (level.kind === 'entity') return { setupId, level, checkName: `${setupId}-${encodeURIComponent(level.entityKey)}` };
  return { setupId, level, checkName: `${setupId}-${TRACK_CHECK_NAME_WORD}${encodeURIComponent(level.epicKey)}` };
}

/** An entity's steps and gates read their folders from its first home; the forge's run as the draft names them. */
function rootedStartOf(started: PipelineCheckStart): Pick<PipelineCheckStart, 'prepare' | 'gates'> {
  const { entityHome } = started;
  if (entityHome === undefined) return { prepare: started.prepare, gates: started.gates };
  return {
    prepare: EntityFoldersUtil.rootedStepsOf(started.prepare, entityHome),
    gates:   started.gates.map((gate) => EntityFoldersUtil.rootedGateOf(gate, entityHome)),
  };
}

/** The log and the record store whole milliseconds, and a clock may answer a fraction. */
function checkResultOf(record: ProposalRunRecord): PipelineCheckResult {
  return {
    snapshotCommit: record.snapshotCommit,
    prepare:        { failedSteps: [...record.prepare.failedSteps], output: outputTailOf(record.prepare.output) },
    gates:          record.gates.map((gate) => ({
      name:                  gate.name,
      outcomes:              [...gate.outcomes],
      durationsMilliseconds: gate.durationsMilliseconds.map((milliseconds) => Math.round(milliseconds)),
      verdict:               gate.verdict,
      output:                outputTailOf(gate.output),
    })),
  };
}

function createPipelineChecking(context: PipelineCheckingContext): PipelineChecking {
  const checksInThisProcess = new Map<string, CheckInThisProcess>();
  const { workspace, platformPorts } = context;
  const worktreesFolder = join(context.worktreesRoot, PIPELINE_CHECK_WORKTREES_FOLDER);
  const runsFolder = join(workspace.trackerDirectory, PIPELINE_CHECK_RUNS_FOLDER);
  const removalPrimitives = context.removalPrimitives ?? REAL_WORKTREE_REMOVAL_PRIMITIVES;
  // Git runs at the repository's root, and the lines in the project's folder of each checkout.
  const { repositoryRoot, projectPrefix } = projectLocationOf(workspace.rootDirectory);

  function removeWorktree(worktreePath: string): void {
    const removal = GitWorktrees.removeWithRetry({ repositoryDirectory: repositoryRoot, worktreePath, force: 'force' }, removalPrimitives);
    if (removal.verdict === 'left') context.log({ kind: 'pipeline-check-worktree-left-over', worktreePath, problem: removal.problem });
  }

  /** The record keeps the end, and the session of the check's level hears it in the same hold; a record that moved on keeps nothing. */
  function recordEnding(board: Board, checkLevel: CheckLevel, ending: PipelineCheckEnding, at: string): void {
    const { setupId, level } = checkLevel;
    const ended = board.endPipelineCheck(setupId, ending, level);
    const check = level.kind === 'board' ? ended?.setup.check
      : level.kind === 'entity' ? ended?.setup.entities?.[level.entityKey]?.check : ended?.setup.tracks?.[level.epicKey]?.check;
    if (ended === null || check === undefined) return;
    messagedToTheSetupAgent(ended, board, context.setupMessageWordingOf({ kind: 'check-ended', setupId, check }), at, level.kind === 'entity' ? level.entityKey : undefined);
  }

  async function endingOf(checkLevel: CheckLevel, started: PipelineCheckStart, worktreePath: string, running: CheckInThisProcess): Promise<PipelineCheckEnding> {
    const { level, checkName } = checkLevel;
    const snapshotBranch = level.kind === 'track' ? context.trackBranchOf(level.epicKey) : context.mainLine;
    const snapshotCommit = GitProcess.resolvedCommitOf(repositoryRoot, snapshotBranch);
    if (snapshotCommit === null) return { state: 'cannot-run', reason: level.kind === 'track' ? TRACK_BRANCH_UNRESOLVED_REASON : MAIN_LINE_UNRESOLVED_REASON };
    const added = GitProcess.run(repositoryRoot, ['worktree', 'add', '--quiet', '--detach', worktreePath, snapshotCommit]);
    if (!GitProcess.succeeded(added)) return { state: 'cannot-run', reason: context.checkReasonSentenceOf(GitProcess.failureOf(added, ['worktree', 'add'])) };
    const { signal: stopSignal } = running.stopController;
    const checkedSteps = rootedStartOf(started);
    const record = await context.runProposalTwice({
      shellLine:      platformPorts.shellLine,
      environment:    context.gateEnvironment(checkedSteps),
      confinedLineOf: context.confinedLineIn(worktreePath, checkName),
      runLine:        (lineRequest) => context.runLine({ ...lineRequest, stopSignal }),
      childFolder:    join(runsFolder, checkName),
      ...checkedSteps,
      directory:      worktreePath,
      projectPrefix,
      snapshotCommit,
      grantsWrites:   false,
    });
    return 'verdict' in record ? { state: 'cannot-run', reason: context.checkReasonSentenceOf(record.refusal) } : { state: 'checked', result: checkResultOf(record) };
  }

  /** Never throws: a failure is logged, and the check reads `stopped` at the next start. */
  async function runCheck(checkLevel: CheckLevel, holder: string, running: CheckInThisProcess): Promise<void> {
    const { setupId, level, checkName } = checkLevel;
    const worktreePath = join(worktreesFolder, checkName);
    try {
      const started = await context.hold(({ board, at }) => {
        const start = board.startPipelineCheck(setupId, level);
        if (start === null || start.gates.length > 0) return start;
        // The draft changed back since User's press, so no gate is left to run.
        recordEnding(board, checkLevel, { state: 'cannot-run', reason: NO_TOUCHED_GATE_REASON }, at);
        return null;
      });
      if (started === null) return;
      mkdirSync(worktreesFolder, { recursive: true });
      const ending = await endingOf(checkLevel, started, worktreePath, running);
      await context.hold(({ board, at }) => {
        // A check this Hephaestus ended as it stopped has no result.
        if (running.stopController.signal.aborted) board.stopRunningPipelineCheck();
        else recordEnding(board, checkLevel, ending, at);
      });
    } catch (failure) {
      context.log({ kind: 'pipeline-check-failed', setupId, thrownMessage: failure instanceof Error ? failure.message : String(failure) });
    } finally {
      context.gateSlots.release(holder);
      if (existsSync(worktreePath)) removeWorktree(worktreePath);
      checksInThisProcess.delete(checkName);
      context.wake();
    }
  }

  /** Each queued check of the record starts while a slot is free after the real gates: the forge's, each entity's or each proto-track's. */
  function followChecks(board: Board): void {
    const setup = board.pipelineSetup();
    if (setup === null) return;
    for (const queuedLevel of board.queuedPipelineCheckLevels()) {
      const checkLevel = checkLevelOf(setup.setupId, queuedLevel);
      if (checksInThisProcess.has(checkLevel.checkName)) continue;
      mkdirSync(runsFolder, { recursive: true });
      const holder = join(runsFolder, checkLevel.checkName);
      if (!context.gateSlots.tryAcquireAfterRealGates(holder)) return;
      const running: CheckInThisProcess = { promise: Promise.resolve(), stopController: new AbortController() };
      checksInThisProcess.set(checkLevel.checkName, running);
      running.promise = runCheck(checkLevel, holder, running);
    }
  }

  async function settleAtStart(): Promise<void> {
    await context.stopLiveLinesUnder(runsFolder);
    await context.hold(({ board }) => board.stopRunningPipelineCheck());
    if (!existsSync(worktreesFolder)) return;
    for (const name of readdirSync(worktreesFolder)) removeWorktree(join(worktreesFolder, name));
  }

  async function stopAll(): Promise<void> {
    for (const running of checksInThisProcess.values()) running.stopController.abort();
    await idle();
  }

  async function idle(): Promise<void> {
    await Promise.all([...checksInThisProcess.values()].map((running) => running.promise));
  }

  return {
    followChecks, settleAtStart, stopAll, idle
  };
}

export const PipelineChecking = Object.freeze({ createPipelineChecking });
