/**
 * A forge's ticket at Approve the code and the moves made by hand on a ticket, mapped into Gaia's board model: the stage and its facts, what
 * git told of the branch, the change an agent made at the merge, the notes of earlier reviews and the moves the forge takes now.
 */
import type { BoardCodeChangeDocument, BoardTicketCodeApprovalDocument, BoardTicketMoveByHandDocument } from 'forge-contracts/BoardPageDocuments';

import type { BoardCodeChange, BoardTicketCodeApproval, BoardTicketMoveByHand } from '../../../shared/@types/board/BoardTicket.ts';
import { VocabularyMapUtil }                                                    from './VocabularyMapUtil.ts';

const VOCABULARIES = VocabularyMapUtil.vocabularies;

function codeChangeOf(change: BoardCodeChangeDocument): BoardCodeChange {
  return {
    fromCommit: change.fromCommit,
    toCommit:   change.toCommit,
    commits:    change.commits.map((commit) => ({ commit: commit.commit, subject: commit.subject, authorName: commit.authorName })),
    files:      change.files.map((file) => ({ path: file.path, linesAdded: file.linesAdded, linesRemoved: file.linesRemoved })),
  };
}

function reviewStartOf(reviewStart: NonNullable<BoardTicketCodeApprovalDocument['reviewStart']>): NonNullable<BoardTicketCodeApproval['reviewStart']> {
  return { how: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.codeReviewStart, reviewStart.how), commit: reviewStart.commit, startedAt: reviewStart.startedAt };
}

function codeApprovalOf(approval: BoardTicketCodeApprovalDocument): BoardTicketCodeApproval {
  const {
    summary, askedAgain, abandonedBringUp, reviewStart
  } = approval;
  return {
    stage:        VocabularyMapUtil.gaiaValueOf(VOCABULARIES.codeApprovalStage, approval.stage),
    review:       approval.review,
    bringUpJobId: approval.bringUpJobId,
    stall:        approval.stall === null ? null : { jobId: approval.stall.jobId, outcome: approval.stall.outcome, cause: approval.stall.cause },
    bringUpGates: approval.bringUpGates === null ? null : {
      phase: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.gatePhase, approval.bringUpGates.phase),
      gates: approval.bringUpGates.gates.map((gate) => ({ name: gate.name, standing: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.bringUpGateStanding, gate.standing) })),
    },
    reviewStart: reviewStart === null ? null : reviewStartOf(reviewStart),
    askedAgain:  askedAgain === null ? null : {
      because:        VocabularyMapUtil.gaiaValueOf(VOCABULARIES.codeAskedAgainCause, askedAgain.because),
      signedCommit:   askedAgain.signedCommit,
      putBeforeUser:  askedAgain.putBeforeUser,
      mergeCommit:    askedAgain.mergeCommit,
      changedLines:   askedAgain.changedLines,
      thresholdLines: askedAgain.thresholdLines,
      resolution:     askedAgain.resolution === null ? null : codeChangeOf(askedAgain.resolution),
    },
    abandonedBringUp: abandonedBringUp === null ? null : {
      because:         VocabularyMapUtil.gaiaValueOf(VOCABULARIES.bringUpAbandonCause, abandonedBringUp.because),
      resetTo:         abandonedBringUp.resetTo,
      leftAt:          abandonedBringUp.leftAt,
      commitsTakenOff: abandonedBringUp.commitsTakenOff,
      droppedPaths:    [...abandonedBringUp.droppedPaths],
    },
    signedCommit:  approval.signedCommit,
    movedByHandAt: approval.movedByHandAt,
    gates:         {
      greenPhase:     VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.gatePhase, approval.gates.greenPhase),
      greenIsCurrent: approval.gates.greenIsCurrent,
    },
    summary: summary === null ? null : {
      branch:                  summary.branch,
      target:                  summary.target,
      branchCommit:            summary.branchCommit,
      commitsBehind:           summary.commitsBehind,
      change:                  summary.change === null ? null : codeChangeOf(summary.change),
      uncommittedPaths:        summary.uncommittedPaths === null ? null : [...summary.uncommittedPaths],
      descendsFromReviewStart: VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.commitDescent, summary.descendsFromReviewStart),
    },
    earlierNotes: approval.earlierNotes.map((notes) => ({
      review: notes.review, fileName: notes.fileName, signedCommit: notes.signedCommit, signedAt: notes.signedAt
    })),
    offers: VocabularyMapUtil.gaiaValuesOf(VOCABULARIES.codeApprovalOffer, approval.offers),
  };
}

function moveByHandOf(move: BoardTicketMoveByHandDocument): BoardTicketMoveByHand {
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

export const CodeApprovalMapUtil = Object.freeze({
  codeApprovalOf,
  moveByHandOf,
});
