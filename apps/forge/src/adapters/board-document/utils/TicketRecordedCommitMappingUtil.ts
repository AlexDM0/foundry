/** The `commit-recorded` entries of a ticket's record mapped into the board document's ticket, in the order the record holds them. */
import type { BoardTicketRecordedCommitDocument, RecordedCommitMakerDocument, ReturnedWorkSourceDocument } from 'forge-contracts/BoardPageDocuments';

import type {
  CommitMaker,
  CommitRecordedEntry,
  ReturnedWorkSource,
  TicketRecord
} from '../../../domain/tracker-model/@types/TicketRecord.ts';

function recordedCommitMakerOf(maker: Readonly<CommitMaker>): RecordedCommitMakerDocument {
  switch (maker.kind) {
    case 'step':
      return {
        kind: 'step', step: maker.rowId, round: maker.round, jobId: maker.jobId
      };
    case 'hook':
      return {
        kind: 'hook', hookId: maker.rowId, round: maker.round, jobId: maker.jobId
      };
    case 'bring-up':
      return { kind: 'bring-up', round: maker.round, jobId: maker.jobId };
    case 'airlock':
      return {
        kind: 'airlock', part: maker.part, round: maker.round, jobId: maker.jobId
      };
    case 'person':
      return {
        kind: 'person', approval: maker.rowId, review: maker.review, userId: maker.userId
      };
    case 'by-hand':
      return { kind: 'by-hand', move: maker.move, userId: maker.userId };
  }
}

function returnedWorkSourceOf(source: Readonly<ReturnedWorkSource>): ReturnedWorkSourceDocument {
  return source.kind === 'row' ? { kind: 'row', rowId: source.rowId } : { kind: 'customs' };
}

function recordedCommitOf(entry: Readonly<CommitRecordedEntry>): BoardTicketRecordedCommitDocument {
  return {
    moment:     entry.moment,
    madeBy:     recordedCommitMakerOf(entry.madeBy),
    commit:     entry.commit,
    returnedBy: entry.returnedBy === null ? null : returnedWorkSourceOf(entry.returnedBy),
    at:         entry.at,
  };
}

/** None for a record that cannot be used, which `null` stands for. */
function recordedCommitsOf(record: Readonly<TicketRecord> | null): BoardTicketRecordedCommitDocument[] {
  return (record?.entries ?? []).flatMap((entry) => (entry.entry === 'commit-recorded' ? [recordedCommitOf(entry)] : []));
}

export const TicketRecordedCommitMappingUtil = Object.freeze({ recordedCommitOf, recordedCommitsOf });
