/**
 * What Hephaestus serves of a ticket's artifacts, read fresh for each request through the storage port: the ticket's list of files, one
 * file's bytes at a version, and the storages installed on the machine with the board's choice. The one path served is the ticket's
 * folder a person opens; a file is reached by its name, never by a path.
 */
import type { ForgeArtifactStoragesDocument, ForgeTicketArtifactsDocument } from 'forge-contracts/TicketArtifactsDocuments';

import { TicketArtifactsMappingUtil }         from '../../adapters/board-document/utils/TicketArtifactsMappingUtil.ts';
import type { PipelineVersionsReading }       from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import type { Ticket }                        from '../../domain/tracker-model/@types/Ticket.ts';
import type { ArtifactReading }               from '../../domain/tracker-model/@types/TicketArtifact.ts';
import { DEFAULT_TICKET_ARTIFACT_STORAGE_ID } from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { listTicketArtifacts }                from '../artifact-storage/TicketArtifactListing.ts';
import type { StoreReadFace }                 from '../store/BoardStore.ts';
import { readingBoardOfContents }             from '../tracker/BoardOfContents.ts';

/** A version as the record names it: the hex SHA-256 of the bytes. */
const ARTIFACT_VERSION_PATTERN = /^[0-9a-f]{64}$/u;

/** A file's bytes, or why it cannot be served: no such ticket, a version that is none, or the port's verdict on the file. */
export type TicketArtifactFileReading =
  | { verdict: 'read'; version: string; content: Uint8Array }
  | { verdict: 'no-ticket' }
  | { verdict: 'not-a-version' }
  | Exclude<ArtifactReading, { verdict: 'read' }>;

/** The storage the version the ticket was filed under names, as the port reads it: Files where the version is unknown. */
function storageAdapterIdOf(ticket: Readonly<Ticket>, versionsReading: PipelineVersionsReading): string {
  const versions = versionsReading.verdict === 'readable' ? versionsReading.versions : [];
  const filedUnder = versions.find((version) => version.versionNumber === ticket.frontmatter.pipelineVersion);
  return filedUnder?.definition.ticketArtifactStorage.adapterId ?? DEFAULT_TICKET_ARTIFACT_STORAGE_ID;
}

/** `null` for a reference that names no ticket. */
async function ticketArtifactsOf(boardReads: StoreReadFace, ticketReference: string): Promise<ForgeTicketArtifactsDocument | null> {
  const board  = readingBoardOfContents(boardReads.requireBoard());
  const ticket = board.ticketByReference(ticketReference);
  if (ticket === undefined) return null;
  const ticketId = ticket.frontmatter.id;
  const ticketArtifacts = boardReads.ticketArtifacts();
  const { status, hookPoint } = ticket.frontmatter;
  const listing = await listTicketArtifacts(ticketArtifacts, {
    ticketNumber: ticketId, status, hookPoint: hookPoint?.hookPoint ?? null, view: board.ticketPipelineViewOf(ticketId),
  });
  return TicketArtifactsMappingUtil.ticketArtifactsOf({
    ticketId,
    storageAdapterId: storageAdapterIdOf(ticket, boardReads.readPipelineVersions()),
    folder:           ticketArtifacts.locationOf(ticketId),
    listing,
  });
}

/** Without a version, the current one the record names; a withdrawn file is read only at one of its versions. */
async function ticketArtifactFileOf(boardReads: StoreReadFace, ticketReference: string, fileName: string, version: string | null): Promise<TicketArtifactFileReading> {
  if (version !== null && !ARTIFACT_VERSION_PATTERN.test(version)) return { verdict: 'not-a-version' };
  const ticket = readingBoardOfContents(boardReads.requireBoard()).ticketByReference(ticketReference);
  if (ticket === undefined) return { verdict: 'no-ticket' };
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
