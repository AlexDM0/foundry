/**
 * The refs that keep a ticket's recorded commits reachable as long as its record: `refs/<program>/kept/<tracker id>/<ticket number>/<commit>`,
 * made after the hold that wrote the entries, made again by the sweep for a commit a keep missed, and dropped before the record is removed.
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

  return { keepRecordedCommits, dropKeptCommitsOf };
}
