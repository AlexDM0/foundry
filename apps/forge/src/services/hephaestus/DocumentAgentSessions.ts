/**
 * Hephaestus's side of the session of a ticket's file with its agent: the spec's, the plan's, the Ticket step's on the ticket's own file and
 * the editing agent of a hook's file. Each file has one detached snapshot of the main line, so two files' agents never move or dirty each
 * other's; Customs runs at each turn end, before the turn's Hatch requests apply.
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join }                               from 'node:path';
import type { HephaestusLog }                 from '../../adapters/@types/HephaestusLogRecord.ts';

import { DeliveryBaseIngestion }                                                          from '../../adapters/delivery-base/DeliveryBaseIngestion.ts';
import { createDeliveryBaseWriter }                                                       from '../../adapters/delivery-base/DeliveryBaseWriter.ts';
import { SeenHeadIngestion }                                                              from '../../adapters/seen-head/SeenHeadIngestion.ts';
import { createSeenHeadWriter }                                                           from '../../adapters/seen-head/SeenHeadWriter.ts';
import { SnapshotStartIngestion, type SnapshotStart }                                     from '../../adapters/snapshot-start/SnapshotStartIngestion.ts';
import { createSnapshotStartWriter }                                                      from '../../adapters/snapshot-start/SnapshotStartWriter.ts';
import type { ArtifactSessionOfFile, DocumentMessage }                                    from '../../domain/tracker-model/@types/ArtifactSession.ts';
import type { DocumentVersion, TicketDocumentKind }                                       from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { Job }                                                                       from '../../domain/tracker-model/@types/Job.ts';
import type { HowThePlanIsMade }                                                          from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                                                                     from '../../domain/tracker-model/Board.ts';
import { FRESH_START_CAUSES }                                                             from '../../domain/tracker-model/TicketDocuments.ts';
import { DEFAULT_HOW_THE_PLAN_IS_MADE, DEFAULT_TURNS_UNTIL_FIRST_DELIVERY }               from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP }                                         from '../../domain/tracker-model/constants/Statuses.ts';
import { DeliversMatchingUtil }                                                           from '../../domain/tracker-model/utils/DeliversMatchingUtil.ts';
import { DocumentAgentJobUtil }                                                           from '../../domain/tracker-model/utils/DocumentAgentJobUtil.ts';
import { EditedDocumentUtil }                                                             from '../../domain/tracker-model/utils/EditedDocumentUtil.ts';
import { ExpectedArtifactsUtil }                                                          from '../../domain/tracker-model/utils/ExpectedArtifactsUtil.ts';
import { HookPointStateUtil }                                                             from '../../domain/tracker-model/utils/HookPointStateUtil.ts';
import type { AgentAdapter }                                                              from '../../lib/agent-launch/AgentAdapter.ts';
import type { WorkerProfile }                                                             from '../../lib/agent-launch/WorkerProfile.ts';
import { GitProcess }                                                                     from '../../lib/git/GitProcess.ts';
import { GitWorktrees, REAL_WORKTREE_REMOVAL_PRIMITIVES, type WorktreeRemovalPrimitives } from '../../lib/git/GitWorktrees.ts';
import type { ControlContext }                                                            from '../../shared/@types/ControlContext.ts';
import type { CustomsVerdict }                                                            from '../lifecycle/@types/CustomsVerdict.ts';
import { clearCustoms }                                                                   from '../lifecycle/Customs.ts';
import { launchSnapshotOf }                                                               from '../lifecycle/CustomsLaunchSnapshot.ts';
import type { BoardTransaction }                                                          from '../tracker/BoardTransaction.ts';
import { projectLocationOf }                                                              from '../tracker/ProjectLocation.ts';
import type { BoardChildren }                                                             from './BoardChildren.ts';
import { DocumentAgentWording }                                                           from './DocumentAgentWording.ts';
import { HatchInbox, type HatchReplyToWrite, type PendingHatchRequest }                   from './HatchInbox.ts';
import { jobFileInDataFolderOf, jobFolderIn }                                             from './HephaestusFiles.ts';
import { JobArtifactFolder }                                                              from './JobArtifactFolder.ts';
import {
  DOCUMENT_AGENT_SNAPSHOT_FOLDER,
  PipelineAgentSessions,
  type SnapshotContext,
  type TurnEndContext
} from './PipelineAgentSessions.ts';
import { SessionBounds }             from './SessionBounds.ts';
import { SessionLabelledData }       from './SessionLabelledData.ts';
import { UnreadableJobFileIncident } from './UnreadableJobFileIncident.ts';

const SNAPSHOT_START_FILE = 'document-agent-start.json';

/** The newest delivery number of the document when the job launched: every message delivered after it went to this job. */
const LAUNCH_FILE = 'document-agent-launch.json';

/** The content hash of the head the agent saw last, so a message carries the head again only once it changed. */
const SEEN_HEAD_FILE = 'document-agent-seen-head.json';

/** One file `<deliveryNumber>.<instance>` per message line the instance took. */
const DELIVERY_MARKERS_FOLDER = 'document-messages';

const SNAPSHOT_TOUCHED_INCIDENT = 'document-snapshot-touched';

const FAILED_CAUSE = 'document-snapshot-touched';

const UNREADABLE_LAUNCH_FILE_CAUSE = 'system-file-unreadable';

const SHORT_OF_FILES_CAUSE = 'expected-artifact-missing';

/** One line of the conversation a compacted agent's successor is given: who said it, and what. */
export interface ConversationLine {
  from: 'person' | 'board' | 'agent';
  text: string;
}

/** What the agent's session printed in its current instance, read from its event log. */
export interface DocumentAgentReading {
  jobId:    string;
  instance: number;
  results:  number;
  /** Top-level turns of its current instance, which the bound before the first delivery counts, so User's next message starts it anew. */
  turns:    number;
}

/** The spec or the plan an agent writes, or, for the agent of any other file's session, that file. */
export type DocumentAgentSubject = { document: TicketDocumentKind } | { document: null; fileName: string };

/** What a document agent's first message is filled from. */
export type DocumentAgentFacts = DocumentAgentSubject & DocumentAgentSessionFacts;

interface DocumentAgentSessionFacts {
  ticket:            { id: string; title: string; body: string };
  /** `write` a first version, `read` the head and wait for the messages after it. */
  request:           'write' | 'read';
  /** For a file whose text the board does not hold, `text` is `null`. */
  head:              { versionNumber: number; text: string | null } | null;
  /**
   * For a plan whose step's Context names the spec: the spec version it is written for, the one approved at the spec's head; `null` for a
   * spec, a plan that does not read it, or while none is.
   */
  approvedSpec:      { versionNumber: number; text: string } | null;
  /** The conversation so far, in order, when User compacted the agent before this one; `null` after a Clear or any other start. */
  conversation:      readonly ConversationLine[] | null;
  /** How the plan is made, as the pipeline the ticket runs on says; absent for any other file, whose step has no such choice. */
  howThePlanIsMade?: HowThePlanIsMade;
}

function isDocumentAgentJob(job: Readonly<Job>): boolean {
  return DocumentAgentJobUtil.isDocumentAgent(job);
}

function ticketIdOf(job: Readonly<Job>): string {
  return job.ticketIds[0] ?? '';
}

/** The file the job's session is on: the one its job names, else its document's, for an agent launched before its job named its file. */
function fileNameOfJob(board: Board, job: Readonly<Job>): string | null {
  if (job.fileName !== undefined) return job.fileName;
  const document = DocumentAgentJobUtil.documentOf(job);
  return document === null ? null : board.artifactSessions().documentFileNameOf(ticketIdOf(job), document);
}

/** `<ticketId>-<document>`, or `<ticketId>-<file>` for any other file: each file's agent reads a snapshot of its own. */
function snapshotDirectoryOf(worktreesRoot: string, job: Readonly<Job>): string {
  const ownPart = DocumentAgentJobUtil.documentOf(job) ?? job.fileName ?? job.id;
  return join(worktreesRoot, DOCUMENT_AGENT_SNAPSHOT_FOLDER, `${job.ticketIds[0] ?? job.id}-${ownPart}`);
}

/** Whether the snapshot holds a change or a file of its own; one git cannot read counts, so it is reset. */
function snapshotIsDirty(snapshot: string): boolean {
  const status = GitProcess.run(snapshot, ['status', '--porcelain=v1', '--untracked-files=all'], 'hooks-off', undefined, GitWorktrees.ceilingOf(snapshot));
  return status === null || !GitProcess.succeeded(status) || status.standardOutput.trim() !== '';
}

/** The session the job's agent takes its messages from; `null` while its file has none. */
function sessionOf(board: Board, job: Readonly<Job>): Readonly<ArtifactSessionOfFile> | null {
  const fileName = fileNameOfJob(board, job);
  return fileName === null ? null : board.artifactSessions().agentSessionOf(ticketIdOf(job), fileName);
}

/** The newest version of the job's file; `null` while it has none. */
function headOf(board: Board, job: Readonly<Job>): Readonly<DocumentVersion> | null {
  const fileName = fileNameOfJob(board, job);
  return fileName === null ? null : board.artifactSessions().versionsOf(ticketIdOf(job), fileName).at(-1) ?? null;
}

function newestDeliveryNumberOf(session: Readonly<ArtifactSessionOfFile> | null): number {
  return Math.max(0, ...(session?.messages ?? []).map((message) => message.deliveryNumber ?? 0));
}

/**
 * Before each launch of an instance: the document's snapshot exists and stands clean at main's tip, and HEAD and every ref are taken again,
 * so a turn end compares only what this session could have moved; one an earlier session left dirty is reset and cleaned first. A fresh job
 * also notes the document's newest delivery, after which every delivery is its own, and the head its first message shows.
 */
function prepareSnapshot(context: SnapshotContext, board: Board, job: Readonly<Job>): string {
  const snapshot = snapshotDirectoryOf(context.worktreesRoot, job);
  const { repositoryRoot } = projectLocationOf(context.workspace.rootDirectory);
  const mainTip = GitProcess.resolvedCommitOf(repositoryRoot, context.mainLine);
  if (existsSync(snapshot)) {
    const head = GitProcess.resolvedCommitOf(snapshot, 'HEAD', GitWorktrees.ceilingOf(snapshot));
    if (mainTip !== null && (head !== mainTip || snapshotIsDirty(snapshot))) {
      GitProcess.run(snapshot, ['reset', '--hard', '--quiet', mainTip], 'hooks-off', undefined, GitWorktrees.ceilingOf(snapshot));
      GitProcess.run(snapshot, ['clean', '-f', '-d', '-x', '--quiet'], 'hooks-off', undefined, GitWorktrees.ceilingOf(snapshot));
    }
  } else {
    mkdirSync(join(context.worktreesRoot, DOCUMENT_AGENT_SNAPSHOT_FOLDER), { recursive: true });
    GitProcess.run(repositoryRoot, ['worktree', 'add', '--quiet', '--detach', snapshot, mainTip ?? context.mainLine]);
  }
  const startCommit    = GitProcess.resolvedCommitOf(snapshot, 'HEAD', GitWorktrees.ceilingOf(snapshot));
  const launchSnapshot = launchSnapshotOf(snapshot);
  const jobFolder      = jobFolderIn(context.workspace.trackerDirectory, job.id);
  mkdirSync(jobFolder, { recursive: true });
  if (startCommit !== null && launchSnapshot !== null) createSnapshotStartWriter(join(jobFolder, SNAPSHOT_START_FILE)).write({ startCommit, launchSnapshot });
  noteLaunch(context.workspace.trackerDirectory, board, job);
  return snapshot;
}

/** At a fresh job's first launch: the document's newest delivery, after which every delivery is this job's, and the head it is shown. */
function noteLaunch(trackerDirectory: string, board: Board, job: Readonly<Job>): void {
  const jobFolder = jobFolderIn(trackerDirectory, job.id);
  if (existsSync(join(jobFolder, LAUNCH_FILE))) return;
  mkdirSync(jobFolder, { recursive: true });
  createDeliveryBaseWriter(join(jobFolder, LAUNCH_FILE)).write(newestDeliveryNumberOf(sessionOf(board, job)));
  writeSeenHead(jobFolder, headOf(board, job));
}

function writeSeenHead(jobFolder: string, head: Readonly<DocumentVersion> | null): void {
  createSeenHeadWriter(join(jobFolder, SEEN_HEAD_FILE)).write(head?.contentHash ?? null);
}

/** It reads the snapshot and writes only its Hatch folder: no network, no question, no skill. */
function documentAgentProfileOf(sessionProfile: WorkerProfile, hatchDirectory: string): WorkerProfile {
  return {
    ...sessionProfile, writableRoots: [hatchDirectory], shellNetworkDomains: [], webNetworkDomains: 'none', askUser: false, skills: false, networkDomainGuard: null
  };
}

/** `null` for every other job, and for an agent whose file it cannot name. */
function documentAgentFactsOf(board: Board, trackerDirectory: string, job: Readonly<Job>): DocumentAgentFacts | null {
  const fileName = fileNameOfJob(board, job);
  if (!isDocumentAgentJob(job) || fileName === null) return null;
  const ticketId = ticketIdOf(job);
  const document = DocumentAgentJobUtil.documentOf(job);
  const ticket   = board.tickets().find((candidate) => candidate.frontmatter.id === ticketId);
  const session  = board.artifactSessions().agentSessionOf(ticketId, fileName);
  const head     = headOf(board, job);
  const specFile = document === 'plan' ? board.ticketDocuments().documentOf(ticketId, 'spec')?.fileName ?? null : null;
  const planReadsTheSpec = specFile !== null && board.namesReadByRowOf(ticketId, 'plan').some((name) => DeliversMatchingUtil.patternMatches(name, specFile));
  const approvedSpecText = specFile === null || !planReadsTheSpec ? null : board.artifactSessions().versionTextOf(ticketId, specFile, job.attempt);
  return {
    ...(document === null ? { document, fileName } : { document }),
    ticket:       { id: ticketId, title: ticket?.frontmatter.title ?? '', body: ticket?.request ?? '' },
    request:      head === null ? 'write' : 'read',
    head:         head === null ? null : { versionNumber: head.number, text: board.artifactSessions().versionTextOf(ticketId, fileName, head.number) },
    approvedSpec: approvedSpecText === null ? null : { versionNumber: job.attempt, text: approvedSpecText },
    conversation: session === null ? null : conversationAfterCompactOf(board, trackerDirectory, job, session),
    ...(document === 'plan' ? { howThePlanIsMade: board.ticketPipelineViewOfJob(job)?.ticketPhase.plan.howThePlanIsMade ?? DEFAULT_HOW_THE_PLAN_IS_MADE } : {}),
  };
}

interface EarlierAgent {
  jobId:    string;
  hasEnded: boolean;
  endCause: string | null;
}

/** The earlier agents of the same role and file on the ticket, in launch order, each with whether it ended and the cause its end named. */
function earlierAgentsOf(board: Board, job: Readonly<Job>): EarlierAgent[] {
  const agents: EarlierAgent[] = [];
  for (const record of board.logRecordsSoFar()) {
    if (record.kind === 'job-launched' && record.jobId !== job.id && record.fields.kind === job.kind && record.fields.role === job.role
      && record.fields.ticketIds[0] === job.ticketIds[0] && record.fields.fileName === job.fileName) agents.push({ jobId: record.jobId, hasEnded: false, endCause: null });
    if (record.kind !== 'job-ended') continue;
    const ended = agents.find((agent) => agent.jobId === record.jobId);
    if (ended !== undefined) Object.assign(ended, { hasEnded: true, endCause: record.fields.cause ?? null });
  }
  return agents;
}

/**
 * The conversation the agent after User's Compact is given: what the agents since User's newest Clear took, its messages from the first of
 * them on. `null` when the agent before this one was not compacted.
 */
function conversationAfterCompactOf(board: Board, trackerDirectory: string, job: Readonly<Job>, session: Readonly<ArtifactSessionOfFile>): ConversationLine[] | null {
  const earlierAgents = earlierAgentsOf(board, job);
  const newestEnded = earlierAgents.findLast((agent) => agent.hasEnded);
  if (newestEnded?.endCause !== FRESH_START_CAUSES.compact) return null;
  const newestClearIndex = earlierAgents.findLastIndex((agent) => agent.endCause === FRESH_START_CAUSES.clear);
  if (newestClearIndex === -1) return conversationOf(session, { deliveryBase: 0, jobIds: null });
  const agentsSinceClear = earlierAgents.slice(newestClearIndex + 1);
  const firstAgentSinceClear = agentsSinceClear[0];
  // A launch file that cannot be read gives no message rather than one from before User's Clear.
  const deliveryBase = firstAgentSinceClear === undefined ? null : deliveryBaseOf(jobFolderIn(trackerDirectory, firstAgentSinceClear.jobId));
  return conversationOf(session, { deliveryBase: deliveryBase ?? Number.POSITIVE_INFINITY, jobIds: new Set(agentsSinceClear.map((agent) => agent.jobId)) });
}

/**
 * User's and the board's messages the agents took after `deliveryBase`, and the summary of each proposal of `jobIds`' agents, every agent's
 * when `null`, in the order they came; a hook's offer is none.
 */
function conversationOf(session: Readonly<ArtifactSessionOfFile>, since: { deliveryBase: number; jobIds: ReadonlySet<string> | null }): ConversationLine[] {
  const said = session.messages
    .filter((message) => (message.state === 'sent' || message.state === 'applied') && message.deliveryNumber !== undefined && message.deliveryNumber > since.deliveryBase)
    .map((message) => ({ at: message.queuedAt, line: { from: message.from, text: message.text } }));
  const proposed = session.proposals
    .filter((proposal) => proposal.offer === undefined && (since.jobIds === null || since.jobIds.has(proposal.jobId)))
    .map((proposal) => ({ at: proposal.at, line: { from: 'agent' as const, text: proposal.summary } }));
  return [...said, ...proposed].sort((a, b) => a.at.localeCompare(b.at)).map((entry) => entry.line);
}

function readingOf(children: BoardChildren, adapter: Pick<AgentAdapter, 'eventsOf'>, job: Readonly<Job>): DocumentAgentReading {
  const entries = children.eventsAfter(children.jobFolderOf(job.id), job.childInstance, 0);
  let results = 0;
  const topLevelTurnIds = new Set<string>();
  for (const entry of entries === 'malformed' ? [] : entries.filter((logged) => logged.origin === 'agent')) {
    for (const event of adapter.eventsOf(entry.line)) {
      if (event.kind === 'result') results += 1;
      if (event.kind === 'assistant-turn' && event.parentToolUseId === null) topLevelTurnIds.add(event.messageId);
    }
  }
  return {
    jobId: job.id, instance: job.childInstance, results, turns: topLevelTurnIds.size
  };
}

/**
 * The document's agent has delivered it once: it called a version ready, a version stands approved, or a ready entered the document's hook
 * point, since a hook's return takes the ready away again. The agent of any other file counts as delivered once its file has a version.
 */
function documentWasDelivered(board: Board, job: Readonly<Job>): boolean {
  const kind = DocumentAgentJobUtil.documentOf(job);
  if (kind === null) return headOf(board, job) !== null;
  const document = board.ticketDocuments().documentOf(ticketIdOf(job), kind);
  if (document !== null && (document.session.readyAtNumber !== undefined || document.approvals.length > 0)) return true;
  const hookPoint = HookPointStateUtil.hookPointOfDocument(kind);
  return board.logRecordsSoFar().some((record) => (
    record.kind === 'hook-point-entered' && record.ticketId === job.ticketIds[0] && record.fields.hookPoint === hookPoint && record.fields.entry === 'document-ready'
  ));
}

/**
 * The top-level turns an instance of the agent may take before its file's first delivery, its step's own as its job's first launch
 * recorded it; after the delivery no bound holds. The editing agent of a hook's file is no step's: its file is delivered already.
 */
function turnsUntilFirstDeliveryOf(jobFolder: string): number {
  return SessionBounds.recordedBoundTurnsOf(jobFolder) ?? DEFAULT_TURNS_UNTIL_FIRST_DELIVERY;
}

/** Outside the lock: each running agent's turns so far in its current instance. */
function readingsOf(children: BoardChildren, adapter: Pick<AgentAdapter, 'eventsOf'>, jobs: readonly Readonly<Job>[]): DocumentAgentReading[] {
  return jobs.filter((job) => isDocumentAgentJob(job) && job.state === 'running').map((job) => readingOf(children, adapter, job));
}

/** `null` before the launch was noted, and while its file cannot be read, for which `deliverWhenIdle` opens the incident in the hold. */
function deliveryBaseOf(jobFolder: string): number | null {
  const reading = new DeliveryBaseIngestion(join(jobFolder, LAUNCH_FILE)).read();
  return reading.verdict === 'readable' ? reading.deliveryBase : null;
}

/** Each delivery number the job's instances took, with the instance that took it. */
function takenDeliveriesOf(jobFolder: string): { deliveryNumber: number; instance: number }[] {
  let names: string[];
  try {
    names = readdirSync(join(jobFolder, DELIVERY_MARKERS_FOLDER));
  } catch {
    return [];
  }
  return names.flatMap((name) => {
    const match = /^([1-9][0-9]*)\.([1-9][0-9]*)$/.exec(name);
    return match?.[1] === undefined || match[2] === undefined ? [] : [{ deliveryNumber: Number(match[1]), instance: Number(match[2]) }];
  });
}

/** The messages delivered to this job, in delivery order. */
function deliveredMessagesOf(session: Readonly<ArtifactSessionOfFile> | null, deliveryBase: number): Readonly<DocumentMessage>[] {
  return (session?.messages ?? [])
    .filter((message) => message.deliveryNumber !== undefined && message.deliveryNumber > deliveryBase)
    .sort((a, b) => (a.deliveryNumber ?? 0) - (b.deliveryNumber ?? 0));
}

/** Delivered on the board, its line not yet taken by a session. */
function pendingMessagesOf(trackerDirectory: string, board: Board, job: Readonly<Job>): Readonly<DocumentMessage>[] {
  const jobFolder    = jobFolderIn(trackerDirectory, job.id);
  const deliveryBase = deliveryBaseOf(jobFolder);
  if (deliveryBase === null) return [];
  const taken = new Set(takenDeliveriesOf(jobFolder).map((delivery) => delivery.deliveryNumber));
  return deliveredMessagesOf(sessionOf(board, job), deliveryBase).filter((message) => !taken.has(message.deliveryNumber ?? 0));
}

/** The lines the instance took: its first message or resume line, and each message line. */
function linesTakenOf(jobFolder: string, instance: number): number {
  const opener = existsSync(join(jobFolder, `first-message-${instance}.sent`)) || existsSync(join(jobFolder, `resume-message-${instance}.sent`)) ? 1 : 0;
  return opener + takenDeliveriesOf(jobFolder).filter((delivery) => delivery.instance === instance).length;
}

/**
 * An instance that opens with a message, the next queued one, in place of the resume line: one resumed from waiting, or one that has a
 * delivered message waiting for its line. Once that message is sent it is still the instance's opener, so no resume line follows it on a
 * later pass, mid-turn.
 */
function opensWithAMessage(trackerDirectory: string, board: Board, job: Readonly<Job>): boolean {
  if (!isDocumentAgentJob(job)) return false;
  const jobFolder = jobFolderIn(trackerDirectory, job.id);
  const instance  = job.childInstance;
  const opened    = existsSync(join(jobFolder, `first-message-${instance}.sent`)) || existsSync(join(jobFolder, `resume-message-${instance}.sent`));
  if (!opened && takenDeliveriesOf(jobFolder).some((delivery) => delivery.instance === instance)) return true;
  return linesTakenOf(jobFolder, instance) === 0 && pendingMessagesOf(trackerDirectory, board, job).length > 0;
}

/** Idle: every line its instance took has its `result`, and no delivered message waits for its line. */
function isIdle(trackerDirectory: string, board: Board, job: Readonly<Job>, reading: DocumentAgentReading | undefined): boolean {
  if (job.state !== 'running' || reading?.instance !== job.childInstance) return false;
  const linesTaken = linesTakenOf(jobFolderIn(trackerDirectory, job.id), job.childInstance);
  return linesTaken > 0 && reading.results >= linesTaken && pendingMessagesOf(trackerDirectory, board, job).length === 0;
}

/**
 * Its file needs it no more: the ticket was picked up or left the route, or the document is approved with no edit open. The agent of any
 * other file is done once its file is past its step; a ticket whose record cannot be used keeps it waiting.
 */
function documentIsDone(board: Board, job: Readonly<Job>): boolean {
  const ticketId = ticketIdOf(job);
  const status   = board.tickets().find((ticket) => ticket.frontmatter.id === ticketId)?.frontmatter.status;
  const kind     = DocumentAgentJobUtil.documentOf(job);
  if (kind === null) return status === undefined || fileAgentIsDone(board, job);
  if (status === undefined || !TICKET_STATUSES_NO_AGENT_HAS_PICKED_UP.includes(status)) return true;
  const document = board.ticketDocuments().documentOf(ticketId, kind);
  if (document === null) return false;
  const standing = board.ticketDocuments().standingOf(ticketId, kind);
  return standing === 'approved' && !document.session.proposals.some((proposal) => proposal.state === 'proposed');
}

function fileAgentIsDone(board: Board, job: Readonly<Job>): boolean {
  const ticketId = ticketIdOf(job);
  const fileName = fileNameOfJob(board, job);
  if (board.ticketIdsWithAnUnusableRecord().includes(ticketId)) return false;
  return fileName === null || !board.artifactSessions().fileIsAtItsStep(ticketId, fileName);
}

/** The k-th message delivered to the job opens its turn k + 1: its first message is turn 1. */
function nextAgentTurnOf(trackerDirectory: string, board: Board, job: Readonly<Job>): number {
  const deliveryBase = deliveryBaseOf(jobFolderIn(trackerDirectory, job.id)) ?? 0;
  return deliveredMessagesOf(sessionOf(board, job), deliveryBase).length + 2;
}

function deliverNextMessage(trackerDirectory: string, board: Board, job: Readonly<Job>): boolean {
  const ticketId = ticketIdOf(job);
  const fileName = fileNameOfJob(board, job);
  const next     = fileName === null ? null : board.artifactSessions().nextQueuedMessageOf(ticketId, fileName);
  if (fileName === null || next === null) return false;
  const deliveryNumber = newestDeliveryNumberOf(sessionOf(board, job)) + 1;
  board.artifactSessions().markMessageSent(ticketId, fileName, next.messageId, deliveryNumber, nextAgentTurnOf(trackerDirectory, board, job));
  return true;
}

/**
 * In the hold: a launch file that cannot be read opens its incident and retires the job, which ends `replaced` once its session ended, so
 * the next message launches a fresh agent; a job with such an incident open takes no message until a move.
 */
function unreadableFileHoldsDeliveryOf(board: Board, jobFolder: string, job: Readonly<Job>, at: string): boolean {
  const launch = new DeliveryBaseIngestion(join(jobFolder, LAUNCH_FILE)).read();
  if (launch.verdict === 'unreadable') {
    UnreadableJobFileIncident.openAndRetire(board, { jobId: job.id, file: jobFileInDataFolderOf(job.id, LAUNCH_FILE), problem: launch.problem }, at);
  }
  return launch.verdict === 'unreadable' || UnreadableJobFileIncident.standsOpenFor(board, job.id);
}

/**
 * Run in the hold after the lifecycle. An idle agent takes the oldest queued message; an idle agent with none, or of a held ticket, which
 * starts no turn, has its input closed, and an instance resumed from waiting opens with the next message. A waiting agent whose document is
 * done ends `closed`. A running agent with an unreadable file of its own takes nothing, and one whose launch file cannot be read is retired.
 */
function deliverWhenIdle(board: Board, readings: readonly DocumentAgentReading[], trackerDirectory: string, resumedFromWaitingJobIds: readonly string[], at: string): void {
  for (const job of board.jobs().filter(isDocumentAgentJob)) {
    if (job.state === 'awaiting-answer' && documentIsDone(board, job)) {
      board.endJob(job.id, { outcome: 'closed' }, at);
      continue;
    }
    const jobFolder = jobFolderIn(trackerDirectory, job.id);
    if (job.state !== 'running' || unreadableFileHoldsDeliveryOf(board, jobFolder, job, at)) continue;
    if (job.state === 'running' && resumedFromWaitingJobIds.includes(job.id) && linesTakenOf(jobFolder, job.childInstance) === 0) {
      deliverNextMessage(trackerDirectory, board, job);
      continue;
    }
    const reading = readings.find((candidate) => candidate.jobId === job.id);
    if ((reading?.turns ?? 0) > turnsUntilFirstDeliveryOf(jobFolder) && !documentWasDelivered(board, job)) {
      board.moveJob(job.id, 'stopping', at);
      continue;
    }
    if (!isIdle(trackerDirectory, board, job, reading)) continue;
    const ticketIsHeld = board.ticketIdsWithAnUnusableRecord().includes(ticketIdOf(job));
    if (ticketIsHeld || !deliverNextMessage(trackerDirectory, board, job)) board.moveJob(job.id, 'stopping', at);
  }
}

/**
 * Run in the hold where a stopping agent's session ended: one User compacted or cleared ends `replaced`, so the next turn starts a fresh
 * agent; else it waits for its next message, or ends `closed` once its document is done. One whose launch file cannot be read could take
 * no message again: it ends `replaced`, and the next message launches a fresh agent.
 */
function settleEndedSession(board: Board, trackerDirectory: string, job: Readonly<Job>, at: string): void {
  const launchFilePath = join(jobFolderIn(trackerDirectory, job.id), LAUNCH_FILE);
  const freshStart = sessionOf(board, job)?.freshStart;
  const fileName   = fileNameOfJob(board, job);
  if (freshStart !== undefined && fileName !== null) {
    board.artifactSessions().markFreshStart(ticketIdOf(job), fileName, null);
    board.endJob(job.id, { outcome: 'replaced', cause: FRESH_START_CAUSES[freshStart] }, at);
  } else if (documentIsDone(board, job)) board.endJob(job.id, { outcome: 'closed' }, at);
  else if (new DeliveryBaseIngestion(launchFilePath).read().verdict === 'unreadable') board.endJob(job.id, { outcome: 'replaced', cause: UNREADABLE_LAUNCH_FILE_CAUSE }, at);
  else board.moveJob(job.id, 'awaiting-answer', at);
}

/**
 * Run in the hold after the turn ends were verified: each stopping agent whose session ended settles, so a request of its last turn, which
 * can keep the document open, applied before the agent was judged done. One Customs failed has already ended.
 */
function settleEndedSessions(board: Board, trackerDirectory: string, jobIds: readonly string[], at: string): void {
  for (const jobId of jobIds) {
    const job = board.jobById(jobId);
    if (job?.state === 'stopping' && isDocumentAgentJob(job)) settleEndedSession(board, trackerDirectory, job, at);
  }
}

/** The head's content hash the agent saw last; one that cannot be read is logged and taken as none, so the line carries the head again. */
function seenHeadHashOf(jobFolder: string, log: HephaestusLog): string | null {
  const seenHeadFilePath = join(jobFolder, SEEN_HEAD_FILE);
  const seenHead = new SeenHeadIngestion(seenHeadFilePath).read();
  if (seenHead.verdict === 'unreadable') log({ kind: 'seen-head-unreadable', seenHeadFilePath, problem: seenHead.problem });
  return seenHead.verdict === 'readable' ? seenHead.contentHash : null;
}

/**
 * After the hold: each delivered message's line, in order, to the live instance; a marker per line keeps a restart from sending it twice.
 * Each line rewrites the seen head, which heals one that could not be read. A message that opens a resumed instance carries the labelled data
 * its launch found changed, since no resume line goes out before it.
 */
async function sendDeliveries(
  children: BoardChildren, trackerDirectory: string, board: Board, adapter: Pick<AgentAdapter, 'chatLineOf'>, log: HephaestusLog,
): Promise<void> {
  for (const job of board.jobs().filter((candidate) => isDocumentAgentJob(candidate) && candidate.state === 'running')) {
    const jobFolder = children.jobFolderOf(job.id);
    if (children.livenessOf(jobFolder, job.childInstance).verdict !== 'live') continue;
    const fileName = fileNameOfJob(board, job) ?? '';
    const named    = DocumentAgentJobUtil.documentOf(job) ?? fileName;
    for (const message of pendingMessagesOf(trackerDirectory, board, job)) {
      const head       = headOf(board, job);
      const seenHash   = seenHeadHashOf(jobFolder, log);
      const changedText = head === null || head.contentHash === seenHash ? null : board.artifactSessions().versionTextOf(ticketIdOf(job), fileName, head.number);
      const resumeNotice = linesTakenOf(jobFolder, job.childInstance) === 0 ? SessionLabelledData.resumeNoticeOf(jobFolder, job.childInstance) : '';
      const line = DocumentAgentWording.messageLineOf(message, named, { versionNumber: head?.number ?? null, changedText }) + resumeNotice;
      const marker = join(jobFolder, DELIVERY_MARKERS_FOLDER, `${message.deliveryNumber ?? 0}.${job.childInstance}`);
      mkdirSync(join(jobFolder, DELIVERY_MARKERS_FOLDER), { recursive: true });
      if (!await children.sendInputOnce(marker, jobFolder, job.childInstance, [{ act: 'write-line', line: adapter.chatLineOf(line) }])) return;
      writeSeenHead(jobFolder, head);
      // A document agent's job owns its session, so the data counts as given in its own folder.
      if (resumeNotice !== '') SessionLabelledData.recordGiven(jobFolder, resumeNotice);
    }
  }
}

/** With no snapshot start, the launch could not take one, so the check fails closed. */
function turnEndVerdictOf(context: TurnEndContext, board: Board, job: Readonly<Job>, start: SnapshotStart | null): CustomsVerdict {
  if (start === null) return {
    verdict: 'refused', check: 'V16', reason: 'git-failed', facts: ['no snapshot start']
  };
  return clearCustoms({
    role:            'document-agent',
    worktreePath:    snapshotDirectoryOf(context.worktreesRoot, job),
    startCommit:     start.startCommit,
    report:          undefined,
    ticketBody:      '',
    jobId:           job.id,
    logRecords:      board.logRecordsSoFar(),
    launchSnapshot:  start.launchSnapshot,
    refMovesAllowed: PipelineAgentSessions.turnEndRefMovesAllowedOf(context, board, job),
    pathStyle:       context.pathStyle,
    agentNaming:     context.agentNaming,
  });
}

interface VerifiedTurn {
  context:        TurnEndContext;
  repositoryRoot: string;
  controlContext: ControlContext;
  startCommit:    string | null;
}

function isReadyRequest(request: PendingHatchRequest): boolean {
  return request.reading.verdict === 'read' && request.reading.command.kind === 'ticket-document-agent-ready';
}

/**
 * A turn whose snapshot is untouched applies its requests; a ready ends the agent's run, so Customs then judges the files of its step with
 * the turn's own hand-over applied: short of one, the ready is refused and the job ends as a failed run. A held ticket's record cannot be
 * judged, so its ready is refused as held and the job keeps running.
 */
function applyVerifiedTurn(change: BoardTransaction, turn: VerifiedTurn, job: Readonly<Job>, requests: readonly PendingHatchRequest[]): HatchReplyToWrite[] {
  const document = DocumentAgentJobUtil.documentOf(job);
  const readies = document === null ? [] : requests.filter(isReadyRequest);
  const others = requests.filter((request) => !readies.includes(request));
  const replies = HatchInbox.applyTurnEndRequests(change, turn.repositoryRoot, others, turn.controlContext, turn.startCommit);
  if (document === null || readies.length === 0) return replies;
  const ticketId = ticketIdOf(job);
  const rowId = EditedDocumentUtil.ROW_OF_DOCUMENT[document];
  const folder = JobArtifactFolder.artifactFolderOf(HatchInbox.hatchDirectoryOf(turn.context.workspace.rootDirectory, job.id));
  const ticketIsHeld = change.board.ticketIdsWithAnUnusableRecord().includes(ticketId);
  const artifactShortfall = ticketIsHeld ? null : change.board.runEndShortfallOf(ticketId, rowId, JobArtifactFolder.tooLargeFileNamesIn(folder));
  if (artifactShortfall === null || ExpectedArtifactsUtil.shortfallIsNone(artifactShortfall)) {
    return [...replies, ...HatchInbox.applyTurnEndRequests(change, turn.repositoryRoot, readies, turn.controlContext, turn.startCommit)];
  }
  const fileNames = [...artifactShortfall.missing, ...artifactShortfall.tooLarge];
  replies.push(...HatchInbox.refuseRequests(change, turn.repositoryRoot, readies, {
    reason: 'document-run-short-of-files', ticketId, document, jobId: job.id, fileNames
  }));
  change.board.endJob(job.id, { outcome: 'failed', cause: SHORT_OF_FILES_CAUSE }, change.at);
  return replies;
}

/**
 * In the hold, at each turn end of a document agent: Customs on its snapshot. A clean snapshot applies the turn's Hatch requests; a changed
 * one refuses them `document-snapshot-touched`, opens one incident on the ticket and ends the job `failed`. Answers the replies to write
 * once the hold committed.
 */
function verifyTurnEnds(
  change: BoardTransaction,
  context: TurnEndContext,
  turnEndJobIds: readonly string[],
  pending: readonly PendingHatchRequest[],
  controlContext: ControlContext,
): HatchReplyToWrite[] {
  const { board, at } = change;
  const { repositoryRoot } = projectLocationOf(context.workspace.rootDirectory);
  const replies: HatchReplyToWrite[] = [];
  for (const jobId of new Set(turnEndJobIds)) {
    const job = board.jobById(jobId);
    if (job === undefined || !isDocumentAgentJob(job)) continue;
    const snapshotStart = new SnapshotStartIngestion(join(jobFolderIn(context.workspace.trackerDirectory, job.id), SNAPSHOT_START_FILE)).read();
    if (snapshotStart.verdict === 'unreadable') {
      const file = jobFileInDataFolderOf(job.id, SNAPSHOT_START_FILE);
      UnreadableJobFileIncident.openOnce(board, { jobId: job.id, file, problem: snapshotStart.problem }, at);
      continue;
    }
    const start    = snapshotStart.verdict === 'readable' ? snapshotStart.snapshotStart : null;
    const requests = pending.filter((request) => request.jobId === job.id);
    const verdict  = turnEndVerdictOf(context, board, job, start);
    if (verdict.verdict === 'verified') {
      replies.push(...applyVerifiedTurn(change, {
        context, repositoryRoot, controlContext, startCommit: start?.startCommit ?? null
      }, job, requests));
      continue;
    }
    const ticketId = ticketIdOf(job);
    const document = DocumentAgentJobUtil.documentOf(job);
    const named    = document ?? fileNameOfJob(board, job) ?? '';
    const checks   = [verdict.check];
    replies.push(...HatchInbox.refuseRequests(change, repositoryRoot, requests, document === null
      ? {
        reason: 'file-snapshot-touched', ticketId, fileName: named, jobId: job.id, checks
      }
      : {
        reason: 'document-snapshot-touched', ticketId, document, jobId: job.id, checks
      }));
    board.recordDocumentSnapshotTouched(ticketId, { document: named, jobId: job.id, checks }, at);
    if (!board.incidents().some((incident) => incident.kind === SNAPSHOT_TOUCHED_INCIDENT && incident.jobId === job.id)) {
      board.openIncident({
        kind:      SNAPSHOT_TOUCHED_INCIDENT,
        ticketIds: [ticketId],
        jobId:     job.id,
        facts:     {
          document: named, check: verdict.check, reason: verdict.reason, paths: verdict.facts.join(', ')
        },
        defaultMove: 'incident-note',
      }, at);
    }
    board.endJob(job.id, { outcome: 'failed', cause: FAILED_CAUSE }, at);
  }
  return replies;
}

/**
 * After the hold: each document's snapshot that no agent of the document holds, a waiting one included, is removed; one the removal
 * leaves is named through `log` as a leftover. A snapshot is tried once each time it falls unheld, since a later agent adds it again.
 */
function removeUnheldSnapshots(
  board: Board,
  context: Pick<SnapshotContext, 'workspace' | 'worktreesRoot'>,
  triedSnapshots: Set<string>,
  log: HephaestusLog,
  removalPrimitives: WorktreeRemovalPrimitives = REAL_WORKTREE_REMOVAL_PRIMITIVES,
): void {
  const snapshotsFolder = join(context.worktreesRoot, DOCUMENT_AGENT_SNAPSHOT_FOLDER);
  if (!existsSync(snapshotsFolder)) return;
  const heldSnapshots = new Set(board.jobs().filter(isDocumentAgentJob).map((job) => snapshotDirectoryOf(context.worktreesRoot, job)));
  const { repositoryRoot } = projectLocationOf(context.workspace.rootDirectory);
  for (const name of readdirSync(snapshotsFolder)) {
    const snapshot = join(snapshotsFolder, name);
    if (heldSnapshots.has(snapshot)) {
      triedSnapshots.delete(snapshot);
      continue;
    }
    if (triedSnapshots.has(snapshot)) continue;
    triedSnapshots.add(snapshot);
    const removal = GitWorktrees.removeWithRetry({ repositoryDirectory: repositoryRoot, worktreePath: snapshot, force: 'force' }, removalPrimitives);
    if (removal.verdict === 'left') log({ kind: 'document-agent-snapshot-left-over', snapshotPath: snapshot, problem: removal.problem });
  }
}

export const DocumentAgentSessions = Object.freeze({
  isDocumentAgentJob,
  snapshotDirectoryOf,
  prepareSnapshot,
  noteLaunch,
  documentAgentProfileOf,
  documentAgentFactsOf,
  readingsOf,
  opensWithAMessage,
  isIdle,
  deliverWhenIdle,
  settleEndedSession,
  settleEndedSessions,
  sendDeliveries,
  verifyTurnEnds,
  removeUnheldSnapshots,
});
