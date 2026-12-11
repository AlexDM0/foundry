/**
 * The ticket's files a run is given at its launch, read through the one call that serves a run: a file of text as labelled data in its
 * first message, any other as the path of a copy it can only read, and the names that matched nothing or whose file is damaged named.
 */
import type { Job }                              from '../../domain/tracker-model/@types/Job.ts';
import type { StepKey }                          from '../../domain/tracker-model/@types/Pipeline.ts';
import type { FileForRun, TicketRecordFileName } from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type { Board }                            from '../../domain/tracker-model/Board.ts';
import { ArtifactStepUtil }                      from '../../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { DocumentAgentJobUtil }                  from '../../domain/tracker-model/utils/DocumentAgentJobUtil.ts';
import { EditedDocumentUtil }                    from '../../domain/tracker-model/utils/EditedDocumentUtil.ts';
import { ExpectedArtifactsUtil }                 from '../../domain/tracker-model/utils/ExpectedArtifactsUtil.ts';
import { HookReadsUtil }                         from '../../domain/tracker-model/utils/HookReadsUtil.ts';
import { ReadCopyFolders }                       from '../artifact-storage/ReadCopyFolders.ts';
import type { TicketArtifacts }                  from '../artifact-storage/TicketArtifacts.ts';

/** What a run's first message names of the ticket's files beyond its text and its spec and plan, which it shows in their own places. */
export interface RunContextFacts {
  textFiles:  readonly { fileName: string; version: string; text: string }[];
  readCopies: readonly { fileName: string; path: string }[];
  /** Files of the run's context whose copy could not be written, named so the run knows they exist. */
  notCopied:  readonly string[];
  damaged:    readonly string[];
  unmatched:  readonly string[];
}

/** A run with nothing to read beyond its text. */
export const NO_RUN_CONTEXT: RunContextFacts = Object.freeze({
  textFiles: [], readCopies: [], notCopied: [], damaged: [], unmatched: []
});

/** NUL never stands in a text a person or an agent writes, so a file holding one is read as bytes. */
const NUL_CHARACTER = '\u0000';

/** The row a run reads before: a worker's own row, or the document a document agent writes. */
function readingRowOf(job: Readonly<Job>): StepKey | null {
  const document = DocumentAgentJobUtil.documentOf(job);
  if (document !== null) return EditedDocumentUtil.ROW_OF_DOCUMENT[document];
  return ExpectedArtifactsUtil.deliveringRowOfRole(job.role);
}

/** The file's text when its bytes are UTF-8 with no NUL; `null` for any other file. */
function textOf(content: Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(content);
    return text.includes(NUL_CHARACTER) ? null : text;
  } catch {
    return null;
  }
}

export interface RunContextSource {
  board:             Board;
  job:               Readonly<Job>;
  ticketArtifacts:   TicketArtifacts;
  trackerDataFolder: string;
  /** A hook's Context, read in place of a row's: a hook is shown nothing elsewhere, so each file it names is in its section. */
  hookContext?:      readonly string[];
  /** The ticket's record, when a hook's Context names it: served as it stands at the launch, with every entry written before it. */
  hookKeptByForge?:  readonly TicketRecordFileName[];
}

interface NamedFiles {
  namedFiles:     readonly string[];
  keptByForge:    readonly TicketRecordFileName[];
  shownElsewhere: ReadonlySet<string | null>;
}

/**
 * The editing agent of a hook's file reads what that hook read, its Context or its Reads, from the version its ticket's wait entered with;
 * its own file is shown as its head. `null` for any other job, and once the file's maker is no hook the wait names.
 */
function namedFilesOfHooksFile(board: Board, job: Readonly<Job>, ticketId: string): NamedFiles | null {
  if (DocumentAgentJobUtil.agentRoleOf(job) !== 'editing-agent' || job.fileName === undefined) return null;
  const maker = board.artifactSessions().makerOf(ticketId, job.fileName);
  if (maker === null || !ArtifactStepUtil.rowIsAHook(maker.rowId)) return null;
  const hook = board.hookOfRun({ ticketIds: [ticketId], hookId: maker.rowId });
  if (hook === null) return null;
  const entries = hook.workDoneBy === 'agent' ? hook.context : hook.reads;
  return { namedFiles: HookReadsUtil.storedFileNamesOf(entries), keptByForge: HookReadsUtil.keptRecordNamesOf(entries), shownElsewhere: new Set([job.fileName]) };
}

/** The names the run reads and the files its first message shows in their own places; `null` for a run that reads none. */
function namedFilesOf(source: RunContextSource, ticketId: string): NamedFiles | null {
  const { board, job, hookContext } = source;
  if (hookContext !== undefined) return { namedFiles: hookContext, keptByForge: source.hookKeptByForge ?? [], shownElsewhere: new Set() };
  if (DocumentAgentJobUtil.agentRoleOf(job) === 'editing-agent') return namedFilesOfHooksFile(board, job, ticketId);
  const rowId = readingRowOf(job);
  if (rowId === null) return null;
  const shownElsewhere = new Set([board.ownDocumentNameOf(ticketId), ...(board.editedDocumentsOf(ticketId)?.documents ?? []).map((document) => document.fileName)]);
  return { namedFiles: board.namesReadByRowOf(ticketId, rowId), keptByForge: [], shownElsewhere };
}

/**
 * The files of the run's context, read at its launch; `ticket-held` when the ticket's record or storage cannot be used, so the run does not
 * start. For a step's run, the ticket's own document and its spec and plan are read, as the run's hand-over names them, and shown in their
 * own places; the ticket's text stands in for its own document until one is delivered, so that name is never named as matching nothing.
 */
async function runContextOf(source: RunContextSource): Promise<RunContextFacts | 'ticket-held'> {
  const { board, job } = source;
  const ticketId = job.ticketIds[0];
  const named = ticketId === undefined ? null : namedFilesOf(source, ticketId);
  if (ticketId === undefined || named === null) return NO_RUN_CONTEXT;
  if (board.ticketIdsWithAnUnusableRecord().includes(ticketId)) return 'ticket-held';
  const { namedFiles, keptByForge, shownElsewhere } = named;
  if (namedFiles.length === 0 && keptByForge.length === 0) return NO_RUN_CONTEXT;
  const reading = await source.ticketArtifacts.readFilesForRun({ ticketNumber: ticketId, namedFiles: [...namedFiles], ...(keptByForge.length === 0 ? {} : { keptByForge }) });
  if (reading.heldBy !== null) return 'ticket-held';
  const files = reading.files.filter((file) => !shownElsewhere.has(file.fileName));
  const textFiles = files.flatMap((file) => {
    const text = textOf(file.content);
    return text === null || file.version === null ? [] : [{ fileName: file.fileName, version: file.version, text }];
  });
  const otherFiles = files.filter((file) => !textFiles.some((textFile) => textFile.fileName === file.fileName));
  return {
    textFiles, ...readCopiesOf(source, ticketId, otherFiles), damaged: [...reading.damaged], unmatched: reading.unmatched.filter((name) => !shownElsewhere.has(name))
  };
}

function runFolderNameOf(job: Readonly<Job>): string {
  return `${job.id}-${job.childInstance}`;
}

/**
 * One folder of copies per run, named by its job and instance. The copies of the ticket's other runs that are no longer live go first, and
 * this run's own from a launch that did not start; a failed removal leaves them to the next run and does not keep this one from its copies.
 */
function readCopiesOf(source: RunContextSource, ticketId: string, files: readonly FileForRun[]): Pick<RunContextFacts, 'readCopies' | 'notCopied'> {
  const otherLiveJobs = source.board.jobs().filter((job) => job.ticketIds.includes(ticketId) && job.id !== source.job.id);
  const liveRunFolderNames = otherLiveJobs.map(runFolderNameOf);
  ReadCopyFolders.removeReadCopiesOfEndedRuns(source.trackerDataFolder, ticketId, liveRunFolderNames);
  if (files.length === 0) return { readCopies: [], notCopied: [] };
  const runFolderName = runFolderNameOf(source.job);
  const written = ReadCopyFolders.writeReadCopies(source.trackerDataFolder, ticketId, runFolderName, files.map((file) => ({ fileName: file.fileName, content: file.content })));
  if (written.verdict === 'unwritable') return { readCopies: [], notCopied: files.map((file) => file.fileName) };
  return { readCopies: files.map((file, index) => ({ fileName: file.fileName, path: written.filePaths[index] ?? '' })), notCopied: [] };
}

function runContextIsEmpty(facts: RunContextFacts): boolean {
  return facts.textFiles.length + facts.readCopies.length + facts.notCopied.length + facts.damaged.length + facts.unmatched.length === 0;
}

export const RunContextFiles = Object.freeze({ runContextOf, runContextIsEmpty });
