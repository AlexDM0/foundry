/**
 * Maps a forge's ticket artifacts, each markdown file with its edit session, the pipeline the ticket runs on with where it stands, and
 * installed storages, their shape already checked, into Gaia's model. Each value list is one record typed both ways, so a value either side
 * adds is a compile error here.
 */
import type { HookIdDocument } from 'forge-contracts/PipelineRecordDocuments';
import type {
  ArtifactDelivererDocument,
  ArtifactGroupDocument,
  ArtifactStandingDocument,
  ArtifactStepStandingDocument,
  ArtifactVersionDocument,
  FlowRowKeyDocument,
  ForgeArtifactStoragesDocument,
  ForgeTicketArtifactsDocument,
  HeldTicketRecordDocument,
  InstalledStorageDocument,
  TicketArtifactDocument,
  TicketFlowPositionDocument,
  TicketHookPointListDocument,
  TicketHookPointStandingDocument,
  TicketPipelineDocument
} from 'forge-contracts/TicketArtifactsDocuments';

import type { BoardHookId } from '../../../shared/@types/board/BoardPipelineRecord.ts';
import type {
  BoardArtifactDeliverer,
  BoardArtifactGroup,
  BoardArtifactStanding,
  BoardArtifactStepStanding,
  BoardArtifactStorages,
  BoardArtifactVersion,
  BoardFlowRowKey,
  BoardHeldTicketRecord,
  BoardHookPointStanding,
  BoardInstalledStorage,
  BoardTicketArtifact,
  BoardTicketArtifacts,
  BoardTicketFlowPosition,
  BoardTicketHookPointList,
  BoardTicketPipeline,
} from '../../../shared/@types/board/TicketArtifacts.ts';
import { ArtifactSessionMapUtil } from './ArtifactSessionMapUtil.ts';
import { PipelineRecordMapUtil }  from './PipelineRecordMapUtil.ts';

type BothWays<ForgeValue extends string, GaiaValue extends string> = Record<ForgeValue, GaiaValue> & Record<GaiaValue, ForgeValue>;

const FLOW_ROW_KEY = {
  'spec':                               'spec',
  'approve-the-spec':                   'approve-the-spec',
  'plan':                               'plan',
  'approve-the-plan-and-test-criteria': 'approve-the-plan-and-test-criteria',
  'ticket':                             'ticket',
  'approve-the-ticket':                 'approve-the-ticket',
  'builder':                            'builder',
  'build-gates':                        'build-gates',
  'review-gates':                       'review-gates',
  'reviewer':                           'reviewer',
  're-review':                          're-review',
  'approve-the-code':                   'approve-the-code',
  'airlock-merge':                      'airlock-merge',
  'done-on-main':                       'done-on-main',
} as const satisfies BothWays<FlowRowKeyDocument, BoardFlowRowKey>;

const TICKET_FLOW_POSITION = {
  ...FLOW_ROW_KEY,
  'after-the-spec-or-ticket-step': 'after-the-spec-or-ticket-step',
  'after-the-plan':                'after-the-plan',
  'after-the-ticket':              'after-the-ticket',
  'after-the-build':               'after-the-build',
  'after-the-review':              'after-the-review',
  'after-approve-the-code':        'after-approve-the-code',
  'after-the-merge':               'after-the-merge',
} as const satisfies BothWays<TicketFlowPositionDocument, BoardTicketFlowPosition>;

const HOOK_POINT_STANDING = {
  'passed':       'passed',
  'waiting-here': 'waiting-here',
  'ahead':        'ahead',
} as const satisfies BothWays<TicketHookPointStandingDocument, BoardHookPointStanding>;

const ARTIFACT_GROUP = {
  'ticket':          'ticket',
  'build':           'build',
  'review':          'review',
  'merge':           'merge',
  'after-the-merge': 'after-the-merge',
} as const satisfies BothWays<ArtifactGroupDocument, BoardArtifactGroup>;

const ARTIFACT_STANDING = {
  'not-delivered-yet': 'not-delivered-yet',
  'delivered':         'delivered',
  'withdrawn':         'withdrawn',
  'damaged':           'damaged',
} as const satisfies BothWays<ArtifactStandingDocument, BoardArtifactStanding>;

const STEP_STANDING = {
  'before-its-step': 'before-its-step',
  'at-its-step':     'at-its-step',
  'past-its-step':   'past-its-step',
} as const satisfies BothWays<ArtifactStepStandingDocument, BoardArtifactStepStanding>;

const DELIVERER_KIND = {
  'agent':         'agent',
  'script':        'script',
  'person':        'person',
  'edit-session':  'edit-session',
  'kept-by-forge': 'kept-by-forge',
} as const satisfies BothWays<ArtifactDelivererDocument['kind'], BoardArtifactDeliverer['kind']>;

const HELD_RECORD_VERDICT = {
  'absent':       'absent',
  'damaged':      'damaged',
  'older-format': 'older-format',
  'unreachable':  'unreachable',
} as const satisfies BothWays<HeldTicketRecordDocument['verdict'], BoardHeldTicketRecord['verdict']>;

/** Every value list of the documents, by the name a shape's `oneOf` reads it under. */
const ARTIFACT_VOCABULARIES = {
  flowRowKey:         FLOW_ROW_KEY,
  ticketFlowPosition: TICKET_FLOW_POSITION,
  hookPointStanding:  HOOK_POINT_STANDING,
  artifactGroup:      ARTIFACT_GROUP,
  artifactStanding:   ARTIFACT_STANDING,
  stepStanding:       STEP_STANDING,
  delivererKind:      DELIVERER_KIND,
  heldRecordVerdict:  HELD_RECORD_VERDICT,
} as const;

export type TicketArtifactsVocabularyName = keyof typeof ARTIFACT_VOCABULARIES;

function forgeValuesOf(name: TicketArtifactsVocabularyName): readonly string[] {
  return Object.keys(ARTIFACT_VOCABULARIES[name]);
}

function delivererOf(deliverer: ArtifactDelivererDocument): BoardArtifactDeliverer {
  switch (deliverer.kind) {
    case 'agent':
      return {
        kind: DELIVERER_KIND[deliverer.kind], rowId: deliverer.rowId, runIdentity: deliverer.runIdentity, jobId: deliverer.jobId
      };
    case 'script':
      return { kind: DELIVERER_KIND[deliverer.kind], rowId: deliverer.rowId, runIdentity: deliverer.runIdentity };
    case 'person':
      return { kind: DELIVERER_KIND[deliverer.kind], rowId: deliverer.rowId };
    case 'edit-session':
      return { kind: DELIVERER_KIND[deliverer.kind], rowId: deliverer.rowId, jobId: deliverer.jobId };
    case 'kept-by-forge':
      return { kind: DELIVERER_KIND[deliverer.kind], rowId: deliverer.rowId };
  }
}

function versionOf(version: ArtifactVersionDocument): BoardArtifactVersion {
  const { madeFrom } = version;
  return {
    number:      version.number,
    version:     version.version,
    byteCount:   version.byteCount,
    at:          version.at,
    deliveredBy: delivererOf(version.deliveredBy),
    madeFrom:    madeFrom === null ? null : { files: madeFrom.files.map((file) => ({ fileName: file.fileName, version: file.version })), mainCommit: madeFrom.mainCommit },
  };
}

function isFlowRowKey(deliveringRowId: string): deliveringRowId is FlowRowKeyDocument {
  return Object.hasOwn(FLOW_ROW_KEY, deliveringRowId);
}

/** A flow row by its key, read through an own-property check, or else a hook by its id, which the shape passed as any text. */
function delivererIdsOf(deliveringRowId: FlowRowKeyDocument | HookIdDocument | null): { deliveringRowId: BoardFlowRowKey | null; deliveringHookId: BoardHookId | null } {
  if (deliveringRowId === null) return { deliveringRowId: null, deliveringHookId: null };
  return isFlowRowKey(deliveringRowId) ? { deliveringRowId: FLOW_ROW_KEY[deliveringRowId], deliveringHookId: null } : { deliveringRowId: null, deliveringHookId: deliveringRowId };
}

function hookPointListOf(list: TicketHookPointListDocument): BoardTicketHookPointList {
  return {
    hookPoint:       PipelineRecordMapUtil.hookPointNameOf(list.hookPoint),
    standing:        HOOK_POINT_STANDING[list.standing],
    pipelineVersion: list.pipelineVersion,
    hooks:           list.hooks.map(PipelineRecordMapUtil.hookOf),
  };
}

function ticketPipelineOf(pipeline: TicketPipelineDocument): BoardTicketPipeline {
  return {
    filedUnderVersion: pipeline.filedUnderVersion,
    ...PipelineRecordMapUtil.phasesOf(pipeline),
    hookPoints:        pipeline.hookPoints.map(hookPointListOf),
  };
}

function artifactOf(artifact: TicketArtifactDocument): BoardTicketArtifact {
  const { deliversEntry } = artifact;
  return {
    fileName:      artifact.fileName,
    group:         ARTIFACT_GROUP[artifact.group],
    ...delivererIdsOf(artifact.deliveringRowId),
    deliversEntry: deliversEntry === null ? null : {
      fileName: deliversEntry.fileName,
      expects:  deliversEntry.expects.kind === 'exactly-one'
        ? { kind: 'exactly-one' }
        : { kind: deliversEntry.expects.kind, atMost: deliversEntry.expects.atMost },
    },
    standing:        ARTIFACT_STANDING[artifact.standing],
    currentVersion:  artifact.currentVersion === null ? null : versionOf(artifact.currentVersion),
    earlierVersions: artifact.earlierVersions.map(versionOf),
    signOffs:        artifact.signOffs.map((signOff) => ({ version: signOff.version, approvalRowId: signOff.approvalRowId, at: signOff.at })),
    stepStanding:    artifact.stepStanding === null ? null : STEP_STANDING[artifact.stepStanding],
    keptByForge:     artifact.keptByForge,
    lastWrittenAt:   artifact.lastWrittenAt,
    session:         artifact.session === null ? null : ArtifactSessionMapUtil.sessionOf(artifact.session),
  };
}

function heldRecordOf(record: HeldTicketRecordDocument): BoardHeldTicketRecord {
  switch (record.verdict) {
    case 'absent':
      return { verdict: HELD_RECORD_VERDICT[record.verdict] };
    case 'damaged':
      return { verdict: HELD_RECORD_VERDICT[record.verdict], reason: record.reason };
    case 'older-format':
      return { verdict: HELD_RECORD_VERDICT[record.verdict], formatVersion: record.formatVersion };
    case 'unreachable':
      return { verdict: HELD_RECORD_VERDICT[record.verdict], reason: record.reason };
  }
}

function ticketArtifactsOf(document: ForgeTicketArtifactsDocument): BoardTicketArtifacts {
  const { listing } = document;
  return {
    ticketId:         document.ticketId,
    storageAdapterId: document.storageAdapterId,
    folder:           document.folder,
    currentStep:      TICKET_FLOW_POSITION[document.currentStep],
    pipeline:         ticketPipelineOf(document.pipeline),
    listing:          listing.verdict === 'listed'
      ? { verdict: 'listed', artifacts: listing.artifacts.map(artifactOf) }
      : { verdict: 'held', record: heldRecordOf(listing.record) },
  };
}

function installedStorageOf(storage: InstalledStorageDocument): BoardInstalledStorage {
  const { reachability } = storage;
  return {
    adapterId:    storage.adapterId,
    adapterName:  storage.adapterName,
    description:  storage.description,
    reachability: reachability.verdict === 'reachable' ? { verdict: 'reachable' } : { verdict: 'unreachable', reason: reachability.reason },
  };
}

function artifactStoragesOf(document: ForgeArtifactStoragesDocument): BoardArtifactStorages {
  return {
    storages:    document.storages.map(installedStorageOf),
    boardChoice: document.boardChoice === null ? null : { adapterId: document.boardChoice.adapterId },
  };
}

export const TicketArtifactsMapUtil = {
  forgeValuesOf,
  ticketArtifactsOf,
  artifactStoragesOf,
} as const;
