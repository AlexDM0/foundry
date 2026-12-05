/**
 * Gaia's ticket at Approve the code and the moves made by hand on a ticket, mapped out into the page's board contract field by field, so a
 * field the model gains reaches no page until it is mapped here.
 */
import type { BoardCodeChangeDocument, BoardTicketCodeApprovalDocument, BoardTicketMoveByHandDocument } from '../../../page/@types/board/BoardTicketDocuments.ts';
import type { BoardCodeChange, BoardTicketCodeApproval, BoardTicketMoveByHand }                         from '../../shared/@types/board/BoardTicket.ts';

function codeChangeOut(change: BoardCodeChange): BoardCodeChangeDocument {
  return {
    fromCommit: change.fromCommit,
    toCommit:   change.toCommit,
    commits:    change.commits.map((commit) => ({ commit: commit.commit, subject: commit.subject, authorName: commit.authorName })),
    files:      change.files.map((file) => ({ path: file.path, linesAdded: file.linesAdded, linesRemoved: file.linesRemoved })),
  };
}

function summaryOut(summary: NonNullable<BoardTicketCodeApproval['summary']>): NonNullable<BoardTicketCodeApprovalDocument['summary']> {
  return {
    branch:                  summary.branch,
    target:                  summary.target,
    branchCommit:            summary.branchCommit,
    commitsBehind:           summary.commitsBehind,
    change:                  summary.change === null ? null : codeChangeOut(summary.change),
    uncommittedPaths:        summary.uncommittedPaths === null ? null : [...summary.uncommittedPaths],
    descendsFromReviewStart: summary.descendsFromReviewStart,
  };
}

function askedAgainOut(askedAgain: NonNullable<BoardTicketCodeApproval['askedAgain']>): NonNullable<BoardTicketCodeApprovalDocument['askedAgain']> {
  return {
    because:        askedAgain.because,
    signedCommit:   askedAgain.signedCommit,
    putBeforeUser:  askedAgain.putBeforeUser,
    mergeCommit:    askedAgain.mergeCommit,
    changedLines:   askedAgain.changedLines,
    thresholdLines: askedAgain.thresholdLines,
    resolution:     askedAgain.resolution === null ? null : codeChangeOut(askedAgain.resolution),
  };
}

function bringUpGatesOut(bringUpGates: BoardTicketCodeApproval['bringUpGates']): BoardTicketCodeApprovalDocument['bringUpGates'] {
  return bringUpGates === null ? null : { phase: bringUpGates.phase, gates: bringUpGates.gates.map((gate) => ({ name: gate.name, standing: gate.standing })) };
}

function codeApprovalOut(approval: BoardTicketCodeApproval): BoardTicketCodeApprovalDocument {
  const { stall, reviewStart, abandonedBringUp } = approval;
  return {
    stage:            approval.stage,
    review:           approval.review,
    bringUpJobId:     approval.bringUpJobId,
    stall:            stall === null ? null : { jobId: stall.jobId, outcome: stall.outcome, cause: stall.cause },
    bringUpGates:     bringUpGatesOut(approval.bringUpGates),
    reviewStart:      reviewStart === null ? null : { how: reviewStart.how, commit: reviewStart.commit, startedAt: reviewStart.startedAt },
    askedAgain:       approval.askedAgain === null ? null : askedAgainOut(approval.askedAgain),
    abandonedBringUp: abandonedBringUp === null ? null : {
      because:         abandonedBringUp.because,
      resetTo:         abandonedBringUp.resetTo,
      leftAt:          abandonedBringUp.leftAt,
      commitsTakenOff: abandonedBringUp.commitsTakenOff,
      droppedPaths:    [...abandonedBringUp.droppedPaths],
    },
    signedCommit:  approval.signedCommit,
    movedByHandAt: approval.movedByHandAt,
    gates:         { greenPhase: approval.gates.greenPhase, greenIsCurrent: approval.gates.greenIsCurrent },
    summary:       approval.summary === null ? null : summaryOut(approval.summary),
    earlierNotes:  approval.earlierNotes.map((notes) => ({
      review: notes.review, fileName: notes.fileName, signedCommit: notes.signedCommit, signedAt: notes.signedAt
    })),
    offers: [...approval.offers],
  };
}

function moveByHandOut(move: BoardTicketMoveByHand): BoardTicketMoveByHandDocument {
  switch (move.move) {
    case 'move-past-hook':
      return {
        move: move.move, hookId: move.hookId, by: move.by, reason: move.reason, at: move.at
      };
    case 'accept-red':
      return {
        move: move.move, hookId: move.hookId, jobId: move.jobId, by: move.by, reason: move.reason, at: move.at
      };
    case 'move-past-approval':
      return {
        move: move.move, approval: move.approval, commit: move.commit, by: move.by, reason: move.reason, at: move.at
      };
  }
}

export const CodeApprovalDocumentMapUtil = Object.freeze({
  codeApprovalOut,
  moveByHandOut,
});
