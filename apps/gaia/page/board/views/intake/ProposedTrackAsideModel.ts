/**
 * The intake aside's proposed track, as data: the track the session's drafts propose, which of them carry it and which stand on the main
 * line, and the commands of its switch, one `ticket-track-set` with every draft the forge lets User place, of Save, which sends the name
 * and kind User edits while the switch stands on, and of a draft's Move to track. A session whose drafts never proposed a track has none.
 */
import { PAGE_CONTRACT_VERSIONS }                                   from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument, BoardTicketLineChoiceDocument } from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardTicketDocument, BoardTrackProposalDocument }     from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardTrackKind }                                      from '../../../@types/board/BoardVocabulary.ts';

export interface ProposedTrackDraft {
  readonly ticketId: string;
  readonly title:    string;
}

export interface ProposedTrackAsideModel {
  readonly proposal:       BoardTrackProposalDocument;
  /** Every draft carries the proposal: the switch stands on. */
  readonly isOnTrack:      boolean;
  readonly onTrackDrafts:  readonly ProposedTrackDraft[];
  /** Drafts on the main line, each offered Move to track. */
  readonly mainLineDrafts: readonly ProposedTrackDraft[];
  /** The drafts the forge lets User place, which the switch sends together. */
  readonly draftIds:       readonly string[];
  /** Only a forge with a readable pipeline and no entities runs a proto-track. */
  readonly protoIsOffered: boolean;
}

/** The name and kind User gives the proposed track: sent when the switch turns on, and by Save while it stands on. */
export interface ProposedTrackWords {
  readonly title: string;
  readonly kind:  BoardTrackKind;
}

function draftOf(ticket: BoardTicketDocument): ProposedTrackDraft {
  return { ticketId: ticket.id, title: ticket.title };
}

function placeableDraftsOf(drafts: readonly BoardTicketDocument[]): BoardTicketDocument[] {
  return drafts.filter((ticket) => ticket.offers.kinds.includes('ticket-track-set'));
}

/** The proposal the first placeable draft carries now; `null` when none carries one, as after the switch turned off. */
function carriedProposalOf(drafts: readonly BoardTicketDocument[]): BoardTrackProposalDocument | null {
  return placeableDraftsOf(drafts).find((ticket) => ticket.trackProposal !== null)?.trackProposal ?? null;
}

/**
 * The proposed track: the one the drafts carry, else the one they last carried, since switching the track off removes the proposal from
 * every draft and the switch must still turn it on again. `null` with neither, or with no draft to place.
 */
function asideOf(
  drafts: readonly BoardTicketDocument[],
  lastCarriedProposal: BoardTrackProposalDocument | null,
  protoIsOffered: boolean,
): ProposedTrackAsideModel | null {
  const placeable = placeableDraftsOf(drafts);
  const proposal = carriedProposalOf(drafts) ?? lastCarriedProposal;
  if (proposal === null || placeable.length === 0) return null;
  const carries = (ticket: BoardTicketDocument): boolean => ticket.trackProposal?.epicKey === proposal.epicKey;
  return {
    proposal,
    isOnTrack:      placeable.every(carries),
    onTrackDrafts:  placeable.filter(carries).map(draftOf),
    mainLineDrafts: placeable.filter((ticket) => !carries(ticket) && ticket.track === null).map(draftOf),
    draftIds:       placeable.map((ticket) => ticket.id),
    protoIsOffered,
  };
}

/** The proposal's name and kind, a proto-track the forge would refuse read as a normal one. */
function wordsOf(model: ProposedTrackAsideModel): ProposedTrackWords {
  const { title, kind } = model.proposal;
  return { title, kind: kind === 'proto' && !model.protoIsOffered ? 'normal' : kind };
}

function newTrackOf(model: ProposedTrackAsideModel, words: ProposedTrackWords): BoardTicketLineChoiceDocument {
  return {
    kind: 'new-track', epicKey: model.proposal.epicKey, title: words.title.trim(), trackKind: words.kind, reason: model.proposal.reason
  };
}

function trackSetOf(ticketIds: readonly string[], line: BoardTicketLineChoiceDocument): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'ticket-track-set', ticketIds, line
  };
}

/** The switch moves every draft at once: onto the proposed track with User's name and kind, or back to the main line. */
function switchCommandOf(model: ProposedTrackAsideModel, turnsOn: boolean, words: ProposedTrackWords): BoardCommandDocument | null {
  if (turnsOn && words.title.trim() === '') return null;
  return trackSetOf(model.draftIds, turnsOn ? newTrackOf(model, words) : { kind: 'main-line' });
}

/** While the switch stands on, Save gives every draft's proposal User's name and kind; nothing to send while off, unchanged or nameless. */
function saveCommandOf(model: ProposedTrackAsideModel, words: ProposedTrackWords): BoardCommandDocument | null {
  const title = words.title.trim();
  const isChanged = title !== model.proposal.title || words.kind !== model.proposal.kind;
  if (!model.isOnTrack || title === '' || !isChanged) return null;
  return trackSetOf(model.draftIds, newTrackOf(model, words));
}

function moveToTrackCommandOf(model: ProposedTrackAsideModel, ticketId: string, words: ProposedTrackWords): BoardCommandDocument | null {
  return words.title.trim() === '' ? null : trackSetOf([ticketId], newTrackOf(model, words));
}

export const ProposedTrackAsideModelUtil = Object.freeze({
  carriedProposalOf,
  asideOf,
  wordsOf,
  switchCommandOf,
  saveCommandOf,
  moveToTrackCommandOf,
});
