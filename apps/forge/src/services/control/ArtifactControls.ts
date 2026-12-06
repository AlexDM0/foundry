/**
 * The artifact kinds of the control contract: User's edit of one of a ticket's files, and a worker's hand-over of its job folder, which
 * Hephaestus listed before the hold. The Board matches, refuses and queues; a hand-over reads only the files that match its row.
 */
import { readFileSync } from 'node:fs';

import type { Job }                                              from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                        from '../../domain/tracker-model/@types/LogRecord.ts';
import type { DeliversEntry, HookId, StepKey }                   from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Ticket }                                           from '../../domain/tracker-model/@types/Ticket.ts';
import type { ArtifactHandOver, ArtifactHandOverRecorded }       from '../../domain/tracker-model/TicketArtifactMoves.ts';
import { ArtifactStepUtil }                                      from '../../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { DeliversMatchingUtil }                                  from '../../domain/tracker-model/utils/DeliversMatchingUtil.ts';
import { DocumentAgentJobUtil }                                  from '../../domain/tracker-model/utils/DocumentAgentJobUtil.ts';
import { ExpectedArtifactsUtil }                                 from '../../domain/tracker-model/utils/ExpectedArtifactsUtil.ts';
import type { FolderFileSize, HandedOverFolder, HandOverAnswer } from '../../shared/@types/ArtifactHandOver.ts';
import type { ControlCommandOf as CommandOf }                    from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }                                   from '../../shared/@types/ControlContext.ts';
import { filledTemplateOf }                                      from '../../shared/FilledTemplate.ts';
import { OperationRefusal }                                      from '../../shared/OperationRefusal.ts';
import { resourceFilePathOf }                                    from '../../shared/ResourceFilePath.ts';
import { ArtifactVersionUtil }                                   from '../../shared/utils/ArtifactVersionUtil.ts';
import type { BoardTransaction }                                 from '../tracker/BoardTransaction.ts';
import { ticketIdOfReference }                                   from './ControlTicketLookup.ts';

export interface ArtifactEdited {
  ticket:   Readonly<Ticket>;
  fileName: string;
  /** False when the text is the file's current version, which adds none. */
  changed:  boolean;
  logged:   readonly LogRecord[];
}

export interface ArtifactHandedOver {
  ticket:   Readonly<Ticket>;
  handOver: HandOverAnswer;
  /** False when the hand-over stored and withdrew nothing. */
  changed:  boolean;
  /** The hand-over record, with what the run made its files from; the ticket's record holds each version and withdrawal. */
  logged:   readonly LogRecord[];
}

/** Each pinned file the hook made anew from changed inputs is offered in its session, and the person is asked again. */
function offersOf(change: BoardTransaction, ticketId: string, recorded: ArtifactHandOverRecorded, hookName: string): readonly LogRecord[] {
  return recorded.pinned.flatMap(({ fileName, offer }) => {
    if (offer === null) return [];
    const summary = `${hookName} made ${fileName} anew`;
    return change.board.artifactSessions().offerHookVersion(ticketId, fileName, { offer, summary, notice: hookOfferNoticeOf(hookName, fileName) }, change.at);
  });
}

/** The board's message that asks the person again, when a hook made a pinned file anew from changed inputs. */
function hookOfferNoticeOf(hookName: string, fileName: string): string {
  return filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'HookOfferNotice.md'), 'utf8'), { hookName, fileName }).trim();
}

function ticketOf(change: BoardTransaction, ticketId: string): Readonly<Ticket> {
  const ticket = change.board.ticketByReference(ticketId);
  if (ticket === undefined) throw new OperationRefusal('refused', { kind: 'no-readable-ticket', reference: ticketId });
  return ticket;
}

function editArtifact(command: CommandOf<'artifact-edit'>, change: BoardTransaction): ArtifactEdited {
  const ticketId = ticketIdOfReference(change, command.ticketReference);
  const content  = new TextEncoder().encode(command.text);
  const file = { version: ArtifactVersionUtil.versionOf(content), byteCount: content.byteLength, content };
  const { stored, logged } = change.board.editTicketArtifact({ ticketId, fileName: command.fileName, file }, change.at);
  return {
    ticket: ticketOf(change, ticketId), fileName: command.fileName, changed: stored, logged
  };
}

/** A too-large file the answer names: one that matches no entry is a working file, as any other that matches none. */
function answerOf(recorded: ArtifactHandOverRecorded, unread: { tooLarge: readonly FolderFileSize[]; ignored: readonly string[]; unreadable: readonly string[] }): HandOverAnswer {
  const { matching } = recorded;
  const coveredByTooLarge = (entryName: string): boolean => unread.tooLarge.some((file) => DeliversMatchingUtil.patternMatches(entryName, file.fileName));
  return {
    stored:     [...recorded.stored],
    unchanged:  matching.matched.map((file) => file.fileName).filter((fileName) => !recorded.stored.includes(fileName)),
    withdrawn:  [...recorded.withdrawn],
    ignored:    [...matching.ignored, ...unread.ignored].sort(),
    empty:      [...matching.empty],
    missing:    matching.missing.map((count) => count.entry.fileName).filter((entryName) => !coveredByTooLarge(entryName)),
    tooMany:    matching.tooMany.map((count) => count.entry.fileName),
    tooLarge:   [...unread.tooLarge],
    unreadable: [...unread.unreadable].sort(),
  };
}

/** The row a job hands over for: its worker's step, or the hook its run runs with that hook's own Delivers; `null` for a job that has none. */
function deliveringRowOf(change: BoardTransaction, job: Readonly<Job>): { rowId: StepKey | HookId; hookDelivers?: readonly DeliversEntry[] } | null {
  if (job.hookId === undefined) {
    const rowId = ExpectedArtifactsUtil.deliveringRowOfRole(job.role);
    return rowId === null ? null : { rowId };
  }
  const hook = change.board.hookOfRun(job);
  return hook === null ? null : { rowId: job.hookId, hookDelivers: hook.delivers };
}

/** An agent's run is its job's instance; a script hook's is its job, as its program was told. */
function runIdentityOf(job: Readonly<Job>): string {
  return job.kind === 'script-hook' ? job.id : `${job.id}/${job.childInstance}`;
}

function delivererOf(job: Readonly<Job>, rowId: StepKey | HookId, runIdentity: string): ArtifactHandOver['deliverer'] {
  return job.kind === 'script-hook' ? { kind: 'script', rowId, runIdentity } : {
    kind: 'agent', rowId, runIdentity, jobId: job.id
  };
}

/**
 * A job's hand-over of its listed folder: only the files that match its row's Delivers are read, in the hold and before the Board's change,
 * so a working file of any size costs nothing. Hephaestus's own hand-over at a run's end, after its ticket was held, takes it too.
 */
function handOverJobFolder(change: BoardTransaction, jobId: string | undefined, folder: HandedOverFolder | undefined): ArtifactHandedOver {
  const job      = jobId === undefined ? undefined : change.board.jobById(jobId);
  const row      = job === undefined ? null : deliveringRowOf(change, job);
  const ticketId = job?.ticketIds[0];
  if (folder === undefined || job === undefined || row === null || ticketId === undefined) {
    throw new OperationRefusal('refused', { kind: 'hand-over-without-job' });
  }
  const { rowId, hookDelivers } = row;
  const document = DocumentAgentJobUtil.documentOf(job);
  const sessionFileName = document === null ? null : change.board.ticketDocuments().documentOf(ticketId, document)?.fileName ?? null;
  const rowDelivers = hookDelivers ?? (ArtifactStepUtil.rowIsAHook(rowId) ? [] : ArtifactStepUtil.deliversOfRow(change.board.ticketPipelineViewOf(ticketId), rowId));
  const delivers = rowDelivers.filter((entry) => sessionFileName === null || !DeliversMatchingUtil.namesAreOne(entry.fileName, sessionFileName));
  const matchesAnEntry = (file: FolderFileSize): boolean => DeliversMatchingUtil.entryIndexOfFile(delivers, file.fileName) !== null;
  const tooLarge = folder.tooLarge.filter(matchesAnEntry);
  const ignored  = [...folder.listed, ...folder.tooLarge].filter((file) => !matchesAnEntry(file)).map((file) => file.fileName);
  const read = folder.read(folder.listed.filter(matchesAnEntry).map((file) => file.fileName));
  const runIdentity = runIdentityOf(job);
  const recorded = change.board.recordArtifactHandOver({
    ticketId,
    rowId,
    deliverer: delivererOf(job, rowId, runIdentity),
    runIdentity,
    files:     read.files,
    ...(sessionFileName === null ? {} : { sessionFileName }),
    ...(hookDelivers === undefined ? {} : { hookDelivers }),
  }, change.at);
  const hook = change.board.hookOfRun(job);
  const offered = offersOf(change, ticketId, recorded, hook?.name ?? rowId);
  const filesRead = hook !== null ? change.board.filesReadByHookOf(ticketId, hook) : ArtifactStepUtil.rowIsAHook(rowId) ? [] : change.board.filesReadByRowOf(ticketId, rowId);
  const madeFrom = { files: filesRead, mainCommit: folder.runStartCommit ?? null };
  const handedOver = change.board.logArtifactHandOver(ticketId, {
    jobId: job.id, runIdentity, rowId, stored: [...recorded.stored], withdrawn: [...recorded.withdrawn], madeFrom,
  }, change.at);
  return {
    ticket:   ticketOf(change, ticketId),
    handOver: answerOf(recorded, { tooLarge, ignored, unreadable: [...folder.unreadable, ...read.unreadable] }),
    changed:  recorded.stored.length > 0 || recorded.withdrawn.length > 0 || offered.length > 0,
    logged:   [handedOver, ...offered],
  };
}

/** The job and its folder come from Hephaestus: the Bouncer stamps the job, and the hold's context carries the folder it listed. */
function handOver(command: CommandOf<'artifact-hand-over'>, change: BoardTransaction, context: ControlContext): ArtifactHandedOver {
  return handOverJobFolder(change, command.jobId, context.handedOverFolder);
}

export const ArtifactHandOvers = Object.freeze({ handOverJobFolder });

export const ARTIFACT_CONTROLS = {
  'artifact-edit':      editArtifact,
  'artifact-hand-over': handOver,
};
