/**
 * Which track chip a ticket or an epic shows: a dashed chip for a track the filer only proposes, a solid one with the branch mark for a
 * track, and none for a plain epic, which keeps its square epic chip.
 */
import type { BoardEpicDocument, BoardTicketDocument } from '../../@types/board/BoardTicketDocuments.ts';
import type { BoardTrackKind }                         from '../../@types/board/BoardVocabulary.ts';

/** `proposed` is drawn dashed, since it waits on User's review; `track` solid, since the ticket lands there. */
export type TrackChipForm = 'proposed' | 'track';

export interface TrackChipModel {
  readonly form:    TrackChipForm;
  readonly epicKey: string;
  readonly title:   string;
  readonly kind:    BoardTrackKind;
  /** The epic's colour slot; `null` for a proposal whose epic does not exist yet. */
  readonly slot:    number | null;
}

const TRACK_KIND_WORDS: Readonly<Record<BoardTrackKind, string>> = { normal: 'Track', proto: 'Proto-track' };

function kindWordOf(kind: BoardTrackKind): string {
  return TRACK_KIND_WORDS[kind];
}

/** An epic's chip as a track, `null` for a plain epic. */
function trackChipOfEpic(epic: Pick<BoardEpicDocument, 'key' | 'title' | 'slot' | 'track'>): TrackChipModel | null {
  if (epic.track === null) return null;
  return {
    form: 'track', epicKey: epic.key, title: epic.title, kind: epic.track.kind, slot: epic.slot
  };
}

/** The ticket's track, else its proposed track; `null` on the main line with no proposal, whatever plain epics it names. */
function trackChipOf(ticket: Pick<BoardTicketDocument, 'track' | 'trackProposal'>, epics: readonly BoardEpicDocument[]): TrackChipModel | null {
  if (ticket.track !== null) {
    const epic = epics.find((candidate) => candidate.key === ticket.track);
    return epic === undefined ? null : trackChipOfEpic(epic);
  }
  const proposal = ticket.trackProposal;
  if (proposal === null) return null;
  const existingEpic = epics.find((candidate) => candidate.key === proposal.epicKey);
  return {
    form: 'proposed', epicKey: proposal.epicKey, title: proposal.title, kind: proposal.kind, slot: existingEpic?.slot ?? null
  };
}

/** "Track: Example checkout", "Proto-track: …", "Proposed track: …". */
function chipTitleOf(chip: Pick<TrackChipModel, 'form' | 'kind' | 'title'>): string {
  const kindWord = kindWordOf(chip.kind);
  return chip.form === 'proposed' ? `Proposed ${kindWord.toLowerCase()}: ${chip.title}` : `${kindWord}: ${chip.title}`;
}

export const TrackChipUtil = Object.freeze({
  kindWordOf,
  trackChipOfEpic,
  trackChipOf,
  chipTitleOf,
});
