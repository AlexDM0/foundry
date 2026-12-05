/**
 * Maps a ticket's spec and plan, as Gaia holds them, out to the page's `GaiaTicketDocumentsDocument`, key by key, so a key the model gains
 * reaches the page only when the contract names it; and the edit session's messages and proposals a ticket's artifacts carry too. The
 * Markdown leaves as its source text: the page parses it and draws it as text.
 */
import type {
  BoardCommentAnchorDocument,
  BoardDocumentApprovalDocument,
  BoardDocumentMessageDocument,
  BoardDocumentProposalDocument,
  BoardDocumentVersionDocument,
  BoardLineRangeDocument,
  BoardTicketDocumentDocument,
  GaiaTicketDocumentsDocument,
} from '../../../page/@types/board/TicketDocumentsDocument.ts';
import type {
  BoardCommentAnchor,
  BoardDocumentApproval,
  BoardDocumentMessage,
  BoardDocumentProposal,
  BoardDocumentVersion,
  BoardLineRange,
  BoardTicketDocument,
  BoardTicketDocuments,
} from '../../shared/@types/board/TicketDocuments.ts';
import { PAGE_CONTRACT_VERSIONS } from '../../shared/constants/PageContractVersions.ts';

function lineRangeOut(range: BoardLineRange): BoardLineRangeDocument {
  return { from: range.from, to: range.to };
}

function nullableLineRangeOut(range: BoardLineRange | null): BoardLineRangeDocument | null {
  return range === null ? null : lineRangeOut(range);
}

function versionOut(version: BoardDocumentVersion): BoardDocumentVersionDocument {
  return {
    number:      version.number,
    contentHash: version.contentHash,
    author:      version.author,
    jobId:       version.jobId,
    at:          version.at,
  };
}

function approvalOut(approval: BoardDocumentApproval): BoardDocumentApprovalDocument {
  return {
    number:            approval.number,
    contentHash:       approval.contentHash,
    by:                approval.by,
    at:                approval.at,
    onSpecNumber:      approval.onSpecNumber,
    onSpecContentHash: approval.onSpecContentHash,
  };
}

function commentAnchorOut(anchor: BoardCommentAnchor): BoardCommentAnchorDocument {
  return {
    view:             anchor.view,
    versionNumber:    anchor.versionNumber,
    lines:            lineRangeOut(anchor.lines),
    columns:          anchor.columns === null ? null : { from: anchor.columns.from, to: anchor.columns.to },
    sectionPath:      anchor.sectionPath,
    quote:            anchor.quote,
    surroundingLines: lineRangeOut(anchor.surroundingLines),
    diagram:          anchor.diagram === null ? null : {
      lines:       lineRangeOut(anchor.diagram.lines),
      diagramKind: anchor.diagram.diagramKind,
      nodeId:      anchor.diagram.nodeId,
      nodeLabel:   anchor.diagram.nodeLabel,
    },
  };
}

function messageOut(message: BoardDocumentMessage): BoardDocumentMessageDocument {
  return {
    messageId:      message.messageId,
    commentNumber:  message.commentNumber,
    decisionId:     message.decisionId,
    answer:         message.answer === null ? null : { question: message.answer.question, choice: message.answer.choice, note: message.answer.note },
    anchor:         message.anchor === null ? null : commentAnchorOut(message.anchor),
    placement:      nullableLineRangeOut(message.placement),
    orphaned:       message.orphaned,
    text:           message.text,
    from:           message.from,
    state:          message.state,
    queuedAt:       message.queuedAt,
    deliveryNumber: message.deliveryNumber,
    agentTurn:      message.agentTurn,
  };
}

function proposalOut(proposal: BoardDocumentProposal): BoardDocumentProposalDocument {
  return {
    proposalId: proposal.proposalId,
    jobId:      proposal.jobId,
    baseNumber: proposal.baseNumber,
    edits:      proposal.edits.map((edit) => ({
      fromLine:         edit.fromLine,
      toLine:           edit.toLine,
      originalLines:    edit.originalLines,
      replacementLines: edit.replacementLines,
    })),
    summary:          proposal.summary,
    answersMessageId: proposal.answersMessageId,
    forSpecNumber:    proposal.forSpecNumber,
    state:            proposal.state,
    appliedNumber:    proposal.appliedNumber,
    at:               proposal.at,
    headLines:        nullableLineRangeOut(proposal.headLines),
  };
}

function ticketDocumentOut(document: BoardTicketDocument): BoardTicketDocumentDocument {
  return {
    document:        document.document,
    fileName:        document.fileName,
    standing:        document.standing,
    reviewer:        document.reviewer,
    holdsAcceptance: document.holdsAcceptance,
    editable:        document.editable,
    proposalMode:    document.proposalMode,
    head:            document.head === null ? null : versionOut(document.head),
    markdown:        document.markdown,
    versions:        document.versions.map(versionOut),
    approvals:       document.approvals.map(approvalOut),
    messages:        document.messages.map(messageOut),
    proposals:       document.proposals.map(proposalOut),
    agentJobId:      document.agentJobId,
    outOfDate:       null,
  };
}

function ticketDocumentsDocumentOf(ticketDocuments: BoardTicketDocuments): GaiaTicketDocumentsDocument {
  return {
    ticketDocumentsVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketDocuments,
    ticketId:               ticketDocuments.ticketId,
    documents:              ticketDocuments.documents.map(ticketDocumentOut),
    effectReadings:         [],
  };
}

export const TicketDocumentsDocumentMapUtil = {
  ticketDocumentsDocumentOf,
  messageOut,
  proposalOut,
  commentAnchorOut,
  lineRangeOut,
} as const;
