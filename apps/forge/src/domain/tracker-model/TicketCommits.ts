/**
 * The commits of a ticket: each start and end of a round of a run that can change the code, queued once as an entry of the ticket's record
 * in the Board's change, so the tracker pipeline writes it with the change and keeps its commit reachable after the hold.
 */
import type {
  CommitMaker,
  CommitRecordedEntry,
  ReturnedWorkSource,
  RunCommitMaker,
  TicketRecordEntry
} from './@types/TicketRecord.ts';
import type { BoardRecords }        from './BoardRecords.ts';
import type { TicketArtifactMoves } from './TicketArtifactMoves.ts';
import { RecordedCommitUtil }       from './utils/RecordedCommitUtil.ts';

interface CommitOfARound {
  ticketId: string;
  /** Null where there was no commit to read; anything but a full object name is recorded as null, so the record stays readable. */
  commit:   string | null;
}

/** A start names the source of returned work, an end never does; a move by hand records only the commit it ended on. */
export type CommitRecordRequest = CommitOfARound & (
  | { moment: 'start'; madeBy: Exclude<CommitMaker, { kind: 'by-hand' }>; returnedBy: ReturnedWorkSource | null }
  | { moment: 'end'; madeBy: CommitMaker; returnedBy: null }
);

type PersonCommitMaker = Extract<CommitMaker, { kind: 'person' }>;

function makerIsARun(maker: CommitMaker): maker is RunCommitMaker {
  return 'runIdentity' in maker;
}

/** One round of one run, whichever job ran it: a job that replaces another carries its run identity and round on. */
function sameRoundOfTheSameRun(recorded: RunCommitMaker, requested: RunCommitMaker): boolean {
  const partOf = (maker: RunCommitMaker): string | null => (maker.kind === 'airlock' ? maker.part : null);
  return recorded.kind === requested.kind && recorded.rowId === requested.rowId && partOf(recorded) === partOf(requested)
    && recorded.runIdentity === requested.runIdentity && recorded.round === requested.round;
}

/** A person's run at its row reads as started or ended by its last entry there; a sign-off of the code at the row ends it too. */
function lastMomentOfAPersonRun(entries: readonly TicketRecordEntry[], maker: PersonCommitMaker): 'start' | 'end' | null {
  for (const entry of entries.toReversed()) {
    if (entry.entry === 'sign-off' && entry.subject.kind === 'code' && entry.approvalRowId === maker.rowId) return 'end';
    if (entry.entry === 'commit-recorded' && entry.madeBy.kind === 'person' && entry.madeBy.rowId === maker.rowId) return entry.moment;
  }
  return null;
}

function momentIsRecordedAlready(entries: readonly TicketRecordEntry[], request: CommitRecordRequest): boolean {
  const { madeBy } = request;
  if (madeBy.kind === 'person') return lastMomentOfAPersonRun(entries, madeBy) === request.moment;
  if (!makerIsARun(madeBy)) return false;
  return entries.some((entry) => (
    entry.entry === 'commit-recorded' && entry.moment === request.moment && makerIsARun(entry.madeBy) && sameRoundOfTheSameRun(entry.madeBy, madeBy)
  ));
}

/** Each row whose person run is open: its last person entry is a start no sign-off of the code at the row followed, with that start's review. */
function openPersonRunsOf(entries: readonly TicketRecordEntry[]): PersonCommitMaker[] {
  const lastByRow = new Map<string, PersonCommitMaker | null>();
  for (const entry of entries) {
    if (entry.entry === 'sign-off' && entry.subject.kind === 'code') lastByRow.set(entry.approvalRowId, null);
    if (entry.entry === 'commit-recorded' && entry.madeBy.kind === 'person') lastByRow.set(entry.madeBy.rowId, entry.moment === 'start' ? entry.madeBy : null);
  }
  return [...lastByRow.values()].filter((maker): maker is PersonCommitMaker => maker !== null);
}

export class TicketCommits {
  constructor(
    private readonly records: BoardRecords,
    private readonly artifactMoves: TicketArtifactMoves,
  ) {}

  /**
   * Queues one start or end of a round, and nothing when the record, as read or as this change queued it, holds that moment already, so a
   * hold that runs again adds nothing; a held ticket refuses it as every write to its files.
   */
  recordCommit(request: CommitRecordRequest, at: string): void {
    const record = this.artifactMoves.requireUsableRecord(request.ticketId);
    if (momentIsRecordedAlready(record.entries, request)) return;
    const entry: CommitRecordedEntry = {
      entry:      'commit-recorded',
      moment:     request.moment,
      madeBy:     request.madeBy,
      commit:     RecordedCommitUtil.commitNameIsFull(request.commit) ? request.commit : null,
      returnedBy: request.returnedBy,
      at,
    };
    this.records.queueArtifactWrites(request.ticketId, [], [entry]);
  }

  /** As `recordCommit`, for a move the flow or User makes on its own: a held ticket keeps no entry, and the move goes on. */
  recordCommitWhereUsable(request: CommitRecordRequest, at: string): void {
    if (this.records.ticketRecordOf(request.ticketId) === null) return;
    this.recordCommit(request, at);
  }

  /** The person runs of the ticket that started and have neither an end nor a sign-off of the code, as the change sees the record. */
  openPersonRunsOf(ticketId: string): PersonCommitMaker[] {
    const record = this.records.ticketRecordOf(ticketId);
    return record === null ? [] : openPersonRunsOf(record.entries);
  }

  /** A run of User's that ends with no sign-off of the code, a move by hand or an abandon, ends at the branch's commit then. */
  endOpenPersonRuns(ticketId: string, commit: string | null, at: string): void {
    for (const maker of this.openPersonRunsOf(ticketId)) {
      this.recordCommitWhereUsable({
        ticketId, moment: 'end', madeBy: maker, commit, returnedBy: null
      }, at);
    }
  }
}
