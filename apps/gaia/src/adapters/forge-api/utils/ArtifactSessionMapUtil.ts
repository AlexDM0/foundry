/**
 * Maps a forge's edit session of a markdown file (`ArtifactSessionDocument`, checked by `ARTIFACT_SESSION_SHAPE`) into Gaia's
 * `BoardArtifactSession`, key by key and value by value, so a key forge adds reaches Gaia only once it is named here.
 */
import type {
  ArtifactSessionDocument,
  CommentAnchorDocument,
  CommentView,
  DocumentMessageDocument,
  DocumentMessageSender,
  DocumentProposalDocument,
  FreshStartDocument,
  LineRangeDocument,
  OfferedVersionDocument,
  OfferedVersionMakerDocument
} from 'forge-contracts/ArtifactSessionDocuments';

import type { BoardCommentView, BoardDocumentMessageSender } from '../../../shared/@types/board/BoardVocabulary.ts';
import type { BoardArtifactSession, BoardFreshStart }        from '../../../shared/@types/board/TicketArtifacts.ts';
import type * as Gaia                                        from '../../../shared/@types/board/TicketDocuments.ts';
import { VocabularyMapUtil }                                 from './VocabularyMapUtil.ts';

const VOCABULARIES = VocabularyMapUtil.vocabularies;

const DOCUMENT_MESSAGE_SENDER = { person: 'person', board: 'board' } as const satisfies Record<DocumentMessageSender, BoardDocumentMessageSender>;

const COMMENT_VIEW = { preview: 'preview', code: 'code' } as const satisfies Record<CommentView, BoardCommentView>;

const FRESH_START = { compact: 'compact', clear: 'clear' } as const satisfies Record<FreshStartDocument, BoardFreshStart>;

const OFFERED_VERSION_MAKER = { agent: 'agent', script: 'script' } as const satisfies Record<OfferedVersionMakerDocument['kind'], OfferedVersionMakerDocument['kind']>;

function lineRangeOf(range: LineRangeDocument): Gaia.BoardLineRange {
  return { from: range.from, to: range.to };
}

function nullableLineRangeOf(range: LineRangeDocument | null): Gaia.BoardLineRange | null {
  return range === null ? null : lineRangeOf(range);
}

function commentAnchorOf(anchor: CommentAnchorDocument): Gaia.BoardCommentAnchor {
  return {
    view:             COMMENT_VIEW[anchor.view],
    versionNumber:    anchor.versionNumber,
    lines:            lineRangeOf(anchor.lines),
    columns:          anchor.columns === undefined ? null : { from: anchor.columns.from, to: anchor.columns.to },
    sectionPath:      [...anchor.sectionPath],
    quote:            anchor.quote ?? null,
    surroundingLines: lineRangeOf(anchor.surroundingLines),
    diagram:          anchor.diagram === undefined ? null : {
      lines:       lineRangeOf(anchor.diagram.lines),
      diagramKind: anchor.diagram.diagramKind,
      nodeId:      anchor.diagram.nodeId,
      nodeLabel:   anchor.diagram.nodeLabel,
    },
  };
}

function messageOf(message: DocumentMessageDocument): Gaia.BoardDocumentMessage {
  return {
    messageId:      message.messageId,
    commentNumber:  message.commentNumber,
    decisionId:     message.decisionId,
    answer:         message.answer === null ? null : { question: message.answer.question, choice: message.answer.choice, note: message.answer.note },
    anchor:         message.anchor === null ? null : commentAnchorOf(message.anchor),
    placement:      nullableLineRangeOf(message.placement),
    orphaned:       message.orphaned,
    text:           message.text,
    from:           DOCUMENT_MESSAGE_SENDER[message.from],
    state:          VocabularyMapUtil.gaiaValueOf(VOCABULARIES.documentMessageState, message.state),
    queuedAt:       message.queuedAt,
    deliveryNumber: message.deliveryNumber,
    agentTurn:      message.agentTurn,
  };
}

function offerOf(offer: OfferedVersionDocument): Gaia.BoardOfferedVersion {
  const { deliveredBy } = offer;
  return {
    version:     offer.version,
    byteCount:   offer.byteCount,
    deliveredBy: deliveredBy.kind === 'agent'
      ? {
        kind: OFFERED_VERSION_MAKER.agent, rowId: deliveredBy.rowId, runIdentity: deliveredBy.runIdentity, jobId: deliveredBy.jobId
      }
      : { kind: OFFERED_VERSION_MAKER.script, rowId: deliveredBy.rowId, runIdentity: deliveredBy.runIdentity },
  };
}

function proposalOf(proposal: DocumentProposalDocument): Gaia.BoardDocumentProposal {
  return {
    proposalId: proposal.proposalId,
    jobId:      proposal.jobId,
    baseNumber: proposal.baseNumber,
    edits:      proposal.edits.map((edit) => ({
      fromLine:         edit.fromLine,
      toLine:           edit.toLine,
      originalLines:    [...edit.originalLines],
      replacementLines: [...edit.replacementLines],
    })),
    summary:          proposal.summary,
    answersMessageId: proposal.answersMessageId,
    forSpecNumber:    proposal.forSpecNumber,
    state:            VocabularyMapUtil.gaiaValueOf(VOCABULARIES.documentProposalState, proposal.state),
    appliedNumber:    proposal.appliedNumber,
    offer:            proposal.offer === null ? null : offerOf(proposal.offer),
    at:               proposal.at,
    headLines:        nullableLineRangeOf(proposal.headLines),
  };
}

function sessionOf(session: ArtifactSessionDocument): BoardArtifactSession {
  return {
    proposalMode:  VocabularyMapUtil.gaiaValueOf(VOCABULARIES.proposalMode, session.proposalMode),
    readyAtNumber: session.readyAtNumber,
    freshStart:    session.freshStart === null ? null : FRESH_START[session.freshStart],
    agentJobId:    session.agentJobId,
    messages:      session.messages.map(messageOf),
    proposals:     session.proposals.map(proposalOf),
  };
}

/** The forge values of the small vocabularies the session alone carries, for its shape's `oneOf`. */
const FORGE_VALUES = {
  documentMessageSender: Object.keys(DOCUMENT_MESSAGE_SENDER),
  commentView:           Object.keys(COMMENT_VIEW),
  freshStart:            Object.keys(FRESH_START),
} as const;

export const ArtifactSessionMapUtil = {
  forgeValues: FORGE_VALUES,
  sessionOf,
  commentAnchorOf,
} as const;
