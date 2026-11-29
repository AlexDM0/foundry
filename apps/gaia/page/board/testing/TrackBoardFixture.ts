/**
 * Tracks as the board serves them, for the specs of the track chips, cards, page and facts: a track's document, an epic carrying it, and
 * the offers of its four commands. A normal open track with every command offered unless the changes say otherwise. Test-only.
 */
import type { BoardEpicDocument, BoardTrackDocument, BoardTrackOfferDocument } from '../../@types/board/BoardTicketDocuments.ts';
import type { BoardTrackCommandKind }                                          from '../../@types/board/BoardVocabulary.ts';
import { ticketCountByStatusOf }                                               from './BoardStateFixture.ts';

const TRACK_COMMAND_KINDS: readonly BoardTrackCommandKind[] = ['track-merge-to-main', 'track-bring-main-in', 'track-kind-set', 'track-kind-switch-cancel'];

/** Every track command offered, but those `refusals` refuses with the sentence given. */
export function exampleTrackOffers(refusals: Partial<Record<BoardTrackCommandKind, string>> = {}): readonly BoardTrackOfferDocument[] {
  return TRACK_COMMAND_KINDS.map((kind) => {
    const refusalText = refusals[kind] ?? null;
    return { kind, offered: refusalText === null, refusalText };
  });
}

export function exampleTrack(changes: Partial<BoardTrackDocument> = {}): BoardTrackDocument {
  return {
    kind:                     'normal',
    branch:                   'track-example-checkout',
    pendingKindSwitch:        null,
    state:                    'open',
    mergeTicketId:            null,
    bringMainInTicketId:      null,
    unsettledTicketIds:       [],
    aheadOfMain:              3,
    behindMain:               1,
    mainLastInAt:             '2026-10-28T09:00:00',
    ticketGateSets:           [],
    dependenciesNotBroughtIn: [],
    offers:                   exampleTrackOffers(),
    ...changes,
  };
}

/** An epic that is a track: `example-checkout`, slot 3, unless the changes say otherwise. */
export function exampleTrackEpic(changes: Partial<BoardEpicDocument> = {}): BoardEpicDocument {
  return {
    key:                 'example-checkout',
    title:               'Example checkout track',
    slot:                3,
    ticketIds:           [],
    ticketCountByStatus: ticketCountByStatusOf({}),
    tokens:              0,
    span:                null,
    track:               exampleTrack(),
    mergedToMainAt:      null,
    ...changes,
  };
}
