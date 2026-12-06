/**
 * A ticket at Approve the code and the moves User made by hand on a ticket, mapped into the contract's board document. The stage's own
 * facts are set only in their stage; a green run is current only where git read the branch's tree as the one the run judged.
 */
import type {
  BoardBringUpGatesDocument,
  BoardCodeChangeDocument,
  BoardCodeSummaryDocument,
  BoardTicketCodeApprovalDocument,
  BoardTicketMoveByHandDocument
} from 'forge-contracts/BoardPageDocuments';

import type { TicketMoveByHand } from '../../../domain/tracker-model/ApprovalMovesByHand.ts';
import type {
  BringUpGateFacts,
  CodeApprovalFacts,
  CodeChange,
  CodeSummary
} from '../../@types/CodeApprovalParts.ts';

function changeOf(change: Readonly<CodeChange>): BoardCodeChangeDocument {
  return {
    fromCommit: change.fromCommit,
    toCommit:   change.toCommit,
    commits:    change.commits.map((commit) => ({ commit: commit.commit, subject: commit.subject, authorName: commit.authorName })),
    files:      change.files.map((file) => ({ path: file.path, linesAdded: file.linesAdded, linesRemoved: file.linesRemoved })),
  };
}

function summaryOf(summary: Readonly<CodeSummary>): BoardCodeSummaryDocument {
  return {
    branch:                  summary.branch,
    target:                  summary.target,
    branchCommit:            summary.branchReading.branchCommit,
    commitsBehind:           summary.branchReading.commitsBehind,
    change:                  summary.change === null ? null : changeOf(summary.change),
    uncommittedPaths:        summary.uncommittedPaths === null ? null : [...summary.uncommittedPaths],
    descendsFromReviewStart: summary.descendsFromReviewStart,
  };
}

function greenIsCurrentOf(facts: Readonly<CodeApprovalFacts>): boolean | null {
  const branchTree = facts.summary?.branchTree ?? null;
  return facts.greenTree === null || branchTree === null ? null : facts.greenTree === branchTree;
}

function bringUpGatesOf(gates: Readonly<BringUpGateFacts> | null): BoardBringUpGatesDocument | null {
  return gates === null ? null : { phase: gates.phase, gates: gates.gates.map((gate) => ({ name: gate.name, standing: gate.standing })) };
}

function codeApprovalOf(facts: Readonly<CodeApprovalFacts>): BoardTicketCodeApprovalDocument {
  const { standing } = facts;
  const { askedAgain, abandonedBringUp } = facts;
  return {
    stage:        standing.stage,
    review:       standing.review,
    bringUpJobId: standing.stage === 'bringing-up' || standing.stage === 'bring-up-stalled' ? standing.jobId : null,
    stall:        standing.stage === 'bring-up-stalled' ? { jobId: standing.jobId, outcome: standing.ending.outcome, cause: standing.ending.cause ?? null } : null,
    bringUpGates: bringUpGatesOf(facts.bringUpGates),
    reviewStart:  facts.reviewStart === null ? null : { how: facts.reviewStart.how, commit: facts.reviewStart.commit, startedAt: facts.reviewStart.startedAt },
    askedAgain:   askedAgain === null ? null : {
      because:        askedAgain.because,
      signedCommit:   askedAgain.signedCommit,
      putBeforeUser:  askedAgain.putBeforeUser,
      mergeCommit:    askedAgain.mergeCommit,
      changedLines:   askedAgain.changedLines,
      thresholdLines: askedAgain.thresholdLines,
      resolution:     askedAgain.resolution === null ? null : changeOf(askedAgain.resolution),
    },
    abandonedBringUp: abandonedBringUp === null ? null : {
      because:         abandonedBringUp.because,
      resetTo:         abandonedBringUp.resetTo,
      leftAt:          abandonedBringUp.leftAt,
      commitsTakenOff: abandonedBringUp.commitsTakenOff,
      droppedPaths:    [...abandonedBringUp.droppedPaths],
    },
    signedCommit:  standing.stage === 'signed-off' ? standing.signedCommit : null,
    movedByHandAt: standing.stage === 'moved-by-hand' ? standing.movedAt : null,
    gates:         { greenPhase: facts.greenTree === null ? null : facts.greenPhase, greenIsCurrent: greenIsCurrentOf(facts) },
    summary:       facts.summary === null ? null : summaryOf(facts.summary),
    earlierNotes:  facts.earlierNotes.map((notes) => ({
      review: notes.review, fileName: notes.fileName, signedCommit: notes.signedCommit, signedAt: notes.signedAt
    })),
    offers: [...facts.offers],
  };
}

function moveByHandOf(move: Readonly<TicketMoveByHand>): BoardTicketMoveByHandDocument {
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

export const CodeApprovalMappingUtil = Object.freeze({
  codeApprovalOf,
  moveByHandOf,
});
