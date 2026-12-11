/**
 * One run of a script hook as a line child of Talos, launched from its own request: its command and read copies as the argv, its secrets
 * copied by Talos from the machine for a hook that reads no code, its bound, its network, and its identity and folder for deliveries in its
 * environment. Each pass reads the line's state; `ScriptHookEnding` judges its end.
 */
import { rmSync } from 'node:fs';
import { join }   from 'node:path';

import type { Board }              from '../../domain/tracker-model/Board.ts';
import type { ExecutableResolver } from '../../lib/executable-resolver/ExecutableResolver.ts';
import { confinedLineOf }          from '../../lib/gate-confinement/ConfinedLine.ts';
import type { GateConfinement }    from '../../lib/gate-confinement/GateConfinement.ts';
import { WorktreesFolder }         from '../../shared/WorktreesFolder.ts';
import { PRODUCT_NAMES }           from '../../shared/constants/ProductNames.ts';
import type { TicketArtifacts }    from '../artifact-storage/TicketArtifacts.ts';
import type {
  ScriptHookFailure,
  ScriptHookLaunchOutcome,
  ScriptHookLaunchRequest,
  ScriptHookLineState
} from './@types/ScriptHookRun.ts';
import type { BoardChildren }                      from './BoardChildren.ts';
import { HatchInbox }                              from './HatchInbox.ts';
import { JobArtifactFolder }                       from './JobArtifactFolder.ts';
import { JobLines }                                from './JobLines.ts';
import { LineSandbox, type ProcessSandboxRequest } from './LineSandbox.ts';
import type { MainLineReads }                      from './MainLineReads.ts';
import { ScriptHookProgram }                       from './ScriptHookProgram.ts';
import { ScriptHookReads }                         from './ScriptHookReads.ts';
import { JOB_FILES }                               from './WorktreeJobs.ts';

/** What the program finds in its environment beside the line's own variables. */
export const SCRIPT_HOOK_VARIABLES = Object.freeze({
  runIdentity:      `${PRODUCT_NAMES.ENVIRONMENT_PREFIX}RUN_IDENTITY`,
  deliveriesFolder: `${PRODUCT_NAMES.ENVIRONMENT_PREFIX}DELIVERIES_FOLDER`,
});

const SCRIPT_HOOK_CHILD_FOLDER = 'script-hook';
const MAIN_LINE_COPIES_FOLDER = 'main-line';
const FIRST_LINE_INSTANCE = 1;
const SECRET_NAME_PATTERN = /^[A-Za-z_]\w*$/;

export interface ScriptHookLaunchContext {
  boardChildren:      BoardChildren;
  board:              Pick<Board, 'ticketIdsWithAnUnusableRecord' | 'jobs'>;
  ticketArtifacts:    Pick<TicketArtifacts, 'readFilesForRun'>;
  mainLineReads:      Pick<MainLineReads, 'textAt' | 'mainConstitutionAt'>;
  executableResolver: ExecutableResolver;
  gateConfinement:    GateConfinement;
  repositoryRoot:     string;
  trackerDataFolder:  string;
  /** The environment a gate's line gets, which the run's own variables join. */
  lineEnvironment:    Readonly<Record<string, string>>;
  /** The denies of a line whose one writable folder is `writableFolder`, as a gate's in its worktree: the run sets its own network. */
  sandboxRequestOf:   (writableFolder: string) => ProcessSandboxRequest;
}

export interface ScriptHookFolders {
  /** Talos's records of the run's line, one per instance. */
  childFolder:      string;
  /** Where the program writes what it delivers: the job's hand-over folder, as an agent's is. */
  deliveriesFolder: string;
  mainLineCopies:   string;
}

function foldersOf(context: Pick<ScriptHookLaunchContext, 'boardChildren' | 'repositoryRoot'>, runIdentity: string): ScriptHookFolders {
  const hatchDirectory = HatchInbox.hatchDirectoryOf(context.repositoryRoot, runIdentity);
  return {
    childFolder:      join(context.boardChildren.jobFolderOf(runIdentity), SCRIPT_HOOK_CHILD_FOLDER),
    deliveriesFolder: JobArtifactFolder.artifactFolderOf(hatchDirectory),
    mainLineCopies:   join(hatchDirectory, MAIN_LINE_COPIES_FOLDER),
  };
}

/** Variable names are compared without case, as Windows reads them, so a secret never replaces a variable the line sets. */
function secretRefusalOf(request: ScriptHookLaunchRequest, environment: Readonly<Record<string, string>>): ScriptHookFailure | null {
  if (request.secretNames.length === 0) return null;
  if (request.codeSnapshot !== null) return { cause: 'secret-to-a-hook-that-reads-code' };
  const takenNames = new Set(Object.keys(environment).map((name) => name.toUpperCase()));
  const unusable = request.secretNames.find((name) => !SECRET_NAME_PATTERN.test(name) || takenNames.has(name.toUpperCase()));
  return unusable === undefined ? null : { cause: 'secret-name-unusable', secretName: unusable };
}

/** Each secret is copied by Talos from its own variable of the same name at the spawn, so its value is in no frame, record or file. */
function environmentFromTalosOf(request: ScriptHookLaunchRequest): Record<string, string> {
  if (request.codeSnapshot !== null) return {};
  return Object.fromEntries(request.secretNames.map((name) => [name, name]));
}

/** The first instance, or the next after a clean quit paused the line; a running, ended or lost line is never launched again by itself. */
function instanceDueOf(boardChildren: BoardChildren, childFolder: string): number | null {
  const newestInstance = boardChildren.newestInstanceIn(childFolder);
  if (newestInstance === null) return FIRST_LINE_INSTANCE;
  return JobLines.lineEndOf(boardChildren, childFolder) === 'rerun' ? newestInstance + 1 : null;
}

/** A copy that cannot be removed stays until the run's next launch clears the folder or its hatch folder goes, never a throw in place of a verdict. */
function removeMainLineCopies(mainLineCopies: string): void {
  try {
    rmSync(mainLineCopies, { recursive: true, force: true });
  } catch {
    return;
  }
}

function couldNotRun(failure: ScriptHookFailure): ScriptHookLaunchOutcome {
  return { verdict: 'could-not-run', failure };
}

async function launch(context: ScriptHookLaunchContext, request: ScriptHookLaunchRequest): Promise<ScriptHookLaunchOutcome> {
  const { boardChildren } = context;
  const folders = foldersOf(context, request.runIdentity);
  const environment = {
    ...context.lineEnvironment,
    [SCRIPT_HOOK_VARIABLES.runIdentity]:      request.runIdentity,
    [SCRIPT_HOOK_VARIABLES.deliveriesFolder]: folders.deliveriesFolder,
  };
  const secretRefusal = secretRefusalOf(request, environment);
  if (secretRefusal !== null) return couldNotRun(secretRefusal);
  const instance = instanceDueOf(boardChildren, folders.childFolder);
  if (instance === null) return { verdict: 'already-launched' };
  if (context.board.ticketIdsWithAnUnusableRecord().includes(request.ticketNumber)) return { verdict: 'ticket-held' };
  const forbiddenRoots = [WorktreesFolder.worktreesRootOf(context.repositoryRoot), ...(request.codeSnapshot === null ? [] : [request.codeSnapshot])];
  /** A run that could not start leaves none of the copies it made: no end of its line would remove them. */
  const couldNotRunWithoutCopies = (failure: ScriptHookFailure): ScriptHookLaunchOutcome => {
    ScriptHookReads.removeReadsOfInstance(context.trackerDataFolder, request, instance);
    removeMainLineCopies(folders.mainLineCopies);
    return couldNotRun(failure);
  };
  const command = ScriptHookProgram.commandOf({
    mainLineReads:      context.mainLineReads,
    executableResolver: context.executableResolver,
    mainLineTip:        request.mainLineTip,
    copiesFolder:       folders.mainLineCopies,
    forbiddenRoots,
  }, request.program, request.arguments);
  if (command.verdict === 'refused') return couldNotRunWithoutCopies(command.failure);
  const reads = await ScriptHookReads.readsOf(context, request, instance);
  if (reads.verdict === 'ticket-held') return reads;
  if (reads.verdict === 'unwritable') return couldNotRunWithoutCopies({ cause: 'reads-unwritable', reason: reads.reason });
  try {
    // A paused instance's part of its work would pass for the next instance's deliveries: the program starts again from nothing.
    if (instance > FIRST_LINE_INSTANCE) rmSync(folders.deliveriesFolder, { recursive: true, force: true });
    JobArtifactFolder.makeArtifactFolder(HatchInbox.hatchDirectoryOf(context.repositoryRoot, request.runIdentity));
  } catch (error) {
    return couldNotRunWithoutCopies({ cause: 'deliveries-folder-unmade', reason: error instanceof Error ? error.message : String(error) });
  }
  // The snapshot is only read: the line writes its folder for deliveries alone, wherever it runs.
  const workingDirectory = request.codeSnapshot ?? folders.deliveriesFolder;
  // The folder for deliveries is no worktree: a `.git` an earlier instance left in it must never make a repository's git folder writable.
  const planOf = () => LineSandbox.planOf(
    { ...context.sandboxRequestOf(folders.deliveriesFolder), worktreeAdminFolder: null, network: request.networkDomains.length > 0 },
    join(folders.childFolder, JOB_FILES.profile),
  );
  const line = confinedLineOf(context.gateConfinement, planOf, [...command.argv, ...reads.paths]);
  if (line.verdict === 'refused') return couldNotRunWithoutCopies({ cause: 'confinement-unavailable', unavailability: line.unavailability });
  const launched = await boardChildren.launchLine({
    childFolder:           folders.childFolder,
    instance,
    label:                 `${request.runIdentity}/${SCRIPT_HOOK_CHILD_FOLDER}`,
    workingDirectory,
    argv:                  line.argv,
    verbatimArguments:     false,
    environment,
    environmentFromTalos:  environmentFromTalosOf(request),
    timeBoundMilliseconds: request.timeBoundMilliseconds,
  });
  if (launched.verdict === 'talos-unavailable') return launched;
  if (launched.verdict === 'refused') return couldNotRunWithoutCopies({ cause: 'launch-refused', reason: launched.reason });
  return {
    verdict: 'launched', instance, damaged: reads.damaged, unmatched: reads.unmatched
  };
}

function lineStateOf(context: Pick<ScriptHookLaunchContext, 'boardChildren' | 'repositoryRoot'>, runIdentity: string): ScriptHookLineState {
  const { boardChildren } = context;
  const { childFolder } = foldersOf(context, runIdentity);
  if (boardChildren.newestInstanceIn(childFolder) === null) return { state: 'unlaunched' };
  const end = JobLines.lineEndOf(boardChildren, childFolder);
  if (end === 'pending') return { state: 'running' };
  if (end === 'rerun') return { state: 'due-again' };
  // A script runs with no shell to join its standard error to its output, so what it printed there follows what it printed out.
  const standardError = boardChildren.standardErrorOf(childFolder, boardChildren.newestInstanceIn(childFolder) ?? FIRST_LINE_INSTANCE);
  return { state: 'ended', end, output: `${JobLines.lineOutputOf(boardChildren, childFolder)}${standardError}` };
}

/** After its end is judged and its folder handed over: its read copies and its copies of the main line go; what it delivered stays. */
function removeRunFiles(
  context: Pick<ScriptHookLaunchContext, 'boardChildren' | 'repositoryRoot' | 'trackerDataFolder'>, request: Pick<ScriptHookLaunchRequest, 'runIdentity' | 'ticketNumber'>,
): void {
  const folders = foldersOf(context, request.runIdentity);
  ScriptHookReads.removeReadsOf(context.trackerDataFolder, request, context.boardChildren.newestInstanceIn(folders.childFolder) ?? FIRST_LINE_INSTANCE);
  removeMainLineCopies(folders.mainLineCopies);
}

export const ScriptHookLines = Object.freeze({
  foldersOf,
  launch,
  lineStateOf,
  removeRunFiles,
});
