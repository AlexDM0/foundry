/**
 * A ticket's session record as its stored JSON: every key in one fixed order and an optional key only once set, so a record read and
 * written back stays byte for byte as it was.
 */
import type {
  ArtifactSessionOfFile,
  ArtifactSessionRecord,
  CommentAnchor,
  DocumentMessage,
  DocumentProposal,
  LineEdit
} from '../../domain/tracker-model/@types/ArtifactSession.ts';

const INDENTATION_SPACES = 2;

function anchorOf(anchor: Readonly<CommentAnchor>): Record<string, unknown> {
  return {
    view:             anchor.view,
    versionNumber:    anchor.versionNumber,
    lines:            { from: anchor.lines.from, to: anchor.lines.to },
    ...(anchor.columns === undefined ? {} : { columns: { from: anchor.columns.from, to: anchor.columns.to } }),
    sectionPath:      [...anchor.sectionPath],
    ...(anchor.quote === undefined ? {} : { quote: anchor.quote }),
    surroundingLines: { from: anchor.surroundingLines.from, to: anchor.surroundingLines.to },
    ...(anchor.diagram === undefined ? {} : {
      diagram: {
        lines:       { from: anchor.diagram.lines.from, to: anchor.diagram.lines.to },
        diagramKind: anchor.diagram.diagramKind,
        nodeId:      anchor.diagram.nodeId,
        nodeLabel:   anchor.diagram.nodeLabel,
      },
    }),
  };
}

function messageOf(message: Readonly<DocumentMessage>): Record<string, unknown> {
  return {
    messageId: message.messageId,
    ...(message.commentNumber === undefined ? {} : { commentNumber: message.commentNumber }),
    ...(message.decisionId === undefined ? {} : { decisionId: message.decisionId }),
    ...(message.answer === undefined ? {} : { answer: { question: message.answer.question, choice: message.answer.choice, note: message.answer.note } }),
    ...(message.anchor === undefined ? {} : { anchor: anchorOf(message.anchor) }),
    ...(message.placement === undefined ? {} : { placement: { from: message.placement.from, to: message.placement.to } }),
    ...(message.orphaned === true ? { orphaned: true } : {}),
    text:      message.text,
    from:      message.from,
    state:     message.state,
    queuedAt:  message.queuedAt,
    ...(message.deliveryNumber === undefined ? {} : { deliveryNumber: message.deliveryNumber }),
    ...(message.agentTurn === undefined ? {} : { agentTurn: message.agentTurn }),
  };
}

function editOf(edit: Readonly<LineEdit>): Record<string, unknown> {
  return {
    fromLine: edit.fromLine, toLine: edit.toLine, originalLines: [...edit.originalLines], replacementLines: [...edit.replacementLines]
  };
}

function proposalOf(proposal: Readonly<DocumentProposal>): Record<string, unknown> {
  return {
    proposalId: proposal.proposalId,
    jobId:      proposal.jobId,
    baseNumber: proposal.baseNumber,
    edits:      proposal.edits.map(editOf),
    summary:    proposal.summary,
    ...(proposal.answersMessageId === undefined ? {} : { answersMessageId: proposal.answersMessageId }),
    ...(proposal.forSpecNumber === undefined ? {} : { forSpecNumber: proposal.forSpecNumber }),
    state:      proposal.state,
    ...(proposal.appliedNumber === undefined ? {} : { appliedNumber: proposal.appliedNumber }),
    ...(proposal.offer === undefined ? {} : { offer: { version: proposal.offer.version, byteCount: proposal.offer.byteCount, deliveredBy: { ...proposal.offer.deliveredBy } } }),
    at:         proposal.at,
  };
}

function sessionOfFileOf(session: Readonly<ArtifactSessionOfFile>): Record<string, unknown> {
  return {
    messages:           session.messages.map(messageOf),
    proposals:          session.proposals.map(proposalOf),
    proposalMode:       session.proposalMode,
    ...(session.readyAtNumber === undefined ? {} : { readyAtNumber: session.readyAtNumber }),
    ...(session.freshStart === undefined ? {} : { freshStart: session.freshStart }),
    nextMessageNumber:  session.nextMessageNumber,
    nextCommentNumber:  session.nextCommentNumber,
    nextProposalNumber: session.nextProposalNumber,
  };
}

function contentsOf(record: Readonly<ArtifactSessionRecord>): string {
  const files = Object.fromEntries(Object.entries(record.files).map(([fileName, session]) => [fileName, sessionOfFileOf(session)]));
  const stored = {
    formatVersion: record.formatVersion, ticketNumber: record.ticketNumber, ...(record.documentsOpened === false ? { documentsOpened: false } : {}), files
  };
  return `${JSON.stringify(stored, null, INDENTATION_SPACES)}\n`;
}

export const ArtifactSessionWriter = Object.freeze({ contentsOf });
