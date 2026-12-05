/**
 * The shapes Gaia checks a forge's board documents with (`GET /api/v1/pipeline/board-documents`, a document's versions and one version's
 * text), each typed against the forge's contract, so a key the contract adds or drops is a compile error here; a shape per reading verdict.
 */
import type {
  AgentInstructionsDocument,
  BoardArtifactsDocument,
  BoardDocumentApplierDocument,
  BoardDocumentsDocument,
  BoardDocumentsReadingDocument,
  BoardDocumentStateDocument,
  BoardDocumentTextDocument,
  BoardDocumentVersionDocument,
  CommitAuthorDocument,
  BoardDocumentVersionReadingDocument,
  BoardDocumentVersionsReadingDocument,
  CopyOriginDocument,
  HookInstructionsDocument,
  InstructionsAgentDocument,
  StepInstructionsDocument
} from 'forge-contracts/BoardDocumentsDocuments';

import type { DocumentShape, FieldRule, ShapeOf } from '../../../lib/json-value/DocumentShapeUtil.ts';
import { BoardArtifactsMapUtil }                  from '../utils/BoardArtifactsMapUtil.ts';
import { PipelineRecordMapUtil }                  from '../utils/PipelineRecordMapUtil.ts';
import { ROW_REFERENCE_RULE }                     from './PipelineRecordShapes.ts';

const TEXT_OR_NULL = { nullable: 'text' } as const;
const STEP_KEY_RULE: FieldRule = { oneOf: PipelineRecordMapUtil.forgeValuesOf('stepKey') };

const TEXT_SHAPE = { markdown: 'text', contentHash: 'text' } as const satisfies ShapeOf<BoardDocumentTextDocument>;

type ApplierOf<By extends BoardDocumentApplierDocument['by']> = Extract<BoardDocumentApplierDocument, { by: By }>;

const VERSION_APPLIER_SHAPE = {
  by: { oneOf: ['version'] }, versionNumber: 'whole-number', appliedBy: 'passed-over', appliedAt: 'text', commit: 'text'
} as const satisfies ShapeOf<ApplierOf<'version'>>;
const COMMIT_APPLIER_SHAPE = {
  by:     { oneOf: ['commit'] },
  commit: 'text',
  author: { object: { name: 'text', email: 'text' } as const satisfies ShapeOf<CommitAuthorDocument> },
  at:     'text',
} as const satisfies ShapeOf<ApplierOf<'commit'>>;
const NO_APPLIER_SHAPE = { by: { oneOf: ['none'] } } as const satisfies ShapeOf<ApplierOf<'none'>>;

const STATE_SHAPE = {
  path:       'text',
  onMainLine: { nullable: { object: { text: { object: TEXT_SHAPE }, applier: { anyShapeOf: [VERSION_APPLIER_SHAPE, COMMIT_APPLIER_SHAPE, NO_APPLIER_SHAPE] } } } },
  inDraft:    { nullable: { object: { change: { oneOf: PipelineRecordMapUtil.forgeValuesOf('artifactChangeKind') }, text: { nullable: { object: TEXT_SHAPE } } } } },
} as const satisfies ShapeOf<BoardDocumentStateDocument>;

type OriginFrom<From extends CopyOriginDocument['from']> = Extract<CopyOriginDocument, { from: From }>;

const STEP_INSTRUCTIONS_SHAPE = {
  agentStep:    STEP_KEY_RULE,
  forgeDefault: { nullable: { object: { path: 'text', text: { object: TEXT_SHAPE } } } },
  copy:         { object: STATE_SHAPE },
  origin:       {
    anyShapeOf: [
      { from: { oneOf: ['draft', 'main-line'] }, text: { object: TEXT_SHAPE } } as const satisfies ShapeOf<OriginFrom<'draft' | 'main-line'>>,
      { from: { oneOf: ['none'] } } as const satisfies ShapeOf<OriginFrom<'none'>>,
    ],
  },
  defaultChangedSinceCopied: 'boolean',
} as const satisfies ShapeOf<StepInstructionsDocument>;

const HOOK_INSTRUCTIONS_SHAPE = { hookId: 'text', document: { object: STATE_SHAPE } } as const satisfies ShapeOf<HookInstructionsDocument>;

type AgentOf<Kind extends InstructionsAgentDocument['kind']> = Extract<InstructionsAgentDocument, { kind: Kind }>;

const AGENT_INSTRUCTIONS_SHAPE = {
  agent: {
    anyShapeOf: [
      { kind: { oneOf: ['step'] }, stepKey: STEP_KEY_RULE } as const satisfies ShapeOf<AgentOf<'step'>>,
      { kind: { oneOf: ['hook'] }, hookId: 'text' } as const satisfies ShapeOf<AgentOf<'hook'>>,
    ],
  },
  name:           'text',
  inUse:          'boolean',
  source:         { oneOf: BoardArtifactsMapUtil.forgeSourcesOf() },
  path:           'text',
  contentHash:    TEXT_OR_NULL,
  deliveredNames: { nullable: 'text-list' },
} as const satisfies ShapeOf<AgentInstructionsDocument>;

const ARTIFACTS_OF_A_DEFINITION_RULE: FieldRule = {
  nullable: {
    object: {
      constitutionUsedBy: { eachOf: ROW_REFERENCE_RULE },
      instructions:       { listOf: AGENT_INSTRUCTIONS_SHAPE },
    } as const satisfies ShapeOf<BoardArtifactsDocument>,
  },
};

const DOCUMENTS_SHAPE = {
  constitution:     { object: STATE_SHAPE },
  stepInstructions: { listOf: STEP_INSTRUCTIONS_SHAPE },
  hookInstructions: { listOf: HOOK_INSTRUCTIONS_SHAPE },
  applied:          ARTIFACTS_OF_A_DEFINITION_RULE,
  draft:            ARTIFACTS_OF_A_DEFINITION_RULE,
} as const satisfies ShapeOf<BoardDocumentsDocument>;

const MAIN_LINE_UNREADABLE_SHAPE = { readingVerdict: { oneOf: ['main-line-unreadable'] }, path: 'text' } as const;

type DocumentsReadingOf<Verdict extends BoardDocumentsReadingDocument['readingVerdict']> = Extract<BoardDocumentsReadingDocument, { readingVerdict: Verdict }>;
type VersionsReadingOf<Verdict extends BoardDocumentVersionsReadingDocument['readingVerdict']> = Extract<BoardDocumentVersionsReadingDocument, { readingVerdict: Verdict }>;
type VersionReadingOf<Verdict extends BoardDocumentVersionReadingDocument['readingVerdict']> = Extract<BoardDocumentVersionReadingDocument, { readingVerdict: Verdict }>;

/** `GET /api/v1/pipeline/board-documents`, a shape per reading verdict. */
export const BOARD_DOCUMENTS_READING_SHAPES = {
  'readable':             { readingVerdict: { oneOf: ['readable'] }, documents: { object: DOCUMENTS_SHAPE } } as const satisfies ShapeOf<DocumentsReadingOf<'readable'>>,
  'main-line-unreadable': MAIN_LINE_UNREADABLE_SHAPE satisfies ShapeOf<DocumentsReadingOf<'main-line-unreadable'>>,
} as const satisfies Record<BoardDocumentsReadingDocument['readingVerdict'], DocumentShape>;

const VERSION_SHAPE = {
  commit:      'text',
  contentHash: TEXT_OR_NULL,
  applier:     { anyShapeOf: [VERSION_APPLIER_SHAPE, COMMIT_APPLIER_SHAPE] },
} as const satisfies ShapeOf<BoardDocumentVersionDocument>;

/** `GET /api/v1/pipeline/board-documents/{boardDocument}/versions`, a shape per reading verdict. */
export const BOARD_DOCUMENT_VERSIONS_READING_SHAPES = {
  'readable':             { readingVerdict: { oneOf: ['readable'] }, path: 'text', versions: { listOf: VERSION_SHAPE } } as const satisfies ShapeOf<VersionsReadingOf<'readable'>>,
  'main-line-unreadable': MAIN_LINE_UNREADABLE_SHAPE satisfies ShapeOf<VersionsReadingOf<'main-line-unreadable'>>,
} as const satisfies Record<BoardDocumentVersionsReadingDocument['readingVerdict'], DocumentShape>;

/** `GET /api/v1/pipeline/board-documents/{boardDocument}/versions/{commit}`, a shape per reading verdict. */
export const BOARD_DOCUMENT_VERSION_READING_SHAPES = {
  'readable': {
    readingVerdict: { oneOf: ['readable'] }, path: 'text', commit: 'text', text: { object: TEXT_SHAPE }
  } as const satisfies ShapeOf<VersionReadingOf<'readable'>>,
  'main-line-unreadable': MAIN_LINE_UNREADABLE_SHAPE satisfies ShapeOf<VersionReadingOf<'main-line-unreadable'>>,
} as const satisfies Record<BoardDocumentVersionReadingDocument['readingVerdict'], DocumentShape>;
