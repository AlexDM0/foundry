/**
 * A track's page, `#epics/track/<key>`, as data: its card's facts, its kind and switch, its tickets and the gate set each ran, the delivered
 * dependencies it lacks, its Merge to main steps and its gates. The forge offers or refuses each command; a switch's regated tickets show first.
 */
import type { BoardDocument }                                              from '../../../@types/board/BoardDocument.ts';
import type { BoardEpicDocument, BoardTicketDocument, BoardTrackDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import {
  BOARD_GATE_PHASES,
  type BoardDisplayState,
  type BoardGatePhase,
  type BoardTicketGateSet,
  type BoardTrackKind
} from '../../../@types/board/BoardVocabulary.ts';
import type { BoardRoute }         from '../../../shared/BoardRouter.ts';
import { TrackChipUtil }           from '../../chips/TrackChipUtil.ts';
import { BoardRouteLinks }         from '../../shared/routing/BoardRouteLinks.ts';
import { DisplayStateWordingUtil } from '../../utils/DisplayStateWordingUtil.ts';
import {
  TrackCardModelUtil,
  type TrackCardModel,
  type TrackCardMoment,
  type TrackOfferModel
} from './TrackCardModel.ts';
import { TrackMergeStepsModel, type TrackMergeStepModel } from './TrackMergeStepsModel.ts';

export type TrackPageBoard = Pick<BoardDocument, 'page' | 'pipeline' | 'limits' | 'mergeQueue'>;

export interface TrackKindSwitchModel {
  readonly kind:              BoardTrackKind;
  readonly otherKind:         BoardTrackKind;
  /** "Switch to a proto-track". */
  readonly switchLabel:       string;
  /** The switch now, as the forge judges it. */
  readonly switchOffer:       TrackOfferModel;
  /** A switch after one of the track's tickets lands, which the forge takes while the track lands a ticket. */
  readonly afterTicketOffer:  TrackOfferModel;
  readonly cancelOffer:       TrackOfferModel;
  /** "Becomes a normal track after #226 lands"; `null` with no switch waiting. */
  readonly pendingText:       string | null;
  /** The track's tickets still to land, each a ticket the switch may wait for. */
  readonly afterTicketIds:    readonly string[];
  /** The tickets a switch regates: in progress, in review or queued. */
  readonly inFlightTicketIds: readonly string[];
}

export interface TrackTicketLine {
  readonly ticketId:    string;
  readonly title:       string;
  readonly stateToken:  BoardDisplayState;
  readonly stateLabel:  string;
  readonly gateSet:     BoardTicketGateSet;
  /** "the track's gates", "the board's gates", "an earlier gate set: regates" or "not gated yet". */
  readonly gateSetText: string;
  /** "merges the track to main" or "brings main in" for the track's own merge tickets. */
  readonly mergeText:   string | null;
}

export interface TrackGatesSummaryModel {
  /** "Runs its own gates." or "Runs the board's gates." */
  readonly text:      string;
  /** The gates each phase runs, in order: the track's own set for a proto-track, the board's for a normal one. */
  readonly phases:    readonly { readonly phase: BoardGatePhase; readonly gateNames: readonly string[] }[];
  readonly editRoute: BoardRoute | null;
}

export interface TrackPageModel {
  readonly card:            TrackCardModel;
  readonly kindSwitch:      TrackKindSwitchModel;
  readonly tickets:         readonly TrackTicketLine[];
  /** "#228 waits on #219, delivered to main after main last came into this track: Bring main in to build with it." */
  readonly dependencyNotes: readonly string[];
  readonly mergeSteps:      readonly TrackMergeStepModel[];
  readonly gates:           TrackGatesSummaryModel;
}

const IN_FLIGHT_STATUSES: ReadonlySet<string> = new Set(['in-progress', 'in-review']);

const GATE_SET_EARLIER_TEXT = 'an earlier gate set: regates';

const GATE_SET_NONE_YET_TEXT = 'not gated yet';

/** The Airlock step that lands a ticket on its line. */
const LANDING_PHASE = 'landing';

const MERGE_TEXTS = { 'merge-to-main': 'merges the track to main', 'bring-main-in': 'brings main in' } as const;

function otherKindOf(kind: BoardTrackKind): BoardTrackKind {
  return kind === 'proto' ? 'normal' : 'proto';
}

/** `current` worded by the track's kind: a proto-track's tickets ran its own gates, a normal track's the board's. */
function gateSetTextOf(gateSet: BoardTicketGateSet, kind: BoardTrackKind): string {
  if (gateSet === 'an-earlier-set') return GATE_SET_EARLIER_TEXT;
  if (gateSet === 'none-yet') return GATE_SET_NONE_YET_TEXT;
  return kind === 'proto' ? 'the track\'s gates' : 'the board\'s gates';
}

function trackTicketsOf(epic: BoardEpicDocument, board: TrackPageBoard): BoardTicketDocument[] {
  return epic.ticketIds.flatMap((ticketId) => board.page.tickets.find((ticket) => ticket.id === ticketId) ?? []);
}

function ticketLinesOf(epic: BoardEpicDocument, track: BoardTrackDocument, board: TrackPageBoard): TrackTicketLine[] {
  return trackTicketsOf(epic, board).map((ticket) => {
    const stateToken = board.page.facts.tickets.find((facts) => facts.ticketId === ticket.id)?.displayState ?? ticket.status;
    const gateSet = track.ticketGateSets.find((entry) => entry.ticketId === ticket.id)?.gateSet ?? 'none-yet';
    return {
      ticketId:    ticket.id,
      title:       ticket.title,
      stateToken,
      stateLabel:  DisplayStateWordingUtil.ticketStateLabelOf(stateToken, ticket.facts.reviewRound ?? board.limits.firstRepeatReviewRound, ticket),
      gateSet,
      gateSetText: gateSetTextOf(gateSet, track.kind),
      mergeText:   ticket.trackMerge === null ? null : MERGE_TEXTS[ticket.trackMerge],
    };
  });
}

/** A proto-track's in-flight tickets are the forge's; a normal track's are read from its tickets' statuses and the merge queue. */
function inFlightTicketIdsOf(epic: BoardEpicDocument, board: TrackPageBoard, queuedTicketIds: ReadonlySet<string>): string[] {
  const { applied } = board.pipeline;
  const level = applied.readingVerdict === 'readable' ? applied.trackLevels.find((candidate) => candidate.epicKey === epic.key) : undefined;
  if (level !== undefined) return [...level.inFlightTicketIds];
  return trackTicketsOf(epic, board).filter((ticket) => IN_FLIGHT_STATUSES.has(ticket.status) || queuedTicketIds.has(ticket.id)).map((ticket) => ticket.id);
}

/** The Airlock holds one of the track's tickets in its landing step, the one moment the forge refuses only an immediate switch. */
function trackIsLanding(epic: BoardEpicDocument, board: TrackPageBoard): boolean {
  return board.mergeQueue.targets.some(({ holder }) => holder?.phase === LANDING_PHASE && holder.ticketIds.some((ticketId) => epic.ticketIds.includes(ticketId)));
}

/** The forge serves the judgment of a switch now; while the track lands, only that switch is refused, so a later one stays offered. */
function afterTicketOfferOf(switchOffer: TrackOfferModel, epic: BoardEpicDocument, board: TrackPageBoard): TrackOfferModel {
  if (switchOffer.offered || !trackIsLanding(epic, board)) return switchOffer;
  return { kind: switchOffer.kind, offered: true, refusalText: null };
}

function kindSwitchOf(epic: BoardEpicDocument, track: BoardTrackDocument, board: TrackPageBoard, queuedTicketIds: ReadonlySet<string>): TrackKindSwitchModel {
  const otherKind = otherKindOf(track.kind);
  const switchOffer = TrackCardModelUtil.offerOf(track, 'track-kind-set');
  return {
    kind:              track.kind,
    otherKind,
    switchLabel:       `Switch to a ${TrackChipUtil.kindWordOf(otherKind).toLowerCase()}`,
    switchOffer,
    afterTicketOffer:  afterTicketOfferOf(switchOffer, epic, board),
    cancelOffer:       TrackCardModelUtil.offerOf(track, 'track-kind-switch-cancel'),
    pendingText:       TrackCardModelUtil.pendingSwitchTextOf(track),
    afterTicketIds:    trackTicketsOf(epic, board).filter((ticket) => ticket.trackMerge === null && track.unsettledTicketIds.includes(ticket.id)).map((ticket) => ticket.id),
    inFlightTicketIds: inFlightTicketIdsOf(epic, board, queuedTicketIds),
  };
}

function dependencyNotesOf(track: BoardTrackDocument): string[] {
  return track.dependenciesNotBroughtIn.map(({ ticketId, dependencyTicketId }) => (
    `#${ticketId} waits on #${dependencyTicketId}, delivered to main after main last came into this track: Bring main in to build with it.`
  ));
}

function gatesSummaryOf(epic: BoardEpicDocument, track: BoardTrackDocument, board: TrackPageBoard): TrackGatesSummaryModel {
  const { applied } = board.pipeline;
  if (applied.readingVerdict !== 'readable') return { text: 'The board has no pipeline yet.', phases: [], editRoute: null };
  const level = applied.trackLevels.find((candidate) => candidate.epicKey === epic.key);
  const ownSet = track.kind === 'proto' && level !== undefined ? level.gates.phases : null;
  const phaseOrders = ownSet ?? applied.pipeline.phases;
  return {
    text:      ownSet === null ? 'Runs the board\'s gates.' : 'Runs its own gates; its merge to main runs the board\'s merge gates.',
    phases:    BOARD_GATE_PHASES.map((phase) => ({ phase, gateNames: phaseOrders[phase] })),
    editRoute: track.kind === 'proto' ? BoardRouteLinks.trackPipelineRouteOf(epic.key) : { tab: 'pipeline', item: null },
  };
}

/** `null` for a key that names no track: a plain epic, a former track or an unknown key. */
function trackPageModelOf(board: TrackPageBoard, queuedTicketIds: readonly string[], epicKey: string, moment: TrackCardMoment): TrackPageModel | null {
  const epic = board.page.facts.epics.find((candidate) => candidate.key === epicKey);
  const track = epic?.track ?? null;
  const [card] = epic === undefined ? [] : TrackCardModelUtil.trackCardsOf([epic], moment);
  if (epic === undefined || track === null || card === undefined) return null;
  const queued = new Set(queuedTicketIds);
  const mergeTicket = track.mergeTicketId === null ? null : board.page.tickets.find((ticket) => ticket.id === track.mergeTicketId) ?? null;
  return {
    card,
    kindSwitch:      kindSwitchOf(epic, track, board, queued),
    tickets:         ticketLinesOf(epic, track, board),
    dependencyNotes: dependencyNotesOf(track),
    mergeSteps:      TrackMergeStepsModel.mergeStepsOf(track.branch, mergeTicket),
    gates:           gatesSummaryOf(epic, track, board),
  };
}

export const TrackPageModelUtil = Object.freeze({ gateSetTextOf, trackPageModelOf });
