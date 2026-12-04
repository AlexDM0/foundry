/**
 * Hephaestus's side of a script hook's run: its `script-hook` job launched as a line child of Talos from the hook of its ticket's wait, its
 * line read each pass outside the lock, and its end judged in the hold, its deliveries handed over first, into the job's outcome.
 */
import type { Job, JobEnding }   from '../../domain/tracker-model/@types/Job.ts';
import type { ScriptHook }       from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }            from '../../domain/tracker-model/Board.ts';
import { ArtifactHandOvers }     from '../control/ArtifactControls.ts';
import type { BoardTransaction } from '../tracker/BoardTransaction.ts';
import type { Workspace }        from '../tracker/Workspace.ts';
import type {
  ScriptHookLaunchOutcome,
  ScriptHookLaunchRequest,
  ScriptHookLineState,
  ScriptHookVerdict
} from './@types/ScriptHookRun.ts';
import { AgentHookSessions }                             from './AgentHookSessions.ts';
import { JobArtifactFolder }                             from './JobArtifactFolder.ts';
import { ScriptHookEnding }                              from './ScriptHookEnding.ts';
import { ScriptHookLines, type ScriptHookLaunchContext } from './ScriptHookLines.ts';
import { HOOK_RUN_CAUSES }                               from './constants/HookRunCauses.ts';

const SCRIPT_HOOK_KIND = 'script-hook';

const MILLISECONDS_PER_MINUTE = 60_000;

/** What a pass gives the runs: where their lines are, each run's launch context, and the main line's tip its program is read at. */
export interface ScriptHookRunsContext {
  lineContext:     Pick<ScriptHookLaunchContext, 'boardChildren' | 'repositoryRoot' | 'trackerDataFolder'>;
  launchContextOf: (board: Board, job: Readonly<Job>) => ScriptHookLaunchContext;
  workspace:       Workspace;
  mainLineTip:     () => string | null;
}

/** A run's launch as the line answered it, for the hold that records it. */
export interface ScriptHookLaunched {
  jobId:   string;
  outcome: ScriptHookLaunchOutcome | { verdict: 'no-code-handed-over' } | { verdict: 'code-snapshot-unmade' };
}

function isScriptHookJob(job: Readonly<Pick<Job, 'kind'>>): boolean {
  return job.kind === SCRIPT_HOOK_KIND;
}

function scriptHookOf(board: Board, job: Readonly<Job>): Readonly<ScriptHook> | null {
  const hook = board.hookOfRun(job);
  return hook?.workDoneBy === 'script' ? hook : null;
}

/** The hook's command split into words, never a line for a shell: the first is the program. */
function wordsOf(command: string): string[] {
  return command.split(/\s+/).filter((word) => word !== '');
}

/** The launch request of a run, from its hook: its identity is its job's id, and a hook that reads code runs in a read-only snapshot. */
function requestOf(
  hook: Readonly<ScriptHook>, job: Readonly<Job>, launch: { mainLineTip: string; codeSnapshot: string | null },
): ScriptHookLaunchRequest {
  const [program = '', ...commandArguments] = wordsOf(hook.command);
  return {
    runIdentity:           job.id,
    ticketNumber:          job.ticketIds[0] ?? '',
    program,
    arguments:             commandArguments,
    timeBoundMilliseconds: hook.boundMinutes * MILLISECONDS_PER_MINUTE,
    networkDomains:        hook.network.kind === 'reaches' ? [...hook.network.domains] : [],
    secretNames:           [...hook.secrets],
    readNames:             hook.reads.flatMap((entry) => (entry.kind === 'delivered-file' ? [entry.fileName] : [])),
    readsConstitution:     hook.reads.some((entry) => entry.kind === 'constitution'),
    codeSnapshot:          launch.codeSnapshot,
    mainLineTip:           launch.mainLineTip,
  };
}

/** Outside the lock: the line of each run, as it stands. */
function observe(context: Pick<ScriptHookRunsContext, 'lineContext'>, jobs: readonly Readonly<Job>[]): ReadonlyMap<string, ScriptHookLineState> {
  return new Map(jobs.filter(isScriptHookJob).map((job) => [job.id, ScriptHookLines.lineStateOf(context.lineContext, job.id)]));
}

function endingOf(verdict: ScriptHookVerdict): JobEnding {
  switch (verdict.verdict) {
    case 'yes':           return { outcome: 'said-yes' };
    case 'no':            return { outcome: 'said-no', cause: `exit-status-${verdict.exitCode}` };
    case 'could-not-run': return { outcome: 'could-not-run', cause: verdict.failure.cause };
  }
}

/**
 * In the hold: a run whose hook no wait names could not run; a run whose line ended hands its folder over when its program exited by
 * itself, then ends by its verdict. Answers the runs that ended, whose files go after the hold.
 */
function settle(change: BoardTransaction, context: ScriptHookRunsContext, lines: ReadonlyMap<string, ScriptHookLineState>): Readonly<Job>[] {
  const { board, at } = change;
  const ended: Readonly<Job>[] = [];
  for (const job of board.jobs().filter(isScriptHookJob)) {
    const hook = scriptHookOf(board, job);
    if (hook === null) {
      board.endJob(job.id, { outcome: 'could-not-run', cause: HOOK_RUN_CAUSES.hookUnknown }, at);
      ended.push(job);
      continue;
    }
    const line = lines.get(job.id);
    if (line?.state !== 'ended') continue;
    const { deliveriesFolder } = ScriptHookLines.foldersOf(context.lineContext, job.id);
    if (ScriptHookEnding.handsOverAt(line.end) && hook.delivers.length > 0) {
      ArtifactHandOvers.handOverJobFolder(change, job.id, JobArtifactFolder.handedOverFolderOf(deliveriesFolder));
    }
    const ticketId = job.ticketIds[0] ?? '';
    const shortfall = ScriptHookEnding.handsOverAt(line.end)
      ? board.hookRunShortfallOf(ticketId, hook.hookId, hook.delivers, JobArtifactFolder.tooLargeFileNamesIn(deliveriesFolder))
      : { missing: [], tooLarge: [] };
    board.endJob(job.id, endingOf(ScriptHookEnding.verdictOf(line.end, shortfall)), at);
    ended.push(job);
  }
  return ended;
}

/** After the hold: each run whose line is due launches, a hook that reads code in a read-only snapshot of the commit handed over. */
async function launchDue(context: ScriptHookRunsContext, board: Board, lines: ReadonlyMap<string, ScriptHookLineState>): Promise<ScriptHookLaunched[]> {
  const launched: ScriptHookLaunched[] = [];
  for (const job of board.jobs().filter(isScriptHookJob)) {
    const line = lines.get(job.id) ?? { state: 'unlaunched' };
    const hook = scriptHookOf(board, job);
    const mainLineTip = context.mainLineTip();
    if (hook === null || mainLineTip === null || (line.state !== 'unlaunched' && line.state !== 'due-again')) continue;
    const place = hook.codeAccess === 'none' ? null : AgentHookSessions.placeOf(context.workspace, board, job, { readsCode: true });
    if (place?.verdict === 'no-code-handed-over' || place?.verdict === 'code-snapshot-unmade') {
      launched.push({ jobId: job.id, outcome: { verdict: place.verdict } });
      continue;
    }
    const codeSnapshot = place?.verdict === 'ready' ? place.code?.folder ?? null : null;
    launched.push({ jobId: job.id, outcome: await ScriptHookLines.launch(context.launchContextOf(board, job), requestOf(hook, job, { mainLineTip, codeSnapshot })) });
  }
  return launched;
}

/** In a hold after the launches: a run that started runs, one that could not start ends could not run, and the rest are tried again. */
function recordLaunches(change: Pick<BoardTransaction, 'board' | 'at'>, launched: readonly ScriptHookLaunched[]): void {
  for (const { jobId, outcome } of launched) {
    const job = change.board.jobById(jobId);
    if (job === undefined) continue;
    if (outcome.verdict === 'launched' && job.state === 'launching') change.board.moveJob(jobId, 'running', change.at);
    if (outcome.verdict === 'could-not-run') change.board.endJob(jobId, { outcome: 'could-not-run', cause: outcome.failure.cause }, change.at);
    if (outcome.verdict === 'no-code-handed-over') change.board.endJob(jobId, { outcome: 'could-not-run', cause: HOOK_RUN_CAUSES.noCodeHandedOver }, change.at);
    if (outcome.verdict === 'code-snapshot-unmade') change.board.endJob(jobId, { outcome: 'could-not-run', cause: HOOK_RUN_CAUSES.snapshotUnmade }, change.at);
  }
}

/** After the hold: an ended run's read copies and copies of the main line go; what it delivered stays. */
function removeEndedRunFiles(context: ScriptHookRunsContext, ended: readonly Readonly<Job>[]): void {
  for (const job of ended) ScriptHookLines.removeRunFiles(context.lineContext, { runIdentity: job.id, ticketNumber: job.ticketIds[0] ?? '' });
}

export const ScriptHookRuns = Object.freeze({
  isScriptHookJob,
  launchDue,
  observe,
  recordLaunches,
  removeEndedRunFiles,
  requestOf,
  settle,
});
