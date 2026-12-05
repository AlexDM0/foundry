/**
 * A ticket's list of artifacts and the installed storages mapped into the contract, field by field: each version numbered by its place among
 * the file's versions, a markdown file with its edit session, and a held ticket's record by its verdict, a damaged one with forge's sentence
 * as its reason.
 */
import type {
  ArtifactDelivererDocument,
  ArtifactSignOffDocument,
  ArtifactVersionDocument,
  ForgeArtifactStoragesDocument,
  ForgeTicketArtifactsDocument,
  HeldTicketRecordDocument,
  InstalledStorageDocument,
  TicketArtifactDocument
} from 'forge-contracts/TicketArtifactsDocuments';

import type { DeliversEntry }                                                                  from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { ArtifactStepStandingKind, InstalledStorageReading, UnusableTicketRecordReading } from '../../../domain/tracker-model/@types/TicketArtifact.ts';
import type { ArtifactDeliverer, ArtifactVersionEntry, SignOffEntry }                          from '../../../domain/tracker-model/@types/TicketRecord.ts';
import type { FlowRowKey }                                                                     from '../../../domain/tracker-model/utils/ArtifactStepUtil.ts';
import { TicketRecordProblemWording }                                                          from '../../ticket-record/TicketRecordProblemWording.ts';
import { ArtifactSessionMappingUtil, type ArtifactSessionFacts }                               from './ArtifactSessionMappingUtil.ts';
import { PipelineRecordMappingUtil }                                                           from './PipelineRecordMappingUtil.ts';

/** One entry of the ticket's list as forge's side of the port lists it. */
export interface TicketArtifactListingEntryFacts {
  fileName:        string;
  group:           'ticket' | 'build' | 'review' | 'merge' | 'after-the-merge';
  deliveringRowId: FlowRowKey | null;
  deliversEntry:   DeliversEntry | null;
  standing:        'not-delivered-yet' | 'delivered' | 'withdrawn' | 'damaged';
  currentVersion:  ArtifactVersionEntry | null;
  earlierVersions: readonly ArtifactVersionEntry[];
  signOffs:        readonly SignOffEntry[];
  stepStanding:    ArtifactStepStandingKind | null;
  keptByForge:     boolean;
  lastWrittenAt:   string | null;
  /** `null` for a file that is no markdown, and for a Delivers entry no file matched. */
  session:         ArtifactSessionFacts | null;
}

export type TicketArtifactListingFacts =
  | { verdict: 'listed'; entries: readonly TicketArtifactListingEntryFacts[] }
  | { verdict: 'held'; reading: UnusableTicketRecordReading };

function delivererOf(deliverer: Readonly<ArtifactDeliverer>): ArtifactDelivererDocument {
  switch (deliverer.kind) {
    case 'agent':
      return {
        kind: 'agent', rowId: deliverer.rowId, runIdentity: deliverer.runIdentity, jobId: deliverer.jobId
      };
    case 'script':
      return { kind: 'script', rowId: deliverer.rowId, runIdentity: deliverer.runIdentity };
    case 'person':
      return { kind: 'person', rowId: deliverer.rowId, userId: deliverer.userId };
    case 'edit-session':
      return { kind: 'edit-session', rowId: deliverer.rowId, jobId: deliverer.jobId };
    case 'kept-by-forge':
      return { kind: 'kept-by-forge', rowId: deliverer.rowId };
  }
}

function versionOf(entry: Readonly<ArtifactVersionEntry>, number: number): ArtifactVersionDocument {
  return {
    number, version: entry.version, byteCount: entry.byteCount, at: entry.at, deliveredBy: delivererOf(entry.deliveredBy)
  };
}

function signOffOf(entry: Readonly<SignOffEntry>): ArtifactSignOffDocument {
  return { version: entry.version, approvalRowId: entry.approvalRowId, at: entry.at };
}

function artifactOf(entry: Readonly<TicketArtifactListingEntryFacts>): TicketArtifactDocument {
  return {
    fileName:        entry.fileName,
    group:           entry.group,
    deliveringRowId: entry.deliveringRowId,
    deliversEntry:   entry.deliversEntry === null ? null : PipelineRecordMappingUtil.deliversEntryOf(entry.deliversEntry),
    standing:        entry.standing,
    currentVersion:  entry.currentVersion === null ? null : versionOf(entry.currentVersion, entry.earlierVersions.length + 1),
    earlierVersions: entry.earlierVersions.map((version, index) => versionOf(version, index + 1)),
    signOffs:        entry.signOffs.map(signOffOf),
    stepStanding:    entry.stepStanding,
    keptByForge:     entry.keptByForge,
    lastWrittenAt:   entry.lastWrittenAt,
    session:         entry.session === null ? null : ArtifactSessionMappingUtil.sessionOf(entry.session),
  };
}

function heldRecordOf(reading: UnusableTicketRecordReading): HeldTicketRecordDocument {
  switch (reading.verdict) {
    case 'absent':
      return { verdict: 'absent' };
    case 'damaged':
      return { verdict: 'damaged', reason: TicketRecordProblemWording.sentenceOf(reading.problem) };
    case 'older-format':
      return { verdict: 'older-format', formatVersion: reading.formatVersion };
    case 'unreachable':
      return { verdict: 'unreachable', reason: reading.reason };
  }
}

/** What the document names beside the listing: the ticket, the storage its version names and the folder a person opens. */
export interface TicketArtifactsFacts {
  ticketId:         string;
  storageAdapterId: string;
  folder:           string | null;
  listing:          TicketArtifactListingFacts;
}

function ticketArtifactsOf(facts: Readonly<TicketArtifactsFacts>): ForgeTicketArtifactsDocument {
  const { listing } = facts;
  return {
    ticketId:         facts.ticketId,
    storageAdapterId: facts.storageAdapterId,
    folder:           facts.folder,
    listing:          listing.verdict === 'listed'
      ? { verdict: 'listed', artifacts: listing.entries.map(artifactOf) }
      : { verdict: 'held', record: heldRecordOf(listing.reading) },
  };
}

function installedStorageOf(storage: Readonly<InstalledStorageReading>): InstalledStorageDocument {
  const { reachability } = storage;
  return {
    adapterId:    storage.adapterId,
    adapterName:  storage.adapterName,
    description:  storage.description,
    reachability: reachability.verdict === 'reachable' ? { verdict: 'reachable' } : { verdict: 'unreachable', reason: reachability.reason },
  };
}

function artifactStoragesOf(storages: readonly InstalledStorageReading[], boardChoiceAdapterId: string | null): ForgeArtifactStoragesDocument {
  return { storages: storages.map(installedStorageOf), boardChoice: boardChoiceAdapterId === null ? null : { adapterId: boardChoiceAdapterId } };
}

export const TicketArtifactsMappingUtil = Object.freeze({ artifactStoragesOf, heldRecordOf, ticketArtifactsOf });
