/**
 * The refs that keep a ticket's recorded commits reachable as long as its record: `refs/<program>/kept/<tracker id>/<ticket number>/<commit>`,
 * made after the hold that wrote the entries, dropped before the record is removed, and made again by a sweep for a commit a keep missed.
 * A keep or a drop that fails is returned as a problem, never thrown: the flow goes on and the next sweep repairs it.
 */
import type { TicketNumber, TicketRecordEntry } from '../../domain/tracker-model/@types/TicketRecord.ts';
import { RecordedCommitUtil }                   from '../../domain/tracker-model/utils/RecordedCommitUtil.ts';
import type { GitRunFailure }                   from '../../lib/git/@types/GitProblem.ts';
import { KeptCommitRefs, type KeptRef }         from '../../lib/git/KeptCommitRefs.ts';
import { PRODUCT_NAMES }                        from '../../shared/constants/ProductNames.ts';

/** Every tracker's kept refs lie below it; no gate, landing or launch reads them. */
export const KEPT_COMMIT_REFS_ROOT = `refs/${PRODUCT_NAMES.PROGRAM}/kept/`;

export interface TicketCommitRefsPlace {
  /** Any folder of the repository: refs outside `refs/worktree/` are one set for the main checkout and every worktree. */
  repositoryDirectory: string;
  /** The tracker progress's id, which no branch namespace changes and no other tracker of the repository shares. */
  trackerId:           string;
}

export interface RecordedEntriesOfTicket {
  ticketNumber: TicketNumber;
  entries:      readonly TicketRecordEntry[];
}

export type CommitRefProblem =
  | { action: 'keep'; ticketNumber: TicketNumber; commit: string; failure: GitRunFailure }
  | { action: 'drop'; ticketNumber: TicketNumber; failure: GitRunFailure };

export interface TicketCommitRefs {
  /** Keeps each commit the entries name, the commit entries and the sign-offs of the code; entries that name none run no git. */
  keepRecordedCommits(tickets: readonly RecordedEntriesOfTicket[]): CommitRefProblem[];
  dropKeptCommitsOf(ticketNumber: TicketNumber): CommitRefProblem | null;
  /** The sweep: lists the tracker's kept refs once and keeps each commit a record names that has no ref at its own commit. */
  keepUnkeptCommits(records: readonly RecordedEntriesOfTicket[]): CommitRefProblem[];
}

export function createTicketCommitRefs(place: TicketCommitRefsPlace): TicketCommitRefs {
  const trackerPrefix = `${KEPT_COMMIT_REFS_ROOT}${place.trackerId}/`;
  const ticketPrefixOf = (ticketNumber: TicketNumber): string => `${trackerPrefix}${ticketNumber}/`;

  const keptRefsOf = (ticket: RecordedEntriesOfTicket, commits: readonly string[]): (KeptRef & { ticketNumber: TicketNumber })[] => (
    commits.map((commit) => ({ ticketNumber: ticket.ticketNumber, refName: `${ticketPrefixOf(ticket.ticketNumber)}${commit}`, commit }))
  );

  /** One transaction for all; when it fails, each ref alone, so a commit git lost blocks none but its own. */
  function keep(keptRefs: readonly (KeptRef & { ticketNumber: TicketNumber })[]): CommitRefProblem[] {
    const together = KeptCommitRefs.keepCommits(place.repositoryDirectory, keptRefs);
    if (together.verdict === 'kept') return [];
    if (keptRefs.length === 1) return keptRefs.map((keptRef) => ({
      action: 'keep', ticketNumber: keptRef.ticketNumber, commit: keptRef.commit, failure: together.problem
    }));
    return keptRefs.flatMap((keptRef) => keep([keptRef]));
  }

  function keepRecordedCommits(tickets: readonly RecordedEntriesOfTicket[]): CommitRefProblem[] {
    return keep(tickets.flatMap((ticket) => keptRefsOf(ticket, RecordedCommitUtil.commitsNamedBy(ticket.entries))));
  }

  function dropKeptCommitsOf(ticketNumber: TicketNumber): CommitRefProblem | null {
    const outcome = KeptCommitRefs.dropKeptRefs(place.repositoryDirectory, ticketPrefixOf(ticketNumber));
    return outcome.verdict === 'dropped' ? null : { action: 'drop', ticketNumber, failure: outcome.problem };
  }

  function keepUnkeptCommits(records: readonly RecordedEntriesOfTicket[]): CommitRefProblem[] {
    const named = records.map((record) => ({ record, commits: RecordedCommitUtil.commitsNamedBy(record.entries) })).filter(({ commits }) => commits.length > 0);
    if (named.length === 0) return [];
    const listing = KeptCommitRefs.keptRefsUnder(place.repositoryDirectory, trackerPrefix);
    if (listing.verdict === 'git-failed') {
      return named.flatMap(({ record, commits }) => commits.map((commit): CommitRefProblem => ({
        action: 'keep', ticketNumber: record.ticketNumber, commit, failure: listing.problem
      })));
    }
    // A ref whose target differs from the commit its name names was moved, and is kept again at its commit.
    const keptAtTheirCommit = new Set(listing.keptRefs.filter((keptRef) => keptRef.refName.endsWith(`/${keptRef.commit}`)).map((keptRef) => keptRef.refName));
    return keep(named.flatMap(({ record, commits }) => keptRefsOf(record, commits).filter((keptRef) => !keptAtTheirCommit.has(keptRef.refName))));
  }

  return { keepRecordedCommits, dropKeptCommitsOf, keepUnkeptCommits };
}
