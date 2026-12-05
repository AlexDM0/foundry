/**
 * A ticket's artifacts read fresh per request through the storage port: its files, each markdown file with its edit session and each at the
 * step standing the session's moves judge, one file's bytes at a version, and the installed storages with the board's choice. The one path
 * served is the folder a person opens; a file is reached by its name.
 */
import type { ForgeArtifactStoragesDocument, ForgeTicketArtifactsDocument } from 'forge-contracts/TicketArtifactsDocuments';

import { ArtifactSessionMappingUtil, type ArtifactSessionFacts }            from '../../adapters/board-document/utils/ArtifactSessionMappingUtil.ts';
import { TicketArtifactsMappingUtil, type TicketArtifactListingEntryFacts } from '../../adapters/board-document/utils/TicketArtifactsMappingUtil.ts';
import type { PipelineVersionsReading }                                     from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { Ticket }                                                      from '../../domain/tracker-model/@types/Ticket.ts';
import type { ArtifactReading, TicketRecordFileName }                       from '../../domain/tracker-model/@types/TicketArtifact.ts';
import type { Board }                                                       from '../../domain/tracker-model/Board.ts';
import { DEFAULT_TICKET_ARTIFACT_STORAGE_ID }                               from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { DocumentAgentJobUtil }                                             from '../../domain/tracker-model/utils/DocumentAgentJobUtil.ts';
import { listTicketArtifacts, type TicketArtifactListingEntry }             from '../artifact-storage/TicketArtifactListing.ts';
import type { TicketArtifacts }                                             from '../artifact-storage/TicketArtifacts.ts';
import type { StoreReadFace }                                               from '../store/BoardStore.ts';
import { readingBoardOfContents }                                           from '../tracker/BoardOfContents.ts';
import { readingBoardWithTicketsOf }                                        from '../tracker/DocumentTextReads.ts';

/** A version as the record names it: the hex SHA-256 of the bytes. */
const ARTIFACT_VERSION_PATTERN = /^[0-9a-f]{64}$/u;

/** The files an edit session takes; a Delivers entry with a wildcard names no file yet. */
const MARKDOWN_FILE_PATTERN = /\.md$/iu;

const WILDCARD = '*';

/** The ticket's record, which forge keeps with no version: served as stored, beside the delivered files. */
const TICKET_RECORD_FILE_NAME: TicketRecordFileName = 'meta.json';

/** A file's bytes, or why it cannot be served: no such ticket, a version that is none, or the port's verdict on the file. */
export type TicketArtifactFileReading =
  | { verdict: 'read'; version: string | null; content: Uint8Array }
  | { verdict: 'no-ticket' }
  | { verdict: 'not-a-version' }
  | Exclude<ArtifactReading, { verdict: 'read' }>;

/** The storage the version the ticket was filed under names, as the port reads it: Files where the version is unknown. */
function storageAdapterIdOf(ticket: Readonly<Ticket>, versionsReading: PipelineVersionsReading): string {
  const versions = versionsReading.verdict === 'readable' ? versionsReading.versions : [];
  const filedUnder = versions.find((version) => version.versionNumber === ticket.frontmatter.pipelineVersion);
  return filedUnder?.definition.ticketArtifactStorage.adapterId ?? DEFAULT_TICKET_ARTIFACT_STORAGE_ID;
}

/** The live agent of the spec or the plan the file is; the agent of any other file is typed by its job only once it starts turns. */
function agentJobIdOf(board: Board, ticketId: string, fileName: string): string | null {
  const document = board.artifactSessions().documentKindOf(ticketId, fileName);
  return document === null ? null : DocumentAgentJobUtil.liveAgentOf(board.jobs(), ticketId, document)?.id ?? null;
}

/** The session of a markdown file, with the text of each version its open proposals read, read through the port. */
async function sessionFactsOf(board: Board, ticketArtifacts: TicketArtifacts, ticketId: string, entry: Readonly<TicketArtifactListingEntry>): Promise<ArtifactSessionFacts> {
  const versions = [...entry.earlierVersions, ...(entry.currentVersion === null ? [] : [entry.currentVersion])];
  const currentNumber = entry.currentVersion === null ? null : versions.length;
  const session = board.artifactSessions().sessionOf(ticketId, entry.fileName);
  const textOfNumber = new Map<number, string>();
  for (const versionNumber of ArtifactSessionMappingUtil.versionNumbersReadBy(session, currentNumber)) {
    const version = versions[versionNumber - 1];
    if (version === undefined) continue;
    const reading = await ticketArtifacts.readArtifact({ ticketNumber: ticketId, fileName: entry.fileName, version: version.version });
    if (reading.verdict === 'read') textOfNumber.set(versionNumber, new TextDecoder().decode(reading.content));
  }
  return {
    session, agentJobId: agentJobIdOf(board, ticketId, entry.fileName), textOfVersion: (versionNumber) => textOfNumber.get(versionNumber) ?? null, currentNumber
  };
}

/** A named file stands where the session's moves judge it, a hook's file and one an approval still signs off included. */
async function entryFactsOf(
  board: Board, ticketArtifacts: TicketArtifacts, ticketId: string, entry: Readonly<TicketArtifactListingEntry>,
): Promise<TicketArtifactListingEntryFacts> {
  const named = !entry.fileName.includes(WILDCARD);
  const takesASession = named && !entry.keptByForge && MARKDOWN_FILE_PATTERN.test(entry.fileName);
  return {
    ...entry,
    stepStanding: named && entry.stepStanding !== null ? board.standingOfTicketFile(ticketId, entry.fileName).standing : entry.stepStanding,
    session:      takesASession ? await sessionFactsOf(board, ticketArtifacts, ticketId, entry) : null,
  };
}

/** `null` for a reference that names no ticket. */
async function ticketArtifactsOf(boardReads: StoreReadFace, ticketReference: string): Promise<ForgeTicketArtifactsDocument | null> {
  const contents = boardReads.requireBoard();
  const ticket = readingBoardOfContents(contents).ticketByReference(ticketReference);
  if (ticket === undefined) return null;
  const ticketId = ticket.frontmatter.id;
  const ticketArtifacts = boardReads.ticketArtifacts();
  const board = await readingBoardWithTicketsOf(contents, ticketArtifacts, [ticketId]);
  const { status, hookPoint } = ticket.frontmatter;
  const listing = await listTicketArtifacts(ticketArtifacts, {
    ticketNumber: ticketId, status, hookPoint: hookPoint?.hookPoint ?? null, view: board.ticketPipelineViewOf(ticketId),
  });
  const entries = listing.verdict === 'listed' ? await Promise.all(listing.entries.map((entry) => entryFactsOf(board, ticketArtifacts, ticketId, entry))) : [];
  return TicketArtifactsMappingUtil.ticketArtifactsOf({
    ticketId,
    storageAdapterId: storageAdapterIdOf(ticket, boardReads.readPipelineVersions()),
    folder:           ticketArtifacts.locationOf(ticketId),
    listing:          listing.verdict === 'listed' ? { verdict: 'listed', entries } : listing,
  });
}

/** The record's bytes as stored, which a run that names `meta.json` is handed too; a held ticket answers the hold. */
async function ticketRecordFileOf(ticketArtifacts: TicketArtifacts, ticketNumber: string): Promise<TicketArtifactFileReading> {
  const reading = await ticketArtifacts.readFilesForRun({ ticketNumber, namedFiles: [], keptByForge: [TICKET_RECORD_FILE_NAME] });
  if (reading.heldBy !== null) return reading.heldBy;
  const record = reading.files.find((file) => file.fileName === TICKET_RECORD_FILE_NAME);
  return record === undefined ? { verdict: 'not-delivered' } : { verdict: 'read', version: null, content: record.content };
}

/** Without a version, the current one the record names; a withdrawn file is read only at one of its versions, and `meta.json` at none. */
async function ticketArtifactFileOf(boardReads: StoreReadFace, ticketReference: string, fileName: string, version: string | null): Promise<TicketArtifactFileReading> {
  if (version !== null && !ARTIFACT_VERSION_PATTERN.test(version)) return { verdict: 'not-a-version' };
  const ticket = readingBoardOfContents(boardReads.requireBoard()).ticketByReference(ticketReference);
  if (ticket === undefined) return { verdict: 'no-ticket' };
  if (fileName === TICKET_RECORD_FILE_NAME) return version === null ? ticketRecordFileOf(boardReads.ticketArtifacts(), ticket.frontmatter.id) : { verdict: 'not-delivered' };
  const reading = await boardReads.ticketArtifacts().readArtifact({ ticketNumber: ticket.frontmatter.id, fileName, ...(version === null ? {} : { version }) });
  return reading.verdict === 'read' ? { verdict: 'read', version: reading.version, content: reading.content } : reading;
}

/** The board's choice is the applied version's, the highest stored; `null` while none is stored or the versions cannot be read. */
async function artifactStoragesOf(boardReads: StoreReadFace): Promise<ForgeArtifactStoragesDocument> {
  const versionsReading = boardReads.readPipelineVersions();
  const appliedVersion = versionsReading.verdict === 'readable' ? versionsReading.versions.at(-1) ?? null : null;
  const storages = await boardReads.ticketArtifacts().installedStorages();
  return TicketArtifactsMappingUtil.artifactStoragesOf(storages, appliedVersion?.definition.ticketArtifactStorage.adapterId ?? null);
}

export const TicketArtifactsAssembly = Object.freeze({ artifactStoragesOf, ticketArtifactFileOf, ticketArtifactsOf });
