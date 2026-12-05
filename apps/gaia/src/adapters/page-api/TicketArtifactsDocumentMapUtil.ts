/**
 * Maps a ticket's artifacts, each markdown file with its edit session, and the installed storages, as Gaia holds them, out to the page's
 * documents, key by key, so a key the model gains reaches the page only when the contract names it.
 */
import type {
  BoardArtifactDelivererDocument,
  BoardArtifactSessionDocument,
  BoardArtifactVersionDocument,
  BoardHeldTicketRecordDocument,
  BoardTicketArtifactDocument,
  GaiaArtifactStoragesDocument,
  GaiaTicketArtifactsDocument,
} from '../../../page/@types/board/TicketArtifactsDocuments.ts';
import type {
  BoardArtifactDeliverer,
  BoardArtifactSession,
  BoardArtifactStorages,
  BoardArtifactVersion,
  BoardHeldTicketRecord,
  BoardTicketArtifact,
  BoardTicketArtifacts,
} from '../../shared/@types/board/TicketArtifacts.ts';
import { PAGE_CONTRACT_VERSIONS }         from '../../shared/constants/PageContractVersions.ts';
import { TicketDocumentsDocumentMapUtil } from './TicketDocumentsDocumentMapUtil.ts';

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
  return {
    number: version.number, version: version.version, byteCount: version.byteCount, at: version.at, deliveredBy: delivererOut(version.deliveredBy)
  };
}

function sessionOut(session: BoardArtifactSession): BoardArtifactSessionDocument {
  return {
    proposalMode:  session.proposalMode,
    readyAtNumber: session.readyAtNumber,
    freshStart:    session.freshStart,
    agentJobId:    session.agentJobId,
    messages:      session.messages.map(TicketDocumentsDocumentMapUtil.messageOut),
    proposals:     session.proposals.map((proposal) => ({
      ...TicketDocumentsDocumentMapUtil.proposalOut(proposal),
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
    fileName:        artifact.fileName,
    group:           artifact.group,
    deliveringRowId: artifact.deliveringRowId,
    deliversEntry:   deliversEntry === null ? null : {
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
} as const;
