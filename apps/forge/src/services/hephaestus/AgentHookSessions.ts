/**
 * Hephaestus's side of an agent hook's run: the hook, where it works (its own folder, a read-only snapshot, or the ticket's worktree when it
 * may change the code), its confinement, first message facts, turns against its bound, and verdict through its own Customs column. Commits
 * of a run in the worktree wait in `gating` for their gates, and a worktree no run holds goes back to the code handed over.
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join }                      from 'node:path';

import { SnapshotStartIngestion, type SnapshotStart }                                     from '../../adapters/snapshot-start/SnapshotStartIngestion.ts';
import { createSnapshotStartWriter }                                                      from '../../adapters/snapshot-start/SnapshotStartWriter.ts';
import type { HookPointName }                                                             from '../../domain/tracker-model/@types/HookPoint.ts';
import type { Job, JobEnding, JobState }                                                  from '../../domain/tracker-model/@types/Job.ts';
import type { DeliversEntry, HookId }                                                     from '../../domain/tracker-model/@types/Pipeline.ts';
import type { AgentEffort, AgentModel }                                                   from '../../domain/tracker-model/@types/Ticket.ts';
import type { TicketRecordFileName }                                                      from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type { Board }                                                                     from '../../domain/tracker-model/Board.ts';
import { AppliedPipelineUtil }                                                            from '../../domain/tracker-model/utils/AppliedPipelineUtil.ts';
import { HookReadsUtil }                                                                  from '../../domain/tracker-model/utils/HookReadsUtil.ts';
import type { AgentAdapter }                                                              from '../../lib/agent-launch/AgentAdapter.ts';
import type { WorkerProfile }                                                             from '../../lib/agent-launch/WorkerProfile.ts';
import type { WorktreeRemovalProblem }                                                    from '../../lib/git/@types/GitProblem.ts';
import { GitProcess }                                                                     from '../../lib/git/GitProcess.ts';
import { GitWorktrees, REAL_WORKTREE_REMOVAL_PRIMITIVES, type WorktreeRemovalPrimitives } from '../../lib/git/GitWorktrees.ts';
import { WorktreesFolder }                                                                from '../../shared/WorktreesFolder.ts';
import { BOARD_CONSTITUTION_PATH, BOARD_DOCUMENTS_FOLDER }                                from '../../shared/constants/BoardDocuments.ts';
import type { CustomsSubject }                                                            from '../lifecycle/@types/CustomsSubject.ts';
import type { CustomsVerdict }                                                            from '../lifecycle/@types/CustomsVerdict.ts';
import type { RefMovesAllowed }                                                           from '../lifecycle/@types/RefMoves.ts';
import { clearCustoms }                                                                   from '../lifecycle/Customs.ts';
import { launchSnapshotOf }                                                               from '../lifecycle/CustomsLaunchSnapshot.ts';
import { CustomsRefMovesCheck }                                                           from '../lifecycle/CustomsRefMovesCheck.ts';
import type { BoardTransaction }                                                          from '../tracker/BoardTransaction.ts';
import { projectLocationOf }                                                              from '../tracker/ProjectLocation.ts';
import type { Workspace }                                                                 from '../tracker/Workspace.ts';
import type { BoardChildren }                                                             from './BoardChildren.ts';
import { ConstitutionCommits }                                                            from './ConstitutionCommits.ts';
import { HatchInbox }                                                                     from './HatchInbox.ts';
import { jobFolderIn }                                                                    from './HephaestusFiles.ts';
import { InstructionFiles }                                                               from './InstructionFiles.ts';
import { JobArtifactFolder }                                                              from './JobArtifactFolder.ts';
import { JobPipelines }                                                                   from './JobPipelines.ts';
import { JobTicketDocuments }                                                             from './JobTicketDocuments.ts';
import { PipelineAgentSessions, SESSION_FOLDERS_FOLDER, type TurnEndContext }             from './PipelineAgentSessions.ts';
import { SessionPlaces, type SessionPlace }                                               from './SessionPlace.ts';
import { TrackBranches }                                                                  from './TrackBranches.ts';
import { HOOK_RUN_CAUSES }                                                                from './constants/HookRunCauses.ts';

const AGENT_HOOK_KIND = 'agent-hook';

/** A run works in its session folder, which Regrouping counts as Hephaestus's own; the code it reads is in this folder of it. */
const CODE_SNAPSHOT_FOLDER = 'code';

const SNAPSHOT_START_FILE = 'hook-agent-start.json';

const FIRST_CHILD_INSTANCE = 1;

/** The board's agents' instructions: `forge/agents/<name>.md` on the main line, never a ticket's branch. */
const AGENT_INSTRUCTIONS_FOLDER = `${BOARD_DOCUMENTS_FOLDER}/agents`;

/** What an agent hook's run launches with, read from the hook of its ticket's version: no secret, since an agent hook never gets one. */
export interface AgentHookRun {
  hookId:            HookId;
  name:              string;
  /** Its instructions' name under `forge/agents/`, without `.md`. */
  instructionsName:  string;
  model:             AgentModel;
  effort:            AgentEffort;
  /** Its bound in turns: the top-level turns its session may take; once it starts one more, it is stopped as could not run. */
  turnBound:         number;
  /** The names of its Context's delivered files and the notes of the reviews of the code, `*` any run of characters, read when the run starts. */
  context:           readonly string[];
  /** Its Context names the ticket's record, served as it stands when the run starts. */
  keptByForge?:      readonly TicketRecordFileName[];
  /** Its Context names the board's constitution, read at the main line beside the ticket's files. */
  readsConstitution: boolean;
  /** It gets a read-only snapshot of the commit its hook point handed over, or the ticket's worktree when it may change the code. */
  readsCode:         boolean;
  /** "May change the code": it works in the ticket's worktree, and its commits pass its hook point's gates again. */
  changesCode:       boolean;
  delivers:          readonly DeliversEntry[];
}

/** The hook a job runs, as its ticket's version holds it; `null` when no version names it. */
export type AgentHookRunOf = (board: Board, job: Readonly<Job>) => AgentHookRun | null;

/**
 * The hook of the version the job's ticket entered its wait with, its instructions named by its id; `null` once its ticket left that wait.
 * An agent hook holds no secret, so its run gets none.
 */
export const RECORDED_AGENT_HOOK_RUNS: AgentHookRunOf = (board, job) => {
  const hook = board.hookOfRun(job);
  if (hook?.workDoneBy !== 'agent') return null;
  return {
    hookId:            hook.hookId,
    name:              hook.name,
    instructionsName:  hook.hookId,
    model:             hook.model,
    effort:            hook.effort,
    turnBound:         hook.boundTurns,
    context:           HookReadsUtil.storedFileNamesOf(hook.context),
    keptByForge:       HookReadsUtil.keptRecordNamesOf(hook.context),
    readsConstitution: hook.context.some((entry) => entry.kind === 'constitution'),
    readsCode:         hook.codeAccess !== 'none',
    changesCode:       hook.codeAccess === 'worktree',
    delivers:          hook.delivers,
  };
};

/**
 * The code a run reads: the commit handed over at `folder`, the root of the repository's tree: a read-only snapshot, or the ticket's
 * worktree on its branch when the run may change the code.
 */
export interface HookCode {
  commit:      string;
  folder:      string;
  /** The folder is the ticket's worktree, where the run commits on the ticket's branch. */
  changesCode: boolean;
}

/** What an agent hook's first message is filled from; its Context's ticket files come beside it, as every run's do. */
export interface AgentHookFacts {
  hookName:       string;
  ticketId:       string;
  hookPoint:      HookPointName | null;
  code:           HookCode | null;
  /** The board's constitution at the main line, when its Context names it and the main line holds one. */
  constitution:   string | null;
  artifactFolder: string;
  delivers:       readonly DeliversEntry[];
}

/** Where a run works, or why it cannot start: no commit was handed over, or git could not make its snapshot of the one that was. */
export type AgentHookPlace =
  | { verdict: 'ready'; place: SessionPlace; code: HookCode | null }
  | { verdict: 'no-code-handed-over' }
  | { verdict: 'code-snapshot-unmade' };

/** What a run's session did in all its instances: its top-level turns, and the report of its last `result`. */
export interface AgentHookReading {
  jobId:  string;
  turns:  number;
  report: unknown;
}

/** A snapshot whose removal failed, which the caller names as a leftover. */
export interface LeftOverHookSnapshot {
  snapshotPath: string;
  problem:      WorktreeRemovalProblem;
}

function isAgentHookJob(job: Readonly<Pick<Job, 'kind'>>): boolean {
  return job.kind === AGENT_HOOK_KIND;
}

function sessionFolderOf(worktreesRoot: string, jobId: string): string {
  return join(worktreesRoot, SESSION_FOLDERS_FOLDER, jobId);
}

function codeSnapshotOf(worktreesRoot: string, jobId: string): string {
  return join(sessionFolderOf(worktreesRoot, jobId), CODE_SNAPSHOT_FOLDER);
}

/** The instructions' project path: forge reads it at the main line, so a ticket or a branch can never rewrite it. */
function instructionsPathOf(run: Pick<AgentHookRun, 'instructionsName'>): string {
  return `${AGENT_INSTRUCTIONS_FOLDER}/${run.instructionsName}.md`;
}

/** The documents a run reads at the main line, or the one it cannot: its instructions, and the board's constitution when its Context names it. */
export type AgentHookDocuments =
  | { verdict: 'read'; instructions: string; constitution: string | null }
  | { verdict: 'instructions-missing'; path: string };

/** A main line git cannot read refuses the launch as a missing document does, naming the file, so no run starts on a guess. */
function documentsOf(projectDirectory: string, mainLine: string, run: Pick<AgentHookRun, 'instructionsName' | 'readsConstitution'>): AgentHookDocuments {
  const instructionsPath = instructionsPathOf(run);
  const instructions = InstructionFiles.fileTextReadingOf(projectDirectory, mainLine, instructionsPath);
  if (instructions.verdict !== 'read') return { verdict: 'instructions-missing', path: instructionsPath };
  if (!run.readsConstitution) return { verdict: 'read', instructions: instructions.text, constitution: null };
  const constitution = InstructionFiles.mainConstitutionOf(projectDirectory, mainLine);
  if (constitution.verdict === 'unreadable') return { verdict: 'instructions-missing', path: BOARD_CONSTITUTION_PATH };
  return { verdict: 'read', instructions: instructions.text, constitution: constitution.verdict === 'read' ? constitution.constitution.markdown : null };
}

function handedOverCommitOf(board: Board, job: Readonly<Job>): string | null {
  return board.hookPointOfTicket(job.ticketIds[0] ?? '')?.handedOver?.commit ?? null;
}

/** Why a run that reads code found none: its wait handed none over, or handed code over whose commit it does not name. */
function noCodeCauseOf(board: Board, job: Readonly<Job>): string {
  const handedOver = board.hookPointOfTicket(job.ticketIds[0] ?? '')?.handedOver ?? null;
  return handedOver === null ? HOOK_RUN_CAUSES.noCodeHandedOver : HOOK_RUN_CAUSES.handedOverNoCommit;
}

/** Whether the snapshot holds a change or a file of its own; one git cannot read counts, so it is reset. */
function snapshotIsDirty(snapshot: string): boolean {
  const status = GitProcess.run(snapshot, ['status', '--porcelain=v1', '--untracked-files=all'], 'hooks-off', undefined, GitWorktrees.ceilingOf(snapshot));
  return status === null || !GitProcess.succeeded(status) || status.standardOutput.trim() !== '';
}

/**
 * Before each launch of an instance: the snapshot exists and stands clean at the commit handed over, and its HEAD and every ref are taken
 * again for Customs. `null` when git could not put it there.
 */
function prepareCodeSnapshot(workspace: Workspace, worktreesRoot: string, job: Readonly<Job>, commit: string): string | null {
  const snapshot = codeSnapshotOf(worktreesRoot, job.id);
  const { repositoryRoot } = projectLocationOf(workspace.rootDirectory);
  if (existsSync(snapshot)) {
    const head = GitProcess.resolvedCommitOf(snapshot, 'HEAD', GitWorktrees.ceilingOf(snapshot));
    if (head !== commit || snapshotIsDirty(snapshot)) {
      GitProcess.run(snapshot, ['reset', '--hard', '--quiet', commit], 'hooks-off', undefined, GitWorktrees.ceilingOf(snapshot));
      GitProcess.run(snapshot, ['clean', '-f', '-d', '-x', '--quiet'], 'hooks-off', undefined, GitWorktrees.ceilingOf(snapshot));
    }
  } else {
    mkdirSync(dirname(snapshot), { recursive: true });
    GitProcess.run(repositoryRoot, ['worktree', 'add', '--quiet', '--detach', snapshot, commit]);
  }
  const startCommit    = existsSync(snapshot) ? GitProcess.resolvedCommitOf(snapshot, 'HEAD', GitWorktrees.ceilingOf(snapshot)) : null;
  const launchSnapshot = startCommit === commit ? launchSnapshotOf(snapshot) : null;
  if (startCommit !== commit || launchSnapshot === null) return null;
  const jobFolder = jobFolderIn(workspace.trackerDirectory, job.id);
  mkdirSync(jobFolder, { recursive: true });
  createSnapshotStartWriter(join(jobFolder, SNAPSHOT_START_FILE)).write({ startCommit, launchSnapshot });
  return snapshot;
}

/** Whether the ticket's worktree stands at the commit handed over with no change of its own; one git cannot read does not. */
function worktreeStandsAt(worktree: string, commit: string): boolean {
  return existsSync(worktree) && GitProcess.resolvedCommitOf(worktree, 'HEAD', GitWorktrees.ceilingOf(worktree)) === commit && !snapshotIsDirty(worktree);
}

/**
 * The ticket's worktree, where a run that may change the code works on the ticket's branch. Its first instance finds it at the commit handed
 * over, clean, and records its start for Customs; a resumed instance carries on with the commits it made.
 */
function worktreePlaceOf(workspace: Workspace, board: Board, job: Readonly<Job>): AgentHookPlace {
  const commit = handedOverCommitOf(board, job);
  if (commit === null) return { verdict: 'no-code-handed-over' };
  const place = SessionPlaces.ticketSessionPlaceOf(workspace, projectLocationOf(workspace.rootDirectory), job);
  // With no worktree the place is a folder of the job's own, where a run that may change the code has nothing to change.
  if (!place.holdsRepository) return { verdict: 'code-snapshot-unmade' };
  const worktree = place.checkout;
  const code = { commit, folder: worktree, changesCode: true };
  if (job.childInstance > FIRST_CHILD_INSTANCE) return { verdict: 'ready', place, code };
  const launchSnapshot = worktreeStandsAt(worktree, commit) ? launchSnapshotOf(worktree) : null;
  if (launchSnapshot === null) return { verdict: 'code-snapshot-unmade' };
  const jobFolder = jobFolderIn(workspace.trackerDirectory, job.id);
  mkdirSync(jobFolder, { recursive: true });
  createSnapshotStartWriter(join(jobFolder, SNAPSHOT_START_FILE)).write({ startCommit: commit, launchSnapshot });
  return { verdict: 'ready', place, code };
}

/**
 * A folder of the run's own, which it starts in, so no instruction file of a checkout reaches it; a hook that reads code finds the commit
 * handed over in its `code/` folder, and one that reads none gets no checkout at all. One that may change the code works in the ticket's
 * worktree instead.
 */
function placeOf(workspace: Workspace, board: Board, job: Readonly<Job>, run: Pick<AgentHookRun, 'readsCode'> & Partial<Pick<AgentHookRun, 'changesCode'>>): AgentHookPlace {
  if (run.changesCode === true) return worktreePlaceOf(workspace, board, job);
  const worktreesRoot = WorktreesFolder.worktreesRootOf(workspace.rootDirectory);
  const sessionFolder = sessionFolderOf(worktreesRoot, job.id);
  mkdirSync(sessionFolder, { recursive: true });
  const place: SessionPlace = {
    checkout: sessionFolder, workingDirectory: sessionFolder, holdsRepository: false, projectFolderFromStart: ''
  };
  if (!run.readsCode) return { verdict: 'ready', place, code: null };
  const commit = handedOverCommitOf(board, job);
  const snapshot = commit === null ? null : prepareCodeSnapshot(workspace, worktreesRoot, job, commit);
  if (commit === null) return { verdict: 'no-code-handed-over' };
  if (snapshot === null) return { verdict: 'code-snapshot-unmade' };
  return { verdict: 'ready', place, code: { commit, folder: snapshot, changesCode: false } };
}

export interface HookAgentProfileFacts {
  hatchDirectory: string;
  repositoryRoot: string;
  sessionFolder:  string;
  /** The ticket's own worktree, which the run never reads nor writes: what it gets of the code is its snapshot. */
  ticketWorktree: string;
}

/**
 * It writes only its Hatch folder: its own folder, which an agent writes by default and which holds its snapshot, and the ticket's worktree
 * are denied. It has no network, asks nothing and loads no skill, and no instruction file from its folder up to the root reaches it.
 */
function hookAgentProfileOf(sessionProfile: WorkerProfile, facts: HookAgentProfileFacts): WorkerProfile {
  const foldersUpToTheRepositoryRoot: string[] = [];
  for (let folder = facts.sessionFolder; !foldersUpToTheRepositoryRoot.includes(folder); folder = dirname(folder)) {
    foldersUpToTheRepositoryRoot.push(folder);
    if (folder === facts.repositoryRoot) break;
  }
  return {
    ...sessionProfile,
    writableRoots:           [facts.hatchDirectory],
    deniedWritableRoots:     [...new Set([...sessionProfile.deniedWritableRoots, facts.sessionFolder, facts.ticketWorktree])],
    deniedReadableRoots:     [...new Set([...sessionProfile.deniedReadableRoots, facts.ticketWorktree])],
    instructionsRoot:        facts.sessionFolder,
    nestedCheckoutAncestors: [...new Set([...sessionProfile.nestedCheckoutAncestors ?? [], ...foldersUpToTheRepositoryRoot])],
    shellNetworkDomains:     [],
    webNetworkDomains:       'none',
    askUser:                 false,
    skills:                  false,
    networkDomainGuard:      null,
  };
}

function factsOf(board: Board, job: Readonly<Job>, run: AgentHookRun, launch: { code: HookCode | null; constitution: string | null; hatchDirectory: string }): AgentHookFacts {
  const ticketId = job.ticketIds[0] ?? '';
  return {
    hookName:       run.name,
    ticketId,
    hookPoint:      board.hookPointOfTicket(ticketId)?.hookPoint ?? null,
    code:           launch.code,
    constitution:   launch.constitution,
    artifactFolder: JobArtifactFolder.artifactFolderOf(launch.hatchDirectory),
    delivers:       run.delivers,
  };
}

/** Outside the lock: each live run's top-level turns over every instance, which its bound counts, and the report of its last `result`. */
function readingsOf(children: Pick<BoardChildren, 'jobFolderOf' | 'eventsAfter'>, adapter: Pick<AgentAdapter, 'eventsOf'>, jobs: readonly Readonly<Job>[]): AgentHookReading[] {
  return jobs.filter(isAgentHookJob).map((job) => {
    const jobFolder = children.jobFolderOf(job.id);
    const topLevelTurnIds = new Set<string>();
    let report: unknown = undefined;
    for (let instance = 1; instance <= job.childInstance; instance += 1) {
      const entries = children.eventsAfter(jobFolder, instance, 0);
      if (entries === 'malformed') continue;
      for (const entry of entries.filter((logged) => logged.origin === 'agent')) {
        for (const event of adapter.eventsOf(entry.line)) {
          if (event.kind === 'assistant-turn' && event.parentToolUseId === null) topLevelTurnIds.add(event.messageId);
          if (event.kind === 'result') report = event.structuredReport;
        }
      }
    }
    return { jobId: job.id, turns: topLevelTurnIds.size, report };
  });
}

/** What a run's verdict is judged with in the hold: the Customs context of a turn end, and the hook of each job. */
export interface AgentHookSettling {
  context:        TurnEndContext;
  readings:       readonly AgentHookReading[];
  agentHookRunOf: AgentHookRunOf;
}

/** The report's own words, once Customs verified it against its schema. */
function reportedVerdictOf(report: unknown): { verdict: 'yes' | 'no'; findings: string[] } {
  const { verdict, findings } = report as { verdict: 'yes' | 'no'; findings: string[] };
  return { verdict, findings: [...findings] };
}

/** Yes, or no with its findings, of a report Customs verified when the run's commits went to their gates. */
function verdictEndingOf(report: unknown): JobEnding {
  const reported = reportedVerdictOf(report);
  const findings = reported.findings.length === 0 ? {} : { findings: reported.findings };
  return { outcome: reported.verdict === 'yes' ? 'said-yes' : 'said-no', ...findings };
}

function snapshotStartOf(trackerDirectory: string, jobId: string): SnapshotStart | null {
  const reading = new SnapshotStartIngestion(join(jobFolderIn(trackerDirectory, jobId), SNAPSHOT_START_FILE)).read();
  return reading.verdict === 'readable' ? reading.snapshotStart : null;
}

/** The refs a run in the ticket's worktree may move: the ticket's branch, which it commits on, and what other jobs and landings move. */
function worktreeRefMovesAllowedOf(context: TurnEndContext, board: Board, job: Readonly<Job>): RefMovesAllowed {
  const { ticketBranchOf } = context.branchNames;
  return CustomsRefMovesCheck.refMovesAllowedOf(board.logRecordsSoFar(), {
    ownJobId:                     job.id,
    ownBranch:                    ticketBranchOf(job.ticketIds[0] ?? ''),
    otherJobBranches:             board.jobs().flatMap((other) => (other.id === job.id || other.ticketIds[0] === undefined ? [] : [ticketBranchOf(other.ticketIds[0])])),
    ticketBranchOf,
    ...TrackBranches.trackRefNamingOf(context.branchNames, board),
    constitutionCommitWorktreeOf: (jobId) => ConstitutionCommits.commitWorktreeOf(context.worktreesRoot, jobId),
    snapshotFolders:              PipelineAgentSessions.readerSnapshotFoldersOf(context.worktreesRoot),
  }, CustomsRefMovesCheck.sharedRepositoryRefsOf(
    context.sharedRepository?.files ?? null, CustomsRefMovesCheck.watchedRefsOf(context.branchNames, context.mainLine, context.worktreesRoot),
  ));
}

/** As a reviewer's fix is judged: the ticket's text, the gate catalogue and the instruction files, the scope of the project and its target. */
function worktreeSubjectFieldsOf(context: TurnEndContext, board: Board, job: Readonly<Job>): Partial<CustomsSubject> {
  const ticket = board.tickets().find((candidate) => candidate.frontmatter.id === job.ticketIds[0]);
  const { projectPrefix } = projectLocationOf(context.workspace.rootDirectory);
  const pipeline = board.appliedPipeline();
  const projectScope = JobPipelines.projectScopeOf(projectPrefix, pipeline);
  return {
    ...(ticket === undefined ? {} : JobTicketDocuments.ticketTextOfCustoms(board, ticket)),
    refMovesAllowed:  worktreeRefMovesAllowedOf(context, board, job),
    gates:            pipeline === null ? [] : AppliedPipelineUtil.runGatesOf(pipeline),
    instructionFiles: InstructionFiles.trackedInstructionPathsOf(InstructionFiles.trackedConstitutionPathOf(board), projectPrefix),
    target:           job.target ?? context.mainLine,
    ...(projectScope === null ? {} : { projectScope }),
  };
}

/** A run on a snapshot or in the worktree with no start it can read fails the head check closed, since nothing proves where it began. */
function customsSubjectOf(change: Pick<BoardTransaction, 'board'>, settling: AgentHookSettling, job: Readonly<Job>, run: AgentHookRun, report: unknown): CustomsSubject {
  const { context } = settling;
  const ticketId = job.ticketIds[0] ?? '';
  const folder = JobArtifactFolder.artifactFolderOf(HatchInbox.hatchDirectoryOf(context.workspace.rootDirectory, job.id));
  const artifactShortfall = change.board.hookRunShortfallOf(ticketId, run.hookId, run.delivers, JobArtifactFolder.tooLargeFileNamesIn(folder));
  const common = {
    report, ticketBody: '', jobId: job.id, logRecords: change.board.logRecordsSoFar(), pathStyle: context.pathStyle, agentNaming: context.agentNaming, artifactShortfall,
  };
  if (!run.readsCode) return {
    ...common, role: 'hook-agent', worktreePath: sessionFolderOf(context.worktreesRoot, job.id), startCommit: ''
  };
  const start = snapshotStartOf(context.workspace.trackerDirectory, job.id);
  if (run.changesCode) return {
    ...common,
    ...worktreeSubjectFieldsOf(context, change.board, job),
    role:         'hook-agent-in-worktree',
    worktreePath: WorktreesFolder.ticketWorktreeOf(context.workspace.rootDirectory, ticketId),
    startCommit:  start?.startCommit ?? '',
    ...(start === null ? {} : { launchSnapshot: start.launchSnapshot }),
  };
  return {
    ...common,
    role:            'hook-agent-on-snapshot',
    worktreePath:    codeSnapshotOf(context.worktreesRoot, job.id),
    startCommit:     start?.startCommit ?? '',
    ...(start === null ? {} : { launchSnapshot: start.launchSnapshot }),
    refMovesAllowed: PipelineAgentSessions.turnEndRefMovesAllowedOf(context, change.board, job),
  };
}

/** Yes, or no with its findings, from a report Customs verified; anything else could not run, with the check that refused it. */
function endingOf(verdict: CustomsVerdict, report: unknown): JobEnding {
  if (verdict.verdict === 'refused') return { outcome: 'could-not-run', cause: verdict.reason };
  return verdictEndingOf(report);
}

/** The states of a run with no live session, which the hold may end without leaving a child behind. */
const STATES_WITH_NO_SESSION: readonly JobState[] = ['launching', 'interrupted', 'in-customs'];

/** The instance of a run whose launch found no snapshot, so no session of it was spawned. */
export interface UnmadeSnapshotInstance {
  jobId:         string;
  childInstance: number;
}

/** A first launch waits `launching`; a resume moves the job to `running` before its new instance spawns. */
const STATES_OF_AN_UNSPAWNED_INSTANCE: readonly JobState[] = ['launching', 'running'];

/**
 * In the hold: a run whose snapshot git could not make, or whose worktree did not stand at the code handed over, could not run, so the
 * ticket waits for User and nothing tries it again by itself. A run whose instance moved on since its launch was refused is left to that
 * instance.
 */
function endRunsWithUnmadeSnapshots(change: Pick<BoardTransaction, 'board' | 'at'>, refusedInstances: readonly UnmadeSnapshotInstance[]): void {
  for (const { jobId, childInstance } of refusedInstances) {
    const job = change.board.jobById(jobId);
    if (job === undefined || !isAgentHookJob(job) || job.childInstance !== childInstance || !STATES_OF_AN_UNSPAWNED_INSTANCE.includes(job.state)) continue;
    const cause = change.board.hookOfRun(job)?.codeAccess === 'worktree' ? HOOK_RUN_CAUSES.worktreeUnready : HOOK_RUN_CAUSES.snapshotUnmade;
    change.board.endJob(jobId, { outcome: 'could-not-run', cause }, change.at);
  }
}

/**
 * In the hold: a run whose hook no version names, or whose hook reads code that was not handed over, could not run before it launched;
 * a running one past its bound in turns is stopped; one whose session ended with its report is judged by its Customs column.
 */
function settleRuns(change: Pick<BoardTransaction, 'board' | 'at'>, settling: AgentHookSettling): void {
  const { board, at } = change;
  for (const job of board.jobs().filter(isAgentHookJob)) {
    const run = settling.agentHookRunOf(board, job);
    if (run === null) {
      // A run with a live session ends through that session first, so no child is left running with no job.
      if (STATES_WITH_NO_SESSION.includes(job.state)) board.endJob(job.id, { outcome: 'could-not-run', cause: HOOK_RUN_CAUSES.hookUnknown }, at);
      continue;
    }
    if (job.state === 'launching' && run.readsCode && handedOverCommitOf(board, job) === null) {
      board.endJob(job.id, { outcome: 'could-not-run', cause: noCodeCauseOf(board, job) }, at);
      continue;
    }
    const reading = settling.readings.find((candidate) => candidate.jobId === job.id);
    if (job.state === 'running' && (reading?.turns ?? 0) > run.turnBound) {
      board.moveJob(job.id, 'stopping', at);
      continue;
    }
    if (job.state !== 'in-customs') continue;
    const report = reading?.report;
    const ending = endingOf(clearCustoms(customsSubjectOf(change, settling, job, run, report)), report);
    if (ending.outcome !== 'could-not-run' && run.changesCode && worktreeMovedSinceTheStart(settling.context, job)) {
      board.moveJob(job.id, 'gating', at);
      continue;
    }
    board.endJob(job.id, ending, at);
  }
}

/** The run committed on the ticket's branch since its start, so its commits pass its hook point's gates again before its verdict counts. */
function worktreeMovedSinceTheStart(context: TurnEndContext, job: Readonly<Job>): boolean {
  const start = snapshotStartOf(context.workspace.trackerDirectory, job.id);
  const worktree = WorktreesFolder.ticketWorktreeOf(context.workspace.rootDirectory, job.ticketIds[0] ?? '');
  return start !== null && GitProcess.resolvedCommitOf(worktree, 'HEAD', GitWorktrees.ceilingOf(worktree)) !== start.startCommit;
}

/** A stopped run ends could not run: past its bound in turns, or stopped by User, it reached no verdict. */
function stoppedRunEndingOf(job: Readonly<Job>): JobEnding {
  return { outcome: 'could-not-run', cause: job.stopRequest === undefined ? HOOK_RUN_CAUSES.turnBoundReached : HOOK_RUN_CAUSES.stopped };
}

/**
 * After the hold: each code snapshot no run on the board holds is removed, a run's folder kept for its session's record. One the removal
 * leaves is answered, so the caller names it; a snapshot is tried once each time it falls unheld.
 */
function removeUnheldSnapshots(
  board: Board,
  workspace: Workspace,
  triedSnapshots: Set<string>,
  removalPrimitives: WorktreeRemovalPrimitives = REAL_WORKTREE_REMOVAL_PRIMITIVES,
): LeftOverHookSnapshot[] {
  const worktreesRoot = WorktreesFolder.worktreesRootOf(workspace.rootDirectory);
  const sessionsFolder = join(worktreesRoot, SESSION_FOLDERS_FOLDER);
  if (!existsSync(sessionsFolder)) return [];
  const heldSnapshots = new Set(board.jobs().filter((job) => job.hookId !== undefined).map((job) => codeSnapshotOf(worktreesRoot, job.id)));
  const { repositoryRoot } = projectLocationOf(workspace.rootDirectory);
  const leftOvers: LeftOverHookSnapshot[] = [];
  for (const name of readdirSync(sessionsFolder)) {
    const snapshot = codeSnapshotOf(worktreesRoot, name);
    if (!existsSync(snapshot) || heldSnapshots.has(snapshot)) {
      triedSnapshots.delete(snapshot);
      continue;
    }
    if (triedSnapshots.has(snapshot)) continue;
    triedSnapshots.add(snapshot);
    const removal = GitWorktrees.removeWithRetry({ repositoryDirectory: repositoryRoot, worktreePath: snapshot, force: 'force' }, removalPrimitives);
    if (removal.verdict === 'left') leftOvers.push({ snapshotPath: snapshot, problem: removal.problem });
  }
  return leftOvers;
}

/** The first launch of a run that has not spawned yet has changed nothing, so its worktree is put back for it too. */
function runHasTouchedTheWorktree(job: Readonly<Job>): boolean {
  return !(job.state === 'launching' && job.childInstance === FIRST_CHILD_INSTANCE);
}

/**
 * After the hold: a ticket whose wait may change the code and whose worktree no live run holds stands at the commit handed over, clean, so
 * a run that ended without its commits passing their gates leaves nothing ungated behind. Ignored files stay, as the builder left them. A
 * worktree git cannot put back is left; the next run's launch finds it so and could not run, which the ticket's wait shows.
 */
function restoreWorktreesAtHandedOverCode(board: Board, workspace: Workspace): void {
  for (const ticket of board.tickets()) {
    const ticketId = ticket.frontmatter.id;
    const commit = board.hookPointOfTicket(ticketId)?.handedOver?.commit ?? null;
    if (commit === null || !board.waitMayChangeTheCode(ticketId)) continue;
    if (board.jobs().some((job) => isAgentHookJob(job) && job.ticketIds[0] === ticketId && runHasTouchedTheWorktree(job))) continue;
    const worktree = WorktreesFolder.ticketWorktreeOf(workspace.rootDirectory, ticketId);
    if (!existsSync(worktree) || worktreeStandsAt(worktree, commit)) continue;
    GitProcess.run(worktree, ['reset', '--hard', '--quiet', commit], 'hooks-off', undefined, GitWorktrees.ceilingOf(worktree));
    GitProcess.run(worktree, ['clean', '-f', '-d', '--quiet'], 'hooks-off', undefined, GitWorktrees.ceilingOf(worktree));
  }
}

export const AgentHookSessions = Object.freeze({
  isAgentHookJob,
  noCodeCauseOf,
  sessionFolderOf,
  codeSnapshotOf,
  instructionsPathOf,
  documentsOf,
  placeOf,
  hookAgentProfileOf,
  factsOf,
  readingsOf,
  settleRuns,
  verdictEndingOf,
  endRunsWithUnmadeSnapshots,
  stoppedRunEndingOf,
  removeUnheldSnapshots,
  restoreWorktreesAtHandedOverCode,
});
