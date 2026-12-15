/**
 * Hephaestus's side of a pipeline agent session: one detached snapshot of the main line per setup record, checked out at the record's
 * snapshot commit before each launch; a profile writing only its Hatch with no network; and Customs at each turn end, whose refusal marks the
 * snapshot touched so Apply refuses.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync
} from 'node:fs';
import { join }               from 'node:path';
import type { HephaestusLog } from '../../adapters/@types/HephaestusLogRecord.ts';

import { SnapshotStartIngestion, type SnapshotStart } from '../../adapters/snapshot-start/SnapshotStartIngestion.ts';
import { createSnapshotStartWriter }                  from '../../adapters/snapshot-start/SnapshotStartWriter.ts';
import { clientEntryOf }                              from '../../domain/talos/TalosFrames.ts';

import type { InterruptionCause, Job, JobState } from '../../domain/tracker-model/@types/Job.ts';
import type {
  DocumentAgentWrites,
  PipelineAgent,
  PipelineBilling,
  PipelineDraftRecord
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineSetup }                                                             from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { MainConstitutionReading }                                                   from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                                                     from '../../domain/tracker-model/Board.ts';
import { BoardRefusal }                                                                   from '../../domain/tracker-model/BoardRefusal.ts';
import { BoardDocumentChangesUtil }                                                       from '../../domain/tracker-model/utils/BoardDocumentChangesUtil.ts';
import type { AgentAdapter }                                                              from '../../lib/agent-launch/AgentAdapter.ts';
import type { WorkerProfile }                                                             from '../../lib/agent-launch/WorkerProfile.ts';
import type { GitRunFailure }                                                             from '../../lib/git/@types/GitProblem.ts';
import { type GitPathStyle }                                                              from '../../lib/git/GitPaths.ts';
import { GitProcess }                                                                     from '../../lib/git/GitProcess.ts';
import { GitWorktrees, REAL_WORKTREE_REMOVAL_PRIMITIVES, type WorktreeRemovalPrimitives } from '../../lib/git/GitWorktrees.ts';
import { InitialCommit }                                                                  from '../../lib/git/InitialCommit.ts';
import type { ShellLineGrammar }                                                          from '../../lib/shell-line/ShellLine.ts';
import type { BranchNames }                                                               from '../../shared/BranchNames.ts';
import { boardDocumentPathOf }                                                            from '../../shared/constants/BoardDocuments.ts';
import { PRODUCT_NAMES }                                                                  from '../../shared/constants/ProductNames.ts';
import type { AgentNaming }                                                               from '../lifecycle/@types/CustomsSubject.ts';
import type { CustomsVerdict }                                                            from '../lifecycle/@types/CustomsVerdict.ts';
import type { RefMovesAllowed }                                                           from '../lifecycle/@types/RefMoves.ts';
import { clearCustoms }                                                                   from '../lifecycle/Customs.ts';
import { launchSnapshotOf }                                                               from '../lifecycle/CustomsLaunchSnapshot.ts';
import { CustomsRefMovesCheck }                                                           from '../lifecycle/CustomsRefMovesCheck.ts';
import type { SharedRepositoryLanding }                                                   from '../lifecycle/Landing.ts';
import { mainLineOf }                                                                     from '../lifecycle/MergeTargets.ts';
import type { BoardTransaction }                                                          from '../tracker/BoardTransaction.ts';
import { projectLocationOf }                                                              from '../tracker/ProjectLocation.ts';
import type { Workspace }                                                                 from '../tracker/Workspace.ts';
import type { BoardChildren }                                                             from './BoardChildren.ts';
import { ConstitutionCommits }                                                            from './ConstitutionCommits.ts';
import { jobFileInDataFolderOf, jobFolderIn }                                             from './HephaestusFiles.ts';
import { CONSTITUTION_DEFAULT_PATH, InstructionFiles }                                    from './InstructionFiles.ts';
import { JobControlDelivery }                                                             from './JobControlDelivery.ts';
import { TrackBranches }                                                                  from './TrackBranches.ts';
import { UnreadableJobFileIncident }                                                      from './UnreadableJobFileIncident.ts';

const PIPELINE_AGENT_KIND = 'pipeline-agent';

/** The causes that end a session from outside it and leave its last turn whole. */
const INTERRUPTIONS_THAT_END_A_SESSION: readonly InterruptionCause[] = ['talos-paused', 'lease-ended', 'agent-crashed', 'talos-lost', 'reboot', 'forge-stopped'];

/** Under the worktrees root, one detached snapshot per setup record; Hephaestus owns it, so it is never a leftover worktree. */
export const PIPELINE_AGENT_SNAPSHOT_FOLDER = 'pipeline-agent';

/** Under the worktrees root, one detached snapshot per ticket document; Hephaestus owns it, so it is never a leftover worktree. */
export const DOCUMENT_AGENT_SNAPSHOT_FOLDER = 'document-agent';

/** Under the worktrees root, a folder per session job; an agent hook that reads code holds its detached snapshot in its own. */
export const SESSION_FOLDERS_FOLDER = 'sessions';

/**
 * The folders of the readers' detached snapshots: Hephaestus adds, resets and removes them while other jobs run, so no job's own-refs check
 * counts their HEADs.
 */
function readerSnapshotFoldersOf(worktreesRoot: string): string[] {
  return [PIPELINE_AGENT_SNAPSHOT_FOLDER, DOCUMENT_AGENT_SNAPSHOT_FOLDER, SESSION_FOLDERS_FOLDER].map((folder) => join(worktreesRoot, folder));
}

const SNAPSHOT_START_FILE = 'pipeline-agent-start.json';

const SNAPSHOT_TOUCHED_INCIDENT = 'setup-snapshot-touched';

/** Why an agent whose snapshot git could not make ended failed, as its job's end stores it. */
const SNAPSHOT_UNMADE_CAUSE = 'snapshot-unmade';

const STATES_OF_AN_UNSPAWNED_INSTANCE: readonly JobState[] = ['launching', 'running'];

export interface SnapshotContext {
  workspace:     Workspace;
  worktreesRoot: string;
  mainLine:      string;
}

export interface TurnEndContext {
  workspace:         Workspace;
  worktreesRoot:     string;
  /** A track ticket's work goes to its track's branch: a merge to main of a track deletes that branch. */
  branchNames:       BranchNames;
  /** A namespaced tracker watches it beside its own namespace and worktrees. */
  mainLine:          string;
  /** How a path compares with git's spelling, from the `DataFolders` port. */
  pathStyle:         GitPathStyle;
  /** The agent's configuration names, which the snapshot's change may not touch, and its attribution. */
  agentNaming:       AgentNaming;
  /** Absent for a tracker at its repository's root, which shares no landing journal with siblings. */
  sharedRepository?: SharedRepositoryLanding;
}

function isPipelineAgentJob(job: Readonly<Job>): boolean {
  return job.kind === PIPELINE_AGENT_KIND;
}

/** A running pipeline agent's current instance: the chat lines its session took against the turns it finished. */
export interface PipelineAgentReading {
  jobId:    string;
  instance: number;
  chats:    number;
  results:  number;
}

/** Outside the lock: each running or interrupted pipeline agent's chats and finished turns in its current instance. */
function readingsOf(children: BoardChildren, adapter: Pick<AgentAdapter, 'eventsOf' | 'sentLineOf'>, jobs: readonly Readonly<Job>[]): PipelineAgentReading[] {
  return jobs.filter((job) => isPipelineAgentJob(job) && (job.state === 'running' || job.state === 'interrupted')).map((job) => {
    const entries = children.eventsAfter(children.jobFolderOf(job.id), job.childInstance, 0);
    let chats = 0;
    let results = 0;
    for (const entry of entries === 'malformed' ? [] : entries) {
      if (entry.origin === 'agent') results += adapter.eventsOf(entry.line).filter((event) => event.kind === 'result').length;
      const clientEntry = entry.origin === 'client' ? clientEntryOf(entry.line) : null;
      if (clientEntry?.act === 'write-line' && adapter.sentLineOf(clientEntry.line)?.act === 'chat') chats += 1;
    }
    return {
      jobId: job.id, instance: job.childInstance, chats, results
    };
  });
}

/** It finished every turn it was given in its current instance, and no message waits for it. */
function isBetweenTurnsWithNothingWaiting(board: Board, readings: readonly PipelineAgentReading[], trackerDirectory: string, job: Readonly<Job>): boolean {
  const reading = readings.find((candidate) => candidate.jobId === job.id);
  if (reading?.instance !== job.childInstance || reading.chats === 0 || reading.results < reading.chats) return false;
  return JobControlDelivery.unsentMessageCountOf(board, trackerDirectory, job) === 0;
}

/**
 * Run in the hold after the lifecycle: a pipeline agent that finished every turn it was given and has no message waiting is stopped, so it
 * ends `closed` and spends nothing while it waits. The next message to it, User's or Hephaestus's, opens its session again.
 */
function closeInputWhenIdle(board: Board, readings: readonly PipelineAgentReading[], trackerDirectory: string, at: string): void {
  for (const job of board.jobs().filter(isPipelineAgentJob)) {
    if (job.state !== 'running' || job.stopRequest !== undefined) continue;
    if (isBetweenTurnsWithNothingWaiting(board, readings, trackerDirectory, job)) board.moveJob(job.id, 'stopping', at);
  }
}

/**
 * Run in the hold after the child events, before the lifecycle: a pipeline agent whose session ended between turns, by a restart, a stop of
 * the forge or a crash, ends `closed` instead of being resumed into a turn with no work. One cut short mid-turn, or by a usage limit, an
 * outage or an answer to deliver, keeps its resume.
 */
function closeAgentsInterruptedWhileIdle(board: Board, readings: readonly PipelineAgentReading[], trackerDirectory: string, at: string): void {
  for (const job of board.jobs().filter(isPipelineAgentJob)) {
    if (job.state !== 'interrupted' || job.stopRequest !== undefined || job.interruption === undefined) continue;
    if (!INTERRUPTIONS_THAT_END_A_SESSION.includes(job.interruption)) continue;
    if (isBetweenTurnsWithNothingWaiting(board, readings, trackerDirectory, job)) board.endJob(job.id, { outcome: 'closed' }, at);
  }
}

/** The open setup record whose agent the job is; `null` for an agent no record names, such as one beside a board document. */
function servedSetupOf(board: Board, jobId: string): Readonly<PipelineSetup> | null {
  const setup = board.pipelineSetup();
  return setup !== null && setup.agentJobId === jobId ? setup : null;
}

/** A record's agents share the record's snapshot; an agent no record names has one of its own. */
function snapshotDirectoryOf(worktreesRoot: string, board: Board, job: Readonly<Job>): string {
  return join(worktreesRoot, PIPELINE_AGENT_SNAPSHOT_FOLDER, servedSetupOf(board, job.id)?.setupId ?? job.id);
}

/** The agent a job launches on: a pipeline agent's record's, which the setup chose before any pipeline exists, else the forge's. */
function launchAgentOf(board: Board, job: Readonly<Job>): PipelineAgent | null {
  return (isPipelineAgentJob(job) ? servedSetupOf(board, job.id)?.agent : null) ?? board.agentOfForge();
}

/** `not-chosen`: a setup's pipeline agent before its billing step chose one, which launches under no billing. */
export type LaunchBilling =
  | { readonly verdict: 'chosen'; readonly billing: PipelineBilling | undefined }
  | { readonly verdict: 'not-chosen' };

/**
 * The billing a job launches under: a pipeline agent's record's, which the setup chose before any pipeline exists, else the stored
 * pipeline's. Fails closed: a first setup's record with no billing never falls back to the vendor's default.
 */
function launchBillingOf(board: Board, job: Readonly<Job>): LaunchBilling {
  const setup = isPipelineAgentJob(job) ? servedSetupOf(board, job.id) : null;
  if (setup !== null && setup.billing === null) return { verdict: 'not-chosen' };
  return { verdict: 'chosen', billing: setup?.billing ?? board.appliedPipeline()?.boardSettings.billing };
}

/** Where the main line has no commit, the snapshot needs one; a person writes this subject for a repository's first commit. */
const FIRST_COMMIT_SUBJECT = 'Initial commit';

/** Main's tip, else the empty first commit made on a main line that has none; `null` when git refuses it. */
function mainTipOrFirstCommitOf(repositoryRoot: string, mainLine: string, log: HephaestusLog): string | null {
  const mainTip = GitProcess.resolvedCommitOf(repositoryRoot, mainLine);
  if (mainTip !== null) return mainTip;
  const firstCommit = InitialCommit.emptyInitialCommitOn(repositoryRoot, mainLine, FIRST_COMMIT_SUBJECT);
  if (firstCommit.verdict === 'refused') {
    log({ kind: 'main-line-first-commit-refused', mainLine, problem: firstCommit.failure });
    return null;
  }
  log({ kind: 'main-line-first-commit-made', mainLine, commit: firstCommit.commit });
  return firstCommit.commit;
}

/**
 * In the hold: a record whose live agent has no snapshot commit yet takes main's tip, the commit its snapshot is made at, and on a main
 * line with no commit the empty first commit made for it. The read runs git only until the record holds one.
 */
function pinSnapshotCommit(change: BoardTransaction, mainLine: string, log: HephaestusLog): void {
  const setup = change.board.pipelineSetup();
  if (setup === null || setup.agentJobId === null || setup.snapshotCommit !== null || setup.applyRequest !== null) return;
  if (change.board.jobById(setup.agentJobId) === undefined) return;
  const mainTip = mainTipOrFirstCommitOf(projectLocationOf(change.workspace.rootDirectory).repositoryRoot, mainLine, log);
  if (mainTip !== null) change.board.attachSetupAgent(setup.setupId, setup.agentJobId, mainTip);
}

/** `unmade`: git made no snapshot to start the session in, with the failure of the step that made none where git reported one. */
export type PreparedSnapshot = { verdict: 'prepared'; snapshot: string } | { verdict: 'unmade'; problem: GitRunFailure | null };

/**
 * Before each launch of an instance: the snapshot exists at its record's snapshot commit, which a resume after main moved changed, and
 * HEAD and every ref are taken again, so a turn end compares only what this session could have moved.
 */
function prepareSnapshot(context: SnapshotContext, board: Board, job: Readonly<Job>): PreparedSnapshot {
  const snapshot = snapshotDirectoryOf(context.worktreesRoot, board, job);
  const snapshotCommit = servedSetupOf(board, job.id)?.snapshotCommit ?? null;
  let addFailure: GitRunFailure | null = null;
  if (existsSync(snapshot)) {
    const head = GitProcess.resolvedCommitOf(snapshot, 'HEAD', GitWorktrees.ceilingOf(snapshot));
    if (snapshotCommit !== null && head !== snapshotCommit) {
      GitProcess.run(snapshot, ['reset', '--hard', '--quiet', snapshotCommit], 'hooks-off', undefined, GitWorktrees.ceilingOf(snapshot));
    }
  } else {
    mkdirSync(join(context.worktreesRoot, PIPELINE_AGENT_SNAPSHOT_FOLDER), { recursive: true });
    const { repositoryRoot } = projectLocationOf(context.workspace.rootDirectory);
    const addArguments = ['worktree', 'add', '--quiet', '--detach', snapshot, snapshotCommit ?? context.mainLine];
    const added = GitProcess.run(repositoryRoot, addArguments);
    if (!GitProcess.succeeded(added)) addFailure = GitProcess.failureOf(added, addArguments);
  }
  if (!existsSync(snapshot)) return { verdict: 'unmade', problem: addFailure };
  const startCommit = GitProcess.resolvedCommitOf(snapshot, 'HEAD', GitWorktrees.ceilingOf(snapshot));
  if (startCommit === null) return { verdict: 'unmade', problem: null };
  const launchSnapshot = launchSnapshotOf(snapshot);
  const jobFolder = jobFolderIn(context.workspace.trackerDirectory, job.id);
  mkdirSync(jobFolder, { recursive: true });
  if (launchSnapshot !== null) createSnapshotStartWriter(join(jobFolder, SNAPSHOT_START_FILE)).write({ startCommit, launchSnapshot });
  return { verdict: 'prepared', snapshot };
}

/** In the pass's hold: an agent whose snapshot git could not make, its instance still unspawned, ends failed, which a client shows. */
function endAgentsWithUnmadeSnapshots(change: Pick<BoardTransaction, 'board' | 'at'>, unmade: readonly { jobId: string; childInstance: number }[]): void {
  for (const { jobId, childInstance } of unmade) {
    const job = change.board.jobById(jobId);
    if (job === undefined || !isPipelineAgentJob(job) || job.childInstance !== childInstance || !STATES_OF_AN_UNSPAWNED_INSTANCE.includes(job.state)) continue;
    change.board.endJob(jobId, { outcome: 'failed', cause: SNAPSHOT_UNMADE_CAUSE }, change.at);
  }
}

/**
 * What a pipeline agent's first message is filled from: the record it serves and the record's draft, which a fresh session in place of a
 * replaced one reads again.
 */
export interface PipelineAgentFacts {
  /** The line that runs the pipeline setup skill, as the agent adapter writes it; the first message starts with it. */
  firstLine:                 string;
  /** Null for an agent no record names. */
  setup:                     Readonly<PipelineSetup> | null;
  /** The setup's draft, the one draft of purpose `setup`, which the agent proposes edits of; null with no record. */
  setupDraft:                Readonly<PipelineDraftRecord> | null;
  /** The installed default constitution, which the constitution may start from; null when the file is missing. */
  installedConstitution:     string | null;
  /** The grammar the proposed lines must be written in: the one they run in on this machine. */
  lineGrammar:               ShellLineGrammar;
  /**
   * The board documents the pipeline's edit draft changes, each by its path with the draft's text: the agent beside a document's editor
   * reads them as labelled data. Absent where no edit draft changes one.
   */
  boardDocumentsInTheDraft?: readonly BoardDocumentInTheDraft[];
  /** The board document User started this agent beside, with its text as the draft or the main line holds it; absent for any other agent. */
  besideDocument?:           DocumentBesideTheAgent;
}

/** The one board document the pipeline agent works beside: its path and name, its text (`null`: none yet) and how its writes land. */
export interface DocumentBesideTheAgent {
  path:         string;
  documentName: string;
  markdown:     string | null;
  writes:       DocumentAgentWrites;
}

/** A board document as the edit draft holds it: its project path and its text there. */
export interface BoardDocumentInTheDraft {
  path:     string;
  markdown: string;
}

/** The one draft as it stands; a draft that cannot be read reads as none. */
function readableDraftOf(board: Board): PipelineDraftRecord | null {
  try {
    return board.pipelineDraft();
  } catch (refusal) {
    if (refusal instanceof BoardRefusal) return null;
    throw refusal;
  }
}

/** The documents an edit draft writes; a draft that cannot be read, a setup's, or one changing none gives none. */
function boardDocumentsInTheDraftOf(board: Board): BoardDocumentInTheDraft[] {
  const draft = readableDraftOf(board);
  if (draft === null || draft.purpose !== 'edit') return [];
  return draft.boardDocumentChanges.flatMap(({ document, change }) => {
    return change.kind === 'remove' ? [] : [{ path: boardDocumentPathOf(document), markdown: change.markdown }];
  });
}

/** The document beside which User started this job, its text the draft's change or else the main line's, read at each launch. */
function documentBesideTheAgentOf(board: Board, job: Readonly<Job>, rootDirectory: string): DocumentBesideTheAgent | null {
  const documentAgent = board.pipelineDocumentAgentOf(job.id);
  if (documentAgent === null) return null;
  const path = boardDocumentPathOf(documentAgent.document);
  const onMainLine = InstructionFiles.mainConstitutionOf(rootDirectory, mainLineOf(rootDirectory), path);
  const mainLineText = onMainLine.verdict === 'read' ? onMainLine.constitution.markdown : null;
  return {
    path,
    documentName: BoardDocumentChangesUtil.documentNameOf(documentAgent.document),
    markdown:     BoardDocumentChangesUtil.documentTextOf(readableDraftOf(board), documentAgent.document, mainLineText),
    writes:       documentAgent.writes,
  };
}

function installedConstitutionOf(rootDirectory: string): string | null {
  try {
    return readFileSync(join(rootDirectory, CONSTITUTION_DEFAULT_PATH), 'utf8');
  } catch {
    return null;
  }
}

function pipelineAgentFactsOf(
  board: Board,
  job: Readonly<Job>,
  launch: { lineGrammar: ShellLineGrammar; rootDirectory: string; agentAdapter: Pick<AgentAdapter, 'instructionBundleLineOf'> },
): PipelineAgentFacts | null {
  if (!isPipelineAgentJob(job)) return null;
  const setup = servedSetupOf(board, job.id);
  const draft = setup === null ? null : readableDraftOf(board);
  const boardDocumentsInTheDraft = boardDocumentsInTheDraftOf(board);
  const besideDocument = setup === null ? documentBesideTheAgentOf(board, job, launch.rootDirectory) : null;
  return {
    firstLine:             launch.agentAdapter.instructionBundleLineOf(PRODUCT_NAMES.PIPELINE_SETUP_SKILL, ''),
    setup,
    setupDraft:            draft?.purpose === 'setup' ? draft : null,
    installedConstitution: installedConstitutionOf(launch.rootDirectory),
    lineGrammar:           launch.lineGrammar,
    ...(boardDocumentsInTheDraft.length === 0 ? {} : { boardDocumentsInTheDraft }),
    ...(besideDocument === null ? {} : { besideDocument }),
  };
}

/** It reads the snapshot and writes only its Hatch folder; no network, no question. Its first line loads the pipeline setup skill, so skills stay on. */
function pipelineAgentProfileOf(sessionProfile: WorkerProfile, hatchDirectory: string): WorkerProfile {
  return {
    ...sessionProfile, writableRoots: [hatchDirectory], shellNetworkDomains: [], webNetworkDomains: 'none', askUser: false, skills: true, networkDomainGuard: null
  };
}

/**
 * The refs other jobs and Hephaestus's own landings move while the session runs, which the own-refs check lets pass; a
 * namespaced tracker also lets every ref outside its own pass, and a sibling's journaled landing.
 */
function turnEndRefMovesAllowedOf(context: TurnEndContext, board: Board, job: Readonly<Job>): RefMovesAllowed {
  const { ticketBranchOf } = context.branchNames;
  return CustomsRefMovesCheck.refMovesAllowedOf(board.logRecordsSoFar(), {
    ownJobId:                     job.id,
    ownBranch:                    '',
    otherJobBranches:             board.jobs().flatMap((other) => (other.id === job.id || other.ticketIds[0] === undefined ? [] : [ticketBranchOf(other.ticketIds[0])])),
    ticketBranchOf,
    ...TrackBranches.trackRefNamingOf(context.branchNames, board),
    constitutionCommitWorktreeOf: (jobId) => ConstitutionCommits.commitWorktreeOf(context.worktreesRoot, jobId),
    snapshotFolders:              readerSnapshotFoldersOf(context.worktreesRoot),
  }, CustomsRefMovesCheck.sharedRepositoryRefsOf(
    context.sharedRepository?.files ?? null, CustomsRefMovesCheck.watchedRefsOf(context.branchNames, context.mainLine, context.worktreesRoot),
  ));
}

/** With no snapshot start, the launch could not take one, so the check fails closed. */
function turnEndVerdictOf(context: TurnEndContext, board: Board, job: Readonly<Job>, start: SnapshotStart | null): CustomsVerdict {
  if (start === null) return {
    verdict: 'refused', check: 'V16', reason: 'git-failed', facts: ['no snapshot start']
  };
  return clearCustoms({
    role:            'pipeline-agent',
    worktreePath:    snapshotDirectoryOf(context.worktreesRoot, board, job),
    startCommit:     start.startCommit,
    report:          undefined,
    ticketBody:      '',
    jobId:           job.id,
    logRecords:      board.logRecordsSoFar(),
    launchSnapshot:  start.launchSnapshot,
    refMovesAllowed: turnEndRefMovesAllowedOf(context, board, job),
    pathStyle:       context.pathStyle,
    agentNaming:     context.agentNaming,
  });
}

/**
 * In the hold that reads each turn's `result`: Customs on the snapshot. A refusal marks the snapshot touched, so Apply refuses
 * `setup-snapshot-touched`, and opens one incident, never twice; an unreadable snapshot start fails closed the same way and retires the
 * agent, whose next launch takes the snapshot start again.
 */
function verifyTurnEnds(change: BoardTransaction, context: TurnEndContext, jobIds: readonly string[]): void {
  const { board, at } = change;
  for (const jobId of jobIds) {
    const job = board.jobById(jobId);
    if (job === undefined || !isPipelineAgentJob(job)) continue;
    const snapshotStart = new SnapshotStartIngestion(join(jobFolderIn(context.workspace.trackerDirectory, job.id), SNAPSHOT_START_FILE)).read();
    if (snapshotStart.verdict === 'unreadable') {
      const servedSetup = servedSetupOf(board, job.id);
      if (servedSetup !== null && !board.setupSnapshotIsTouched(servedSetup.setupId)) {
        board.recordSetupSnapshotTouched(servedSetup.setupId, { check: 'V16', reason: 'git-failed' }, at);
      }
      const file = jobFileInDataFolderOf(job.id, SNAPSHOT_START_FILE);
      UnreadableJobFileIncident.openAndRetire(board, { jobId: job.id, file, problem: snapshotStart.problem }, at);
      continue;
    }
    const verdict = turnEndVerdictOf(context, board, job, snapshotStart.verdict === 'readable' ? snapshotStart.snapshotStart : null);
    if (verdict.verdict === 'verified') continue;
    const setup = servedSetupOf(board, job.id);
    if (setup !== null && board.setupSnapshotIsTouched(setup.setupId)) continue;
    if (board.incidents().some((incident) => incident.kind === SNAPSHOT_TOUCHED_INCIDENT && incident.jobId === job.id)) continue;
    if (setup !== null) board.recordSetupSnapshotTouched(setup.setupId, { check: verdict.check, reason: verdict.reason }, at);
    board.openIncident({
      kind:      SNAPSHOT_TOUCHED_INCIDENT,
      ticketIds: [],
      jobId:     job.id,
      facts:     {
        ...(setup === null ? {} : { setupId: setup.setupId }), check: verdict.check, reason: verdict.reason, paths: verdict.facts.join(', ')
      },
      defaultMove: 'incident-note',
    }, at);
  }
}

/**
 * After the hold: each snapshot that neither the open record nor a live pipeline agent holds, the record applied or started over, is
 * removed once per Hephaestus; one the removal leaves is named through `log` as a leftover. `removalPrimitives` paces the tries, which a
 * spec sets short.
 */
function removeUnheldSnapshots(
  board: Board,
  context: Pick<SnapshotContext, 'workspace' | 'worktreesRoot'>,
  triedSnapshots: Set<string>,
  log: HephaestusLog,
  removalPrimitives: WorktreeRemovalPrimitives = REAL_WORKTREE_REMOVAL_PRIMITIVES,
): void {
  const snapshotsFolder = join(context.worktreesRoot, PIPELINE_AGENT_SNAPSHOT_FOLDER);
  if (!existsSync(snapshotsFolder) || board.jobs().some(isPipelineAgentJob)) return;
  const openSetupId = board.pipelineSetup()?.setupId;
  const { repositoryRoot } = projectLocationOf(context.workspace.rootDirectory);
  for (const name of readdirSync(snapshotsFolder)) {
    const snapshot = join(snapshotsFolder, name);
    if (name === openSetupId || triedSnapshots.has(snapshot)) continue;
    triedSnapshots.add(snapshot);
    const removal = GitWorktrees.removeWithRetry({ repositoryDirectory: repositoryRoot, worktreePath: snapshot, force: 'force' }, removalPrimitives);
    if (removal.verdict === 'left') log({ kind: 'pipeline-agent-snapshot-left-over', snapshotPath: snapshot, problem: removal.problem });
  }
}

/** A board document on the main line, which the pipeline agent's relayed write of one records as the base of its change. */
function mainBoardDocumentOf(rootDirectory: string, documentPath: string): MainConstitutionReading {
  return InstructionFiles.mainConstitutionOf(rootDirectory, mainLineOf(rootDirectory), documentPath);
}

export const PipelineAgentSessions = Object.freeze({
  isPipelineAgentJob,
  mainBoardDocumentOf,
  readingsOf,
  closeInputWhenIdle,
  closeAgentsInterruptedWhileIdle,
  servedSetupOf,
  launchBillingOf,
  launchAgentOf,
  pinSnapshotCommit,
  prepareSnapshot,
  endAgentsWithUnmadeSnapshots,
  pipelineAgentProfileOf,
  pipelineAgentFactsOf,
  readerSnapshotFoldersOf,
  turnEndRefMovesAllowedOf,
  verifyTurnEnds,
  removeUnheldSnapshots,
});
