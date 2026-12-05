/**
 * Who in a ticket's runs made each commit of a change, read from the starts and ends its record holds. A run made the commits after its
 * start up to its end, in the change's order; a run still open, a person's review among them, made the commits after its start that no
 * run started later made.
 */
import type { CommitMaker, CommitRecordedEntry, TicketRecordEntry } from '../@types/TicketRecord.ts';

/** A run that ends no commit names: a move by hand names a commit at an end only. */
type StartingMaker = Exclude<CommitMaker, { kind: 'by-hand' }>;

interface OpenRun {
  maker:         StartingMaker;
  startPosition: number;
}

/** One run's start and end: the same row, part, run identity and round, or for a person the same approval and review. */
function isSameRun(first: Readonly<CommitMaker>, second: Readonly<CommitMaker>): boolean {
  if (first.kind === 'person' && second.kind === 'person') return first.rowId === second.rowId && first.review === second.review;
  if (first.kind === 'person' || second.kind === 'person' || first.kind === 'by-hand' || second.kind === 'by-hand') return false;
  const partOf = (maker: Readonly<CommitMaker>): string | null => (maker.kind === 'airlock' ? maker.part : null);
  return first.kind === second.kind && first.rowId === second.rowId && partOf(first) === partOf(second)
    && first.runIdentity === second.runIdentity && first.round === second.round;
}

/**
 * Each commit of `commits`, oldest first, mapped to the run that made it; a commit no run covers is left out. `fromCommit` is where the
 * change starts, before its first commit; a start on a commit the change does not hold starts before it too.
 */
function makersOf(commits: readonly string[], fromCommit: string, entries: readonly TicketRecordEntry[]): Map<string, StartingMaker> {
  const positionOf = (commit: string): number | null => {
    if (commit === fromCommit) return -1;
    const position = commits.indexOf(commit);
    return position === -1 ? null : position;
  };
  const makers = new Map<string, StartingMaker>();
  const attribute = (run: Readonly<OpenRun>, endPosition: number): void => {
    for (let i = run.startPosition + 1; i <= endPosition; i += 1) {
      const commit = commits[i];
      if (commit !== undefined && !makers.has(commit)) makers.set(commit, run.maker);
    }
  };
  const openRuns: OpenRun[] = [];
  const closeRun = (matches: (run: Readonly<OpenRun>) => boolean, endCommit: string | null): void => {
    const index = openRuns.findLastIndex(matches);
    const [run] = index === -1 ? [] : openRuns.splice(index, 1);
    const endPosition = endCommit === null ? null : positionOf(endCommit);
    if (run !== undefined && endPosition !== null) attribute(run, endPosition);
  };
  for (const entry of entries) {
    if (entry.entry === 'sign-off' && entry.subject.kind === 'code') {
      const signedAtRowId = entry.approvalRowId;
      closeRun((run) => run.maker.kind === 'person' && run.maker.rowId === signedAtRowId, entry.version);
    }
    if (entry.entry !== 'commit-recorded') continue;
    const recorded: Readonly<CommitRecordedEntry> = entry;
    const { madeBy } = recorded;
    if (recorded.moment === 'start' && madeBy.kind !== 'by-hand') {
      openRuns.push({ maker: madeBy, startPosition: recorded.commit === null ? -1 : positionOf(recorded.commit) ?? -1 });
    }
    if (recorded.moment === 'end') closeRun((run) => isSameRun(run.maker, madeBy), recorded.commit);
  }
  // A run whose end the record lacks, as one that ended while its ticket's record was held, never takes a later run's commits.
  const newestStartFirst = openRuns.toReversed().toSorted((a, b) => b.startPosition - a.startPosition);
  for (const run of newestStartFirst) attribute(run, commits.length - 1);
  return makers;
}

export const CommitMakerUtil = Object.freeze({ isSameRun, makersOf });
