/** Which tickets another ticket still waits on, which are ready to claim, and whether a new dependency list would close a loop. */
import type { TicketPriority, TicketStatus }                                             from '../@types/Ticket.ts';
import type { TicketLine }                                                               from '../@types/Track.ts';
import { TICKET_STATUSES_THAT_CLOSE_A_TICKET, TICKET_STATUSES_THAT_SETTLE_A_DEPENDENCY } from '../constants/Statuses.ts';
import { TicketDefaultsUtil }                                                            from './TicketDefaultsUtil.ts';
import { TicketLineUtil }                                                                from './TicketLineUtil.ts';

/** A dependency's status and line, as the settling rule reads them. */
export interface DependencyStanding {
  status: TicketStatus;
  line:   TicketLine;
}

/**
 * A main-line dependency settles at `reviewed` for every dependent; a track ticket's `reviewed` means landed on its track, which settles
 * only a dependent on the same track, so any other line waits for its delivery to main.
 */
function dependencySettlesFor(dependency: DependencyStanding, dependentLine: TicketLine): boolean {
  if (!TICKET_STATUSES_THAT_SETTLE_A_DEPENDENCY.includes(dependency.status)) return false;
  if (dependency.status === 'delivered' || dependency.line.kind === 'main-line') return true;
  return TicketLineUtil.linesAreTheSame(dependency.line, dependentLine);
}

/** A dependency that is missing from `standingById` still counts as unsettled: a ticket nobody can see is not finished work. */
function unsettledDependenciesOf(dependsOn: readonly string[], standingById: ReadonlyMap<string, DependencyStanding>, dependentLine: TicketLine): string[] {
  return dependsOn.filter((dependencyId) => {
    const standing = standingById.get(dependencyId);
    return standing === undefined || !dependencySettlesFor(standing, dependentLine);
  });
}

/** Empty for a closed ticket, whose list is history: showing it as waiting would suggest work that is not coming. */
function waitingOnOf(
  ticket:        { status: TicketStatus; dependsOn?: readonly string[] },
  standingById:  ReadonlyMap<string, DependencyStanding>,
  dependentLine: TicketLine,
): string[] {
  if (TICKET_STATUSES_THAT_CLOSE_A_TICKET.includes(ticket.status)) return [];
  return unsettledDependenciesOf(ticket.dependsOn ?? [], standingById, dependentLine);
}

/** The loop as a list of ids from `ticketId` back to itself, or `null` when giving `ticketId` this list closes none. */
function dependencyLoopFrom(ticketId: string, dependsOn: readonly string[], dependsOnById: ReadonlyMap<string, readonly string[]>): string[] | null {
  const visited = new Set<string>();

  const pathBackTo = (currentId: string): string[] | null => {
    if (currentId === ticketId) return [currentId];
    if (visited.has(currentId)) return null;
    visited.add(currentId);
    for (const nextId of dependsOnById.get(currentId) ?? []) {
      const rest = pathBackTo(nextId);
      if (rest !== null) return [currentId, ...rest];
    }
    return null;
  };

  for (const dependencyId of dependsOn) {
    const path = pathBackTo(dependencyId);
    if (path !== null) return [ticketId, ...path];
  }
  return null;
}

interface ReadinessTicket {
  id:         string;
  status:     TicketStatus;
  line:       TicketLine;
  priority?:  TicketPriority;
  dependsOn?: readonly string[];
}

const PRIORITY_RANK: Record<TicketPriority, number> = { high: 0, normal: 1, low: 2 };

/** A ticket with no readiness position, readied before positions were logged or behind a clearing, ranks before every positioned one. */
const UNRECORDED_READINESS_POSITION = -1;

/**
 * The committed tickets whose every dependency settles for them, in the order to take them: by priority, then by readiness (the log
 * position that last put the ticket in the queue), then lowest id first. Priority only orders: a low ticket is as ready as any other.
 */
function readyTicketIdsOf(tickets: readonly ReadinessTicket[], readinessPositionByTicketId: ReadonlyMap<string, number> = new Map()): string[] {
  const standingById        = new Map(tickets.map((ticket) => [ticket.id, { status: ticket.status, line: ticket.line }]));
  const readinessPositionOf = (ticket: ReadinessTicket): number => readinessPositionByTicketId.get(ticket.id) ?? UNRECORDED_READINESS_POSITION;
  return tickets
    .filter((ticket) => ticket.status === 'committed' && unsettledDependenciesOf(ticket.dependsOn ?? [], standingById, ticket.line).length === 0)
    .sort((a, b) => (
      PRIORITY_RANK[TicketDefaultsUtil.ticketPriorityOf(a)] - PRIORITY_RANK[TicketDefaultsUtil.ticketPriorityOf(b)]
      || readinessPositionOf(a) - readinessPositionOf(b)
      || Number(a.id) - Number(b.id)
    ))
    .map((ticket) => ticket.id);
}

export const TicketDependencyUtil = {
  dependencySettlesFor,
  unsettledDependenciesOf,
  waitingOnOf,
  dependencyLoopFrom,
  readyTicketIdsOf,
} as const;
