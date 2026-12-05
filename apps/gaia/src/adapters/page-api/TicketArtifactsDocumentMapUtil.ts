/**
 * Maps a ticket's artifacts, each markdown file with its edit session, and the installed storages, as Gaia holds them, out to the page's
 * documents, key by key, so a key the model gains reaches the page only when the contract names it; and a comment's anchor and lines,
 * which a decision on a file carries too.
 */
import type {
  BoardArtifactDelivererDocument,
  BoardArtifactSessionDocument,
  BoardArtifactVersionDocument,
  BoardCommentAnchorDocument,
  BoardDocumentMessageDocument,
  BoardDocumentProposalDocument,
  BoardHeldTicketRecordDocument,
  BoardLineRangeDocument,
  BoardTicketArtifactDocument,
  BoardTicketPipelineDocument,
  GaiaArtifactStoragesDocument,
  GaiaTicketArtifactsDocument,
} from '../../../page/@types/board/TicketArtifactsDocuments.ts';
import type {
  BoardArtifactDeliverer,
  BoardArtifactSession,
  BoardArtifactStorages,
  BoardArtifactVersion,
  BoardCommentAnchor,
  BoardDocumentMessage,
  BoardDocumentProposal,
  BoardHeldTicketRecord,
  BoardLineRange,
  BoardTicketArtifact,
  BoardTicketArtifacts,
  BoardTicketPipeline,
} from '../../shared/@types/board/TicketArtifacts.ts';
import { PAGE_CONTRACT_VERSIONS }        from '../../shared/constants/PageContractVersions.ts';
import { PipelineRecordDocumentMapUtil } from './PipelineRecordDocumentMapUtil.ts';

function lineRangeOut(range: BoardLineRange): BoardLineRangeDocument {
  return { from: range.from, to: range.to };
}

function nullableLineRangeOut(range: BoardLineRange | null): BoardLineRangeDocument | null {
  return range === null ? null : lineRangeOut(range);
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

function delivererOut(deliverer: BoardArtifactDeliverer): BoardArtifactDelivererDocument {
  switch (deliverer.kind) {
    case 'agent':
      return {
        kind: deliverer.kind, rowId: deliverer.rowId, runIdentity: deliverer.runIdentity, jobId: deliverer.jobId
      };
    case 'script':
      return { kind: deliverer.kind, rowId: deliverer.rowId, runIdentity: deliverer.runIdentity };
    case 'person':
      return { kind: deliverer.kind, rowId: deliverer.rowId };
    case 'edit-session':
      return { kind: deliverer.kind, rowId: deliverer.rowId, jobId: deliverer.jobId };
    case 'kept-by-forge':
      return { kind: deliverer.kind, rowId: deliverer.rowId };
  }
}

function versionOut(version: BoardArtifactVersion): BoardArtifactVersionDocument {
  const { madeFrom } = version;
  return {
    number:      version.number,
    version:     version.version,
    byteCount:   version.byteCount,
    at:          version.at,
    deliveredBy: delivererOut(version.deliveredBy),
    madeFrom:    madeFrom === null ? null : { files: madeFrom.files.map((file) => ({ fileName: file.fileName, version: file.version })), mainCommit: madeFrom.mainCommit },
  };
}

function ticketPipelineOut(pipeline: BoardTicketPipeline): BoardTicketPipelineDocument {
  return {
    filedUnderVersion: pipeline.filedUnderVersion,
    ...PipelineRecordDocumentMapUtil.phasesOut(pipeline),
    hookPoints:        pipeline.hookPoints.map((list) => ({
      hookPoint: list.hookPoint, standing: list.standing, pipelineVersion: list.pipelineVersion, hooks: list.hooks.map(PipelineRecordDocumentMapUtil.hookOut),
    })),
  };
}

function sessionOut(session: BoardArtifactSession): BoardArtifactSessionDocument {
  return {
    proposalMode:  session.proposalMode,
    readyAtNumber: session.readyAtNumber,
    freshStart:    session.freshStart,
    agentJobId:    session.agentJobId,
    messages:      session.messages.map(messageOut),
    proposals:     session.proposals.map((proposal) => ({
      ...proposalOut(proposal),
      offer: proposal.offer === null ? null : {
        version:     proposal.offer.version,
        byteCount:   proposal.offer.byteCount,
        deliveredBy: proposal.offer.deliveredBy.kind === 'agent'
          ? {
            kind: 'agent', rowId: proposal.offer.deliveredBy.rowId, runIdentity: proposal.offer.deliveredBy.runIdentity, jobId: proposal.offer.deliveredBy.jobId
          }
          : { kind: 'script', rowId: proposal.offer.deliveredBy.rowId, runIdentity: proposal.offer.deliveredBy.runIdentity },
      },
    })),
  };
}

function artifactOut(artifact: BoardTicketArtifact): BoardTicketArtifactDocument {
  const { deliversEntry } = artifact;
  return {
    fileName:         artifact.fileName,
    group:            artifact.group,
    deliveringRowId:  artifact.deliveringRowId,
    deliveringHookId: artifact.deliveringHookId,
    deliversEntry:    deliversEntry === null ? null : {
      fileName: deliversEntry.fileName,
      expects:  deliversEntry.expects.kind === 'exactly-one'
        ? { kind: 'exactly-one' }
        : { kind: deliversEntry.expects.kind, atMost: deliversEntry.expects.atMost },
    },
    standing:        artifact.standing,
    currentVersion:  artifact.currentVersion === null ? null : versionOut(artifact.currentVersion),
    earlierVersions: artifact.earlierVersions.map(versionOut),
    signOffs:        artifact.signOffs.map((signOff) => ({ version: signOff.version, approvalRowId: signOff.approvalRowId, at: signOff.at })),
    stepStanding:    artifact.stepStanding,
    keptByForge:     artifact.keptByForge,
    lastWrittenAt:   artifact.lastWrittenAt,
    session:         artifact.session === null ? null : sessionOut(artifact.session),
  };
}

function heldRecordOut(record: BoardHeldTicketRecord): BoardHeldTicketRecordDocument {
  switch (record.verdict) {
    case 'absent':
      return { verdict: record.verdict };
    case 'damaged':
    case 'unreachable':
      return { verdict: record.verdict, reason: record.reason };
    case 'older-format':
      return { verdict: record.verdict, formatVersion: record.formatVersion };
  }
}

function ticketArtifactsDocumentOf(ticketArtifacts: BoardTicketArtifacts): GaiaTicketArtifactsDocument {
  const { listing } = ticketArtifacts;
  return {
    ticketArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts,
    ticketId:               ticketArtifacts.ticketId,
    storageAdapterId:       ticketArtifacts.storageAdapterId,
    folder:                 ticketArtifacts.folder,
    currentStep:            ticketArtifacts.currentStep,
    pipeline:               ticketPipelineOut(ticketArtifacts.pipeline),
    listing:                listing.verdict === 'listed'
      ? { verdict: 'listed', artifacts: listing.artifacts.map(artifactOut) }
      : { verdict: 'held', record: heldRecordOut(listing.record) },
  };
}

function artifactStoragesDocumentOf(storages: BoardArtifactStorages): GaiaArtifactStoragesDocument {
  return {
    ticketArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts,
    storages:               storages.storages.map((storage) => ({
      adapterId:    storage.adapterId,
      adapterName:  storage.adapterName,
      description:  storage.description,
      reachability: storage.reachability.verdict === 'reachable' ? { verdict: 'reachable' } : { verdict: 'unreachable', reason: storage.reachability.reason },
    })),
    boardChoice: storages.boardChoice === null ? null : { adapterId: storages.boardChoice.adapterId },
  };
}

export const TicketArtifactsDocumentMapUtil = {
  ticketArtifactsDocumentOf,
  artifactStoragesDocumentOf,
  commentAnchorOut,
  lineRangeOut,
} as const;
