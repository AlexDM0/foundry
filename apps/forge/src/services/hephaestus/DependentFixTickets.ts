/**
 * The tickets of the dependents that a crossing ticket's package change breaks. Each is filed on the crossing ticket's track and waits on
 * it; the track's Merge to main lands them on the main line together and gates the dependents there. A package build of a crossing ticket
 * on a track leaves out the gates of the dependents whose fix tickets are on its track.
 */
import { TicketAcceptanceUtil }  from '../../adapters/tickets/utils/TicketAcceptanceUtil.ts';
import type { LogRecord }        from '../../domain/tracker-model/@types/LogRecord.ts';
import type { EntityKey }        from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }            from '../../domain/tracker-model/Board.ts';
import type { BoardTransaction } from '../tracker/BoardTransaction.ts';

/** What the fix ticket of a dependent is worded from. */
export interface DependentFixFacts {
  ticketId:        string;
  ticketBranch:    string;
  homeEntity:      EntityKey;
  packageEntity:   EntityKey;
  dependentEntity: EntityKey;
  /** The epic key of the track the fix ticket is filed on. */
  track:           string;
}

export interface DependentFixWording {
  title:              string;
  body:               string;
  /** The title of the new track a crossing ticket on no track is put on. */
  crossingTrackTitle: string;
}

export interface DependentFixContext {
  dependentFixWordingOf: (facts: DependentFixFacts) => DependentFixWording;
  ticketBranchOf:        (ticketId: string) => string;
}

/** A crossing ticket on no track is put on a new track named after it, `crossing-<id>`, whose branch is `track-crossing-<id>`. */
export const CROSSING_TRACK_KEY_PREFIX = 'crossing-';

/** The first ordinal a later crossing track of the same ticket takes when `crossing-<id>` names an epic already, a former track. */
const FIRST_LATER_CROSSING_TRACK_ORDINAL = 2;

function ticketOf(board: Board, ticketId: string) {
  return board.tickets().find((ticket) => ticket.frontmatter.id === ticketId);
}

/** Of `dependents`, those with a ticket on the crossing ticket's track that is not abandoned; none for a ticket on no track. */
function dependentsFixedOnTrackOf(board: Board, ticketId: string, dependents: readonly EntityKey[]): EntityKey[] {
  const track = board.trackOfTicket(ticketId);
  if (track === null) return [];
  const fixedEntities = new Set(board.tickets()
    .filter(({ frontmatter }) => frontmatter.id !== ticketId && frontmatter.status !== 'abandoned' && board.trackOfTicket(frontmatter.id) === track)
    .flatMap(({ frontmatter }) => frontmatter.entity ?? []));
  return dependents.filter((entityKey) => fixedEntities.has(entityKey));
}

/** `crossing-<id>`, or `crossing-<id>-<n>` with the lowest `n` from 2 that names no epic, so a former crossing track never collides. */
function crossingTrackKeyOf(board: Board, ticketId: string): string {
  const firstKey = `${CROSSING_TRACK_KEY_PREFIX}${ticketId}`;
  if (board.epicByKey(firstKey) === undefined) return firstKey;
  let ordinal = FIRST_LATER_CROSSING_TRACK_ORDINAL;
  while (board.epicByKey(`${firstKey}-${ordinal}`) !== undefined) ordinal += 1;
  return `${firstKey}-${ordinal}`;
}

/**
 * User chose to fix the dependent on a track: a crossing ticket on no track goes on a new track of its own, and the dependent's fix ticket
 * is filed on the crossing ticket's track, waiting on it, submitted at once. The track's Merge to main gates the dependent on the main line.
 * A dependent that already has a ticket on the track gets no second one, so acting on the answer again files nothing.
 */
function fileFixTicket(change: BoardTransaction, context: DependentFixContext, crossing: { ticketId: string; dependentEntity: EntityKey }): readonly LogRecord[] {
  const { board, at } = change;
  const { ticketId, dependentEntity } = crossing;
  const ticket = ticketOf(board, ticketId);
  const homeEntity = ticket?.frontmatter.entity;
  const packageEntity = board.ticketStageOf(ticketId)?.entity;
  if (ticket === undefined || homeEntity === undefined || packageEntity === undefined) return [];
  const trackOfTheTicket = board.trackOfTicket(ticketId);
  const track = trackOfTheTicket ?? crossingTrackKeyOf(board, ticketId);
  const wording = context.dependentFixWordingOf({
    ticketId, ticketBranch: context.ticketBranchOf(ticketId), homeEntity, packageEntity, dependentEntity, track
  });
  const placed = trackOfTheTicket === null ? board.putStartedTicketOnNewTrack(ticketId, track, wording.crossingTrackTitle, at).logged : [];
  if (dependentsFixedOnTrackOf(board, ticketId, [dependentEntity]).length > 0) return placed;
  const fix = change.records.newTicket({
    title: wording.title, type: 'ticket', bodyFor: () => wording.body, at
  });
  fix.frontmatter.entity    = dependentEntity;
  fix.frontmatter.dependsOn = [ticketId];
  const fixTicketId = fix.frontmatter.id;
  return [
    ...placed,
    ...board.fileTicket(fix, at, track).logged,
    ...board.submitDraftTickets([fixTicketId], TicketAcceptanceUtil.readinessGapsOf, at).logged,
    ...board.recordDependentFixFiled(ticketId, { entity: dependentEntity, fixTicketIds: [fixTicketId] }, at).logged,
  ];
}

export const DependentFixTickets = Object.freeze({ dependentsFixedOnTrackOf, fileFixTicket });
