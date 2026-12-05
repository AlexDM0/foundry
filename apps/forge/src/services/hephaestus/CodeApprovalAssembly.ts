/**
 * What the board document says of a ticket at Approve the code: its standing from the Board, the records of its review from the log, its
 * green run from its row and what git tells of its branch, gathered as facts for the board document's mapper.
 */
import type {
  BringUpGatesOf,
  CodeApprovalFacts,
  CodeApprovalGitReads,
  CodeApprovalOffer
} from '../../adapters/@types/CodeApprovalParts.ts';
import type { CodeApprovalStanding, CodeBranchReading } from '../../domain/tracker-model/@types/CodeApproval.ts';
import type { LogRecord }                               from '../../domain/tracker-model/@types/LogRecord.ts';
import type { Task }                                    from '../../domain/tracker-model/@types/Task.ts';
import type { Board }                                   from '../../domain/tracker-model/Board.ts';
import { APPROVE_THE_CODE_STEP_KEY }                    from '../../domain/tracker-model/CodeApprovals.ts';
import { approvalMovePastIsOffered }                    from '../../domain/tracker-model/MoveOffers.ts';
import { FILE_NAME_OF_KEPT_BY_FORGE_FILE }              from '../../domain/tracker-model/constants/PipelineDefaults.ts';

export type CodeApprovalBoard = Pick<Board, 'ticketIsAtApproveTheCode' | 'codeApprovalStandingOf' | 'codeApprovalOffersOf'>;

/** Where git is not read for the board, the branch reads as unknown. */
const UNREAD_BRANCH: CodeBranchReading = { branchCommit: null, commitsBehind: null };

function notesFileNameOf(review: number): string {
  return FILE_NAME_OF_KEPT_BY_FORGE_FILE['code-approval-notes'].replace('*', String(review));
}

function recordsOfTicket(logRecords: readonly LogRecord[], ticketId: string): LogRecord[] {
  return logRecords.filter((record) => 'ticketId' in record && record.ticketId === ticketId);
}

/** The approvals of the code, each the notes of its review, numbered in the order they were made. */
function earlierNotesOf(records: readonly LogRecord[]): CodeApprovalFacts['earlierNotes'] {
  return records
    .flatMap((record) => (record.kind === 'sign-off' && record.fields.approval === APPROVE_THE_CODE_STEP_KEY && record.fields.file === null ? [record] : []))
    .map((record, index) => ({
      review: index + 1, fileName: notesFileNameOf(index + 1), signedCommit: record.fields.version, signedAt: record.at
    }));
}

/** The record of the review the standing names; a record of an earlier review never stands for this one. */
function reviewRecordOf<Kind extends 'code-review-started' | 'code-asked-again' | 'code-bring-up-abandoned'>(
  records: readonly LogRecord[], kind: Kind, review: number,
): Extract<LogRecord, { kind: Kind }> | null {
  const found = records.findLast((record): record is Extract<LogRecord, { kind: Kind }> => record.kind === kind && record.fields.review === review);
  return found ?? null;
}

function askedAgainOf(records: readonly LogRecord[], standing: Readonly<CodeApprovalStanding>, gitReads: CodeApprovalGitReads | null): CodeApprovalFacts['askedAgain'] {
  const record = reviewRecordOf(records, 'code-asked-again', standing.review);
  if (record === null) return null;
  const { fields } = record;
  return {
    because:        fields.because,
    signedCommit:   fields.signedCommit,
    putBeforeUser:  fields.putBeforeUser,
    mergeCommit:    fields.mergeCommit,
    changedLines:   fields.changedLines ?? null,
    thresholdLines: fields.thresholdLines ?? null,
    resolution:     gitReads === null || fields.mergeCommit === null ? null : gitReads.resolutionOf(fields.signedCommit, fields.mergeCommit, fields.putBeforeUser),
  };
}

/** What a board read may read beyond the Board and its log: git, and a bring-up's job folder; each absent reads as unknown. */
export interface CodeApprovalReads {
  gitReads:       CodeApprovalGitReads | null;
  bringUpGatesOf: BringUpGatesOf | null;
}

/** The facts of a ticket at Approve the code; `null` for any other ticket. Git and a job folder are read only where their reads are given. */
function codeApprovalFactsOf(
  board: CodeApprovalBoard, logRecords: readonly LogRecord[], ticketId: string, ownRow: Readonly<Task> | undefined, reads: Readonly<CodeApprovalReads>,
): CodeApprovalFacts | null {
  const { gitReads, bringUpGatesOf } = reads;
  if (!board.ticketIsAtApproveTheCode(ticketId)) return null;
  const branchReading = gitReads?.branchReadingOf(ticketId) ?? UNREAD_BRANCH;
  const standing = board.codeApprovalStandingOf(ticketId, branchReading);
  const records = recordsOfTicket(logRecords, ticketId);
  const started = standing.stage === 'in-review' ? reviewRecordOf(records, 'code-review-started', standing.review) : null;
  const abandoned = reviewRecordOf(records, 'code-bring-up-abandoned', standing.review);
  const offers: CodeApprovalOffer[] = [
    ...board.codeApprovalOffersOf(standing),
    ...(approvalMovePastIsOffered(APPROVE_THE_CODE_STEP_KEY, standing.stage) ? ['ticket-approval-move-past' as const] : []),
  ];
  return {
    standing,
    reviewStart:  started === null ? null : { how: started.fields.how, commit: started.fields.commit, startedAt: started.at },
    askedAgain:   askedAgainOf(records, standing, gitReads),
    bringUpGates: (standing.stage === 'bringing-up' || standing.stage === 'bring-up-stalled') && standing.jobId !== null && bringUpGatesOf !== null
      ? bringUpGatesOf(standing.jobId) : null,
    abandonedBringUp: abandoned === null ? null : {
      because:         abandoned.fields.because,
      resetTo:         abandoned.fields.resetTo,
      leftAt:          abandoned.fields.leftAt,
      commitsTakenOff: abandoned.fields.commitsTakenOff,
      droppedPaths:    abandoned.fields.droppedPaths,
    },
    greenPhase:   ownRow?.greenPhase ?? null,
    greenTree:    ownRow?.greenTree ?? null,
    summary:      gitReads === null ? null : gitReads.summaryOf(ticketId, branchReading, started?.fields.commit ?? null),
    earlierNotes: earlierNotesOf(records),
    offers,
  };
}

export const CodeApprovalAssembly = Object.freeze({
  codeApprovalFactsOf,
  movePastIsOffered: approvalMovePastIsOffered,
});
