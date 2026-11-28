/** `track list` and `track show`: they change nothing, so they read the board without the lock. */
import type { Board }          from '../../src/domain/tracker-model/Board.ts';
import { readingBoardOf }      from '../../src/domain/tracker-model/ReadingBoard.ts';
import { branchNamesOf }       from '../../src/shared/BranchNames.ts';
import { OperationRefusal }    from '../../src/shared/OperationRefusal.ts';
import { PRODUCT_NAMES }       from '../../src/shared/constants/ProductNames.ts';
import { boardReadsOf }        from '../BoardStoreOf.ts';
import type { CommandContext } from '../CommandContext.ts';
import type { ArgumentParser } from '../arguments/ArgumentParser.ts';
import { OutputUtil }          from '../utils/OutputUtil.ts';
import {
  type ShownTrack,
  trackDocumentOf,
  trackListingLineOf,
  trackSummaryOf
} from './TrackOutput.ts';
import { TRACK_USAGE } from './constants/TrackUsage.ts';

const READING_OPTION_NAMES = ['json'];

/** The log and the pipeline are read too: a track's main-last-in time and its tickets' gate sets come from them. */
function readingBoardFor(context: CommandContext): Board {
  const {
    progress, storedLog, listing, epicListing, draftListing, pipelineReading
  } = boardReadsOf(context).requireBoard();
  OutputUtil.reportIgnoredEpicFiles(context, epicListing.unreadable);
  const pipeline = pipelineReading.verdict === 'readable' ? pipelineReading.pipeline : null;
  return readingBoardOf(progress, listing.tickets, epicListing.epics, draftListing.drafts, storedLog.records, pipeline);
}

function shownTrackOf(board: Board, epicKey: string): ShownTrack | null {
  const facts = board.trackFactsOf(epicKey);
  if (facts === null) return null;
  return { facts, title: board.epicByKey(epicKey)?.frontmatter.title ?? epicKey, branch: branchNamesOf(board.branchNamespace()).trackBranchOf(epicKey) };
}

function listTracks(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(READING_OPTION_NAMES, TRACK_USAGE);
  commandArguments.rejectExtraPositionals(1, TRACK_USAGE);
  const board  = readingBoardFor(context);
  const tracks = board.trackEpics().flatMap((epic) => {
    const shown = shownTrackOf(board, epic.frontmatter.key);
    return shown === null ? [] : [shown];
  });
  const human = tracks.length === 0 ? 'No tracks.' : tracks.map(trackListingLineOf).join('\n');
  OutputUtil.printEntity(commandArguments, context, { tracks: tracks.map(trackDocumentOf) }, human);
  return Promise.resolve();
}

function showTrack(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(READING_OPTION_NAMES, TRACK_USAGE);
  commandArguments.rejectExtraPositionals(2, TRACK_USAGE);
  const epicKey = commandArguments.positionals()[1];
  if (epicKey === undefined) throw new OperationRefusal('refused', `${PRODUCT_NAMES.PROGRAM} track show needs a track key.\n  Usage: ${TRACK_USAGE}`);

  const shown = shownTrackOf(readingBoardFor(context), epicKey);
  if (shown === null) throw new OperationRefusal('refused', { kind: 'board-refusal', boardRefusal: { reason: 'not-a-track', epicKey } });
  OutputUtil.printEntity(commandArguments, context, trackDocumentOf(shown), trackSummaryOf(shown));
  return Promise.resolve();
}

export const TRACK_READING_SUBCOMMANDS: Readonly<Record<string, (commandArguments: ArgumentParser, context: CommandContext) => Promise<void>>> = Object.freeze({
  list: listTracks,
  show: showTrack,
});
