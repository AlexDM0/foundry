/**
 * The Tracks section's cards, read from the served board: each track's roll-up, its branch and how far it stands from main, when main
 * last came in, a waiting kind switch, and its two merge commands as the forge offers or refuses them. A former track keeps one line on
 * its epic card. Stamps measured against the board's moment decide only the text printed, a stated clock exception.
 */
import type { BoardEpicDocument, BoardTrackDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardTrackCommandKind, BoardTrackKind } from '../../../@types/board/BoardVocabulary.ts';
import type { BoardRoute }                            from '../../../shared/BoardRouter.ts';
import { TrackChipUtil }                              from '../../chips/TrackChipUtil.ts';
import { BoardRouteLinks }                            from '../../shared/routing/BoardRouteLinks.ts';
import { EpicRollupUtil, type EpicRollupSegment }     from '../../utils/EpicRollupUtil.ts';
import { TimeUtil, type TimestampSlices }             from '../../utils/TimeUtil.ts';

/** A track command as the forge serves it: offered, or refused with the forge's own sentence, shown verbatim. */
export interface TrackOfferModel {
  readonly kind:        BoardTrackCommandKind;
  readonly offered:     boolean;
  readonly refusalText: string | null;
}

export interface TrackCardModel {
  readonly key:               string;
  readonly title:             string;
  readonly slot:              number;
  readonly kind:              BoardTrackKind;
  /** "Track" or "Proto-track". */
  readonly kindWord:          string;
  readonly branch:            string;
  /** "2 of 5 landed". */
  readonly landedText:        string;
  readonly segments:          readonly EpicRollupSegment[];
  readonly rollupLabel:       string;
  /** "3 ahead of main · 1 behind", or that the branch is not made yet. */
  readonly distanceText:      string;
  readonly mainLastInText:    string;
  /** "Merging to main with #240" while the merge freezes the track; `null` while it is open. */
  readonly mergingText:       string | null;
  /** "Becomes a proto-track after #226 lands"; `null` with no switch waiting. */
  readonly pendingSwitchText: string | null;
  readonly mergeToMain:       TrackOfferModel;
  readonly bringMainIn:       TrackOfferModel;
  readonly pageRoute:         BoardRoute;
  /** The pipeline at the track's level; only a proto-track runs gates of its own. */
  readonly gatesRoute:        BoardRoute | null;
}

/** The board's moment the cards are read at. */
export interface TrackCardMoment {
  readonly nowEpochMilliseconds: number;
  readonly slices:               TimestampSlices;
}

const BRANCH_NOT_MADE_TEXT = 'branch not made yet';

/** An offer the forge did not serve reads as refused, with no sentence: the control stays disabled. */
function offerOf(track: Pick<BoardTrackDocument, 'offers'>, kind: BoardTrackCommandKind): TrackOfferModel {
  const offer = track.offers.find((candidate) => candidate.kind === kind);
  return offer === undefined ? { kind, offered: false, refusalText: null } : { kind, offered: offer.offered, refusalText: offer.refusalText };
}

function distanceTextOf(track: Pick<BoardTrackDocument, 'aheadOfMain' | 'behindMain'>): string {
  if (track.aheadOfMain === null || track.behindMain === null) return BRANCH_NOT_MADE_TEXT;
  return `${track.aheadOfMain} ahead of main · ${track.behindMain} behind`;
}

function pendingSwitchTextOf(track: Pick<BoardTrackDocument, 'pendingKindSwitch'>): string | null {
  const pending = track.pendingKindSwitch;
  if (pending === null) return null;
  return `Becomes a ${TrackChipUtil.kindWordOf(pending.kind).toLowerCase()} after #${pending.afterTicketId} lands`;
}

function stampTextOf(stamp: string, moment: TrackCardMoment): string {
  return TimeUtil.shortStampText(stamp, TimeUtil.calendarDateOf(moment.nowEpochMilliseconds), moment.slices);
}

function cardOf(epic: BoardEpicDocument, track: BoardTrackDocument, moment: TrackCardMoment): TrackCardModel {
  return {
    key:               epic.key,
    title:             epic.title,
    slot:              epic.slot,
    kind:              track.kind,
    kindWord:          TrackChipUtil.kindWordOf(track.kind),
    branch:            track.branch,
    landedText:        EpicRollupUtil.trackLandedTextOf(epic),
    segments:          EpicRollupUtil.rollupSegmentsOf(epic),
    rollupLabel:       `${EpicRollupUtil.trackLandedTextOf(epic)} tickets`,
    distanceText:      distanceTextOf(track),
    mainLastInText:    `main last in ${stampTextOf(track.mainLastInAt, moment)}`,
    mergingText:       track.state === 'merging-to-main' && track.mergeTicketId !== null ? `Merging to main with #${track.mergeTicketId}` : null,
    pendingSwitchText: pendingSwitchTextOf(track),
    mergeToMain:       offerOf(track, 'track-merge-to-main'),
    bringMainIn:       offerOf(track, 'track-bring-main-in'),
    pageRoute:         BoardRouteLinks.trackPageRouteOf(epic.key),
    gatesRoute:        track.kind === 'proto' ? BoardRouteLinks.trackPipelineRouteOf(epic.key) : null,
  };
}

/** Every track of the board, in the board's epic order; a plain epic has none. */
function trackCardsOf(epics: readonly BoardEpicDocument[], moment: TrackCardMoment): TrackCardModel[] {
  return epics.flatMap((epic) => (epic.track === null ? [] : [cardOf(epic, epic.track, moment)]));
}

/** "Was a track; merged to main 12:05" on a former track's epic card; `null` for an epic that never merged a track. */
function formerTrackTextOf(epic: Pick<BoardEpicDocument, 'mergedToMainAt'>, moment: TrackCardMoment): string | null {
  return epic.mergedToMainAt === null ? null : `Was a track; merged to main ${stampTextOf(epic.mergedToMainAt, moment)}`;
}

export const TrackCardModelUtil = Object.freeze({
  offerOf,
  pendingSwitchTextOf,
  distanceTextOf,
  trackCardsOf,
  formerTrackTextOf,
});
