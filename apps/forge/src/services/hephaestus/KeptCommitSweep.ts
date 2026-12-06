/**
 * The sweep that keeps every recorded commit reachable: at Hephaestus's first pass, and at the pass after a write logged a commit it did not
 * keep, it reads the record of every ticket, delivered and abandoned ones included, and keeps every commit a record names under its ref.
 */
import type { Board }                                           from '../../domain/tracker-model/Board.ts';
import { RecordedCommitUtil }                                   from '../../domain/tracker-model/utils/RecordedCommitUtil.ts';
import { type RecordedEntriesOfTicket, createTicketCommitRefs } from '../artifact-storage/TicketCommitRefs.ts';
import type { BoardStore }                                      from '../store/BoardStore.ts';
import { projectLocationOf }                                    from '../tracker/ProjectLocation.ts';
import type { Workspace }                                       from '../tracker/Workspace.ts';

export interface KeptCommitSweep {
  /** Sweeps at the first call, then only when the board logged a commit not kept since the last sweep. */
  sweepWhenDue: (board: Pick<Board, 'logRecordsSoFar'>) => Promise<void>;
}

function notKeptCountOf(board: Pick<Board, 'logRecordsSoFar'>): number {
  return board.logRecordsSoFar().filter((record) => record.kind === 'recorded-commit-not-kept').length;
}

export function createKeptCommitSweep(boardStore: Pick<BoardStore, 'reads'>, workspace: Workspace): KeptCommitSweep {
  let notKeptCountAtTheLastSweep: number | null = null;

  async function recordedEntriesOfEveryTicket(): Promise<{ trackerId: string; records: RecordedEntriesOfTicket[] } | null> {
    const reading = boardStore.reads.readBoard();
    if (reading.verdict !== 'readable') return null;
    const ticketArtifacts = boardStore.reads.ticketArtifacts();
    const records: RecordedEntriesOfTicket[] = [];
    for (const ticket of reading.contents.listing.tickets) {
      const recordReading = await ticketArtifacts.readTicketRecord(ticket.frontmatter.id);
      if (recordReading.verdict === 'read') records.push({ ticketNumber: ticket.frontmatter.id, entries: recordReading.record.entries });
    }
    return { trackerId: reading.contents.progress.trackerId, records };
  }

  /** A keep this sweep misses is not logged again: the write that missed it logged it, and the next start sweeps once more. */
  async function sweepWhenDue(board: Pick<Board, 'logRecordsSoFar'>): Promise<void> {
    const notKeptCount = notKeptCountOf(board);
    if (notKeptCountAtTheLastSweep !== null && notKeptCount <= notKeptCountAtTheLastSweep) return;
    notKeptCountAtTheLastSweep = notKeptCount;
    const every = await recordedEntriesOfEveryTicket();
    if (every === null || every.records.every((record) => RecordedCommitUtil.commitsNamedBy(record.entries).length === 0)) return;
    const repositoryDirectory = projectLocationOf(workspace.rootDirectory).repositoryRoot;
    // One transaction keeps them all, a ref already at its commit left as it is; a listing first would name the tracker in a call of its own.
    createTicketCommitRefs({ repositoryDirectory, trackerId: every.trackerId }).keepRecordedCommits(every.records);
  }

  return { sweepWhenDue };
}
