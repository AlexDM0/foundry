/**
 * The ingestion of a board command the page posts (`POST /api/v1/forges/<trackerId>/commands`): parse, check `boardCommandVersion`, the kind
 * and its keys, then map into Gaia's `BoardCommand`; a key the kind does not name never reaches the forge. The page and server ship
 * together, so another version means a stale page, refused as a malformed body.
 */
import type { BoardAgentProgramChoiceDocument, BoardPipelineAgentDocument, BoardToolRequestDocument } from '../../../page/@types/board/BoardAgentDocuments.ts';
import type {
  BoardAnswerFormDocument,
  BoardChartRangeDocument,
  BoardCommandDocument,
  BoardCommandDocumentKind,
  BoardPictureReferenceDocument,
  BoardTicketLineChoiceDocument,
  BoardTrackerClearScope,
} from '../../../page/@types/board/BoardCommandDocument.ts';
import type {
  BoardAgentStepSettingsDocument,
  BoardBillingDocument,
  BoardConditionalReReviewDocument,
  BoardDraftEditDocument,
  BoardInstructionDocument,
  BoardPipelineGateDocument,
  BoardPipelineReviewDocument,
  BoardPipelineStepDocument,
  BoardStepsDraftEditDocument,
} from '../../../page/@types/board/BoardPipelineDocuments.ts';
import type { BoardPipelineRecordCommandDocument } from '../../../page/@types/board/BoardPipelineRecordDocuments.ts';
import {
  BOARD_AGENT_EFFORTS,
  BOARD_DOCUMENT_READING_RULES,
  BOARD_GATE_PHASES,
  BOARD_PIPELINE_AGENT_ROLES,
  BOARD_TICKET_DOCUMENT_KINDS,
  BOARD_TICKET_WRITING_ROUTES,
  type BoardAgentModel,
  type BoardBringUpAbandonConfirm,
  type BoardCodeApprovalConfirm,
  type BoardCommentView,
  type BoardDocumentAgentWrites,
  type BoardJobStopMode,
  type BoardPipelineApproval,
  type BoardProposalMode,
  type BoardSetupStep,
  type BoardTicketPriority,
  type BoardTrackKind,
} from '../../../page/@types/board/BoardVocabulary.ts';
import type {
  BoardColumnRangeDocument,
  BoardCommentAnchorDocument,
  BoardDiagramAnchorDocument,
  BoardLineRangeDocument,
} from '../../../page/@types/board/TicketArtifactsDocuments.ts';
import {
  DocumentShapeUtil,
  type DocumentShape,
  type FieldRule,
  type ShapeOf,
} from '../../lib/json-value/DocumentShapeUtil.ts';
import { JsonValueUtil }                             from '../../lib/json-value/JsonValueUtil.ts';
import type { BoardPipelineAgent, BoardToolRequest } from '../../shared/@types/board/BoardAgent.ts';
import type {
  BoardAnswerForm,
  BoardChartRange,
  BoardCommand,
  BoardPictureReference,
  BoardResumeTarget,
  BoardTicketLineChoice,
} from '../../shared/@types/board/BoardCommand.ts';
import type {
  BoardAgentStepSettings,
  BoardBilling,
  BoardConditionalReReview,
  BoardDraftEdit,
  BoardInstruction,
  BoardPipelineGate,
  BoardPipelineReview,
  BoardPipelineStep,
  BoardStepsDraftEdit,
} from '../../shared/@types/board/BoardPipeline.ts';
import type { BoardCommentAnchor }            from '../../shared/@types/board/TicketArtifacts.ts';
import { BOARD_COMMAND_BODY_BOUND_BYTES }     from '../../shared/constants/Limits.ts';
import { PAGE_CONTRACT_VERSIONS }             from '../../shared/constants/PageContractVersions.ts';
import { ContractVersionUtil }                from '../../shared/utils/ContractVersionUtil.ts';
import { PipelineRecordCommandIngestionUtil } from './PipelineRecordCommandIngestionUtil.ts';

/**
 * `malformed-body` names each key that is missing or holds another type; `unknown-kind` names the kind, `null` when the body names none;
 * `too-large` is a body over `BOARD_COMMAND_BODY_BOUND_BYTES` of a kind that carries no document's text.
 */
export type BoardCommandReading =
  | { readonly verdict: 'readable'; readonly command: BoardCommand }
  | { readonly verdict: 'refused'; readonly refusal: 'malformed-body'; readonly invalidKeys: readonly string[] }
  | { readonly verdict: 'refused'; readonly refusal: 'unknown-kind'; readonly kind: string | null }
  | { readonly verdict: 'refused'; readonly refusal: 'too-large' };

type CommandDocumentOf<Kind extends BoardCommandDocumentKind> = Extract<BoardCommandDocument, { readonly kind: Kind }>;

type EditDocumentOf<Edit, Target> = Extract<Edit, { readonly target: Target }>;

const VERSION_KEYS = { majorKey: 'boardCommandVersion' } as const;
const KIND_KEY = 'kind';
/** The key a pipeline command's edits are under, named when an edit names an id the forge never issues. */
const EDITS_KEY = 'edits';
const RESUME_TARGET_KEY = 'target';
const RESUME_EVERYTHING_TARGET = 'all';
/**
 * The kinds that may carry a file's text: a save, a proposal applied as User edited it, a comment quoting a selection, and findings.
 */
const DOCUMENT_SIZED_KINDS: ReadonlySet<BoardCommandDocumentKind> = new Set([
  'artifact-session-save', 'artifact-session-proposal-apply', 'artifact-session-comment', 'artifact-findings-send',
]);

/** Each union a command carries as a record of its values, so a value the union gains is a compile error here until the shapes take it. */
const AGENT_MODELS = {
  haiku: true, sonnet: true, opus: true, fable: true
} as const satisfies Record<BoardAgentModel, true>;
const PIPELINE_APPROVALS = {
  tickets: true, merge: true, spec: true, plan: true
} as const satisfies Record<BoardPipelineApproval, true>;
const JOB_STOP_MODES = { 'stop': true, 'wind-down': true } as const satisfies Record<BoardJobStopMode, true>;
const TICKET_PRIORITIES = { low: true, normal: true, high: true } as const satisfies Record<BoardTicketPriority, true>;
const TRACKER_CLEAR_SCOPES = { 'tasks-and-log': true, 'everything': true } as const satisfies Record<BoardTrackerClearScope, true>;
const TRACK_KINDS = { normal: true, proto: true } as const satisfies Record<BoardTrackKind, true>;
const PROPOSAL_MODES = { 'ask-first': true, 'auto-apply': true } as const satisfies Record<BoardProposalMode, true>;
const COMMENT_VIEWS = { preview: true, code: true } as const satisfies Record<BoardCommentView, true>;
const SETUP_STEPS = {
  billing:      true,
  research:     true,
  constitution: true,
  pipeline:     true,
  apply:        true,
} as const satisfies Record<BoardSetupStep, true>;
const DOCUMENT_AGENT_WRITES = { 'ask-first': true, 'auto-apply': true } as const satisfies Record<BoardDocumentAgentWrites, true>;

function oneOfRecord(record: Readonly<Record<string, true>>): FieldRule {
  return { oneOf: Object.keys(record) };
}

const NULLABLE_TEXT = { nullable: 'text' } as const;

const CODE_APPROVAL_CONFIRMS: Readonly<Record<BoardCodeApprovalConfirm, true>> = { 'uncommitted-changes': true, 'not-descending-from-the-review-start': true };

const BRING_UP_ABANDON_CONFIRMS: Readonly<Record<BoardBringUpAbandonConfirm, true>> = { 'drops-uncommitted-changes': true };
const PASSED_OVER_HEAD = { boardCommandVersion: 'passed-over', kind: 'passed-over' } as const;

const RE_REVIEW_RULE: FieldRule = { nullable: { object: { thresholdLines: 'whole-number' } as const satisfies ShapeOf<BoardConditionalReReviewDocument> } };

const STEP_SHAPE = { name: 'text', run: 'text', runsIn: NULLABLE_TEXT } as const satisfies ShapeOf<BoardPipelineStepDocument>;

const GATE_SHAPE = {
  name:    'text',
  run:     'text',
  fix:     NULLABLE_TEXT,
  runsIn:  NULLABLE_TEXT,
  network: 'text-list',
  writes:  'text-list',
} as const satisfies ShapeOf<BoardPipelineGateDocument>;

const REVIEW_SHAPE = { name: 'text', reReview: RE_REVIEW_RULE } as const satisfies ShapeOf<BoardPipelineReviewDocument>;

const INSTRUCTION_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['constitution'] } } as const satisfies ShapeOf<Extract<BoardInstructionDocument, { kind: 'constitution' }>>,
    { kind: { oneOf: ['default-brief'] }, role: { oneOf: BOARD_PIPELINE_AGENT_ROLES } } as const satisfies ShapeOf<Extract<BoardInstructionDocument, { kind: 'default-brief' }>>,
    { kind: { oneOf: ['file'] }, path: 'text' } as const satisfies ShapeOf<Extract<BoardInstructionDocument, { kind: 'file' }>>,
  ],
};

const DOCUMENT_READING_RULE: FieldRule = { optional: { oneOf: BOARD_DOCUMENT_READING_RULES } };

const AGENT_STEP_SETTINGS_SHAPE = {
  model:        { nullable: oneOfRecord(AGENT_MODELS) },
  effort:       { nullable: { oneOf: BOARD_AGENT_EFFORTS } },
  instructions: { nullable: { eachOf: INSTRUCTION_RULE } },
  documents:    { optional: { object: { spec: DOCUMENT_READING_RULE, plan: DOCUMENT_READING_RULE } } },
} as const satisfies ShapeOf<BoardAgentStepSettingsDocument>;

const PIPELINE_AGENT_RULE: FieldRule = {
  object: {
    vendor:  'text',
    program: {
      anyShapeOf: [
        { follows: { oneOf: ['machine'] } } as const satisfies ShapeOf<Extract<BoardAgentProgramChoiceDocument, { follows: 'machine' }>>,
        { pinned: 'text' } as const satisfies ShapeOf<Extract<BoardAgentProgramChoiceDocument, { pinned: string }>>,
      ],
    },
  } as const satisfies ShapeOf<BoardPipelineAgentDocument>,
};

const TOOL_REQUESTS_RULE: FieldRule = { nullable: { listOf: { name: 'text', path: NULLABLE_TEXT } as const satisfies ShapeOf<BoardToolRequestDocument> } };

const GATE_DRAFT_EDIT_SHAPE = {
  target: { oneOf: ['gate'] },
  name:   'text',
  value:  { nullable: { object: GATE_SHAPE } },
} as const satisfies ShapeOf<EditDocumentOf<BoardStepsDraftEditDocument, 'gate'>>;

const PHASE_ORDER_DRAFT_EDIT_SHAPE = {
  target: { oneOf: ['phase-order'] },
  phase:  { oneOf: BOARD_GATE_PHASES },
  names:  'text-list',
} as const satisfies ShapeOf<EditDocumentOf<BoardStepsDraftEditDocument, 'phase-order'>>;

const STEPS_DRAFT_EDIT_SHAPES: readonly DocumentShape[] = [
  GATE_DRAFT_EDIT_SHAPE,
  PHASE_ORDER_DRAFT_EDIT_SHAPE,
  {
    target: { oneOf: ['prepare'] },
    name:   'text',
    value:  { nullable: { object: STEP_SHAPE } },
  } as const satisfies ShapeOf<EditDocumentOf<BoardStepsDraftEditDocument, 'prepare'>>,
  { target: { oneOf: ['prepare-order'] }, names: 'text-list' } as const satisfies ShapeOf<EditDocumentOf<BoardStepsDraftEditDocument, 'prepare-order'>>,
  { target: { oneOf: ['review'] }, value: { nullable: { object: REVIEW_SHAPE } } } as const satisfies ShapeOf<EditDocumentOf<BoardStepsDraftEditDocument, 'review'>>,
  { target: { oneOf: ['constitution'] }, constitutionPath: NULLABLE_TEXT } as const satisfies ShapeOf<EditDocumentOf<BoardStepsDraftEditDocument, 'constitution'>>,
];

const DRAFT_EDIT_RULE: FieldRule = {
  anyShapeOf: [
    ...STEPS_DRAFT_EDIT_SHAPES,
    {
      target: { oneOf: ['role'] },
      role:   { oneOf: BOARD_PIPELINE_AGENT_ROLES },
      value:  { nullable: { object: AGENT_STEP_SETTINGS_SHAPE } },
    } as const satisfies ShapeOf<EditDocumentOf<BoardDraftEditDocument, 'role'>>,
    { target: { oneOf: ['airlock'] }, value: { nullable: { object: { reReview: RE_REVIEW_RULE } } } } as const satisfies ShapeOf<EditDocumentOf<BoardDraftEditDocument, 'airlock'>>,
    { target: { oneOf: ['tools'] }, value: TOOL_REQUESTS_RULE } as const satisfies ShapeOf<EditDocumentOf<BoardDraftEditDocument, 'tools'>>,
    {
      target:   { oneOf: ['approval'] },
      approval: oneOfRecord(PIPELINE_APPROVALS),
      value:    { nullable: 'boolean' },
    } as const satisfies ShapeOf<EditDocumentOf<BoardDraftEditDocument, 'approval'>>,
    {
      target: { oneOf: ['ticket-writing'] },
      value:  { nullable: { oneOf: BOARD_TICKET_WRITING_ROUTES } },
    } as const satisfies ShapeOf<EditDocumentOf<BoardDraftEditDocument, 'ticket-writing'>>,
  ],
};

const TICKET_LINE_CHOICE_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['main-line'] } } as const satisfies ShapeOf<Extract<BoardTicketLineChoiceDocument, { kind: 'main-line' }>>,
    { kind: { oneOf: ['track'] }, epicKey: 'text' } as const satisfies ShapeOf<Extract<BoardTicketLineChoiceDocument, { kind: 'track' }>>,
    {
      kind:      { oneOf: ['new-track'] },
      epicKey:   'text',
      title:     'text',
      trackKind: oneOfRecord(TRACK_KINDS),
      reason:    NULLABLE_TEXT,
    } as const satisfies ShapeOf<Extract<BoardTicketLineChoiceDocument, { kind: 'new-track' }>>,
  ],
};

const ANSWER_RULE: FieldRule = {
  anyShapeOf: [
    { form: { oneOf: ['letters'] }, choices: 'text-list', note: { optional: 'text' } } as const satisfies ShapeOf<Extract<BoardAnswerFormDocument, { form: 'letters' }>>,
    { form: { oneOf: ['text'] }, text: 'text' } as const satisfies ShapeOf<Extract<BoardAnswerFormDocument, { form: 'text' }>>,
  ],
};

const BILLING_RULE: FieldRule = {
  anyShapeOf: [
    { mode: { oneOf: ['subscription'] } } as const satisfies ShapeOf<Extract<BoardBillingDocument, { mode: 'subscription' }>>,
    { mode: { oneOf: ['api'] }, maximumBudgetDollars: { nullable: 'number' } } as const satisfies ShapeOf<Extract<BoardBillingDocument, { mode: 'api' }>>,
  ],
};

const CHART_RANGE_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['automatic'] } } as const satisfies ShapeOf<Extract<BoardChartRangeDocument, { kind: 'automatic' }>>,
    {
      kind:        { oneOf: ['window'] },
      from:        'text',
      to:          'text',
      tickMinutes: { nullable: 'whole-number' },
    } as const satisfies ShapeOf<Extract<BoardChartRangeDocument, { kind: 'window' }>>,
  ],
};

const PICTURES_RULE: FieldRule = { listOf: { pictureId: 'text', name: 'text' } as const satisfies ShapeOf<BoardPictureReferenceDocument> };

const LINE_RANGE_RULE: FieldRule = { object: { from: 'whole-number', to: 'whole-number' } as const satisfies ShapeOf<BoardLineRangeDocument> };
const COLUMN_RANGE_RULE: FieldRule = { object: { from: 'whole-number', to: 'whole-number' } as const satisfies ShapeOf<BoardColumnRangeDocument> };

const DIAGRAM_ANCHOR_SHAPE = {
  lines:       LINE_RANGE_RULE,
  diagramKind: 'text',
  nodeId:      'text',
  nodeLabel:   'text',
} as const satisfies ShapeOf<BoardDiagramAnchorDocument>;

const COMMENT_ANCHOR_SHAPE = {
  view:             oneOfRecord(COMMENT_VIEWS),
  versionNumber:    'whole-number',
  lines:            LINE_RANGE_RULE,
  columns:          { nullable: COLUMN_RANGE_RULE },
  sectionPath:      'text-list',
  quote:            NULLABLE_TEXT,
  surroundingLines: LINE_RANGE_RULE,
  diagram:          { nullable: { object: DIAGRAM_ANCHOR_SHAPE } },
} as const satisfies ShapeOf<BoardCommentAnchorDocument>;

const TICKET_DOCUMENT_HEAD = { ...PASSED_OVER_HEAD, ticketId: 'text', document: { oneOf: BOARD_TICKET_DOCUMENT_KINDS } } as const;

const ARTIFACT_SESSION_HEAD = { ...PASSED_OVER_HEAD, ticketId: 'text', fileName: 'text' } as const;

const COMMAND_SHAPES = {
  ...PipelineRecordCommandIngestionUtil.shapes,
  'agent-look-again':          { ...PASSED_OVER_HEAD },
  'machine-agent-program-set': { ...PASSED_OVER_HEAD, vendor: 'text', programPath: 'text' },
  'pipeline-agent-set':        { ...PASSED_OVER_HEAD, agent: PIPELINE_AGENT_RULE, billing: { optional: BILLING_RULE } },
  'pipeline-setup-agent':      { ...PASSED_OVER_HEAD, setupId: 'text', agent: PIPELINE_AGENT_RULE },
  'pipeline-tools-set':        { ...PASSED_OVER_HEAD, tools: TOOL_REQUESTS_RULE },
  'hephaestus-pause':          { ...PASSED_OVER_HEAD },
  'hephaestus-unpause':        { ...PASSED_OVER_HEAD },
  'hephaestus-stop':           { ...PASSED_OVER_HEAD, now: 'boolean' },
  'hephaestus-restart':        { ...PASSED_OVER_HEAD, now: 'boolean' },
  'concurrency-set':           { ...PASSED_OVER_HEAD, limit: 'whole-number' },
  'interrupted-work-resume':   { ...PASSED_OVER_HEAD, target: 'json' },
  'chart-range-set':           { ...PASSED_OVER_HEAD, range: CHART_RANGE_RULE },
  'code-approve':              {
    ...PASSED_OVER_HEAD, ticketId: 'text', notes: 'text', confirmed: { eachOf: oneOfRecord(CODE_APPROVAL_CONFIRMS) }
  },
  'code-bring-up':         { ...PASSED_OVER_HEAD, ticketId: 'text' },
  'code-bring-up-abandon': { ...PASSED_OVER_HEAD, ticketId: 'text', confirmed: { eachOf: oneOfRecord(BRING_UP_ABANDON_CONFIRMS) } },
  'code-review-as-it-is':  { ...PASSED_OVER_HEAD, ticketId: 'text' },
  'decision-answer':       { ...PASSED_OVER_HEAD, decisionId: 'text', answer: ANSWER_RULE },
  'gate-profile-start':    {
    ...PASSED_OVER_HEAD,
    setupId:  NULLABLE_TEXT,
    gateName: 'text',
    phase:    { oneOf: BOARD_GATE_PHASES },
  },
  'gate-profile-stop': { ...PASSED_OVER_HEAD, profileRunId: 'text' },
  'intake-close':      { ...PASSED_OVER_HEAD, jobId: NULLABLE_TEXT, proposedDraftSets: { eachOf: 'text-list' } },
  'intake-start':      { ...PASSED_OVER_HEAD, text: 'text', pictures: PICTURES_RULE },
  'job-fresh':         { ...PASSED_OVER_HEAD, jobId: 'text', incidentId: NULLABLE_TEXT },
  'job-message':       {
    ...PASSED_OVER_HEAD,
    jobId:      'text',
    text:       'text',
    pictures:   PICTURES_RULE,
    incidentId: NULLABLE_TEXT,
  },
  'job-stop':              { ...PASSED_OVER_HEAD, jobId: 'text', mode: oneOfRecord(JOB_STOP_MODES) },
  'merge-accept':          { ...PASSED_OVER_HEAD, ticketId: 'text' },
  'merge-update':          { ...PASSED_OVER_HEAD, ticketId: 'text' },
  'pipeline-agent-advise': { ...PASSED_OVER_HEAD },
  'pipeline-apply':        {
    ...PASSED_OVER_HEAD,
    setupId:       'text',
    draftRevision: 'whole-number',
    resumesBoard:  'boolean',
  },
  'pipeline-apply-cancel':      { ...PASSED_OVER_HEAD, setupId: 'text' },
  'pipeline-assistant-set':     { ...PASSED_OVER_HEAD, on: 'boolean' },
  'pipeline-check':             { ...PASSED_OVER_HEAD, setupId: 'text' },
  'pipeline-constitution-edit': {
    ...PASSED_OVER_HEAD,
    setupId:     'text',
    revision:    'whole-number',
    markdown:    NULLABLE_TEXT,
    draftedFrom: { nullable: { object: { contributing: 'boolean', research: 'boolean', installedDefault: 'boolean' } } },
  },
  'pipeline-draft-discard': { ...PASSED_OVER_HEAD, setupId: 'text' },
  'pipeline-draft-edit':    {
    ...PASSED_OVER_HEAD,
    setupId:       'text',
    draftRevision: 'whole-number',
    edits:         { eachOf: DRAFT_EDIT_RULE },
  },
  'pipeline-draft-undo':   { ...PASSED_OVER_HEAD, setupId: 'text', editId: 'text' },
  'pipeline-setup-answer': {
    ...PASSED_OVER_HEAD,
    setupId:    'text',
    questionId: 'text',
    answer:     ANSWER_RULE,
  },
  'pipeline-setup-billing':    { ...PASSED_OVER_HEAD, setupId: 'text', billing: BILLING_RULE },
  'pipeline-setup-resume':     { ...PASSED_OVER_HEAD, setupId: 'text' },
  'pipeline-setup-start':      { ...PASSED_OVER_HEAD, agent: { optional: PIPELINE_AGENT_RULE }, replacesUnreadablePipeline: 'boolean' },
  'pipeline-setup-start-over': { ...PASSED_OVER_HEAD, setupId: 'text' },
  'pipeline-setup-step':       {
    ...PASSED_OVER_HEAD,
    setupId: 'text',
    step:    oneOfRecord(SETUP_STEPS),
    move:    { oneOf: ['continue', 'open'] },
  },
  'pipeline-document-agent-start':    { ...PASSED_OVER_HEAD, artifact: PipelineRecordCommandIngestionUtil.artifactRule, writes: oneOfRecord(DOCUMENT_AGENT_WRITES) },
  'pipeline-document-agent-message':  { ...PASSED_OVER_HEAD, text: 'text' },
  'pipeline-document-agent-writes':   { ...PASSED_OVER_HEAD, writes: oneOfRecord(DOCUMENT_AGENT_WRITES) },
  'pipeline-document-agent-proposal': { ...PASSED_OVER_HEAD, move: { oneOf: ['apply', 'discard'] } },
  'pipeline-update-start':            { ...PASSED_OVER_HEAD },
  'ticket-deliver-by-hand':           {
    ...PASSED_OVER_HEAD,
    ticketId: 'text',
    branch:   NULLABLE_TEXT,
    commit:   NULLABLE_TEXT,
  },
  'ticket-hold':           { ...PASSED_OVER_HEAD, ticketId: 'text', reason: 'text' },
  'ticket-hook-run-again': {
    ...PASSED_OVER_HEAD, ticketId: 'text', hookId: 'text', reason: 'text'
  },
  'ticket-hook-move-past': {
    ...PASSED_OVER_HEAD, ticketId: 'text', hookId: 'text', reason: 'text'
  },
  'ticket-hook-red-accept': {
    ...PASSED_OVER_HEAD, ticketId: 'text', hookId: 'text', reason: 'text'
  },
  'ticket-approval-move-past': { ...PASSED_OVER_HEAD, ticketId: 'text', reason: 'text' },
  'ticket-network':            { ...PASSED_OVER_HEAD, ticketId: 'text', domains: 'text-list' },
  'ticket-park':               {
    ...PASSED_OVER_HEAD,
    ticketId:   'text',
    reason:     'text',
    incidentId: NULLABLE_TEXT,
  },
  'ticket-priority':     { ...PASSED_OVER_HEAD, ticketId: 'text', priority: oneOfRecord(TICKET_PRIORITIES) },
  'ticket-ready':        { ...PASSED_OVER_HEAD, ticketIds: 'text-list' },
  'ticket-sign-off':     { ...PASSED_OVER_HEAD, ticketId: 'text', signOffs: { nullable: { listOf: { file: NULLABLE_TEXT, version: NULLABLE_TEXT } } } },
  'ticket-track-set':    { ...PASSED_OVER_HEAD, ticketIds: 'text-list', line: TICKET_LINE_CHOICE_RULE },
  'ticket-unhold':       { ...PASSED_OVER_HEAD, ticketId: 'text' },
  'track-bring-main-in': { ...PASSED_OVER_HEAD, epicKey: 'text' },
  'track-kind-set':      {
    ...PASSED_OVER_HEAD,
    epicKey:       'text',
    trackKind:     oneOfRecord(TRACK_KINDS),
    afterTicketId: NULLABLE_TEXT,
  },
  'track-kind-switch-cancel': { ...PASSED_OVER_HEAD, epicKey: 'text' },
  'track-merge-to-main':      { ...PASSED_OVER_HEAD, epicKey: 'text' },
  'tracker-clear':            { ...PASSED_OVER_HEAD, scope: oneOfRecord(TRACKER_CLEAR_SCOPES) },
  'ticket-document-approve':  { ...TICKET_DOCUMENT_HEAD, version: 'whole-number' },
  'artifact-session-save':    {
    ...ARTIFACT_SESSION_HEAD,
    baseVersion: { nullable: 'whole-number' },
    markdown:    'text',
  },
  'artifact-session-comment':          { ...ARTIFACT_SESSION_HEAD, anchor: { nullable: { object: COMMENT_ANCHOR_SHAPE } }, text: 'text' },
  'artifact-session-comment-withdraw': { ...ARTIFACT_SESSION_HEAD, messageId: 'text' },
  'artifact-session-proposal-apply':   { ...ARTIFACT_SESSION_HEAD, proposalId: 'text', replacementLines: { nullable: { eachOf: 'text-list' } } },
  'artifact-session-proposal-discard': { ...ARTIFACT_SESSION_HEAD, proposalId: 'text' },
  'artifact-session-mode-set':         { ...ARTIFACT_SESSION_HEAD, mode: oneOfRecord(PROPOSAL_MODES) },
  'artifact-session-turn-stop':        { ...ARTIFACT_SESSION_HEAD },
  'artifact-session-compact':          { ...ARTIFACT_SESSION_HEAD },
  'artifact-session-clear':            { ...ARTIFACT_SESSION_HEAD },
  'artifact-findings-send':            { ...ARTIFACT_SESSION_HEAD, text: 'text' },
} as const satisfies { readonly [Kind in BoardCommandDocumentKind]: ShapeOf<CommandDocumentOf<Kind>> };

function isCommandKind(kind: string): kind is BoardCommandDocumentKind {
  return Object.hasOwn(COMMAND_SHAPES, kind);
}

/** `'all'`, or an object naming one job or one ticket; the shape only requires the key present, since `'all'` is no object. */
function resumeTargetIn(target: unknown): BoardResumeTarget | null {
  if (target === RESUME_EVERYTHING_TARGET) return RESUME_EVERYTHING_TARGET;
  const record = JsonValueUtil.jsonObjectOf(target);
  if (record === null) return null;
  const jobId = JsonValueUtil.ownValueOf(record, 'jobId');
  if (typeof jobId === 'string') return { jobId };
  const ticketReference = JsonValueUtil.ownValueOf(record, 'ticketReference');
  return typeof ticketReference === 'string' ? { ticketReference } : null;
}

function chartRangeIn(range: BoardChartRangeDocument): BoardChartRange {
  if (range.kind === 'automatic') return { kind: 'automatic' };
  return {
    kind: 'window', from: range.from, to: range.to, tickMinutes: range.tickMinutes
  };
}

function answerIn(answer: BoardAnswerFormDocument): BoardAnswerForm {
  if (answer.form === 'text') return { form: 'text', text: answer.text };
  const note = answer.note?.trim() ?? '';
  return { form: 'letters', choices: answer.choices, ...note === '' ? {} : { note } };
}

function picturesIn(pictures: readonly BoardPictureReferenceDocument[]): readonly BoardPictureReference[] {
  return pictures.map((picture) => ({ pictureId: picture.pictureId, name: picture.name }));
}

function billingIn(billing: BoardBillingDocument): BoardBilling {
  return billing.mode === 'subscription' ? { mode: 'subscription' } : { mode: 'api', maximumBudgetDollars: billing.maximumBudgetDollars };
}

function reReviewIn(reReview: BoardConditionalReReviewDocument | null): BoardConditionalReReview | null {
  return reReview === null ? null : { thresholdLines: reReview.thresholdLines };
}

function stepIn(step: BoardPipelineStepDocument): BoardPipelineStep {
  return { name: step.name, run: step.run, runsIn: step.runsIn };
}

function gateIn(gate: BoardPipelineGateDocument): BoardPipelineGate {
  return {
    name:    gate.name,
    run:     gate.run,
    fix:     gate.fix,
    runsIn:  gate.runsIn,
    network: gate.network,
    writes:  gate.writes,
  };
}

function reviewIn(review: BoardPipelineReviewDocument | null): BoardPipelineReview | null {
  return review === null ? null : { name: review.name, reReview: reReviewIn(review.reReview) };
}

function instructionIn(instruction: BoardInstructionDocument): BoardInstruction {
  switch (instruction.kind) {
    case 'constitution':
      return { kind: 'constitution' };
    case 'default-brief':
      return { kind: 'default-brief', role: instruction.role };
    case 'file':
      return { kind: 'file', path: instruction.path };
  }
}

type DocumentReadingRules = NonNullable<BoardAgentStepSettings['documents']>;

function documentReadingRulesIn(rules: NonNullable<BoardAgentStepSettingsDocument['documents']>): DocumentReadingRules {
  return {
    ...rules.spec === undefined ? {} : { spec: rules.spec },
    ...rules.plan === undefined ? {} : { plan: rules.plan },
  };
}

function agentStepSettingsIn(settings: BoardAgentStepSettingsDocument | null): BoardAgentStepSettings | null {
  if (settings === null) return null;
  return {
    model:        settings.model,
    effort:       settings.effort,
    instructions: settings.instructions === null ? null : settings.instructions.map(instructionIn),
    ...settings.documents === undefined ? {} : { documents: documentReadingRulesIn(settings.documents) },
  };
}

function lineRangeIn(range: BoardLineRangeDocument): BoardCommentAnchor['lines'] {
  return { from: range.from, to: range.to };
}

function commentAnchorIn(anchor: BoardCommentAnchorDocument): BoardCommentAnchor {
  return {
    view:             anchor.view,
    versionNumber:    anchor.versionNumber,
    lines:            lineRangeIn(anchor.lines),
    columns:          anchor.columns === null ? null : { from: anchor.columns.from, to: anchor.columns.to },
    sectionPath:      anchor.sectionPath,
    quote:            anchor.quote,
    surroundingLines: lineRangeIn(anchor.surroundingLines),
    diagram:          anchor.diagram === null ? null : {
      lines:       lineRangeIn(anchor.diagram.lines),
      diagramKind: anchor.diagram.diagramKind,
      nodeId:      anchor.diagram.nodeId,
      nodeLabel:   anchor.diagram.nodeLabel,
    },
  };
}

function stepsDraftEditIn(edit: BoardStepsDraftEditDocument): BoardStepsDraftEdit {
  switch (edit.target) {
    case 'gate':
      return { target: 'gate', name: edit.name, value: edit.value === null ? null : gateIn(edit.value) };
    case 'phase-order':
      return { target: 'phase-order', phase: edit.phase, names: edit.names };
    case 'prepare':
      return { target: 'prepare', name: edit.name, value: edit.value === null ? null : stepIn(edit.value) };
    case 'prepare-order':
      return { target: 'prepare-order', names: edit.names };
    case 'review':
      return { target: 'review', value: reviewIn(edit.value) };
    case 'constitution':
      return { target: 'constitution', constitutionPath: edit.constitutionPath };
  }
}

function pipelineAgentIn(agent: BoardPipelineAgentDocument): BoardPipelineAgent {
  return { vendor: agent.vendor, program: 'pinned' in agent.program ? { pinned: agent.program.pinned } : { follows: 'machine' } };
}

function toolRequestsIn(tools: readonly BoardToolRequestDocument[] | null): readonly BoardToolRequest[] | null {
  return tools === null ? null : tools.map((tool) => ({ name: tool.name, path: tool.path }));
}

function draftEditIn(edit: BoardDraftEditDocument): BoardDraftEdit {
  switch (edit.target) {
    case 'role':
      return { target: 'role', role: edit.role, value: agentStepSettingsIn(edit.value) };
    case 'airlock':
      return { target: 'airlock', value: edit.value === null ? null : { reReview: reReviewIn(edit.value.reReview) } };
    case 'tools':
      return { target: 'tools', value: toolRequestsIn(edit.value) };
    case 'approval':
      return { target: 'approval', approval: edit.approval, value: edit.value };
    case 'ticket-writing':
      return { target: 'ticket-writing', value: edit.value };
    default:
      return stepsDraftEditIn(edit);
  }
}

function ticketLineChoiceIn(line: BoardTicketLineChoiceDocument): BoardTicketLineChoice {
  switch (line.kind) {
    case 'main-line':
      return { kind: 'main-line' };
    case 'track':
      return { kind: 'track', epicKey: line.epicKey };
    case 'new-track':
      return {
        kind:      'new-track',
        epicKey:   line.epicKey,
        title:     line.title,
        trackKind: line.trackKind,
        reason:    line.reason,
      };
  }
}

type RecordCommandKind = BoardPipelineRecordCommandDocument['kind'];

/** The body, already checked against its kind's shape, mapped key by key. */
function commandIn(document: Exclude<BoardCommandDocument, { readonly kind: 'interrupted-work-resume' | RecordCommandKind }>): BoardCommand {
  switch (document.kind) {
    case 'hephaestus-pause':
    case 'hephaestus-unpause':
    case 'agent-look-again':
      return { kind: document.kind };
    case 'machine-agent-program-set':
      return { kind: document.kind, vendor: document.vendor, programPath: document.programPath };
    case 'pipeline-agent-set':
      return { kind: document.kind, agent: pipelineAgentIn(document.agent), ...(document.billing === undefined ? {} : { billing: billingIn(document.billing) }) };
    case 'pipeline-setup-agent':
      return { kind: document.kind, setupId: document.setupId, agent: pipelineAgentIn(document.agent) };
    case 'pipeline-tools-set':
      return { kind: document.kind, tools: toolRequestsIn(document.tools) };
    case 'hephaestus-stop':
    case 'hephaestus-restart':
      return { kind: document.kind, now: document.now };
    case 'concurrency-set':
      return { kind: document.kind, limit: document.limit };
    case 'pipeline-assistant-set':
      return { kind: document.kind, on: document.on };
    case 'chart-range-set':
      return { kind: document.kind, range: chartRangeIn(document.range) };
    case 'decision-answer':
      return { kind: document.kind, decisionId: document.decisionId, answer: answerIn(document.answer) };
    case 'gate-profile-start':
      return {
        kind:     document.kind,
        setupId:  document.setupId,
        gateName: document.gateName,
        phase:    document.phase,
      };
    case 'gate-profile-stop':
      return { kind: document.kind, profileRunId: document.profileRunId };
    case 'intake-close':
      return { kind: document.kind, jobId: document.jobId, proposedDraftSets: document.proposedDraftSets };
    case 'intake-start':
      return { kind: document.kind, text: document.text, pictures: picturesIn(document.pictures) };
    case 'job-fresh':
      return { kind: document.kind, jobId: document.jobId, incidentId: document.incidentId };
    case 'job-message':
      return {
        kind:       document.kind,
        jobId:      document.jobId,
        text:       document.text,
        pictures:   picturesIn(document.pictures),
        incidentId: document.incidentId,
      };
    case 'job-stop':
      return { kind: document.kind, jobId: document.jobId, mode: document.mode };
    case 'merge-accept':
      return {
        kind: 'code-approve', ticketId: document.ticketId, notes: '', confirmed: []
      };
    case 'merge-update':
      return { kind: 'code-bring-up', ticketId: document.ticketId };
    case 'code-approve':
      return {
        kind: document.kind, ticketId: document.ticketId, notes: document.notes, confirmed: [...document.confirmed]
      };
    case 'code-bring-up-abandon':
      return { kind: document.kind, ticketId: document.ticketId, confirmed: [...document.confirmed] };
    case 'code-bring-up':
    case 'code-review-as-it-is':
    case 'ticket-unhold':
      return { kind: document.kind, ticketId: document.ticketId };
    case 'ticket-approval-move-past':
      return { kind: document.kind, ticketId: document.ticketId, reason: document.reason };
    case 'pipeline-agent-advise':
    case 'pipeline-update-start':
      return { kind: document.kind };
    case 'pipeline-apply':
      return {
        kind:          document.kind,
        setupId:       document.setupId,
        draftRevision: document.draftRevision,
        resumesBoard:  document.resumesBoard,
      };
    case 'pipeline-apply-cancel':
    case 'pipeline-check':
    case 'pipeline-draft-discard':
    case 'pipeline-setup-resume':
    case 'pipeline-setup-start-over':
      return { kind: document.kind, setupId: document.setupId };
    case 'pipeline-constitution-edit':
      return {
        kind:        document.kind,
        setupId:     document.setupId,
        revision:    document.revision,
        markdown:    document.markdown,
        draftedFrom: document.draftedFrom === null ? null : {
          contributing:     document.draftedFrom.contributing,
          research:         document.draftedFrom.research,
          installedDefault: document.draftedFrom.installedDefault,
        },
      };
    case 'pipeline-draft-edit':
      return {
        kind:          document.kind,
        setupId:       document.setupId,
        draftRevision: document.draftRevision,
        edits:         document.edits.map(draftEditIn),
      };
    case 'pipeline-draft-undo':
      return { kind: document.kind, setupId: document.setupId, editId: document.editId };
    case 'pipeline-setup-answer':
      return {
        kind:       document.kind,
        setupId:    document.setupId,
        questionId: document.questionId,
        answer:     answerIn(document.answer),
      };
    case 'pipeline-setup-billing':
      return { kind: document.kind, setupId: document.setupId, billing: billingIn(document.billing) };
    case 'pipeline-setup-start':
      return {
        kind:                       document.kind,
        ...(document.agent === undefined ? {} : { agent: pipelineAgentIn(document.agent) }),
        replacesUnreadablePipeline: document.replacesUnreadablePipeline,
      };
    case 'pipeline-document-agent-start':
      return { kind: document.kind, artifact: PipelineRecordCommandIngestionUtil.artifactIn(document.artifact), writes: document.writes };
    case 'pipeline-document-agent-message':
      return { kind: document.kind, text: document.text };
    case 'pipeline-document-agent-writes':
      return { kind: document.kind, writes: document.writes };
    case 'pipeline-document-agent-proposal':
      return { kind: document.kind, move: document.move };
    case 'pipeline-setup-step':
      return {
        kind:    document.kind,
        setupId: document.setupId,
        step:    document.step,
        move:    document.move,
      };
    case 'ticket-deliver-by-hand':
      return {
        kind:     document.kind,
        ticketId: document.ticketId,
        branch:   document.branch,
        commit:   document.commit,
      };
    case 'ticket-hold':
      return { kind: document.kind, ticketId: document.ticketId, reason: document.reason };
    case 'ticket-sign-off':
      return { kind: document.kind, ticketId: document.ticketId, signOffs: document.signOffs?.map((signOff) => ({ file: signOff.file, version: signOff.version })) ?? null };
    case 'ticket-hook-run-again':
    case 'ticket-hook-move-past':
    case 'ticket-hook-red-accept':
      return {
        kind: document.kind, ticketId: document.ticketId, hookId: document.hookId, reason: document.reason
      };
    case 'ticket-network':
      return { kind: document.kind, ticketId: document.ticketId, domains: document.domains };
    case 'ticket-park':
      return {
        kind:       document.kind,
        ticketId:   document.ticketId,
        reason:     document.reason,
        incidentId: document.incidentId,
      };
    case 'ticket-priority':
      return { kind: document.kind, ticketId: document.ticketId, priority: document.priority };
    case 'ticket-ready':
      return { kind: document.kind, ticketIds: document.ticketIds };
    case 'ticket-track-set':
      return { kind: document.kind, ticketIds: document.ticketIds, line: ticketLineChoiceIn(document.line) };
    case 'track-bring-main-in':
    case 'track-kind-switch-cancel':
    case 'track-merge-to-main':
      return { kind: document.kind, epicKey: document.epicKey };
    case 'track-kind-set':
      return {
        kind:          document.kind,
        epicKey:       document.epicKey,
        trackKind:     document.trackKind,
        afterTicketId: document.afterTicketId,
      };
    case 'tracker-clear':
      return { kind: document.kind, scope: document.scope };
    case 'ticket-document-approve':
      return {
        kind: document.kind, ticketId: document.ticketId, document: document.document, version: document.version
      };
    case 'artifact-session-save':
      return {
        kind:        document.kind,
        ticketId:    document.ticketId,
        fileName:    document.fileName,
        baseVersion: document.baseVersion,
        markdown:    document.markdown,
      };
    case 'artifact-session-comment':
      return {
        kind:     document.kind,
        ticketId: document.ticketId,
        fileName: document.fileName,
        anchor:   document.anchor === null ? null : commentAnchorIn(document.anchor),
        text:     document.text,
      };
    case 'artifact-session-comment-withdraw':
      return {
        kind: document.kind, ticketId: document.ticketId, fileName: document.fileName, messageId: document.messageId
      };
    case 'artifact-session-proposal-apply':
      return {
        kind:             document.kind,
        ticketId:         document.ticketId,
        fileName:         document.fileName,
        proposalId:       document.proposalId,
        replacementLines: document.replacementLines,
      };
    case 'artifact-session-proposal-discard':
      return {
        kind: document.kind, ticketId: document.ticketId, fileName: document.fileName, proposalId: document.proposalId
      };
    case 'artifact-session-mode-set':
      return {
        kind: document.kind, ticketId: document.ticketId, fileName: document.fileName, mode: document.mode
      };
    case 'artifact-session-turn-stop':
    case 'artifact-session-compact':
    case 'artifact-session-clear':
      return { kind: document.kind, ticketId: document.ticketId, fileName: document.fileName };
    case 'artifact-findings-send':
      return {
        kind: document.kind, ticketId: document.ticketId, fileName: document.fileName, text: document.text
      };
  }
}

function byteLengthOf(text: string): number {
  return new TextEncoder().encode(text).length;
}

function malformedBody(invalidKeys: readonly string[]): BoardCommandReading {
  return { verdict: 'refused', refusal: 'malformed-body', invalidKeys };
}

export class BoardCommandIngestion {
  public commandOf(bodyText: string): BoardCommandReading {
    const parsing = JsonValueUtil.parsedValueOf(bodyText);
    const body = parsing === null ? null : JsonValueUtil.jsonObjectOf(parsing.parsed);
    if (body === null) return malformedBody([]);
    if (ContractVersionUtil.readMajorOf(body, VERSION_KEYS, PAGE_CONTRACT_VERSIONS.gaiaBoardCommand) === null) return malformedBody([VERSION_KEYS.majorKey]);
    const kind = JsonValueUtil.ownValueOf(body, KIND_KEY);
    if (typeof kind !== 'string') return { verdict: 'refused', refusal: 'unknown-kind', kind: null };
    if (!isCommandKind(kind)) return { verdict: 'refused', refusal: 'unknown-kind', kind };
    if (!DOCUMENT_SIZED_KINDS.has(kind) && byteLengthOf(bodyText) > BOARD_COMMAND_BODY_BOUND_BYTES) return { verdict: 'refused', refusal: 'too-large' };
    const invalidKeys = DocumentShapeUtil.invalidKeysOf(body, COMMAND_SHAPES[kind]);
    if (invalidKeys.length > 0) return malformedBody(invalidKeys);
    if (Object.hasOwn(PipelineRecordCommandIngestionUtil.shapes, kind)) {
      const command = PipelineRecordCommandIngestionUtil.commandIn(body as BoardPipelineRecordCommandDocument);
      return command === null ? malformedBody([EDITS_KEY]) : { verdict: 'readable', command };
    }
    if (kind !== 'interrupted-work-resume') return { verdict: 'readable', command: commandIn(body as Parameters<typeof commandIn>[0]) };
    const target = resumeTargetIn(JsonValueUtil.ownValueOf(body, RESUME_TARGET_KEY));
    return target === null ? malformedBody([RESUME_TARGET_KEY]) : { verdict: 'readable', command: { kind, target } };
  }
}
