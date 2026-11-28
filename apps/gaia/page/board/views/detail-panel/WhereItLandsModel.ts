/**
 * "Where it lands" on a ticket no agent has picked up: the main line, an open track or a new one, the product owner's proposal and its
 * siblings, and the commands of Save and Make ready, the line before the ready. The forge refuses in its own words what it does not take.
 */
import { PAGE_CONTRACT_VERSIONS }                                   from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument, BoardTicketLineChoiceDocument } from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                                       from '../../../@types/board/BoardDocument.ts';
import type { BoardTicketDocument }                                 from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardTrackKind }                                      from '../../../@types/board/BoardVocabulary.ts';
import { ProtoTrackOfferUtil }                                      from '../../shared/tickets/ProtoTrackOfferUtil.ts';

export interface ExistingTrackChoice {
  readonly epicKey: string;
  readonly title:   string;
  readonly branch:  string;
}

/** The product owner's proposal on the ticket: why, and the other tickets proposing the same new track. */
export interface TrackProposalBoxModel {
  readonly epicKey:          string;
  readonly title:            string;
  readonly kind:             BoardTrackKind;
  readonly reason:           string | null;
  readonly siblingTicketIds: readonly string[];
}

export interface WhereItLandsModel {
  readonly choice:         BoardTicketLineChoiceDocument;
  readonly proposal:       TrackProposalBoxModel | null;
  readonly existingTracks: readonly ExistingTrackChoice[];
  /** Only a forge with a readable pipeline and no entities runs a proto-track. */
  readonly protoIsOffered: boolean;
  /** The forge offers `ticket-ready`, so Make ready shows beside Save. */
  readonly readies:        boolean;
}

const MAIN_LINE: BoardTicketLineChoiceDocument = Object.freeze({ kind: 'main-line' });

/** A track's branch is `track-<key>`, under the board's namespace when it has one; the forge names it, Gaia only foresees a new one. */
const TRACK_BRANCH_WORD = 'track-';

/** The line the ticket stands on now: its track, else its proposal as a new track, else the main line. */
function choiceOf(ticket: Pick<BoardTicketDocument, 'track' | 'trackProposal'>): BoardTicketLineChoiceDocument {
  if (ticket.track !== null) return { kind: 'track', epicKey: ticket.track };
  const proposal = ticket.trackProposal;
  if (proposal === null) return MAIN_LINE;
  return {
    kind: 'new-track', epicKey: proposal.epicKey, title: proposal.title, trackKind: proposal.kind, reason: proposal.reason
  };
}

function proposalOf(ticket: BoardTicketDocument, tickets: readonly BoardTicketDocument[]): TrackProposalBoxModel | null {
  const proposal = ticket.trackProposal;
  if (proposal === null) return null;
  return {
    epicKey:          proposal.epicKey,
    title:            proposal.title,
    kind:             proposal.kind,
    reason:           proposal.reason,
    siblingTicketIds: tickets.filter((other) => other.id !== ticket.id && other.trackProposal?.epicKey === proposal.epicKey).map((other) => other.id),
  };
}

/** A track merging to main takes no ticket, so only an open one is offered. */
function existingTracksOf(board: Pick<BoardDocument, 'page'>): ExistingTrackChoice[] {
  return board.page.facts.epics.flatMap((epic) => (epic.track === null || epic.track.state !== 'open'
    ? []
    : [{ epicKey: epic.key, title: epic.title, branch: epic.track.branch }]));
}

function whereItLandsOf(ticket: BoardTicketDocument, board: Pick<BoardDocument, 'page' | 'pipeline'>): WhereItLandsModel {
  return {
    choice:         choiceOf(ticket),
    proposal:       proposalOf(ticket, board.page.tickets),
    existingTracks: existingTracksOf(board),
    protoIsOffered: ProtoTrackOfferUtil.protoTrackIsOfferedOn(board),
    readies:        ticket.offers.kinds.includes('ticket-ready'),
  };
}

/**
 * The branch a new track will get, as the board names its tracks' branches: an existing track's branch with its key swapped, so a
 * namespaced board's prefix carries over; `track-<key>` on a board with no track yet.
 */
function branchNameOf(epicKey: string, existingTracks: readonly ExistingTrackChoice[]): string {
  const [example] = existingTracks;
  const exampleSuffix = example === undefined ? null : `${TRACK_BRANCH_WORD}${example.epicKey}`;
  if (example === undefined || exampleSuffix === null || !example.branch.endsWith(exampleSuffix)) return `${TRACK_BRANCH_WORD}${epicKey}`;
  return `${example.branch.slice(0, -exampleSuffix.length)}${TRACK_BRANCH_WORD}${epicKey}`;
}

export type LineKind = 'main-line' | 'track';

/** The value of the track select for a new track, which no epic key can be. */
export const NEW_TRACK_CHOICE = 'new-track';

function lineKindOf(choice: BoardTicketLineChoiceDocument): LineKind {
  return choice.kind === 'main-line' ? 'main-line' : 'track';
}

/** An empty new track, or the proposal's when the ticket carries one. */
function newTrackChoiceOf(model: Pick<WhereItLandsModel, 'proposal'>): BoardTicketLineChoiceDocument {
  const { proposal } = model;
  return proposal === null
    ? {
      kind: 'new-track', epicKey: '', title: '', trackKind: 'normal', reason: null
    }
    : {
      kind: 'new-track', epicKey: proposal.epicKey, title: proposal.title, trackKind: proposal.kind, reason: proposal.reason
    };
}

/** Track starts from the proposal, else the first open track, else an empty new track; Main line drops whatever was chosen. */
function choiceWithLineKind(model: WhereItLandsModel, lineKind: LineKind): BoardTicketLineChoiceDocument {
  if (lineKind === 'main-line') return MAIN_LINE;
  if (model.choice.kind !== 'main-line') return model.choice;
  const [firstTrack] = model.existingTracks;
  if (model.proposal !== null || firstTrack === undefined) return newTrackChoiceOf(model);
  return { kind: 'track', epicKey: firstTrack.epicKey };
}

/** The track select's choice: a new track, or an existing track by its key. */
function choiceWithTrack(model: WhereItLandsModel, trackChoice: string): BoardTicketLineChoiceDocument {
  return trackChoice === NEW_TRACK_CHOICE ? newTrackChoiceOf(model) : { kind: 'track', epicKey: trackChoice };
}

/** A new track needs its key and its title; the forge judges whether the key is well formed. */
function choiceIsComplete(choice: BoardTicketLineChoiceDocument): boolean {
  return choice.kind !== 'new-track' || (choice.epicKey.trim() !== '' && choice.title.trim() !== '');
}

/** Save sends the line; Make ready sends it, then the ticket's ready, in that order. */
function commandsOf(ticketId: string, choice: BoardTicketLineChoiceDocument, readies: boolean): BoardCommandDocument[] {
  const { gaiaBoardCommand } = PAGE_CONTRACT_VERSIONS;
  const line: BoardTicketLineChoiceDocument = choice.kind === 'new-track'
    ? { ...choice, epicKey: choice.epicKey.trim(), title: choice.title.trim() }
    : choice;
  return [
    {
      boardCommandVersion: gaiaBoardCommand, kind: 'ticket-track-set', ticketIds: [ticketId], line
    },
    ...(readies ? [{ boardCommandVersion: gaiaBoardCommand, kind: 'ticket-ready', ticketIds: [ticketId] } as const] : []),
  ];
}

export const WhereItLandsModelUtil = Object.freeze({
  choiceOf,
  lineKindOf,
  choiceWithLineKind,
  choiceWithTrack,
  whereItLandsOf,
  branchNameOf,
  choiceIsComplete,
  commandsOf,
});
