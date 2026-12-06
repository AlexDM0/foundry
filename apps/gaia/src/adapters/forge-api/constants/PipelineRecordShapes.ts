/**
 * The shapes Gaia checks a forge's pipeline record with, each typed against the forge's contract, so a key the contract adds or drops is a
 * compile error here: the board's part, the versions, one version, the draft, a command's result and a refused edit's place. A document
 * the forge answers as a union of reading verdicts is checked by the shape of the verdict it names.
 */
import type {
  AgentHookDocument,
  AgentStepDocument,
  AirlockMergeStepDocument,
  ApprovalEntryDocument,
  ApprovalStepDocument,
  BoardDocumentChangeDocument,
  BoardDocumentDocument,
  BoardPipelineRecordDocument,
  BuilderStepDocument,
  CodeApprovalStepDocument,
  ContextEntryDocument,
  DeliversEntryDocument,
  DeliversExpectationDocument,
  DocumentAgentStepDocument,
  DraftChangeDocument,
  DraftChangeRowDocument,
  GateDefinitionDocument,
  GateFailureActionDocument,
  GateStatisticsDocument,
  PrepareStepStatisticsDocument,
  GatesStatisticsDocument,
  GateStepDocument,
  HookPointListsDocument,
  HookPointOffersDocument,
  HookRulesDocument,
  LeftDialogDocument,
  LeftDialogOriginDocument,
  NetworkReachDocument,
  PipelineDocumentAgentDocument,
  PipelineDraftDocument,
  PipelineDraftReadingDocument,
  PipelineDraftRefusalPlaceDocument,
  PipelineDraftSummaryDocument,
  PipelineRecordCommandResultDocument,
  PipelineRecordDefinitionDocument,
  PipelineUpdateRequestDocument,
  PipelineVersionDocument,
  PipelineVersionReadingDocument,
  PipelineVersionsDocument,
  ProposedDocumentEditDocument,
  PipelineVersionSummaryDocument,
  PlanAgentStepDocument,
  PrepareStepDefinitionDocument,
  ReReviewStepDocument,
  ReviewerStepDocument,
  RowReferenceDocument,
  ScriptHookDocument,
  SignOffHookDocument,
  SignOffHookEntryDocument,
  StepContextEntryDocument,
  SwitchableApprovalStepDocument,
  SwitchableGateStepDocument,
  UnreadablePipelineRecordDocument,
  WhenItSaysNoDocument,
} from 'forge-contracts/PipelineRecordDocuments';

import type { DocumentShape, FieldRule, ShapeOf }                   from '../../../lib/json-value/DocumentShapeUtil.ts';
import { PipelineRecordMapUtil, type PipelineRecordVocabularyName } from '../utils/PipelineRecordMapUtil.ts';

function vocabularyRule(name: PipelineRecordVocabularyName): FieldRule {
  return { oneOf: PipelineRecordMapUtil.forgeValuesOf(name) };
}

const TEXT_OR_NULL = { nullable: 'text' } as const;
const WHOLE_NUMBER_OR_NULL = { nullable: 'whole-number' } as const;

type ExpectationOf<Kind extends DeliversExpectationDocument['kind']> = Extract<DeliversExpectationDocument, { kind: Kind }>;

const DELIVERS_EXPECTATION_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['exactly-one'] } } as const satisfies ShapeOf<ExpectationOf<'exactly-one'>>,
    { kind: { oneOf: ['at-least-one', 'any-number'] }, atMost: WHOLE_NUMBER_OR_NULL } as const satisfies ShapeOf<ExpectationOf<'at-least-one' | 'any-number'>>,
  ],
};

/** One Delivers entry of an agent step, as a version and the draft hold it. */
export const DELIVERS_ENTRY_SHAPE = { fileName: 'text', expects: DELIVERS_EXPECTATION_RULE } as const satisfies ShapeOf<DeliversEntryDocument>;

type ApprovalEntryOf<Kind extends SignOffHookEntryDocument['kind']> = Extract<SignOffHookEntryDocument, { kind: Kind }>;

const DELIVERED_FILE_ENTRY_SHAPE = { kind: { oneOf: ['delivered-file'] }, fileName: 'text' } as const satisfies ShapeOf<ApprovalEntryOf<'delivered-file'>>;

const CONSTITUTION_ENTRY_SHAPE = { kind: { oneOf: ['constitution'] } } as const satisfies ShapeOf<ApprovalEntryOf<'constitution'>>;

const STEP_CONTEXT_ENTRY_RULE: FieldRule = { anyShapeOf: [DELIVERED_FILE_ENTRY_SHAPE, CONSTITUTION_ENTRY_SHAPE] as const satisfies readonly ShapeOf<StepContextEntryDocument>[], };

const AGENT_STEP_SHAPE = {
  name:     'text',
  model:    vocabularyRule('agentModel'),
  effort:   vocabularyRule('agentEffort'),
  context:  { eachOf: STEP_CONTEXT_ENTRY_RULE },
  delivers: { listOf: DELIVERS_ENTRY_SHAPE },
} as const satisfies ShapeOf<AgentStepDocument>;

const DOCUMENT_AGENT_STEP_SHAPE = { ...AGENT_STEP_SHAPE, turnsUntilFirstDelivery: 'whole-number' } as const satisfies ShapeOf<DocumentAgentStepDocument>;

const PLAN_AGENT_STEP_SHAPE = { ...DOCUMENT_AGENT_STEP_SHAPE, howThePlanIsMade: vocabularyRule('howThePlanIsMade') } as const satisfies ShapeOf<PlanAgentStepDocument>;

const BUILDER_STEP_SHAPE = { ...AGENT_STEP_SHAPE, boundTurns: 'whole-number' } as const satisfies ShapeOf<BuilderStepDocument>;

const REVIEWER_STEP_SHAPE = { ...AGENT_STEP_SHAPE, boundTurns: 'whole-number', readsTheCode: 'boolean' } as const satisfies ShapeOf<ReviewerStepDocument>;

const RE_REVIEW_STEP_SHAPE = { ...REVIEWER_STEP_SHAPE, thresholdLines: 'whole-number' } as const satisfies ShapeOf<ReReviewStepDocument>;

const THE_CODE_ENTRY_SHAPE = { kind: { oneOf: ['the-code'] } } as const satisfies ShapeOf<ApprovalEntryOf<'the-code'>>;

const APPROVAL_ENTRY_SHAPES = [DELIVERED_FILE_ENTRY_SHAPE, CONSTITUTION_ENTRY_SHAPE] as const satisfies readonly ShapeOf<ApprovalEntryDocument>[];

const APPROVAL_ENTRY_RULE: FieldRule = { anyShapeOf: APPROVAL_ENTRY_SHAPES };

const SIGN_OFF_HOOK_ENTRY_RULE: FieldRule = { anyShapeOf: [...APPROVAL_ENTRY_SHAPES, THE_CODE_ENTRY_SHAPE] };

const APPROVAL_STEP_SHAPE = {
  name:        'text',
  mustSignOff: { eachOf: APPROVAL_ENTRY_RULE },
  alsoSee:     { eachOf: APPROVAL_ENTRY_RULE },
  showMe:      vocabularyRule('showMe'),
} as const satisfies ShapeOf<ApprovalStepDocument>;

const SWITCHABLE_APPROVAL_STEP_SHAPE = { ...APPROVAL_STEP_SHAPE, enabled: 'boolean' } as const satisfies ShapeOf<SwitchableApprovalStepDocument>;

const CODE_APPROVAL_STEP_SHAPE = { ...APPROVAL_STEP_SHAPE, askedAgainAfterMergeThresholdLines: 'whole-number' } as const satisfies ShapeOf<CodeApprovalStepDocument>;

type GateFailureActionOf<Kind extends GateFailureActionDocument['kind']> = Extract<GateFailureActionDocument, { kind: Kind }>;

const GATE_FAILURE_ACTION_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['returns-the-work'] }, atMostTimes: 'whole-number' } as const satisfies ShapeOf<GateFailureActionOf<'returns-the-work'>>,
    { kind: { oneOf: ['halts-for-you'] } } as const satisfies ShapeOf<GateFailureActionOf<'halts-for-you'>>,
  ],
};

const GATE_STEP_SHAPE = { name: 'text', placedGateIds: 'text-list', whenAGateFails: GATE_FAILURE_ACTION_RULE } as const satisfies ShapeOf<GateStepDocument>;

const SWITCHABLE_GATE_STEP_SHAPE = { ...GATE_STEP_SHAPE, enabled: 'boolean' } as const satisfies ShapeOf<SwitchableGateStepDocument>;

const AIRLOCK_MERGE_STEP_SHAPE = {
  ...GATE_STEP_SHAPE,
  runMergeGates:                       'boolean',
  reReviewAfterConflictThresholdLines: 'whole-number',
} as const satisfies ShapeOf<AirlockMergeStepDocument>;

type NetworkReachOf<Kind extends NetworkReachDocument['kind']> = Extract<NetworkReachDocument, { kind: Kind }>;

const NETWORK_REACH_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['does-not-reach'] } } as const satisfies ShapeOf<NetworkReachOf<'does-not-reach'>>,
    { kind: { oneOf: ['reaches'] }, domains: 'text-list' } as const satisfies ShapeOf<NetworkReachOf<'reaches'>>,
  ],
};

const GATE_DEFINITION_SHAPE = {
  gateId:                'text',
  name:                  'text',
  folder:                TEXT_OR_NULL,
  command:               'text',
  fixCommand:            TEXT_OR_NULL,
  network:               NETWORK_REACH_RULE,
  writesOutsideWorktree: 'text-list',
  definedBy:             'text-list',
  forgeOnly:             'boolean',
} as const satisfies ShapeOf<GateDefinitionDocument>;

const PREPARE_STEP_DEFINITION_SHAPE = {
  prepareStepId: 'text',
  name:          'text',
  folder:        TEXT_OR_NULL,
  command:       'text',
  network:       NETWORK_REACH_RULE,
} as const satisfies ShapeOf<PrepareStepDefinitionDocument>;

type ContextEntryOf<Kind extends ContextEntryDocument['kind']> = Extract<ContextEntryDocument, { kind: Kind }>;

const CONTEXT_ENTRY_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['delivered-file'] }, fileName: 'text' } as const satisfies ShapeOf<ContextEntryOf<'delivered-file'>>,
    { kind: { oneOf: ['constitution'] } } as const satisfies ShapeOf<ContextEntryOf<'constitution'>>,
    { kind: { oneOf: ['kept-by-forge'] }, file: vocabularyRule('keptByForgeFile') } as const satisfies ShapeOf<ContextEntryOf<'kept-by-forge'>>,
  ],
};

type WhenItSaysNoOf<Kind extends WhenItSaysNoDocument['kind']> = Extract<WhenItSaysNoDocument, { kind: Kind }>;

const WHEN_IT_SAYS_NO_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['never-blocks', 'halts-for-you'] } } as const satisfies ShapeOf<WhenItSaysNoOf<'never-blocks' | 'halts-for-you'>>,
    { kind: { oneOf: ['returns-the-work'] }, atMostTimes: 'whole-number' } as const satisfies ShapeOf<WhenItSaysNoOf<'returns-the-work'>>,
  ],
};

const AGENT_HOOK_FIELDS_SHAPE = {
  name:         'text',
  workDoneBy:   { oneOf: ['agent'] },
  model:        vocabularyRule('agentModel'),
  effort:       vocabularyRule('agentEffort'),
  context:      { eachOf: CONTEXT_ENTRY_RULE },
  codeAccess:   vocabularyRule('agentHookCodeAccess'),
  delivers:     { listOf: DELIVERS_ENTRY_SHAPE },
  network:      NETWORK_REACH_RULE,
  boundTurns:   'whole-number',
  whenItSaysNo: WHEN_IT_SAYS_NO_RULE,
} as const satisfies ShapeOf<Omit<AgentHookDocument, 'hookId'>>;

const SCRIPT_HOOK_FIELDS_SHAPE = {
  name:         'text',
  workDoneBy:   { oneOf: ['script'] },
  command:      'text',
  reads:        { eachOf: CONTEXT_ENTRY_RULE },
  codeAccess:   vocabularyRule('scriptHookCodeAccess'),
  delivers:     { listOf: DELIVERS_ENTRY_SHAPE },
  network:      NETWORK_REACH_RULE,
  boundMinutes: 'whole-number',
  secrets:      'text-list',
  whenItSaysNo: WHEN_IT_SAYS_NO_RULE,
} as const satisfies ShapeOf<Omit<ScriptHookDocument, 'hookId'>>;

const SIGN_OFF_HOOK_FIELDS_SHAPE = {
  name:        'text',
  workDoneBy:  { oneOf: ['you'] },
  mustSignOff: { eachOf: SIGN_OFF_HOOK_ENTRY_RULE },
  alsoSee:     { eachOf: SIGN_OFF_HOOK_ENTRY_RULE },
  showMe:      vocabularyRule('showMe'),
} as const satisfies ShapeOf<Omit<SignOffHookDocument, 'hookId'>>;

export const HOOK_RULE: FieldRule = {
  anyShapeOf: [
    { ...AGENT_HOOK_FIELDS_SHAPE, hookId: 'text' } as const satisfies ShapeOf<AgentHookDocument>,
    { ...SCRIPT_HOOK_FIELDS_SHAPE, hookId: 'text' } as const satisfies ShapeOf<ScriptHookDocument>,
    { ...SIGN_OFF_HOOK_FIELDS_SHAPE, hookId: 'text' } as const satisfies ShapeOf<SignOffHookDocument>,
  ],
};

const HOOK_LIST_RULE: FieldRule = { eachOf: HOOK_RULE };

const HOOK_POINTS_SHAPE = {
  'after-the-spec-or-ticket-step': HOOK_LIST_RULE,
  'after-the-plan':                HOOK_LIST_RULE,
  'after-the-ticket':              HOOK_LIST_RULE,
  'after-the-build':               HOOK_LIST_RULE,
  'after-the-review':              HOOK_LIST_RULE,
  'after-approve-the-code':        HOOK_LIST_RULE,
  'after-the-merge':               HOOK_LIST_RULE,
} as const satisfies ShapeOf<HookPointListsDocument>;

export const HOOK_POINT_NAME_RULE: FieldRule = { oneOf: Object.keys(HOOK_POINTS_SHAPE) };

type BuildPhaseDocument = PipelineRecordDefinitionDocument['buildPhase'];

/** The four phases of a definition, and of the pipeline one ticket runs on. */
export const PHASES_SHAPE = {
  ticketPhase: {
    object: {
      route:          vocabularyRule('ticketRoute'),
      spec:           { object: DOCUMENT_AGENT_STEP_SHAPE },
      specApproval:   { object: SWITCHABLE_APPROVAL_STEP_SHAPE },
      plan:           { object: PLAN_AGENT_STEP_SHAPE },
      planApproval:   { object: SWITCHABLE_APPROVAL_STEP_SHAPE },
      ticket:         { object: DOCUMENT_AGENT_STEP_SHAPE },
      ticketApproval: { object: SWITCHABLE_APPROVAL_STEP_SHAPE },
    } as const satisfies ShapeOf<PipelineRecordDefinitionDocument['ticketPhase']>,
  },
  buildPhase:  { object: { builder: { object: BUILDER_STEP_SHAPE }, buildGates: { object: SWITCHABLE_GATE_STEP_SHAPE } } as const satisfies ShapeOf<BuildPhaseDocument> },
  reviewPhase: {
    object: {
      enabled:     'boolean',
      reviewGates: { object: SWITCHABLE_GATE_STEP_SHAPE },
      reviewer:    { object: REVIEWER_STEP_SHAPE },
      reReview:    { object: RE_REVIEW_STEP_SHAPE },
    } as const satisfies ShapeOf<PipelineRecordDefinitionDocument['reviewPhase']>,
  },
  mergePhase: {
    object: {
      codeApprover: vocabularyRule('codeApprover'),
      codeApproval: { object: CODE_APPROVAL_STEP_SHAPE },
      airlockMerge: { object: AIRLOCK_MERGE_STEP_SHAPE },
    } as const satisfies ShapeOf<PipelineRecordDefinitionDocument['mergePhase']>,
  },
} as const satisfies ShapeOf<Pick<PipelineRecordDefinitionDocument, 'ticketPhase' | 'buildPhase' | 'reviewPhase' | 'mergePhase'>>;

const DEFINITION_SHAPE = {
  ...PHASES_SHAPE,
  hookPoints:            { object: HOOK_POINTS_SHAPE },
  gates:                 { listOf: GATE_DEFINITION_SHAPE },
  prepareSteps:          { listOf: PREPARE_STEP_DEFINITION_SHAPE },
  ticketArtifactStorage: { object: { adapterId: 'text' } as const satisfies ShapeOf<PipelineRecordDefinitionDocument['ticketArtifactStorage']> },
} as const satisfies ShapeOf<PipelineRecordDefinitionDocument>;

const VERSION_SUMMARY_SHAPE = {
  versionNumber:        'whole-number',
  appliedAt:            'text',
  appliedBy:            'passed-over',
  application:          vocabularyRule('applicationKind'),
  appliedThrough:       vocabularyRule('appliedThrough'),
  rolledBackTo:         WHOLE_NUMBER_OR_NULL,
  boardDocumentsCommit: TEXT_OR_NULL,
} as const satisfies ShapeOf<PipelineVersionSummaryDocument>;

const VERSION_SHAPE = { ...VERSION_SUMMARY_SHAPE, definition: { object: DEFINITION_SHAPE } } as const satisfies ShapeOf<PipelineVersionDocument>;

type RowReferenceOf<Kind extends RowReferenceDocument['kind']> = Extract<RowReferenceDocument, { kind: Kind }>;

const ROW_REFERENCE_SHAPES: readonly DocumentShape[] = [
  { kind: { oneOf: ['step'] }, stepKey: vocabularyRule('stepKey') } as const satisfies ShapeOf<RowReferenceOf<'step'>>,
  { kind: { oneOf: ['hook'] }, hookId: 'text' } as const satisfies ShapeOf<RowReferenceOf<'hook'>>,
  { kind: { oneOf: ['gate'] }, gateId: 'text' } as const satisfies ShapeOf<RowReferenceOf<'gate'>>,
  { kind: { oneOf: ['prepare-step'] }, prepareStepId: 'text' } as const satisfies ShapeOf<RowReferenceOf<'prepare-step'>>,
  { kind: { oneOf: ['phase'] }, phase: vocabularyRule('phaseWithASwitch') } as const satisfies ShapeOf<RowReferenceOf<'phase'>>,
];

/** A row by its step key, hook id, gate id, prepare step id or phase. */
export const ROW_REFERENCE_RULE: FieldRule = { anyShapeOf: ROW_REFERENCE_SHAPES };


const DRAFT_SUMMARY_SHAPE = {
  purpose:           vocabularyRule('draftPurpose'),
  baseVersionNumber: WHOLE_NUMBER_OR_NULL,
  revision:          'whole-number',
  changeCount:       'whole-number',
  differs:           'boolean',
} as const satisfies ShapeOf<PipelineDraftSummaryDocument>;

type BoardDocumentOf<Kind extends BoardDocumentDocument['kind']> = Extract<BoardDocumentDocument, { kind: Kind }>;

/** A board document the draft changes, by its kind. */
const BOARD_DOCUMENT_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['constitution'] } } as const satisfies ShapeOf<BoardDocumentOf<'constitution'>>,
    { kind: { oneOf: ['instructions-copy'] }, agentStep: vocabularyRule('stepKey') } as const satisfies ShapeOf<BoardDocumentOf<'instructions-copy'>>,
    { kind: { oneOf: ['hook-instructions'] }, hookId: 'text' } as const satisfies ShapeOf<BoardDocumentOf<'hook-instructions'>>,
  ],
};

type LeftDialogOriginOf<Kind extends LeftDialogOriginDocument['kind']> = Extract<LeftDialogOriginDocument, { kind: Kind }>;

const LEFT_DIALOG_ORIGIN_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['row'] }, row: ROW_REFERENCE_RULE } as const satisfies ShapeOf<LeftDialogOriginOf<'row'>>,
    { kind: { oneOf: ['add-a-hook'] }, hookPoint: vocabularyRule('hookPointName'), reservedHookId: 'text' } as const satisfies ShapeOf<LeftDialogOriginOf<'add-a-hook'>>,
    { kind: { oneOf: ['new-gate'] }, placeInGateStep: { nullable: vocabularyRule('stepKey') } } as const satisfies ShapeOf<LeftDialogOriginOf<'new-gate'>>,
    { kind: { oneOf: ['add-a-prepare-step'] } } as const satisfies ShapeOf<LeftDialogOriginOf<'add-a-prepare-step'>>,
  ],
};

const UPDATE_REQUEST_SHAPE = {
  through:       vocabularyRule('appliedThrough'),
  state:         vocabularyRule('updateRequestState'),
  reason:        { nullable: vocabularyRule('artifactsCommitReason') },
  blockingFiles: 'text-list',
  gitFailure:    TEXT_OR_NULL,
} as const satisfies ShapeOf<PipelineUpdateRequestDocument>;

type BoardDocumentRowOf = Extract<DraftChangeRowDocument, { kind: 'board-document' }>;

/** A change's row: a row of the definition, or the board document a write, a copy or a return changed. */
const DRAFT_CHANGE_ROW_RULE: FieldRule = {
  anyShapeOf: [
    ...ROW_REFERENCE_SHAPES,
    { kind: { oneOf: ['board-document'] }, document: BOARD_DOCUMENT_RULE } as const satisfies ShapeOf<BoardDocumentRowOf>,
  ],
};

const DRAFT_CHANGE_SHAPE = {
  changeNumber: 'whole-number',
  by:           vocabularyRule('changeAuthor'),
  through:      vocabularyRule('appliedThrough'),
  editKinds:    { eachOf: vocabularyRule('draftEditKind') },
  rows:         { eachOf: DRAFT_CHANGE_ROW_RULE },
  at:           'text',
} as const satisfies ShapeOf<DraftChangeDocument>;

const DOCUMENT_AGENT_SHAPE = {
  jobId:        'text',
  document:     BOARD_DOCUMENT_RULE,
  writes:       vocabularyRule('documentAgentWrites'),
  proposedEdit: { nullable: { object: { markdown: 'text', at: 'text' } as const satisfies ShapeOf<ProposedDocumentEditDocument> } },
} as const satisfies ShapeOf<PipelineDocumentAgentDocument>;

const DRAFT_SHAPE = {
  ...DRAFT_SUMMARY_SHAPE,
  definition:           { object: DEFINITION_SHAPE },
  changes:              { listOf: DRAFT_CHANGE_SHAPE },
  boardDocumentChanges: { listOf: { document: BOARD_DOCUMENT_RULE, change: vocabularyRule('artifactChangeKind') } as const satisfies ShapeOf<BoardDocumentChangeDocument>, },
  leftDialogs:          { listOf: { dialog: LEFT_DIALOG_ORIGIN_RULE, unsavedEdit: { recordOf: 'json' } } as const satisfies ShapeOf<LeftDialogDocument> },
  updateRequest:        { nullable: { object: UPDATE_REQUEST_SHAPE } },
  documentAgent:        { nullable: { object: DOCUMENT_AGENT_SHAPE } },
} as const satisfies ShapeOf<PipelineDraftDocument>;

type UnreadableOf<Verdict extends UnreadablePipelineRecordDocument['readingVerdict']> = Extract<UnreadablePipelineRecordDocument, { readingVerdict: Verdict }>;

const OLDER_SHAPE = { readingVerdict: { oneOf: ['older'] } } as const satisfies ShapeOf<UnreadableOf<'older'>>;
const MALFORMED_SHAPE = { readingVerdict: { oneOf: ['malformed'] }, reason: 'text' } as const satisfies ShapeOf<UnreadableOf<'malformed'>>;
const ABSENT_SHAPE = { readingVerdict: { oneOf: ['absent'] } } as const;

type VersionsOf<Verdict extends PipelineVersionsDocument['readingVerdict']> = Extract<PipelineVersionsDocument, { readingVerdict: Verdict }>;
type VersionReadingOf<Verdict extends PipelineVersionReadingDocument['readingVerdict']> = Extract<PipelineVersionReadingDocument, { readingVerdict: Verdict }>;
type DraftReadingOf<Verdict extends PipelineDraftReadingDocument['readingVerdict']> = Extract<PipelineDraftReadingDocument, { readingVerdict: Verdict }>;
type AppliedVersionOf<Verdict extends BoardPipelineRecordDocument['appliedVersion']['readingVerdict']> = Extract<
  BoardPipelineRecordDocument['appliedVersion'], { readingVerdict: Verdict }
>;
type DraftStandingOf<Verdict extends BoardPipelineRecordDocument['draft']['readingVerdict']> = Extract<BoardPipelineRecordDocument['draft'], { readingVerdict: Verdict }>;

/** `GET /api/v1/pipeline/versions`, a shape per reading verdict. */
export const PIPELINE_VERSIONS_SHAPES = {
  absent:   ABSENT_SHAPE satisfies ShapeOf<VersionsOf<'absent'>>,
  readable: {
    readingVerdict:       { oneOf: ['readable'] },
    versions:             { listOf: VERSION_SUMMARY_SHAPE },
    appliedVersionNumber: 'whole-number',
  } as const satisfies ShapeOf<VersionsOf<'readable'>>,
  older:     OLDER_SHAPE,
  malformed: MALFORMED_SHAPE,
} as const satisfies Record<PipelineVersionsDocument['readingVerdict'], DocumentShape>;

/** `GET /api/v1/pipeline/versions/{versionNumber}`, a shape per reading verdict. */
export const PIPELINE_VERSION_READING_SHAPES = {
  readable:  { readingVerdict: { oneOf: ['readable'] }, version: { object: VERSION_SHAPE } } as const satisfies ShapeOf<VersionReadingOf<'readable'>>,
  older:     OLDER_SHAPE,
  malformed: MALFORMED_SHAPE,
} as const satisfies Record<PipelineVersionReadingDocument['readingVerdict'], DocumentShape>;

/** `GET /api/v1/pipeline/draft`, a shape per reading verdict. */
export const PIPELINE_DRAFT_READING_SHAPES = {
  absent:    ABSENT_SHAPE satisfies ShapeOf<DraftReadingOf<'absent'>>,
  readable:  { readingVerdict: { oneOf: ['readable'] }, draft: { object: DRAFT_SHAPE } } as const satisfies ShapeOf<DraftReadingOf<'readable'>>,
  older:     OLDER_SHAPE,
  malformed: MALFORMED_SHAPE,
} as const satisfies Record<PipelineDraftReadingDocument['readingVerdict'], DocumentShape>;

const HOOK_POINT_OFFERS_SHAPE = {
  readsTheCode:     'boolean',
  changesTheCode:   'boolean',
  returnsTheWork:   'boolean',
  haltsForYou:      'boolean',
  doneByYou:        'boolean',
  signsOffTheCode:  'boolean',
  keptByForgeFiles: { eachOf: vocabularyRule('keptByForgeFile') },
} as const satisfies ShapeOf<HookPointOffersDocument>;

const HOOK_POINT_OFFERS_RULE: FieldRule = { object: HOOK_POINT_OFFERS_SHAPE };

const { name: _agentHookName, ...NEW_AGENT_HOOK_SHAPE } = AGENT_HOOK_FIELDS_SHAPE;
const { name: _scriptHookName, ...NEW_SCRIPT_HOOK_SHAPE } = SCRIPT_HOOK_FIELDS_SHAPE;
const { name: _signOffHookName, ...NEW_SIGN_OFF_HOOK_SHAPE } = SIGN_OFF_HOOK_FIELDS_SHAPE;

const HOOK_RULES_SHAPE = {
  newAgentHook:      { object: NEW_AGENT_HOOK_SHAPE },
  newScriptHook:     { object: NEW_SCRIPT_HOOK_SHAPE },
  newSignOffHook:    { object: NEW_SIGN_OFF_HOOK_SHAPE },
  returnCount:       'whole-number',
  offersAtHookPoint: {
    object: {
      'after-the-spec-or-ticket-step': HOOK_POINT_OFFERS_RULE,
      'after-the-plan':                HOOK_POINT_OFFERS_RULE,
      'after-the-ticket':              HOOK_POINT_OFFERS_RULE,
      'after-the-build':               HOOK_POINT_OFFERS_RULE,
      'after-the-review':              HOOK_POINT_OFFERS_RULE,
      'after-approve-the-code':        HOOK_POINT_OFFERS_RULE,
      'after-the-merge':               HOOK_POINT_OFFERS_RULE,
    } as const satisfies ShapeOf<HookRulesDocument['offersAtHookPoint']>,
  },
} as const satisfies ShapeOf<HookRulesDocument>;

const GATE_STATISTICS_SHAPE = {
  gateId:              'text',
  source:              vocabularyRule('gateStatisticsSource'),
  typicalMilliseconds: WHOLE_NUMBER_OR_NULL,
  redCount:            'whole-number',
  runsCounted:         'whole-number',
} as const satisfies ShapeOf<GateStatisticsDocument>;

const GATES_STATISTICS_SHAPE = {
  runsCountedAtMost: 'whole-number',
  gates:             { listOf: GATE_STATISTICS_SHAPE },
} as const satisfies ShapeOf<GatesStatisticsDocument>;

const PREPARE_STEP_STATISTICS_SHAPE = {
  prepareStepId:       'text',
  source:              { oneOf: ['runs', 'none'] },
  typicalMilliseconds: WHOLE_NUMBER_OR_NULL,
  failedCount:         'whole-number',
  runsCounted:         'whole-number',
} as const satisfies ShapeOf<PrepareStepStatisticsDocument>;

/** The board document's `pipelineRecord`. */
export const BOARD_PIPELINE_RECORD_SHAPE = {
  appliedVersion: {
    anyShapeOf: [
      ABSENT_SHAPE satisfies ShapeOf<AppliedVersionOf<'absent'>>,
      { readingVerdict: { oneOf: ['readable'] }, version: { object: VERSION_SHAPE } } as const satisfies ShapeOf<AppliedVersionOf<'readable'>>,
      OLDER_SHAPE,
      MALFORMED_SHAPE,
    ],
  },
  draft: {
    anyShapeOf: [
      ABSENT_SHAPE satisfies ShapeOf<DraftStandingOf<'absent'>>,
      { readingVerdict: { oneOf: ['readable'] }, draft: { object: DRAFT_SUMMARY_SHAPE } } as const satisfies ShapeOf<DraftStandingOf<'readable'>>,
      OLDER_SHAPE,
      MALFORMED_SHAPE,
    ],
  },
  hookRules:             { object: HOOK_RULES_SHAPE },
  gateStatistics:        { object: GATES_STATISTICS_SHAPE },
  prepareStepStatistics: { listOf: PREPARE_STEP_STATISTICS_SHAPE },
  prepareStepsRun:       vocabularyRule('prepareStepsRun'),
} as const satisfies ShapeOf<BoardPipelineRecordDocument>;

/** A refusal's `fields.place` of an edit of the draft. */
export const DRAFT_REFUSAL_PLACE_SHAPE = {
  row:   { nullable: ROW_REFERENCE_RULE },
  field: TEXT_OR_NULL,
} as const satisfies ShapeOf<PipelineDraftRefusalPlaceDocument>;

type DraftResult = Extract<PipelineRecordCommandResultDocument, { draft: unknown }>;
type VersionResult = Extract<PipelineRecordCommandResultDocument, { version: unknown }>;

/**
 * An applied command's `result`, a shape per command kind; an update answers the version it applied, or the draft whose board documents wait
 * for their commit, so it holds one of the two.
 */
export const PIPELINE_RECORD_COMMAND_RESULT_SHAPES = {
  'pipeline-edit':         { kind: { oneOf: ['pipeline-edit'] }, draft: { nullable: { object: DRAFT_SHAPE } } } as const satisfies ShapeOf<DraftResult>,
  'pipeline-edit-check':   { kind: { oneOf: ['pipeline-edit-check'] }, draft: { nullable: { object: DRAFT_SHAPE } } },
  'pipeline-discard':      { kind: { oneOf: ['pipeline-discard'] }, draft: { nullable: { object: DRAFT_SHAPE } } },
  'pipeline-dialog-leave': { kind: { oneOf: ['pipeline-dialog-leave'] }, draft: { nullable: { object: DRAFT_SHAPE } } },
  'pipeline-dialog-drop':  { kind: { oneOf: ['pipeline-dialog-drop'] }, draft: { nullable: { object: DRAFT_SHAPE } } },
  'pipeline-update':       { kind: { oneOf: ['pipeline-update'] }, version: { optional: { object: VERSION_SHAPE } }, draft: { optional: { object: DRAFT_SHAPE } } },
  'pipeline-rollback':     { kind: { oneOf: ['pipeline-rollback'] }, version: { object: VERSION_SHAPE } } as const satisfies ShapeOf<VersionResult>,
} as const satisfies Record<PipelineRecordCommandResultDocument['kind'], DocumentShape>;
