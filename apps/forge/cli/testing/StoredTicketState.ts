/** A scratch board's stored state of one ticket, `ticket-states/<number>.json`, as a spec reads it back: its path, its text and its fields. */
import { readFileSync } from 'node:fs';

import { ticketStateFilePathOf } from '../../src/services/tracker/TicketStore.ts';
import { workspacePathsFor }     from '../../src/services/tracker/Workspace.ts';

const TICKET_NUMBER_PREFIX = /^(\d+)/;

/** A ticket's number, or the number a name of the ticket files before the states began with, such as `001-example.md`. */
function ticketNumberOf(reference: string): string {
  return TICKET_NUMBER_PREFIX.exec(reference)?.[1] ?? reference;
}

export function storedTicketStatePathIn(repositoryDirectory: string, reference: string): string {
  return ticketStateFilePathOf(workspacePathsFor(repositoryDirectory), ticketNumberOf(reference));
}

export function storedTicketStateTextIn(repositoryDirectory: string, reference: string): string {
  return readFileSync(storedTicketStatePathIn(repositoryDirectory, reference), 'utf8');
}

export function storedTicketStateIn(repositoryDirectory: string, reference: string): Record<string, unknown> {
  return JSON.parse(storedTicketStateTextIn(repositoryDirectory, reference)) as Record<string, unknown>;
}
