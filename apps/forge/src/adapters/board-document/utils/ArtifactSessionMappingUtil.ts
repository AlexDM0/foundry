/**
 * A markdown file's edit session mapped into the contract, field by field: its messages with their anchors, its proposals with the lines
 * each covers at the current version, and the live agent. A file the session never opened maps as an empty session.
 */
import type {
  ArtifactSessionDocument,
  CommentAnchorDocument,
  DocumentMessageDocument,
  DocumentProposalDocument,
  LineRangeDocument,
  OfferedVersionDocument
} from 'forge-contracts/ArtifactSessionDocuments';

import type {
  ArtifactSessionOfFile,
  CommentAnchor,
  DocumentMessage,
  DocumentProposal,
  LineRange,
  OfferedVersion
} from '../../../domain/tracker-model/@types/ArtifactSession.ts';
import { DocumentLineMergeUtil } from '../../../domain/tracker-model/utils/DocumentLineMergeUtil.ts';
import { LineDiffUtil }          from '../../../domain/tracker-model/utils/LineDiffUtil.ts';

/** What forge reads beside a file's session: its live agent, and the text of each version an open proposal reads. */
export interface ArtifactSessionFacts {
  readonly session:       Readonly<ArtifactSessionOfFile> | null;
  readonly agentJobId:    string | null;
  /** The text of the version of each number asked; `null` for a version not read. */
  readonly textOfVersion: (versionNumber: number) => string | null;
  /** The number of the file's current version; `null` while it has none. */
  readonly currentNumber: number | null;
}

const EMPTY_SESSION: Readonly<ArtifactSessionOfFile> = {
  messages: [], proposals: [], proposalMode: 'ask-first', nextMessageNumber: 1, nextCommentNumber: 1, nextProposalNumber: 1,
};

function lineRangeOf(range: Readonly<LineRange>): LineRangeDocument {
  return { from: range.from, to: range.to };
}

function anchorOf(anchor: Readonly<CommentAnchor>): CommentAnchorDocument {
  return {
    view:             anchor.view,
    versionNumber:    anchor.versionNumber,
    lines:            lineRangeOf(anchor.lines),
    ...(anchor.columns === undefined ? {} : { columns: { from: anchor.columns.from, to: anchor.columns.to } }),
    sectionPath:      [...anchor.sectionPath],
    ...(anchor.quote === undefined ? {} : { quote: anchor.quote }),
    surroundingLines: lineRangeOf(anchor.surroundingLines),
    ...(anchor.diagram === undefined ? {} : {
      diagram: {
        lines: lineRangeOf(anchor.diagram.lines), diagramKind: anchor.diagram.diagramKind, nodeId: anchor.diagram.nodeId, nodeLabel: anchor.diagram.nodeLabel
      },
    }),
  };
}

function messageOf(message: Readonly<DocumentMessage>): DocumentMessageDocument {
  return {
    messageId:      message.messageId,
    commentNumber:  message.commentNumber ?? null,
    decisionId:     message.decisionId ?? null,
    answer:         message.answer === undefined ? null : { question: message.answer.question, choice: message.answer.choice, note: message.answer.note },
    anchor:         message.anchor === undefined ? null : anchorOf(message.anchor),
    placement:      message.placement === undefined ? null : lineRangeOf(message.placement),
    orphaned:       message.orphaned === true,
    text:           message.text,
    from:           message.from,
    state:          message.state,
    queuedAt:       message.queuedAt,
    deliveryNumber: message.deliveryNumber ?? null,
    agentTurn:      message.agentTurn ?? null,
  };
}

function offerOf(offer: Readonly<OfferedVersion>): OfferedVersionDocument {
  const { deliveredBy } = offer;
  return {
    version:     offer.version,
    byteCount:   offer.byteCount,
    deliveredBy: deliveredBy.kind === 'agent'
      ? {
        kind: 'agent', rowId: deliveredBy.rowId, runIdentity: deliveredBy.runIdentity, jobId: deliveredBy.jobId
      }
      : { kind: 'script', rowId: deliveredBy.rowId, runIdentity: deliveredBy.runIdentity },
  };
}

/**
 * Only an open proposal covers lines: from its first edit's first line at the current version to its last edit's last, carried onto the
 * current version as applying it would; `null` when that version changed a line it edits.
 */
function headLinesOf(proposal: Readonly<DocumentProposal>, facts: Readonly<ArtifactSessionFacts>): LineRangeDocument | null {
  if (proposal.state !== 'proposed' || proposal.baseNumber === null || proposal.edits.length === 0 || facts.currentNumber === null) return null;
  const baseText = facts.textOfVersion(proposal.baseNumber);
  const headText = facts.textOfVersion(facts.currentNumber);
  if (baseText === null || headText === null) return null;
  const editsOnHead = DocumentLineMergeUtil.editsOnHeadOf(LineDiffUtil.linesOf(baseText), LineDiffUtil.linesOf(headText), proposal.edits);
  if (editsOnHead === null) return null;
  return { from: Math.min(...editsOnHead.map((edit) => edit.fromLine)), to: Math.max(...editsOnHead.map((edit) => edit.toLine)) };
}

function proposalOf(proposal: Readonly<DocumentProposal>, facts: Readonly<ArtifactSessionFacts>): DocumentProposalDocument {
  return {
    proposalId: proposal.proposalId,
    jobId:      proposal.jobId,
    baseNumber: proposal.baseNumber,
    edits:      proposal.edits.map((edit) => ({
      fromLine: edit.fromLine, toLine: edit.toLine, originalLines: [...edit.originalLines], replacementLines: [...edit.replacementLines]
    })),
    summary:          proposal.summary,
    answersMessageId: proposal.answersMessageId ?? null,
    forSpecNumber:    proposal.forSpecNumber ?? null,
    state:            proposal.state,
    appliedNumber:    proposal.appliedNumber ?? null,
    offer:            proposal.offer === undefined ? null : offerOf(proposal.offer),
    at:               proposal.at,
    headLines:        headLinesOf(proposal, facts),
  };
}

function sessionOf(facts: Readonly<ArtifactSessionFacts>): ArtifactSessionDocument {
  const session = facts.session ?? EMPTY_SESSION;
  return {
    proposalMode:  session.proposalMode,
    readyAtNumber: session.readyAtNumber ?? null,
    freshStart:    session.freshStart ?? null,
    agentJobId:    facts.agentJobId,
    messages:      session.messages.map(messageOf),
    proposals:     session.proposals.map((proposal) => proposalOf(proposal, facts)),
  };
}

/** The version numbers whose text the open proposals of a session need, the current one among them. */
function versionNumbersReadBy(session: Readonly<ArtifactSessionOfFile> | null, currentNumber: number | null): readonly number[] {
  const openBases = (session?.proposals ?? []).flatMap((proposal) => (proposal.state === 'proposed' && proposal.baseNumber !== null ? [proposal.baseNumber] : []));
  if (openBases.length === 0 || currentNumber === null) return [];
  return [...new Set([...openBases, currentNumber])];
}

export const ArtifactSessionMappingUtil = Object.freeze({
  sessionOf, anchorOf, lineRangeOf, versionNumbersReadBy
});
