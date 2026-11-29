/** The one rule for where a ticket lands and where its fresh worktree forks off, read from its epics and their track marks. */
import type { TicketFrontmatter } from '../@types/Ticket.ts';
import type { TicketLine }        from '../@types/Track.ts';

/** The branch names a line resolves to: the main line, and the prefix of every track branch (the namespace and `track-`). */
export interface LineBranches {
  mainLine:          string;
  trackBranchPrefix: string;
}

function trackEpicKeysAmong(epicKeys: readonly string[], trackEpicKeys: ReadonlySet<string>): string[] {
  return epicKeys.filter((epicKey) => trackEpicKeys.has(epicKey));
}

/**
 * The first track epic in the ticket's `epics` order, or the main line; `trackEpicKeys` holds every epic that carries a mark. Total: a
 * closed ticket of history that names two track epics reads the first, since the Board refuses every write that would make one.
 */
function lineOfTicket(frontmatter: Pick<TicketFrontmatter, 'epics' | 'trackMerge'>, trackEpicKeys: ReadonlySet<string>): TicketLine {
  const [epicKey] = trackEpicKeysAmong(frontmatter.epics ?? [], trackEpicKeys);
  if (epicKey === undefined) return { kind: 'main-line' };
  return frontmatter.trackMerge === undefined ? { kind: 'track', epicKey } : { kind: 'track', epicKey, merge: frontmatter.trackMerge };
}

function trackBranchOf(epicKey: string, branches: LineBranches): string {
  return `${branches.trackBranchPrefix}${epicKey}`;
}

function targetBranchOf(line: TicketLine, branches: LineBranches): string {
  if (line.kind === 'main-line' || line.merge === 'merge-to-main') return branches.mainLine;
  return trackBranchOf(line.epicKey, branches);
}

function baseBranchOf(line: TicketLine, branches: LineBranches): string {
  return line.kind === 'main-line' ? branches.mainLine : trackBranchOf(line.epicKey, branches);
}

/** Two lines are one when they name the same track or are both the main line; a merge kind never separates them. */
function linesAreTheSame(firstLine: TicketLine, secondLine: TicketLine): boolean {
  if (firstLine.kind === 'main-line' || secondLine.kind === 'main-line') return firstLine.kind === secondLine.kind;
  return firstLine.epicKey === secondLine.epicKey;
}

export const TicketLineUtil = Object.freeze({
  lineOfTicket,
  trackEpicKeysAmong,
  /** The main line, but for a track ticket that is no merge-to-main ticket: its track branch. */
  targetBranchOf,
  /** The main line, but for every track ticket, the merge-to-main ticket included: its track branch. */
  baseBranchOf,
  linesAreTheSame,
});
