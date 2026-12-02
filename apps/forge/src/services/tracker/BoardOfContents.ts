/**
 * The Board over a board's stored contents, opened on every reading the store holds, so a Board that only reads answers what a write's
 * Board would: the open setup's Apply refusal among them. The tickets' records are the ones handed in; a read without the lock has those
 * of the store's newest write.
 */
import type { TicketRecordReading }  from '../../domain/tracker-model/@types/TicketRecord.ts';
import { Board }                     from '../../domain/tracker-model/Board.ts';
import { createLogger, type Logger } from '../../domain/tracker-model/Logger.ts';
import type { BoardContents }        from './@types/BoardRecords.ts';

export function boardOfContents(contents: BoardContents, logger: Logger, ticketRecordReadings: ReadonlyMap<string, TicketRecordReading> = new Map()): Board {
  return new Board({
    progress:                     contents.progress,
    tickets:                      contents.listing.tickets,
    epics:                        contents.epicListing.epics,
    drafts:                       contents.draftListing.drafts,
    logger,
    storedLogRecords:             contents.storedLog.records,
    pipelineSetup:                contents.pipelineSetupReading,
    gateProfiles:                 contents.gateProfilesReading,
    constitutionSources:          contents.constitutionSourcesReading,
    constitutionInCheckout:       contents.constitutionInCheckout,
    artifactSessionRecords:       contents.artifactSessionListing.records,
    unreadableArtifactSessionIds: contents.artifactSessionListing.unreadable.flatMap((unreadable) => unreadable.key ?? []),
    pipelineRecords:              contents.pipelineRecords,
    ticketRecordReadings,
  });
}

/** What it would log goes nowhere, and nothing it holds is written. */
export function readingBoardOfContents(contents: BoardContents, ticketRecordReadings: ReadonlyMap<string, TicketRecordReading> = new Map()): Board {
  return boardOfContents(contents, createLogger(() => undefined), ticketRecordReadings);
}
