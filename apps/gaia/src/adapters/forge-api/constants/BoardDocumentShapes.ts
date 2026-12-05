/**
 * The shapes Gaia checks a forge's board document with: the inventory of what Gaia's views read and the facts the forge serves, each shape
 * typed against the forge's contract, so a key the contract adds or drops is a compile error here. A key named `passed-over` is one no
 * view reads: Gaia passes it over, and a change of it shows here first.
 */
import type {
  AgentBillingOptionDocument,
  AgentProgramCheckDocument,
  AgentProgramChoiceDocument,
  AgentProgramPlaceDocument,
  AgentToolDocument,
  AgentToolUseDocument,
  AgentVendorDocument,
  BoardAgentDocument,
  PipelineAgentDocument,
  PipelineToolDocument
} from 'forge-contracts/BoardAgentDocuments';
import type {
  BoardDecisionDocument,
  BoardDecisionOptionDocument,
  BoardDecisionQuestionDocument,
  BoardIncidentDeliveryTurnDocument,
  BoardIncidentDocument,
  BoardPictureLimitsDocument,
  BoardQuestionHistoryEntryDocument,
} from 'forge-contracts/BoardConversationDocuments';
import type {
  BoardEndedJobDocument,
  BoardHookMoveByHandDocument,
  BoardHookRedAcceptDocument,
  BoardHookRunDocument,
  BoardJobDocument,
  BoardJobIntakeDocument,
  BoardJobLiveFactsDocument,
  BoardJobNotLaunchedDocument,
  BoardLastToolCallDocument,
  BoardLostLineDocument,
  BoardSessionLastLineDocument,
  BoardSubagentDocument,
  BoardTicketDependentDocument,
  BoardTicketForecastDocument,
  BoardTicketForecastStepDocument,
  BoardTicketHookDocument,
  BoardTicketHookPointDocument,
} from 'forge-contracts/BoardJobDocuments';
import type { BoardConcurrencyBoundsDocument, BoardLimitsDocument } from 'forge-contracts/BoardLimitsDocument';
import type {
  BoardAirlockHolderDocument,
  BoardMergeQueueDocument,
  BoardMergeQueueEntryDocument,
  BoardMergeTargetDocument,
  BoardWaitingForMergeEntryDocument,
} from 'forge-contracts/BoardMergeQueueDocument';
import type {
  BoardAbandonedBringUpDocument,
  BoardAcceptanceItemDocument,
  BoardAnsweredQuestionDocument,
  BoardApprovalFileDocument,
  BoardBringUpGateDocument,
  BoardBringUpGatesDocument,
  BoardBringUpStallDocument,
  BoardCodeAskedAgainDocument,
  BoardCodeChangeDocument,
  BoardCodeCommitDocument,
  BoardCodeFileChangeDocument,
  BoardCodeGatesDocument,
  BoardCodeReviewNotesDocument,
  BoardCodeReviewStartDocument,
  BoardCodeSummaryDocument,
  BoardDraftAgentDocument,
  BoardDraftAnswerDocument,
  BoardDraftQuestionDocument,
  BoardDraftQuestionOptionDocument,
  BoardDraftRequestDocument,
  BoardDraftSummaryDocument,
  BoardEpicDescriptionDocument,
  BoardEpicRollupDocument,
  BoardEpicSpanDocument,
  BoardLogEntryDocument,
  BoardPageDocument,
  BoardPageFactsDocument,
  BoardPagePayloadDocument,
  BoardPageTicketFactsDocument,
  BoardProgressDocument,
  BoardReadyTicketDocument,
  BoardRowFactsDocument,
  BoardTaskDocument,
  BoardTaskPhaseDocument,
  BoardTicketApprovalDocument,
  BoardTicketCodeApprovalDocument,
  BoardTicketDocument,
  BoardTicketDocumentsSummaryDocument,
  BoardTicketDraftDocument,
  BoardTicketMoveByHandDocument,
  BoardTicketSectionDocument,
  BoardTicketTrackProposalDocument,
  BoardTicketWaiverDocument,
  BoardTrackDependencyNotBroughtInDocument,
  BoardTrackDocument,
  BoardTrackOfferDocument,
  BoardSignOffSubjectDocument,
  BoardViewRangeDocument,
  TicketDocumentSummaryDocument
} from 'forge-contracts/BoardPageDocuments';
import type {
  AgentPairDocument,
  AgentStepSettingsDocument,
  ApplyStateDocument,
  BoardAppliedPipelineDocument,
  BoardGateCacheMarkDocument,
  BoardGateProfileRunDocument,
  BoardPipelineApplicationDocument,
  BoardPipelineChoicesDocument,
  BoardPipelineFlowDocument,
  BoardPipelineHistoryEntryDocument,
  BoardPipelineSetupDocument,
  BoardPipelineStepRunTimeDocument,
  CheckedGateDocument,
  ConditionalReReviewDocument,
  ConstitutionDraftDocument,
  ConstitutionOutlineDocument,
  ConstitutionSourcesDocument,
  InstructionEntryDocument,
  PipelineAirlockDocument,
  PipelineBillingDocument,
  PipelineChangeDocument,
  PipelineCheckDocument,
  PipelineCheckResultDocument,
  PipelineConstitutionDocument,
  PipelineDefinitionDocument,
  PipelineFlowEdgeDocument,
  PipelineFlowNodeDocument,
  PipelineGateChipDocument,
  PipelineGateDocument,
  PipelineGateRowDocument,
  PipelineInsertSlotDocument,
  PipelineOccupantDocument,
  PipelineReviewDocument,
  PipelineSetupRecordDocument,
  PipelineSetupSummaryDocument,
  SetupAgentNotFoundDocument,
  SetupApplyFactsDocument,
  SetupBillingKeyDocument,
  SetupContinueHoldDocument,
  PipelineStepDocument,
  ResearchFindingDocument,
  ResearchScriptDocument,
  ResolvedInstructionEntryDocument,
  ResolvedSourceAnnotationDocument,
  SetupEditDocument,
  SetupQuestionDocument,
  SetupQuestionOptionDocument,
  SetupQuestionSubjectDocument,
  SourceAnnotationDocument
} from 'forge-contracts/BoardPipelineDocuments';
import type {
  BoardAttentionEntryDocument,
  BoardJobOffersDocument,
  BoardJobStopHoldsDocument,
  BoardNoticeDocument,
  BoardTarget,
  BoardTicketFactsDocument,
  BoardTicketOffersDocument,
  BoardTodayDocument,
} from 'forge-contracts/BoardReadingDocuments';
import type {
  BoardConcurrencyDocument,
  BoardLaunchSlotsDocument,
  BoardHephaestusDocument,
  BoardUsageDocument,
  BoardUsageWindowDocument,
  ForgeBoardDocument,
} from 'forge-contracts/ForgeBoardDocument';
import type { ForgeRefusalDocument }                from 'forge-contracts/ForgeRefusalDocument';
import type { TicketArtifactStorageChoiceDocument } from 'forge-contracts/PipelineRecordDocuments';

import type { DocumentShape, FieldRule, ShapeOf }                       from '../../../lib/json-value/DocumentShapeUtil.ts';
import { VocabularyMapUtil, type BoardVocabularyName }                  from '../utils/VocabularyMapUtil.ts';
import { COMMENT_ANCHOR_SHAPE, LINE_RANGE_SHAPE }                       from './ArtifactSessionShapes.ts';
import { BOARD_PIPELINE_RECORD_SHAPE, HOOK_POINT_NAME_RULE, HOOK_RULE } from './PipelineRecordShapes.ts';

const TEXT_OR_NULL = { nullable: 'text' } as const;
const WHOLE_NUMBER_OR_NULL = { nullable: 'whole-number' } as const;
const OPTIONAL_TEXT = { optional: 'text' } as const;
const OPTIONAL_TEXT_LIST = { optional: 'text-list' } as const;
const WHOLE_NUMBER_LIST = { eachOf: 'whole-number' } as const;

function vocabularyRule(name: BoardVocabularyName): FieldRule {
  return { oneOf: VocabularyMapUtil.forgeValuesOf(VocabularyMapUtil.vocabularies[name]) };
}

function vocabularyListRule(name: BoardVocabularyName): FieldRule {
  return { eachOf: vocabularyRule(name) };
}

/** An object whose keys are each value of a vocabulary, every one holding a value of the rule. */
function keyedByVocabularyShape(name: BoardVocabularyName, rule: FieldRule): DocumentShape {
  return Object.fromEntries(VocabularyMapUtil.forgeValuesOf(VocabularyMapUtil.vocabularies[name]).map((forgeValue) => [forgeValue, rule]));
}

/** An object whose keys are some values of a vocabulary, every one present holding a value of the rule. */
function partiallyKeyedByVocabularyShape(name: BoardVocabularyName, rule: FieldRule): DocumentShape {
  return Object.fromEntries(VocabularyMapUtil.forgeValuesOf(VocabularyMapUtil.vocabularies[name]).map((forgeValue) => [forgeValue, { optional: rule }]));
}

/** A refusal as a document or a command answer carries it. */
export const REFUSAL_DOCUMENT_SHAPE = { code: 'text', fields: { recordOf: 'json' }, sentence: 'text' } as const satisfies ShapeOf<ForgeRefusalDocument>;

export const TARGET_SHAPE = { subject: vocabularyRule('targetSubject'), id: 'text' } as const satisfies ShapeOf<BoardTarget>;

type ProgramChoiceOf<Key extends 'follows' | 'pinned'> = Extract<AgentProgramChoiceDocument, Record<Key, unknown>>;

const PROGRAM_CHOICE_RULE = {
  anyShapeOf: [
    { follows: { oneOf: ['machine'] } } as const satisfies ShapeOf<ProgramChoiceOf<'follows'>>,
    { pinned: 'text' } as const satisfies ShapeOf<ProgramChoiceOf<'pinned'>>,
  ],
} as const;

const PIPELINE_AGENT_SHAPE = { vendor: 'text', program: PROGRAM_CHOICE_RULE } as const satisfies ShapeOf<PipelineAgentDocument>;

const PIPELINE_TOOL_SHAPE = { name: 'text', path: 'text' } as const satisfies ShapeOf<PipelineToolDocument>;

type ProgramCheckOf<Verdict extends AgentProgramCheckDocument['verdict']> = Extract<AgentProgramCheckDocument, { verdict: Verdict }>;

const PROGRAM_CHECK_RULE = {
  anyShapeOf: [
    { verdict: { oneOf: ['runs'] }, version: 'text' } as const satisfies ShapeOf<ProgramCheckOf<'runs'>>,
    {
      verdict:  { oneOf: ['does-not-run'] },
      cause:    vocabularyRule('agentProgramRefusalCause'),
      sentence: 'text',
    } as const satisfies ShapeOf<ProgramCheckOf<'does-not-run'>>,
  ],
} as const;

type ToolUseOf<Kind extends AgentToolUseDocument['kind']> = Extract<AgentToolUseDocument, { kind: Kind }>;

const TOOL_USE_RULE = {
  anyShapeOf: [
    { kind: { oneOf: ['prepare', 'gate'] }, name: 'text' } as const satisfies ShapeOf<ToolUseOf<'prepare' | 'gate'>>,
    { kind: { oneOf: ['every-job'] } } as const satisfies ShapeOf<ToolUseOf<'every-job'>>,
  ],
} as const;

const AGENT_TOOL_SHAPE = {
  name:     'text',
  path:     TEXT_OR_NULL,
  approved: 'boolean',
  usedBy:   { eachOf: TOOL_USE_RULE },
} as const satisfies ShapeOf<AgentToolDocument>;

const AGENT_BILLING_OPTION_SHAPE = {
  mode:            vocabularyRule('billingMode'),
  keyVariableName: TEXT_OR_NULL,
  capsEachLaunch:  'boolean',
} as const satisfies ShapeOf<AgentBillingOptionDocument>;

const AGENT_VENDOR_SHAPE = {
  vendor:         'text',
  displayName:    'text',
  supported:      'boolean',
  billingOptions: { listOf: AGENT_BILLING_OPTION_SHAPE },
} as const satisfies ShapeOf<AgentVendorDocument>;

const AGENT_SHAPE = {
  vendors:            { listOf: AGENT_VENDOR_SHAPE },
  choice:             { nullable: { object: PIPELINE_AGENT_SHAPE } },
  machineProgramPath: TEXT_OR_NULL,
  programPath:        TEXT_OR_NULL,
  check:              { nullable: PROGRAM_CHECK_RULE },
  places:             { listOf: { path: 'text', found: 'boolean' } as const satisfies ShapeOf<AgentProgramPlaceDocument> },
  toolsListed:        'boolean',
  tools:              { listOf: AGENT_TOOL_SHAPE },
} as const satisfies ShapeOf<BoardAgentDocument>;

const JOB_NOT_LAUNCHED_SHAPE = {
  cause:       vocabularyRule('agentProgramRefusalCause'),
  programPath: TEXT_OR_NULL,
  sentence:    'text',
} as const satisfies ShapeOf<BoardJobNotLaunchedDocument>;

const ATTENTION_ENTRY_SHAPE = {
  key:                     'text',
  kind:                    vocabularyRule('attentionKind'),
  idText:                  'text',
  ticketIds:               'text-list',
  subject:                 'text',
  jobId:                   TEXT_OR_NULL,
  askedBy:                 TEXT_OR_NULL,
  decisionKind:            TEXT_OR_NULL,
  escalatedFromIncidentId: TEXT_OR_NULL,
  metaText:                TEXT_OR_NULL,
  stamp:                   'text',
  stampWord:               vocabularyRule('attentionStampWord'),
  actionLabel:             vocabularyRule('attentionActionLabel'),
  target:                  { object: TARGET_SHAPE },
} as const satisfies ShapeOf<BoardAttentionEntryDocument>;

const NOTICE_SHAPE = {
  kind:          'text',
  facts:         { recordOf: 'json' },
  sentence:      'text',
  causeSentence: OPTIONAL_TEXT,
} as const satisfies ShapeOf<BoardNoticeDocument>;

const TODAY_SHAPE = { calendarDate: 'text', deliveredTickets: 'whole-number', tokens: 'whole-number' } as const satisfies ShapeOf<BoardTodayDocument>;

const HEPHAESTUS_SHAPE = {
  state:          vocabularyRule('hephaestusState'),
  paused:         'boolean',
  codeVersion:    'text',
  restartWarning: 'passed-over',
} as const satisfies ShapeOf<BoardHephaestusDocument>;

const CONCURRENCY_SHAPE = { limit: 'whole-number', agentsInFlight: 'whole-number' } as const satisfies ShapeOf<BoardConcurrencyDocument>;

const LAUNCH_SLOTS_SHAPE = {
  limit:                         'whole-number',
  slotJobIds:                    'text-list',
  inProgressTicketIdsWithoutJob: 'text-list',
} as const satisfies ShapeOf<BoardLaunchSlotsDocument>;

const USAGE_WINDOW_SHAPE = {
  window:      'text',
  lengthHours: { nullable: 'number' },
  utilization: 'number',
  resetsAt:    'text',
} as const satisfies ShapeOf<BoardUsageWindowDocument>;

const USAGE_SHAPE = { resetsAt: TEXT_OR_NULL, window: TEXT_OR_NULL, windows: { listOf: USAGE_WINDOW_SHAPE } } as const satisfies ShapeOf<BoardUsageDocument>;

const TICKET_FACTS_SHAPE = {
  resolvedPriority:                vocabularyRule('ticketPriority'),
  settlesADependency:              'boolean',
  settlesADependencyOnAnotherLine: 'boolean',
  isClosed:                        'boolean',
  noAgentHasPickedItUp:            'boolean',
  reviewRound:                     WHOLE_NUMBER_OR_NULL,
  isRepeatReview:                  'boolean',
} as const satisfies ShapeOf<BoardTicketFactsDocument>;

const TICKET_OFFERS_SHAPE = {
  kinds:           vocabularyListRule('offeredCommandKind'),
  priorityChoices: vocabularyListRule('ticketPriority'),
} as const satisfies ShapeOf<BoardTicketOffersDocument>;

const TICKET_DOCUMENT_SUMMARY_SHAPE = {
  standing:       vocabularyRule('documentStanding'),
  headNumber:     WHOLE_NUMBER_OR_NULL,
  approvedNumber: WHOLE_NUMBER_OR_NULL,
} as const satisfies ShapeOf<TicketDocumentSummaryDocument>;

const TICKET_DOCUMENTS_SUMMARY_SHAPE = {
  spec:      { object: TICKET_DOCUMENT_SUMMARY_SHAPE },
  plan:      { object: TICKET_DOCUMENT_SUMMARY_SHAPE },
  buildHeld: 'boolean',
} as const satisfies ShapeOf<BoardTicketDocumentsSummaryDocument>;

const DRAFT_AGENT_SHAPE = {
  jobId: 'text', role: 'text', tokens: 'whole-number', since: TEXT_OR_NULL
} as const satisfies ShapeOf<BoardDraftAgentDocument>;

const TICKET_DRAFT_SHAPE = {
  stage:        vocabularyRule('draftStage'),
  waitsOnUser:  { nullable: vocabularyRule('draftWait') },
  agent:        { nullable: { object: DRAFT_AGENT_SHAPE } },
  waitingSince: TEXT_OR_NULL,
} as const satisfies ShapeOf<BoardTicketDraftDocument>;

const TICKET_SECTION_SHAPE = { heading: 'text', markdown: 'text' } as const satisfies ShapeOf<BoardTicketSectionDocument>;

const ACCEPTANCE_ITEM_SHAPE = { label: 'text', text: 'text', waived: 'boolean' } as const satisfies ShapeOf<BoardAcceptanceItemDocument>;

const TICKET_TRACK_PROPOSAL_SHAPE = {
  epicKey: 'text',
  title:   'text',
  kind:    vocabularyRule('trackKind'),
  reason:  OPTIONAL_TEXT,
} as const satisfies ShapeOf<BoardTicketTrackProposalDocument>;

const HOOK_RUN_SHAPE = {
  jobId:      'text',
  launchedAt: 'text',
  outcome:    { nullable: vocabularyRule('hookRunOutcome') },
  cause:      TEXT_OR_NULL,
  findings:   'text-list',
  endedAt:    TEXT_OR_NULL,
} as const satisfies ShapeOf<BoardHookRunDocument>;

const HOOK_MOVE_BY_HAND_SHAPE = {
  kind: vocabularyRule('hookMoveKind'), by: 'text', reason: 'text', at: 'text'
} as const satisfies ShapeOf<BoardHookMoveByHandDocument>;

const HOOK_RED_ACCEPT_SHAPE = {
  jobId: 'text', by: 'text', reason: 'text', at: 'text'
} as const satisfies ShapeOf<BoardHookRedAcceptDocument>;

const TICKET_HOOK_SHAPE = {
  hook:         HOOK_RULE,
  standing:     vocabularyRule('hookStanding'),
  cause:        TEXT_OR_NULL,
  findings:     'text-list',
  runs:         { listOf: HOOK_RUN_SHAPE },
  movesByHand:  { listOf: HOOK_MOVE_BY_HAND_SHAPE },
  offers:       vocabularyListRule('hookMoveKind'),
  redsAccepted: { listOf: HOOK_RED_ACCEPT_SHAPE },
} as const satisfies ShapeOf<BoardTicketHookDocument>;

const TICKET_HOOK_POINT_SHAPE = {
  hookPoint:       HOOK_POINT_NAME_RULE,
  enteredAt:       'text',
  pipelineVersion: WHOLE_NUMBER_OR_NULL,
  hooks:           { listOf: TICKET_HOOK_SHAPE },
} as const satisfies ShapeOf<BoardTicketHookPointDocument>;

type SignOffSubjectOf<Kind extends BoardSignOffSubjectDocument['kind']> = Extract<BoardSignOffSubjectDocument, { kind: Kind }>;

const APPROVAL_FILE_SHAPE = {
  subject: {
    anyShapeOf: [
      { kind: { oneOf: ['artifact'] }, fileName: 'text' } as const satisfies ShapeOf<SignOffSubjectOf<'artifact'>>,
      { kind: { oneOf: ['code'] } } as const satisfies ShapeOf<SignOffSubjectOf<'code'>>,
    ],
  },
  currentVersion: 'text',
  signedVersion:  TEXT_OR_NULL,
  standing:       { oneOf: ['to-sign-off', 'signed-off', 'asked-again'] },
} as const satisfies ShapeOf<BoardApprovalFileDocument>;

const TICKET_APPROVAL_SHAPE = {
  approvalRowId:   'text',
  waitingSince:    'text',
  files:           { listOf: APPROVAL_FILE_SHAPE },
  movePastOffered: 'boolean',
} as const satisfies ShapeOf<BoardTicketApprovalDocument>;

const CODE_COMMIT_SHAPE = { commit: 'text', subject: 'text', authorName: 'text' } as const satisfies ShapeOf<BoardCodeCommitDocument>;

export const CODE_FILE_CHANGE_SHAPE = {
  path:         'text',
  linesAdded:   WHOLE_NUMBER_OR_NULL,
  linesRemoved: WHOLE_NUMBER_OR_NULL,
} as const satisfies ShapeOf<BoardCodeFileChangeDocument>;

const CODE_CHANGE_SHAPE = {
  fromCommit: 'text',
  toCommit:   'text',
  commits:    { listOf: CODE_COMMIT_SHAPE },
  files:      { listOf: CODE_FILE_CHANGE_SHAPE },
} as const satisfies ShapeOf<BoardCodeChangeDocument>;

const CODE_SUMMARY_SHAPE = {
  branch:                  'text',
  target:                  'text',
  branchCommit:            TEXT_OR_NULL,
  commitsBehind:           WHOLE_NUMBER_OR_NULL,
  change:                  { nullable: { object: CODE_CHANGE_SHAPE } },
  uncommittedPaths:        { nullable: 'text-list' },
  descendsFromReviewStart: { nullable: vocabularyRule('commitDescent') },
} as const satisfies ShapeOf<BoardCodeSummaryDocument>;

const CODE_GATES_SHAPE = { greenPhase: { nullable: vocabularyRule('gatePhase') }, greenIsCurrent: { nullable: 'boolean' } } as const satisfies ShapeOf<BoardCodeGatesDocument>;

const CODE_REVIEW_START_SHAPE = { how: vocabularyRule('codeReviewStart'), commit: 'text', startedAt: 'text' } as const satisfies ShapeOf<BoardCodeReviewStartDocument>;

const CODE_ASKED_AGAIN_SHAPE = {
  because:        vocabularyRule('codeAskedAgainCause'),
  signedCommit:   'text',
  putBeforeUser:  'text',
  mergeCommit:    TEXT_OR_NULL,
  changedLines:   WHOLE_NUMBER_OR_NULL,
  thresholdLines: WHOLE_NUMBER_OR_NULL,
  resolution:     { nullable: { object: CODE_CHANGE_SHAPE } },
} as const satisfies ShapeOf<BoardCodeAskedAgainDocument>;

const ABANDONED_BRING_UP_SHAPE = {
  because:         vocabularyRule('bringUpAbandonCause'),
  resetTo:         'text',
  leftAt:          'text',
  commitsTakenOff: 'whole-number',
  droppedPaths:    'text-list',
} as const satisfies ShapeOf<BoardAbandonedBringUpDocument>;

const BRING_UP_STALL_SHAPE = { jobId: 'text', outcome: 'text', cause: TEXT_OR_NULL } as const satisfies ShapeOf<BoardBringUpStallDocument>;

const BRING_UP_GATES_SHAPE = {
  phase: vocabularyRule('gatePhase'),
  gates: { listOf: { name: 'text', standing: vocabularyRule('bringUpGateStanding') } as const satisfies ShapeOf<BoardBringUpGateDocument> },
} as const satisfies ShapeOf<BoardBringUpGatesDocument>;

const CODE_REVIEW_NOTES_SHAPE = {
  review: 'whole-number', fileName: 'text', signedCommit: 'text', signedAt: 'text'
} as const satisfies ShapeOf<BoardCodeReviewNotesDocument>;

const TICKET_CODE_APPROVAL_SHAPE = {
  stage:            vocabularyRule('codeApprovalStage'),
  review:           'whole-number',
  bringUpJobId:     TEXT_OR_NULL,
  stall:            { nullable: { object: BRING_UP_STALL_SHAPE } },
  bringUpGates:     { nullable: { object: BRING_UP_GATES_SHAPE } },
  reviewStart:      { nullable: { object: CODE_REVIEW_START_SHAPE } },
  askedAgain:       { nullable: { object: CODE_ASKED_AGAIN_SHAPE } },
  abandonedBringUp: { nullable: { object: ABANDONED_BRING_UP_SHAPE } },
  signedCommit:     TEXT_OR_NULL,
  movedByHandAt:    TEXT_OR_NULL,
  gates:            { object: CODE_GATES_SHAPE },
  summary:          { nullable: { object: CODE_SUMMARY_SHAPE } },
  earlierNotes:     { listOf: CODE_REVIEW_NOTES_SHAPE },
  offers:           vocabularyListRule('codeApprovalOffer'),
} as const satisfies ShapeOf<BoardTicketCodeApprovalDocument>;

type MoveByHandOf<Move extends BoardTicketMoveByHandDocument['move']> = Extract<BoardTicketMoveByHandDocument, { move: Move }>;

const TICKET_MOVE_BY_HAND_RULE = {
  anyShapeOf: [
    {
      move: { oneOf: ['move-past-hook'] }, hookId: 'text', by: 'text', reason: 'text', at: 'text'
    } as const satisfies ShapeOf<MoveByHandOf<'move-past-hook'>>,
    {
      move: { oneOf: ['accept-red'] }, hookId: 'text', jobId: 'text', by: 'text', reason: 'text', at: 'text'
    } as const satisfies ShapeOf<MoveByHandOf<'accept-red'>>,
    {
      move: { oneOf: ['move-past-approval'] }, approval: 'text', commit: TEXT_OR_NULL, by: 'text', reason: 'text', at: 'text'
    } as const satisfies ShapeOf<MoveByHandOf<'move-past-approval'>>,
  ],
} as const;

const TICKET_WAIVER_SHAPE = { acceptanceItem: 'whole-number', reason: 'text' } as const satisfies ShapeOf<BoardTicketWaiverDocument>;

const ANSWERED_QUESTION_SHAPE = {
  askedIn:        'text',
  question:       'text',
  answer:         'text',
  askedByJobKind: TEXT_OR_NULL,
  answeredAt:     'text',
} as const satisfies ShapeOf<BoardAnsweredQuestionDocument>;

const TICKET_SHAPE = {
  id:                'text',
  title:             'text',
  type:              vocabularyRule('ticketType'),
  status:            vocabularyRule('ticketStatus'),
  priority:          { optional: vocabularyRule('ticketPriority') },
  size:              { optional: vocabularyRule('ticketSize') },
  hold:              OPTIONAL_TEXT,
  epics:             OPTIONAL_TEXT_LIST,
  track:             OPTIONAL_TEXT,
  trackMerge:        { optional: vocabularyRule('trackMergeKind') },
  trackProposal:     { optional: { object: TICKET_TRACK_PROPOSAL_SHAPE } },
  dependsOn:         OPTIONAL_TEXT_LIST,
  branch:            OPTIONAL_TEXT,
  reason:            OPTIONAL_TEXT,
  network:           OPTIONAL_TEXT_LIST,
  introducedBy:      OPTIONAL_TEXT,
  foundInReview:     OPTIONAL_TEXT,
  filedByJob:        OPTIONAL_TEXT,
  task:              WHOLE_NUMBER_OR_NULL,
  filed:             'text',
  updated:           'text',
  started:           TEXT_OR_NULL,
  finished:          TEXT_OR_NULL,
  delivered:         TEXT_OR_NULL,
  abandonedAt:       TEXT_OR_NULL,
  bodyMarkdown:      'text',
  sections:          { listOf: TICKET_SECTION_SHAPE },
  acceptanceItems:   { listOf: ACCEPTANCE_ITEM_SHAPE },
  facts:             { object: TICKET_FACTS_SHAPE },
  offers:            { object: TICKET_OFFERS_SHAPE },
  documents:         { optional: { object: TICKET_DOCUMENTS_SUMMARY_SHAPE } },
  draft:             { optional: { object: TICKET_DRAFT_SHAPE } },
  hookPoint:         { optional: { object: TICKET_HOOK_POINT_SHAPE } },
  approval:          { optional: { object: TICKET_APPROVAL_SHAPE } },
  waivers:           { listOf: TICKET_WAIVER_SHAPE },
  answeredQuestions: { listOf: ANSWERED_QUESTION_SHAPE },
  codeApproval:      { optional: { object: TICKET_CODE_APPROVAL_SHAPE } },
  movesByHand:       { eachOf: TICKET_MOVE_BY_HAND_RULE },
} as const satisfies ShapeOf<BoardTicketDocument>;

const TASK_PHASE_SHAPE = { status: vocabularyRule('taskStatus'), at: 'text' } as const satisfies ShapeOf<BoardTaskPhaseDocument>;

const TASK_SHAPE = {
  id:             'whole-number',
  name:           'text',
  status:         vocabularyRule('taskStatus'),
  start:          TEXT_OR_NULL,
  end:            TEXT_OR_NULL,
  owner:          'text',
  note:           'text',
  ticket:         TEXT_OR_NULL,
  tokens:         WHOLE_NUMBER_OR_NULL,
  reviewed:       OPTIONAL_TEXT,
  reviewRound:    { optional: 'whole-number' },
  history:        { optional: { listOf: TASK_PHASE_SHAPE } },
  reviewOf:       OPTIONAL_TEXT,
  reviewBarRound: { optional: 'whole-number' },
} as const satisfies ShapeOf<BoardTaskDocument>;

const LOG_ENTRY_SHAPE = {
  at:        'text',
  text:      'text',
  taskIds:   { optional: WHOLE_NUMBER_LIST },
  ticketIds: OPTIONAL_TEXT_LIST,
} as const satisfies ShapeOf<BoardLogEntryDocument>;

const AUTOMATIC_RANGE_SHAPE = { kind: { oneOf: ['auto'] } } as const satisfies ShapeOf<Extract<BoardViewRangeDocument, { kind: 'auto' }>>;

const WINDOW_RANGE_SHAPE = {
  kind:        { oneOf: ['absolute', 'relative'] },
  from:        'text',
  to:          'text',
  tickMinutes: WHOLE_NUMBER_OR_NULL,
} as const satisfies ShapeOf<Extract<BoardViewRangeDocument, { kind: 'absolute' }>>;

const PROGRESS_SHAPE = {
  startedAt:       'text',
  view:            { anyShapeOf: [AUTOMATIC_RANGE_SHAPE, WINDOW_RANGE_SHAPE] },
  hephaestusState: vocabularyRule('hephaestusSetting'),
  tasks:           { listOf: TASK_SHAPE },
  log:             { listOf: LOG_ENTRY_SHAPE },
} as const satisfies ShapeOf<BoardProgressDocument>;

const ROW_FACTS_SHAPE = {
  displayState:                   vocabularyRule('displayState'),
  deliveredRowCountsAsReviewed:   'boolean',
  ownRowPositionOfReviewedTicket: WHOLE_NUMBER_OR_NULL,
} as const satisfies ShapeOf<BoardRowFactsDocument>;

const PAGE_TICKET_FACTS_SHAPE = {
  ticketId:           'text',
  ownRowPosition:     WHOLE_NUMBER_OR_NULL,
  reviewBarPositions: WHOLE_NUMBER_LIST,
  displayState:       vocabularyRule('displayState'),
  waitingOnTicketIds: 'text-list',
} as const satisfies ShapeOf<BoardPageTicketFactsDocument>;

const EPIC_SPAN_SHAPE = { start: 'text', end: TEXT_OR_NULL } as const satisfies ShapeOf<BoardEpicSpanDocument>;

const TRACK_OFFER_SHAPE = {
  kind:    vocabularyRule('trackCommandKind'),
  offered: 'boolean',
  refusal: { optional: { object: { reason: 'text', text: 'text' } } },
} as const satisfies ShapeOf<BoardTrackOfferDocument>;

const TRACK_DEPENDENCY_NOT_BROUGHT_IN_SHAPE = {
  ticketId:           'text',
  dependencyTicketId: 'text',
} as const satisfies ShapeOf<BoardTrackDependencyNotBroughtInDocument>;

const TRACK_SHAPE = {
  kind:                     vocabularyRule('trackKind'),
  branch:                   'text',
  pendingKindSwitch:        { nullable: { object: { kind: vocabularyRule('trackKind'), afterTicketId: 'text' } } },
  state:                    vocabularyRule('trackState'),
  mergeTicketId:            TEXT_OR_NULL,
  bringMainInTicketId:      TEXT_OR_NULL,
  unsettledTicketIds:       'text-list',
  aheadOfMain:              WHOLE_NUMBER_OR_NULL,
  behindMain:               WHOLE_NUMBER_OR_NULL,
  mainLastInAt:             'text',
  ticketGateSets:           { listOf: { ticketId: 'text', gateSet: vocabularyRule('ticketGateSet') } },
  dependenciesNotBroughtIn: { listOf: TRACK_DEPENDENCY_NOT_BROUGHT_IN_SHAPE },
  offers:                   { listOf: TRACK_OFFER_SHAPE },
} as const satisfies ShapeOf<BoardTrackDocument>;

const EPIC_SHAPE = {
  key:                 'text',
  title:               'text',
  slot:                'whole-number',
  ticketIds:           'text-list',
  ticketCountByStatus: { object: keyedByVocabularyShape('ticketStatus', 'whole-number') },
  tokens:              'whole-number',
  span:                { nullable: { object: EPIC_SPAN_SHAPE } },
  track:               { nullable: { object: TRACK_SHAPE } },
  mergedToMainAt:      TEXT_OR_NULL,
} as const satisfies ShapeOf<BoardEpicRollupDocument>;

const READY_TICKET_SHAPE = { id: 'text', held: { optional: 'boolean' } } as const satisfies ShapeOf<BoardReadyTicketDocument>;

const QUESTION_OPTION_SHAPE = { letter: 'text', text: 'text' } as const satisfies ShapeOf<BoardDraftQuestionOptionDocument & SetupQuestionOptionDocument>;

const LETTERS_ANSWER_SHAPE = { letters: 'text-list', answeredAt: 'text' } as const satisfies ShapeOf<Extract<BoardDraftAnswerDocument, { letters: unknown }>>;

const TEXT_ANSWER_SHAPE = { text: 'text', answeredAt: 'text' } as const satisfies ShapeOf<Extract<BoardDraftAnswerDocument, { text: unknown }>>;

const QUESTION_ANSWER_RULE = { nullable: { anyShapeOf: [LETTERS_ANSWER_SHAPE, TEXT_ANSWER_SHAPE] } } as const;

/** A follow-up is a question of the same shape, so its rule is read from the shape it is part of when the shape is checked. */
const DRAFT_QUESTION_SHAPE: ShapeOf<BoardDraftQuestionDocument> = {
  id:          'text',
  question:    'text',
  context:     'text',
  options:     { listOf: QUESTION_OPTION_SHAPE },
  multiple:    'boolean',
  recommended: 'text-list',
  answer:      QUESTION_ANSWER_RULE,
  get followUps(): FieldRule {
    return { listOf: DRAFT_QUESTION_SHAPE };
  },
};

const FILING_DRAFT_SHAPE = {
  id:                'text',
  title:             'text',
  claimOwner:        TEXT_OR_NULL,
  openedAt:          'text',
  state:             vocabularyRule('draftState'),
  openQuestionCount: 'whole-number',
  questions:         { listOf: DRAFT_QUESTION_SHAPE },
} as const satisfies ShapeOf<BoardDraftSummaryDocument>;

const PAGE_FACTS_SHAPE = {
  rows:         { listOf: ROW_FACTS_SHAPE },
  tickets:      { listOf: PAGE_TICKET_FACTS_SHAPE },
  epics:        { listOf: EPIC_SHAPE },
  readyTickets: { listOf: READY_TICKET_SHAPE },
  drafts:       { listOf: FILING_DRAFT_SHAPE },
} as const satisfies ShapeOf<BoardPageFactsDocument>;

const EPIC_DESCRIPTION_SHAPE = { key: 'text', descriptionMarkdown: 'text' } as const satisfies ShapeOf<BoardEpicDescriptionDocument>;

const DRAFT_REQUEST_SHAPE = { id: 'text', request: 'text' } as const satisfies ShapeOf<BoardDraftRequestDocument>;

const PAGE_PAYLOAD_SHAPE = {
  progress:         { object: PROGRESS_SHAPE },
  epicDescriptions: { listOf: EPIC_DESCRIPTION_SHAPE },
  draftRequests:    { listOf: DRAFT_REQUEST_SHAPE },
  boardFacts:       { object: PAGE_FACTS_SHAPE },
} as const satisfies ShapeOf<BoardPagePayloadDocument>;

const PAGE_SHAPE = { payload: { object: PAGE_PAYLOAD_SHAPE }, tickets: { listOf: TICKET_SHAPE } } as const satisfies ShapeOf<BoardPageDocument>;

const LAST_TOOL_CALL_SHAPE = { toolName: 'text', startedAt: TEXT_OR_NULL, running: 'boolean' } as const satisfies ShapeOf<BoardLastToolCallDocument>;

const SUBAGENT_SHAPE = {
  parentToolUseId: 'text',
  toolCalls:       'whole-number',
  lastToolCall:    { nullable: { object: LAST_TOOL_CALL_SHAPE } },
  tokens:          'whole-number',
  state:           vocabularyRule('subagentState'),
  description:     TEXT_OR_NULL,
} as const satisfies ShapeOf<BoardSubagentDocument>;

const SESSION_LAST_LINE_SHAPE = {
  role: vocabularyRule('sessionLineRole'),
  text: 'text',
  at:   TEXT_OR_NULL,
} as const satisfies ShapeOf<BoardSessionLastLineDocument>;

const JOB_LIVE_FACTS_SHAPE = {
  calls:                  'whole-number',
  callBudget:             WHOLE_NUMBER_OR_NULL,
  tokens:                 'whole-number',
  toolCalls:              'whole-number',
  lastToolCall:           { nullable: { object: LAST_TOOL_CALL_SHAPE } },
  subagents:              { listOf: SUBAGENT_SHAPE },
  toolCallsWithSubagents: 'whole-number',
  silentSweeps:           'whole-number',
  turn:                   { nullable: vocabularyRule('jobTurn') },
  messagesWaiting:        'whole-number',
  lastLine:               { nullable: { object: SESSION_LAST_LINE_SHAPE } },
} as const satisfies ShapeOf<BoardJobLiveFactsDocument>;

const LOST_LINE_SHAPE = { line: vocabularyRule('lostLineKind'), cause: vocabularyRule('interruptionCause') } as const satisfies ShapeOf<BoardLostLineDocument>;

const JOB_INTAKE_SHAPE = { text: 'text', title: TEXT_OR_NULL } as const satisfies ShapeOf<BoardJobIntakeDocument>;

const JOB_OFFERS_SHAPE = {
  stopModes:    vocabularyListRule('jobStopMode'),
  takesFresh:   'boolean',
  takesMessage: 'boolean',
} as const satisfies ShapeOf<BoardJobOffersDocument>;

const JOB_STOP_HOLDS_SHAPE = { stop: 'text', windDown: 'text' } as const satisfies ShapeOf<BoardJobStopHoldsDocument>;

const JOB_SHAPE = {
  id:            'text',
  kind:          'text',
  role:          TEXT_OR_NULL,
  ticketIds:     'text-list',
  state:         vocabularyRule('jobState'),
  attempt:       'whole-number',
  childInstance: 'whole-number',
  crashResumes:  'whole-number',
  launchedAt:    TEXT_OR_NULL,
  airlock:       { nullable: { object: { phase: 'text' } } },
  interruption:  { nullable: vocabularyRule('interruptionCause') },
  lostLine:      { nullable: { object: LOST_LINE_SHAPE } },
  stopRequest:   { nullable: vocabularyRule('jobStopRequest') },
  intake:        { nullable: { object: JOB_INTAKE_SHAPE } },
  notLaunched:   { nullable: { object: JOB_NOT_LAUNCHED_SHAPE } },
  live:          { object: JOB_LIVE_FACTS_SHAPE },
  stopHolds:     { object: JOB_STOP_HOLDS_SHAPE },
  offers:        { object: JOB_OFFERS_SHAPE },
} as const satisfies ShapeOf<BoardJobDocument>;

const ENDED_JOB_SHAPE = {
  id:        'text',
  kind:      'text',
  role:      TEXT_OR_NULL,
  ticketIds: 'text-list',
  attempt:   'whole-number',
  outcome:   'text',
  cause:     TEXT_OR_NULL,
  endedAt:   'text',
} as const satisfies ShapeOf<BoardEndedJobDocument>;

type ForecastStepOf<Kind extends BoardTicketForecastStepDocument['kind']> = Extract<BoardTicketForecastStepDocument, { kind: Kind }>;

const FORECAST_STEP_SHAPES = [
  { kind: { oneOf: ['at-hook-point'] }, hookPoint: HOOK_POINT_NAME_RULE } as const satisfies ShapeOf<ForecastStepOf<'at-hook-point'>>,
  {
    kind: { oneOf: ['hook-run'] }, hookPoint: HOOK_POINT_NAME_RULE, hookId: 'text', jobId: TEXT_OR_NULL
  } as const satisfies ShapeOf<ForecastStepOf<'hook-run'>>,
  { kind: { oneOf: ['build'] }, attempt: 'whole-number', jobId: TEXT_OR_NULL } as const satisfies ShapeOf<ForecastStepOf<'build'>>,
  { kind: { oneOf: ['customs-and-gates'] }, gateNames: 'text-list', jobId: TEXT_OR_NULL } as const satisfies ShapeOf<ForecastStepOf<'customs-and-gates'>>,
  { kind: { oneOf: ['review'] }, round: 'whole-number', jobId: TEXT_OR_NULL } as const satisfies ShapeOf<ForecastStepOf<'review'>>,
  { kind: { oneOf: ['merge-approval', 'land'] }, target: TEXT_OR_NULL } as const satisfies ShapeOf<ForecastStepOf<'merge-approval' | 'land'>>,
  { kind: { oneOf: ['integrate'] }, target: TEXT_OR_NULL, track: 'text' } as const satisfies ShapeOf<ForecastStepOf<'integrate'>>,
  { kind: { oneOf: ['await-merge-with-main'] }, track: 'text' } as const satisfies ShapeOf<ForecastStepOf<'await-merge-with-main'>>,
] as const;

const TICKET_DEPENDENT_SHAPE = { ticketId: 'text', stillWaitingOnTicketIds: 'text-list' } as const satisfies ShapeOf<BoardTicketDependentDocument>;

const TICKET_FORECAST_SHAPE = {
  ticketId:         'text',
  steps:            { eachOf: { anyShapeOf: FORECAST_STEP_SHAPES } },
  currentStepIndex: WHOLE_NUMBER_OR_NULL,
  dependents:       { listOf: TICKET_DEPENDENT_SHAPE },
} as const satisfies ShapeOf<BoardTicketForecastDocument>;

const WAITING_FOR_MERGE_SHAPE = {
  ticketId:        'text',
  priority:        vocabularyRule('ticketPriority'),
  againstTarget:   vocabularyRule('mergePrediction'),
  conflictedFiles: { nullable: 'text-list' },
} as const satisfies ShapeOf<BoardWaitingForMergeEntryDocument>;

const MERGE_QUEUE_ENTRY_SHAPE = { ...WAITING_FOR_MERGE_SHAPE, conflictsCaused: 'whole-number' } as const satisfies ShapeOf<BoardMergeQueueEntryDocument>;

const AIRLOCK_HOLDER_SHAPE = { jobId: 'text', ticketIds: 'text-list', phase: 'text' } as const satisfies ShapeOf<BoardAirlockHolderDocument>;

const MERGE_TARGET_SHAPE = {
  target:                 'text',
  holder:                 { nullable: { object: AIRLOCK_HOLDER_SHAPE } },
  order:                  { listOf: MERGE_QUEUE_ENTRY_SHAPE },
  waitingForMerge:        { listOf: WAITING_FOR_MERGE_SHAPE },
  pairwiseConflicts:      { eachOf: 'text-list' },
  targetMovedDecisionIds: 'text-list',
} as const satisfies ShapeOf<BoardMergeTargetDocument>;

const MERGE_QUEUE_SHAPE = { queuedTicketIds: 'text-list', targets: { listOf: MERGE_TARGET_SHAPE } } as const satisfies ShapeOf<BoardMergeQueueDocument>;

const DECISION_OPTION_SHAPE = {
  letter:           'text',
  label:            'text',
  description:      'text',
  recommended:      'boolean',
  touches:          OPTIONAL_TEXT_LIST,
  tradeOff:         OPTIONAL_TEXT,
  acceptanceEffect: OPTIONAL_TEXT,
} as const satisfies ShapeOf<BoardDecisionOptionDocument>;

const DECISION_QUESTION_SHAPE = {
  question:    'text',
  header:      'text',
  multiSelect: 'boolean',
  options:     { listOf: DECISION_OPTION_SHAPE },
} as const satisfies ShapeOf<BoardDecisionQuestionDocument>;

const DECISION_SHAPE = {
  id:        'text',
  kind:      'text',
  ticketIds: 'text-list',
  jobId:     TEXT_OR_NULL,
  askedBy:   'text',
  questions: { listOf: DECISION_QUESTION_SHAPE },
  context:   'text',
  openedAt:  'text',
  document:  { optional: vocabularyRule('ticketDocumentKind') },
  anchor:    { optional: { object: COMMENT_ANCHOR_SHAPE } },
  placement: { optional: { nullable: { object: LINE_RANGE_SHAPE } } },
} as const satisfies ShapeOf<BoardDecisionDocument>;

const DELIVERY_TURN_SHAPE = { jobId: 'text', chatSequence: 'whole-number' } as const satisfies ShapeOf<BoardIncidentDeliveryTurnDocument>;

const INCIDENT_SHAPE = {
  id:              'text',
  kind:            'text',
  ticketIds:       'text-list',
  jobId:           TEXT_OR_NULL,
  facts:           { recordOf: 'text' },
  defaultMove:     'text',
  deliveredInTurn: { nullable: { object: DELIVERY_TURN_SHAPE } },
  openedAt:        'text',
} as const satisfies ShapeOf<BoardIncidentDocument>;

const QUESTION_HISTORY_ENTRY_SHAPE = {
  kind:       'text',
  at:         'text',
  jobId:      OPTIONAL_TEXT,
  ticketId:   OPTIONAL_TEXT,
  decisionId: OPTIONAL_TEXT,
  incidentId: OPTIONAL_TEXT,
  fields:     { recordOf: 'json' },
} as const satisfies ShapeOf<BoardQuestionHistoryEntryDocument>;

const PICTURE_LIMITS_SHAPE = {
  perMessage:     'whole-number',
  sizeLimitBytes: 'whole-number',
  mediaTypes:     'text-list',
} as const satisfies ShapeOf<BoardPictureLimitsDocument>;

type InstructionOf<Kind extends InstructionEntryDocument['kind']> = Extract<InstructionEntryDocument, { kind: Kind }>;

const INSTRUCTION_RULE = {
  anyShapeOf: [
    { kind: { oneOf: ['constitution'] } } as const satisfies ShapeOf<InstructionOf<'constitution'>>,
    { kind: { oneOf: ['default-brief'] }, role: vocabularyRule('pipelineAgentRole') } as const satisfies ShapeOf<InstructionOf<'default-brief'>>,
    { kind: { oneOf: ['file'] }, path: 'text' } as const satisfies ShapeOf<InstructionOf<'file'>>,
  ],
} as const;

const CONCURRENCY_BOUNDS_SHAPE = { lowest: 'whole-number', ceiling: 'whole-number', default: 'whole-number' } as const satisfies ShapeOf<BoardConcurrencyBoundsDocument>;

const AGENT_PAIR_SHAPE = { model: vocabularyRule('agentModel'), effort: vocabularyRule('agentEffort') } as const satisfies ShapeOf<AgentPairDocument>;

const DOCUMENT_RULES_SHAPE = keyedByVocabularyShape('ticketDocumentKind', vocabularyRule('documentReadingRule'));

const LIMITS_SHAPE = {
  tickStepLadderMinutes:      WHOLE_NUMBER_LIST,
  maximumTicksPerAxis:        'whole-number',
  axisMinimumSpanMinutes:     'whole-number',
  axisPaddingMinutes:         'whole-number',
  minimumBarWidthPercent:     'number',
  hoursAxisLabelLimitMinutes: 'whole-number',
  weekAxisLabelLimitMinutes:  'whole-number',
  hourMinutes:                'whole-number',
  dayMinutes:                 'whole-number',
  tickCountSafetyBound:       'whole-number',
  dateAndClockLength:         'whole-number',
  calendarDateLength:         'whole-number',
  monthAndDaySliceStart:      'whole-number',
  clockSliceStart:            'whole-number',
  clockSliceEnd:              'whole-number',
  concurrency:                { object: CONCURRENCY_BOUNDS_SHAPE },
  workerModel:                vocabularyRule('agentModel'),
  workerEffort:               vocabularyRule('agentEffort'),
  reworkRoundThresholdLines:  'whole-number',
  defaultTicketPriority:      vocabularyRule('ticketPriority'),
  firstRepeatReviewRound:     'whole-number',
  defaultInstructionsOfRole:  { object: keyedByVocabularyShape('pipelineAgentRole', { eachOf: INSTRUCTION_RULE }) },
  reReviewThresholdStepLines: 'whole-number',
  defaultAgentPairOfRole:     { object: keyedByVocabularyShape('pipelineAgentRole', { object: AGENT_PAIR_SHAPE }) },
  defaultDocumentsOfRole:     { object: { builder: { object: DOCUMENT_RULES_SHAPE }, reviewer: { object: DOCUMENT_RULES_SHAPE } } },
  fixedDocumentsOfRole:       { object: { builder: vocabularyListRule('ticketDocumentKind'), reviewer: vocabularyListRule('ticketDocumentKind') } },
  defaultApprovals:           { object: keyedByVocabularyShape('pipelineApproval', 'boolean') },
  defaultTicketWritingRoute:  vocabularyRule('ticketWritingRoute'),
} as const satisfies ShapeOf<BoardLimitsDocument>;

const STEP_SHAPE = { name: 'text', run: 'text', in: OPTIONAL_TEXT } as const satisfies ShapeOf<PipelineStepDocument>;

const GATE_SHAPE = {
  name:      'text',
  run:       'text',
  fix:       OPTIONAL_TEXT,
  in:        OPTIONAL_TEXT,
  definedBy: 'passed-over',
  network:   OPTIONAL_TEXT_LIST,
  writes:    OPTIONAL_TEXT_LIST,
  forgeOnly: 'passed-over',
} as const satisfies ShapeOf<PipelineGateDocument>;

const PHASE_ORDERS_SHAPE = keyedByVocabularyShape('gatePhase', 'text-list');

const AGENT_STEP_SETTINGS_SHAPE = {
  model:        { optional: vocabularyRule('agentModel') },
  effort:       { optional: vocabularyRule('agentEffort') },
  instructions: { optional: { eachOf: INSTRUCTION_RULE } },
  documents:    { optional: { object: partiallyKeyedByVocabularyShape('ticketDocumentKind', vocabularyRule('documentReadingRule')) } },
} as const satisfies ShapeOf<AgentStepSettingsDocument>;

const RE_REVIEW_SHAPE = { thresholdLines: 'whole-number' } as const satisfies ShapeOf<ConditionalReReviewDocument>;

const REVIEW_SHAPE = { name: 'text', reReview: { optional: { object: RE_REVIEW_SHAPE } } } as const satisfies ShapeOf<PipelineReviewDocument>;

const AIRLOCK_SHAPE = { reReview: { optional: { object: RE_REVIEW_SHAPE } } } as const satisfies ShapeOf<PipelineAirlockDocument>;

const CONSTITUTION_SHAPE = { path: 'text' } as const satisfies ShapeOf<PipelineConstitutionDocument>;

type BillingOf<Mode extends PipelineBillingDocument['mode']> = Extract<PipelineBillingDocument, { mode: Mode }>;

const BILLING_RULE = {
  anyShapeOf: [
    { mode: { oneOf: ['subscription'] } } as const satisfies ShapeOf<BillingOf<'subscription'>>,
    { mode: { oneOf: ['api'] }, maxBudgetUsd: { optional: 'number' } } as const satisfies ShapeOf<BillingOf<'api'>>,
  ],
} as const;

const PIPELINE_DEFINITION_SHAPE = {
  version:       'whole-number',
  prepare:       { listOf: STEP_SHAPE },
  gates:         { listOf: GATE_SHAPE },
  phases:        { object: PHASE_ORDERS_SHAPE },
  review:        { optional: { object: REVIEW_SHAPE } },
  airlock:       { optional: { object: AIRLOCK_SHAPE } },
  constitution:  { optional: { object: CONSTITUTION_SHAPE } },
  agents:        { optional: { object: partiallyKeyedByVocabularyShape('pipelineAgentRole', { object: AGENT_STEP_SETTINGS_SHAPE }) } },
  approvals:     { optional: { object: partiallyKeyedByVocabularyShape('pipelineApproval', 'boolean') } },
  billing:       { optional: BILLING_RULE },
  reach:         OPTIONAL_TEXT_LIST,
  assistant:     { optional: 'boolean' },
  ticketWriting: { optional: vocabularyRule('ticketWritingRoute') },
  agent:         { optional: { object: PIPELINE_AGENT_SHAPE } },
  tools:         { optional: { listOf: PIPELINE_TOOL_SHAPE } },
} as const satisfies ShapeOf<PipelineDefinitionDocument>;

const APPLICATION_SHAPE = {
  appliedRevision:    'whole-number',
  appliedAt:          'text',
  appliedBy:          'passed-over',
  constitutionCommit: TEXT_OR_NULL,
} as const satisfies ShapeOf<BoardPipelineApplicationDocument>;

type AppliedPipelineOf<Verdict extends BoardAppliedPipelineDocument['readingVerdict']> = Extract<BoardAppliedPipelineDocument, { readingVerdict: Verdict }>;

const APPLIED_PIPELINE_RULE = {
  anyShapeOf: [
    { readingVerdict: { oneOf: ['absent'] } } as const satisfies ShapeOf<AppliedPipelineOf<'absent'>>,
    { readingVerdict: { oneOf: ['older'] }, fileText: 'text' } as const satisfies ShapeOf<AppliedPipelineOf<'older'>>,
    { readingVerdict: { oneOf: ['malformed'] }, reason: 'text', fileText: 'text' } as const satisfies ShapeOf<AppliedPipelineOf<'malformed'>>,
    {
      readingVerdict: { oneOf: ['readable'] },
      pipeline:       { object: PIPELINE_DEFINITION_SHAPE },
      contentHash:    'text',
      fileText:       'text',
      application:    { nullable: { object: APPLICATION_SHAPE } },
    } as const satisfies ShapeOf<AppliedPipelineOf<'readable'>>,
  ],
} as const;

const SETUP_STEP_STATES_SHAPE: DocumentShape = keyedByVocabularyShape('setupStep', vocabularyRule('setupStepState'));

const RESEARCH_SCRIPT_SHAPE = {
  name:          'text',
  run:           'text',
  meaning:       'text',
  gateCandidate: vocabularyRule('gateCandidacy'),
  needs:         'text-list',
} as const satisfies ShapeOf<ResearchScriptDocument>;

const RESEARCH_FINDING_SHAPE = {
  findingId:    'text',
  topic:        vocabularyRule('findingTopic'),
  label:        'text',
  value:        TEXT_OR_NULL,
  sourcePaths:  'text-list',
  script:       { nullable: { object: RESEARCH_SCRIPT_SHAPE } },
  needsRecheck: 'boolean',
} as const satisfies ShapeOf<ResearchFindingDocument>;

const SETUP_QUESTION_SUBJECT_SHAPE = {
  kind:      vocabularyRule('setupQuestionSubjectKind'),
  reference: 'text',
} as const satisfies ShapeOf<SetupQuestionSubjectDocument>;

const SETUP_QUESTION_SHAPE = {
  questionId:  'text',
  step:        vocabularyRule('setupQuestionStep'),
  subject:     { nullable: { object: SETUP_QUESTION_SUBJECT_SHAPE } },
  question:    'text',
  context:     'text',
  options:     { listOf: QUESTION_OPTION_SHAPE },
  recommended: 'text-list',
  multiple:    'boolean',
  answer:      QUESTION_ANSWER_RULE,
} as const satisfies ShapeOf<SetupQuestionDocument>;

const SOURCE_ANNOTATION_SHAPE = {
  lineText:   'text',
  occurrence: 'whole-number',
  kind:       vocabularyRule('sourceAnnotationKind'),
  path:       TEXT_OR_NULL,
} as const satisfies ShapeOf<SourceAnnotationDocument>;

const RESOLVED_SOURCE_ANNOTATION_SHAPE = { ...SOURCE_ANNOTATION_SHAPE, lineIndex: 'passed-over' } as const satisfies ShapeOf<ResolvedSourceAnnotationDocument>;

const CONSTITUTION_SOURCES_SHAPE = {
  contributing:     'boolean',
  research:         'boolean',
  installedDefault: 'boolean',
} as const satisfies ShapeOf<ConstitutionSourcesDocument>;

const CONSTITUTION_DRAFT_SHAPE = {
  markdown:    'text',
  annotations: { listOf: SOURCE_ANNOTATION_SHAPE },
  draftedFrom: { object: CONSTITUTION_SOURCES_SHAPE },
  baseBlob:    'passed-over',
  revision:    'whole-number',
} as const satisfies ShapeOf<ConstitutionDraftDocument>;

const SETUP_EDIT_SHAPE = {
  editId:  'text',
  by:      vocabularyRule('editAuthor'),
  field:   'text',
  summary: 'text',
  undone:  'boolean',
} as const satisfies ShapeOf<SetupEditDocument>;

const CHECKED_GATE_SHAPE = {
  name:                  'text',
  outcomes:              'passed-over',
  durationsMilliseconds: 'passed-over',
  verdict:               vocabularyRule('checkedGateVerdict'),
  output:                'text',
} as const satisfies ShapeOf<CheckedGateDocument>;

const CHECK_RESULT_SHAPE = {
  snapshotCommit: 'text',
  prepare:        { object: { failedSteps: { eachOf: TEXT_OR_NULL }, output: 'text' } },
  gates:          { listOf: CHECKED_GATE_SHAPE },
} as const satisfies ShapeOf<PipelineCheckResultDocument>;

const CHECK_SHAPE = {
  draftRevision: 'whole-number',
  gateNames:     'text-list',
  state:         vocabularyRule('checkState'),
  result:        { nullable: { object: CHECK_RESULT_SHAPE } },
  reason:        TEXT_OR_NULL,
} as const satisfies ShapeOf<PipelineCheckDocument>;

const SETUP_RECORD_SHAPE = {
  setupId:                    'text',
  mode:                       vocabularyRule('setupMode'),
  baseContentHash:            'passed-over',
  stepStates:                 { object: SETUP_STEP_STATES_SHAPE },
  currentStep:                vocabularyRule('setupStep'),
  shownStep:                  vocabularyRule('setupStep'),
  leftAt:                     'text',
  agentNotFound:              { nullable: { object: { cause: 'text', programPath: TEXT_OR_NULL } as const satisfies ShapeOf<SetupAgentNotFoundDocument> } },
  billing:                    { nullable: BILLING_RULE },
  agent:                      { nullable: { object: PIPELINE_AGENT_SHAPE } },
  tools:                      { listOf: AGENT_TOOL_SHAPE },
  agentJobId:                 TEXT_OR_NULL,
  snapshotCommit:             TEXT_OR_NULL,
  readyToContinue:            vocabularyListRule('setupStep'),
  findings:                   { listOf: RESEARCH_FINDING_SHAPE },
  questions:                  { listOf: SETUP_QUESTION_SHAPE },
  constitution:               { nullable: { object: CONSTITUTION_DRAFT_SHAPE } },
  draft:                      { nullable: { object: PIPELINE_DEFINITION_SHAPE } },
  draftRevision:              'whole-number',
  edits:                      { listOf: SETUP_EDIT_SHAPE },
  replacesUnreadablePipeline: 'boolean',
  applyRequest:               'passed-over',
  check:                      { nullable: { object: CHECK_SHAPE } },
} as const satisfies ShapeOf<PipelineSetupRecordDocument>;

const SETUP_SUMMARY_SHAPE = {
  stackItemCount:                'whole-number',
  scriptCount:                   'whole-number',
  answeredResearchQuestionCount: 'whole-number',
  prepareStepCount:              'whole-number',
  gateCountByPhase:              { object: keyedByVocabularyShape('gatePhase', 'whole-number') },
  userEditsKeptCount:            'whole-number',
} as const satisfies ShapeOf<PipelineSetupSummaryDocument>;

const CONSTITUTION_OUTLINE_SHAPE = { sectionCount: 'whole-number', ruleCount: 'whole-number' } as const satisfies ShapeOf<ConstitutionOutlineDocument>;

const APPLY_STATE_SHAPE = {
  draftRevision:       'whole-number',
  resumesBoard:        'boolean',
  commitJobId:         'passed-over',
  state:               vocabularyRule('applyRequestState'),
  reason:              { nullable: vocabularyRule('applyRequestReason') },
  blockingFiles:       'text-list',
  ticketIdHoldingMain: TEXT_OR_NULL,
} as const satisfies ShapeOf<ApplyStateDocument>;

type ContinueHoldOf<Kind extends SetupContinueHoldDocument['kind']> = Extract<SetupContinueHoldDocument, { kind: Kind }>;

type PlainHoldKind = Exclude<SetupContinueHoldDocument['kind'], 'questions-open' | 'api-key-not-set'>;

const PLAIN_HOLD_KINDS = Object.keys(VocabularyMapUtil.vocabularies.setupContinueHoldKind)
  .filter((kind) => kind !== 'questions-open' && kind !== 'api-key-not-set');

const CONTINUE_HOLD_RULE = {
  anyShapeOf: [
    { kind: { oneOf: PLAIN_HOLD_KINDS } } as const satisfies ShapeOf<ContinueHoldOf<PlainHoldKind>>,
    { kind: { oneOf: ['questions-open'] }, count: 'whole-number' } as const satisfies ShapeOf<ContinueHoldOf<'questions-open'>>,
    { kind: { oneOf: ['api-key-not-set'] }, keyVariableName: 'text' } as const satisfies ShapeOf<ContinueHoldOf<'api-key-not-set'>>,
  ],
} as const;

const SETUP_APPLY_FACTS_SHAPE = {
  committedPaths:        'text-list',
  ticketArtifactStorage: { nullable: { object: { adapterId: 'text' } as const satisfies ShapeOf<TicketArtifactStorageChoiceDocument> } },
} as const satisfies ShapeOf<SetupApplyFactsDocument>;

const PIPELINE_SETUP_SHAPE = {
  record:               { object: SETUP_RECORD_SHAPE },
  summary:              { object: SETUP_SUMMARY_SHAPE },
  openQuestionCount:    'whole-number',
  agentJobState:        { nullable: vocabularyRule('jobState') },
  mainMovedByCommits:   'whole-number',
  constitutionMarkdown: TEXT_OR_NULL,
  constitutionOutline:  { nullable: { object: CONSTITUTION_OUTLINE_SHAPE } },
  annotations:          { listOf: RESOLVED_SOURCE_ANNOTATION_SHAPE },
  readByRoles:          vocabularyListRule('pipelineAgentRole'),
  applyState:           { nullable: { object: APPLY_STATE_SHAPE } },
  applyRefusal:         { nullable: { object: REFUSAL_DOCUMENT_SHAPE } },
  continueHold:         { nullable: CONTINUE_HOLD_RULE },
  billingKey:           { nullable: { object: { keyVariableName: 'text', isSet: 'boolean' } as const satisfies ShapeOf<SetupBillingKeyDocument> } },
  apply:                { object: SETUP_APPLY_FACTS_SHAPE },
} as const satisfies ShapeOf<BoardPipelineSetupDocument>;

const RESOLVED_INSTRUCTION_SHAPE = {
  entry:       INSTRUCTION_RULE,
  fileName:    'text',
  readByRoles: vocabularyListRule('pipelineAgentRole'),
  text:        TEXT_OR_NULL,
  textIsCut:   'boolean',
} as const satisfies ShapeOf<ResolvedInstructionEntryDocument>;

const GATE_CHIP_SHAPE = { gateName: 'text', mark: vocabularyRule('pipelineNodeMark') } as const satisfies ShapeOf<PipelineGateChipDocument>;

const FLOW_NODE_SHAPE = {
  nodeId:             'text',
  nodeKind:           vocabularyRule('pipelineNodeKind'),
  role:               { nullable: vocabularyRule('pipelineAgentRole') },
  settings:           { nullable: { object: AGENT_PAIR_SHAPE } },
  instructionEntries: { listOf: RESOLVED_INSTRUCTION_SHAPE },
  derivedFrom:        { nullable: vocabularyRule('derivedSettingsSource') },
  mergePlacement:     { nullable: vocabularyRule('mergePlacement') },
  phase:              { nullable: vocabularyRule('gatePhase') },
  conditional:        'boolean',
  thresholdLines:     WHOLE_NUMBER_OR_NULL,
  switchState:        { nullable: vocabularyRule('switchState') },
  gateChips:          { listOf: GATE_CHIP_SHAPE },
  mark:               vocabularyRule('pipelineNodeMark'),
  dialogTarget:       { nullable: vocabularyRule('nodeDialogTarget') },
  questionIds:        'text-list',
} as const satisfies ShapeOf<PipelineFlowNodeDocument>;

const FLOW_EDGE_SHAPE = {
  edgeId:    'passed-over',
  from:      'text',
  to:        'text',
  tone:      vocabularyRule('edgeTone'),
  labelKind: { nullable: vocabularyRule('edgeLabelKind') },
  active:    'boolean',
} as const satisfies ShapeOf<PipelineFlowEdgeDocument>;

const INSERT_SLOT_SHAPE = {
  slotId:       'text',
  after:        'text',
  offeredSteps: vocabularyListRule('insertableStep'),
} as const satisfies ShapeOf<PipelineInsertSlotDocument>;

const OCCUPANT_SHAPE = {
  occupantKind: vocabularyRule('occupantKind'),
  occupantId:   'text',
  nodeId:       'text',
  jobId:        TEXT_OR_NULL,
  since:        'text',
} as const satisfies ShapeOf<PipelineOccupantDocument>;

const GATE_ROW_SHAPE = {
  rowKind:      vocabularyRule('gateRowKind'),
  name:         'text',
  run:          'text',
  fix:          TEXT_OR_NULL,
  in:           TEXT_OR_NULL,
  network:      'text-list',
  alsoInPhases: vocabularyListRule('gatePhase'),
  mark:         vocabularyRule('pipelineNodeMark'),
} as const satisfies ShapeOf<PipelineGateRowDocument>;

const GATE_ROWS_SHAPE = keyedByVocabularyShape('gatePhase', { listOf: GATE_ROW_SHAPE });

const PIPELINE_CHANGE_SHAPE = {
  field:      'text',
  changeKind: vocabularyRule('changeKind'),
  editId:     TEXT_OR_NULL,
} as const satisfies ShapeOf<PipelineChangeDocument>;

const PIPELINE_FLOW_SHAPE = {
  nodes:             { listOf: FLOW_NODE_SHAPE },
  edges:             { listOf: FLOW_EDGE_SHAPE },
  insertSlots:       { listOf: INSERT_SLOT_SHAPE },
  gateRows:          { object: GATE_ROWS_SHAPE },
  occupants:         { listOf: OCCUPANT_SHAPE },
  changeList:        { listOf: PIPELINE_CHANGE_SHAPE },
  ticketIdsInFlight: 'text-list',
  toolbarStage:      vocabularyRule('flowStage'),
} as const satisfies ShapeOf<BoardPipelineFlowDocument>;

const PROFILE_RUN_SHAPE = {
  profileRunId:        'text',
  gateId:              'text',
  gateName:            'text',
  phase:               vocabularyRule('gatePhase'),
  state:               vocabularyRule('profileRunState'),
  elapsedMilliseconds: WHOLE_NUMBER_OR_NULL,
  cacheReport:         { nullable: vocabularyRule('cacheReport') },
} as const satisfies ShapeOf<BoardGateProfileRunDocument>;

const GATE_CACHE_MARK_SHAPE = {
  gateName:    'text',
  phase:       vocabularyRule('gatePhase'),
  cacheReport: vocabularyRule('cacheReport'),
} as const satisfies ShapeOf<BoardGateCacheMarkDocument>;

const STEP_RUN_TIME_SHAPE = {
  stepKind:        vocabularyRule('stepKind'),
  stepName:        'text',
  phase:           { optional: vocabularyRule('gatePhase') },
  runMilliseconds: 'whole-number',
  ending:          vocabularyRule('stepEnding'),
  at:              'text',
} as const satisfies ShapeOf<BoardPipelineStepRunTimeDocument>;

type HistoryEntryOf<Kind extends BoardPipelineHistoryEntryDocument['kind']> = Extract<BoardPipelineHistoryEntryDocument, { kind: Kind }>;

const PIPELINE_HISTORY_ENTRY_RULE = {
  anyShapeOf: [
    {
      kind:   { oneOf: ['pipeline-gate-added', 'pipeline-prepare-step-set'] },
      at:     'text',
      fields: { object: { name: 'text', run: 'text' } },
    } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-gate-added' | 'pipeline-prepare-step-set'>>,
    { kind: { oneOf: ['pipeline-gate-removed'] }, at: 'text', fields: { object: { name: 'text' } } } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-gate-removed'>>,
    { kind: { oneOf: ['pipeline-gates-none'] }, at: 'text' } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-gates-none'>>,
    {
      kind:   { oneOf: ['pipeline-gates-ordered'] },
      at:     'text',
      fields: { object: { phase: vocabularyRule('gatePhase'), names: 'text-list' } },
    } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-gates-ordered'>>,
    {
      kind:   { oneOf: ['pipeline-approval-set'] },
      at:     'text',
      fields: { object: { approval: 'text', state: 'text' } },
    } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-approval-set'>>,
    {
      kind:   { oneOf: ['pipeline-assistant-set'] },
      at:     'text',
      fields: { object: { state: 'text' } },
    } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-assistant-set'>>,
    {
      kind:    { oneOf: ['pipeline-setup-opened'] },
      at:      'text',
      setupId: 'text',
      fields:  { object: { mode: vocabularyRule('setupMode'), replacesUnreadablePipeline: 'boolean' } },
    } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-setup-opened'>>,
    {
      kind:    { oneOf: ['pipeline-draft-discarded'] },
      at:      'text',
      setupId: 'text',
      fields:  { object: { revision: 'whole-number' } },
    } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-draft-discarded'>>,
    { kind: { oneOf: ['pipeline-setup-discarded'] }, at: 'text', setupId: 'text' } as const satisfies ShapeOf<HistoryEntryOf<'pipeline-setup-discarded'>>,
    {
      kind:   { oneOf: ['hephaestus-set'] },
      at:     'text',
      fields: { object: { state: vocabularyRule('hephaestusSetting') } },
    } as const satisfies ShapeOf<HistoryEntryOf<'hephaestus-set'>>,
  ],
} as const;

const PIPELINE_CHOICES_SHAPE = {
  models:  vocabularyListRule('agentModel'),
  efforts: vocabularyListRule('agentEffort'),
} as const satisfies ShapeOf<BoardPipelineChoicesDocument>;

export const BOARD_DOCUMENT_SHAPE = {
  project:               'text',
  hephaestus:            { object: HEPHAESTUS_SHAPE },
  concurrency:           { object: CONCURRENCY_SHAPE },
  launchSlots:           { object: LAUNCH_SLOTS_SHAPE },
  confinement:           'passed-over',
  usage:                 { object: USAGE_SHAPE },
  page:                  { object: PAGE_SHAPE },
  mergeQueue:            { object: MERGE_QUEUE_SHAPE },
  jobs:                  { listOf: JOB_SHAPE },
  endedJobs:             { listOf: ENDED_JOB_SHAPE },
  decisions:             { listOf: DECISION_SHAPE },
  incidents:             { listOf: INCIDENT_SHAPE },
  questionHistory:       { listOf: QUESTION_HISTORY_ENTRY_SHAPE },
  ticketForecasts:       { listOf: TICKET_FORECAST_SHAPE },
  pipeline:              APPLIED_PIPELINE_RULE,
  pipelineRecord:        { object: BOARD_PIPELINE_RECORD_SHAPE },
  pipelineSetup:         { nullable: { object: PIPELINE_SETUP_SHAPE } },
  pipelineFlow:          { nullable: { object: PIPELINE_FLOW_SHAPE } },
  profileRuns:           { listOf: PROFILE_RUN_SHAPE },
  gateCacheMarks:        { listOf: GATE_CACHE_MARK_SHAPE },
  stepRunTimes:          { listOf: STEP_RUN_TIME_SHAPE },
  pipelineHistory:       { eachOf: PIPELINE_HISTORY_ENTRY_RULE },
  pipelineChoices:       { object: PIPELINE_CHOICES_SHAPE },
  pipelineAgentDefaults: { object: AGENT_PAIR_SHAPE },
  pictureLimits:         { nullable: { object: PICTURE_LIMITS_SHAPE } },
  agent:                 { object: AGENT_SHAPE },
  limits:                { object: LIMITS_SHAPE },
  notices:               { listOf: NOTICE_SHAPE },
  warnings:              { listOf: NOTICE_SHAPE },
  attention:             { listOf: ATTENTION_ENTRY_SHAPE },
  today:                 { object: TODAY_SHAPE },
  openDecisionIds:       'text-list',
  escalatedDecisionIds:  'text-list',
} as const satisfies ShapeOf<ForgeBoardDocument>;
