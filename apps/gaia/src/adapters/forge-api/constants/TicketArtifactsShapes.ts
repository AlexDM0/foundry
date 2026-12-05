/**
 * The shapes Gaia checks a forge's ticket artifacts (`GET /api/v1/tickets/{ticketId}/artifacts`) and installed storages
 * (`GET /api/v1/artifact-storages`) with, each typed against the forge's contract, so a key the contract adds or drops is a compile error here;
 * a markdown file's edit session is `ArtifactSessionShapes.ts`', and the phases and hooks of the ticket's pipeline `PipelineRecordShapes.ts`'.
 */
import type {
  ArtifactDelivererDocument,
  ArtifactMadeFromDocument,
  ArtifactSignOffDocument,
  ArtifactVersionDocument,
  ForgeArtifactStoragesDocument,
  ForgeTicketArtifactsDocument,
  HeldTicketRecordDocument,
  InstalledStorageDocument,
  StorageReachabilityDocument,
  TicketArtifactDocument,
  TicketHookPointListDocument,
  TicketPipelineDocument,
} from 'forge-contracts/TicketArtifactsDocuments';

import type { FieldRule, ShapeOf }                                    from '../../../lib/json-value/DocumentShapeUtil.ts';
import { TicketArtifactsMapUtil, type TicketArtifactsVocabularyName } from '../utils/TicketArtifactsMapUtil.ts';
import { ARTIFACT_SESSION_SHAPE }                                     from './ArtifactSessionShapes.ts';
import {
  DELIVERS_ENTRY_SHAPE,
  HOOK_POINT_NAME_RULE,
  HOOK_RULE,
  PHASES_SHAPE
} from './PipelineRecordShapes.ts';

function vocabularyRule(name: TicketArtifactsVocabularyName): FieldRule {
  return { oneOf: TicketArtifactsMapUtil.forgeValuesOf(name) };
}

const TEXT_OR_NULL = { nullable: 'text' } as const;

type DelivererOf<Kind extends ArtifactDelivererDocument['kind']> = Extract<ArtifactDelivererDocument, { kind: Kind }>;

const DELIVERER_RULE: FieldRule = {
  anyShapeOf: [
    {
      kind: { oneOf: ['agent'] }, rowId: 'text', runIdentity: 'text', jobId: 'text'
    } as const satisfies ShapeOf<DelivererOf<'agent'>>,
    { kind: { oneOf: ['script'] }, rowId: 'text', runIdentity: 'text' } as const satisfies ShapeOf<DelivererOf<'script'>>,
    { kind: { oneOf: ['person'] }, rowId: 'text', userId: 'passed-over' } as const satisfies ShapeOf<DelivererOf<'person'>>,
    { kind: { oneOf: ['edit-session'] }, rowId: 'text', jobId: 'text' } as const satisfies ShapeOf<DelivererOf<'edit-session'>>,
    { kind: { oneOf: ['kept-by-forge'] }, rowId: 'text' } as const satisfies ShapeOf<DelivererOf<'kept-by-forge'>>,
  ],
};

const MADE_FROM_FILE_SHAPE = { fileName: 'text', version: 'text' } as const satisfies ShapeOf<ArtifactMadeFromDocument['files'][number]>;

const MADE_FROM_SHAPE = {
  files:      { listOf: MADE_FROM_FILE_SHAPE },
  mainCommit: TEXT_OR_NULL,
} as const satisfies ShapeOf<ArtifactMadeFromDocument>;

const VERSION_SHAPE = {
  number:      'whole-number',
  version:     'text',
  byteCount:   'whole-number',
  at:          'text',
  deliveredBy: DELIVERER_RULE,
  madeFrom:    { nullable: { object: MADE_FROM_SHAPE } },
} as const satisfies ShapeOf<ArtifactVersionDocument>;

const SIGN_OFF_SHAPE = { version: 'text', approvalRowId: 'text', at: 'text' } as const satisfies ShapeOf<ArtifactSignOffDocument>;

const ARTIFACT_SHAPE = {
  fileName:        'text',
  group:           vocabularyRule('artifactGroup'),
  deliveringRowId: TEXT_OR_NULL,
  deliversEntry:   { nullable: { object: DELIVERS_ENTRY_SHAPE } },
  standing:        vocabularyRule('artifactStanding'),
  currentVersion:  { nullable: { object: VERSION_SHAPE } },
  earlierVersions: { listOf: VERSION_SHAPE },
  signOffs:        { listOf: SIGN_OFF_SHAPE },
  stepStanding:    { nullable: vocabularyRule('stepStanding') },
  keptByForge:     'boolean',
  lastWrittenAt:   TEXT_OR_NULL,
  session:         { nullable: { object: ARTIFACT_SESSION_SHAPE } },
} as const satisfies ShapeOf<TicketArtifactDocument>;

type HeldRecordOf<Verdict extends HeldTicketRecordDocument['verdict']> = Extract<HeldTicketRecordDocument, { verdict: Verdict }>;

const HELD_RECORD_RULE: FieldRule = {
  anyShapeOf: [
    { verdict: { oneOf: ['absent'] } } as const satisfies ShapeOf<HeldRecordOf<'absent'>>,
    { verdict: { oneOf: ['damaged'] }, reason: 'text' } as const satisfies ShapeOf<HeldRecordOf<'damaged'>>,
    { verdict: { oneOf: ['older-format'] }, formatVersion: 'whole-number' } as const satisfies ShapeOf<HeldRecordOf<'older-format'>>,
    { verdict: { oneOf: ['unreachable'] }, reason: 'text' } as const satisfies ShapeOf<HeldRecordOf<'unreachable'>>,
  ],
};

type ListingOf<Verdict extends ForgeTicketArtifactsDocument['listing']['verdict']> = Extract<ForgeTicketArtifactsDocument['listing'], { verdict: Verdict }>;

const HOOK_POINT_LIST_SHAPE = {
  hookPoint:       HOOK_POINT_NAME_RULE,
  standing:        vocabularyRule('hookPointStanding'),
  pipelineVersion: { nullable: 'whole-number' },
  hooks:           { eachOf: HOOK_RULE },
} as const satisfies ShapeOf<TicketHookPointListDocument>;

const TICKET_PIPELINE_SHAPE = {
  filedUnderVersion: { nullable: 'whole-number' },
  ...PHASES_SHAPE,
  hookPoints:        { listOf: HOOK_POINT_LIST_SHAPE },
} as const satisfies ShapeOf<TicketPipelineDocument>;

/** `GET /api/v1/tickets/{ticketId}/artifacts`. */
export const TICKET_ARTIFACTS_SHAPE = {
  ticketId:         'text',
  storageAdapterId: 'text',
  folder:           TEXT_OR_NULL,
  currentStep:      vocabularyRule('ticketFlowPosition'),
  pipeline:         { object: TICKET_PIPELINE_SHAPE },
  listing:          {
    anyShapeOf: [
      { verdict: { oneOf: ['listed'] }, artifacts: { listOf: ARTIFACT_SHAPE } } as const satisfies ShapeOf<ListingOf<'listed'>>,
      { verdict: { oneOf: ['held'] }, record: HELD_RECORD_RULE } as const satisfies ShapeOf<ListingOf<'held'>>,
    ],
  },
} as const satisfies ShapeOf<ForgeTicketArtifactsDocument>;

type ReachabilityOf<Verdict extends StorageReachabilityDocument['verdict']> = Extract<StorageReachabilityDocument, { verdict: Verdict }>;

const INSTALLED_STORAGE_SHAPE = {
  adapterId:    'text',
  adapterName:  'text',
  description:  'text',
  reachability: {
    anyShapeOf: [
      { verdict: { oneOf: ['reachable'] } } as const satisfies ShapeOf<ReachabilityOf<'reachable'>>,
      { verdict: { oneOf: ['unreachable'] }, reason: 'text' } as const satisfies ShapeOf<ReachabilityOf<'unreachable'>>,
    ],
  },
} as const satisfies ShapeOf<InstalledStorageDocument>;

/** `GET /api/v1/artifact-storages`. */
export const ARTIFACT_STORAGES_SHAPE = {
  storages:    { listOf: INSTALLED_STORAGE_SHAPE },
  boardChoice: { nullable: { object: { adapterId: 'text' } } },
} as const satisfies ShapeOf<ForgeArtifactStoragesDocument>;
