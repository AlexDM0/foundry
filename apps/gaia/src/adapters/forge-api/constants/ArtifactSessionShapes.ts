/**
 * The shapes Gaia checks a forge's edit session of a markdown file with, served beside the file in a ticket's artifacts, each typed against
 * the forge's contract, so a key the contract adds or drops is a compile error here.
 */
import type {
  ArtifactSessionDocument,
  ColumnRangeDocument,
  CommentAnchorDocument,
  DiagramAnchorDocument,
  DocumentAnswerDocument,
  DocumentMessageDocument,
  DocumentProposalDocument,
  LineEditDocument,
  LineRangeDocument,
  OfferedVersionDocument,
  OfferedVersionMakerDocument
} from 'forge-contracts/ArtifactSessionDocuments';

import type { FieldRule, ShapeOf }                     from '../../../lib/json-value/DocumentShapeUtil.ts';
import { ArtifactSessionMapUtil }                      from '../utils/ArtifactSessionMapUtil.ts';
import { VocabularyMapUtil, type BoardVocabularyName } from '../utils/VocabularyMapUtil.ts';

const TEXT_OR_NULL = { nullable: 'text' } as const;
const WHOLE_NUMBER_OR_NULL = { nullable: 'whole-number' } as const;
const FORGE_VALUES = ArtifactSessionMapUtil.forgeValues;

function vocabularyRule(name: BoardVocabularyName): FieldRule {
  return { oneOf: VocabularyMapUtil.forgeValuesOf(VocabularyMapUtil.vocabularies[name]) };
}

export const LINE_RANGE_SHAPE = { from: 'whole-number', to: 'whole-number' } as const satisfies ShapeOf<LineRangeDocument>;

const COLUMN_RANGE_SHAPE = { from: 'whole-number', to: 'whole-number' } as const satisfies ShapeOf<ColumnRangeDocument>;

const LINE_RANGE_OR_NULL = { nullable: { object: LINE_RANGE_SHAPE } } as const;

const DIAGRAM_ANCHOR_SHAPE = {
  lines:       { object: LINE_RANGE_SHAPE },
  diagramKind: 'text',
  nodeId:      'text',
  nodeLabel:   'text',
} as const satisfies ShapeOf<DiagramAnchorDocument>;

export const COMMENT_ANCHOR_SHAPE = {
  view:             { oneOf: FORGE_VALUES.commentView },
  versionNumber:    'whole-number',
  lines:            { object: LINE_RANGE_SHAPE },
  columns:          { optional: { object: COLUMN_RANGE_SHAPE } },
  sectionPath:      'text-list',
  quote:            { optional: 'text' },
  surroundingLines: { object: LINE_RANGE_SHAPE },
  diagram:          { optional: { object: DIAGRAM_ANCHOR_SHAPE } },
} as const satisfies ShapeOf<CommentAnchorDocument>;

const ANSWER_SHAPE = {
  question: 'text',
  choice:   TEXT_OR_NULL,
  note:     TEXT_OR_NULL,
} as const satisfies ShapeOf<DocumentAnswerDocument>;

const MESSAGE_SHAPE = {
  messageId:      'text',
  commentNumber:  WHOLE_NUMBER_OR_NULL,
  decisionId:     TEXT_OR_NULL,
  answer:         { nullable: { object: ANSWER_SHAPE } },
  anchor:         { nullable: { object: COMMENT_ANCHOR_SHAPE } },
  placement:      LINE_RANGE_OR_NULL,
  orphaned:       'boolean',
  text:           'text',
  from:           { oneOf: FORGE_VALUES.documentMessageSender },
  state:          vocabularyRule('documentMessageState'),
  queuedAt:       'text',
  deliveryNumber: WHOLE_NUMBER_OR_NULL,
  agentTurn:      WHOLE_NUMBER_OR_NULL,
} as const satisfies ShapeOf<DocumentMessageDocument>;

const LINE_EDIT_SHAPE = {
  fromLine:         'whole-number',
  toLine:           'whole-number',
  originalLines:    'text-list',
  replacementLines: 'text-list',
} as const satisfies ShapeOf<LineEditDocument>;

type MakerOf<Kind extends OfferedVersionMakerDocument['kind']> = Extract<OfferedVersionMakerDocument, { kind: Kind }>;

const OFFER_SHAPE = {
  version:     'text',
  byteCount:   'whole-number',
  deliveredBy: {
    anyShapeOf: [
      {
        kind: { oneOf: ['agent'] }, rowId: 'text', runIdentity: 'text', jobId: 'text'
      } as const satisfies ShapeOf<MakerOf<'agent'>>,
      { kind: { oneOf: ['script'] }, rowId: 'text', runIdentity: 'text' } as const satisfies ShapeOf<MakerOf<'script'>>,
    ],
  },
} as const satisfies ShapeOf<OfferedVersionDocument>;

const PROPOSAL_SHAPE = {
  proposalId:       'text',
  jobId:            'text',
  baseNumber:       WHOLE_NUMBER_OR_NULL,
  edits:            { listOf: LINE_EDIT_SHAPE },
  summary:          'text',
  answersMessageId: TEXT_OR_NULL,
  forSpecNumber:    WHOLE_NUMBER_OR_NULL,
  state:            vocabularyRule('documentProposalState'),
  appliedNumber:    WHOLE_NUMBER_OR_NULL,
  offer:            { nullable: { object: OFFER_SHAPE } },
  at:               'text',
  headLines:        LINE_RANGE_OR_NULL,
} as const satisfies ShapeOf<DocumentProposalDocument>;

export const ARTIFACT_SESSION_SHAPE = {
  proposalMode:  vocabularyRule('proposalMode'),
  readyAtNumber: WHOLE_NUMBER_OR_NULL,
  freshStart:    { nullable: { oneOf: FORGE_VALUES.freshStart } },
  agentJobId:    TEXT_OR_NULL,
  messages:      { listOf: MESSAGE_SHAPE },
  proposals:     { listOf: PROPOSAL_SHAPE },
} as const satisfies ShapeOf<ArtifactSessionDocument>;
