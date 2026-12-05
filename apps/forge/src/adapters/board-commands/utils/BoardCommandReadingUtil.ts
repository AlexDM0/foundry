/**
 * An untrusted body of a board kind read into the contract's board, ticket document or edit session command, field by field, or `null` when
 * a field is missing or of the wrong shape; an unknown key is left behind, but inside a comment's anchor it does not read. Whether a value
 * fits the board (a ticket that exists, a revision still current) is the applier's.
 */
import type {
  ColumnRangeDocument,
  CommentAnchorDocument,
  CommentView,
  DiagramAnchorDocument,
  LineRangeDocument
} from 'forge-contracts/ArtifactSessionDocuments';
import type { PipelineAgentDocument, PipelineToolRequestDocument } from 'forge-contracts/BoardAgentDocuments';
import type {
  BoardTicketLineChoiceDocument,
  ChartRangeRequest,
  DecisionAnswerFormDocument,
  ForgeArtifactSessionCommand,
  ForgeBoardCommand,
  ForgeTicketDocumentCommand,
  PictureReferenceDocument,
  TicketSignOffDocument
} from 'forge-contracts/BoardCommand';
import type {
  ConstitutionSourcesDocument,
  PipelineBillingDocument,
  PipelineDraftEditDocument,
  PipelineSetupStep as PipelineSetupStepDocument
} from 'forge-contracts/BoardPipelineDocuments';
import {
  BRING_UP_ABANDON_CONFIRMS,
  CODE_APPROVAL_CONFIRMS,
  PROPOSAL_MODES,
  TICKET_DOCUMENT_KINDS
} from 'forge-contracts/BoardVocabulary';
import type {
  BoardDocumentDocument,
  DocumentAgentWritesDocument,
  DraftEditDocument,
  ForgePipelineRecordCommand,
  GateIdDocument,
  GateStepKeyDocument,
  HookIdDocument,
  LeftDialogLeaveDocument,
  LeftDialogOriginDocument,
  PrepareStepIdDocument,
  RowReferenceDocument
} from 'forge-contracts/PipelineRecordDocuments';

import { GATE_PHASES }                     from '../../../domain/tracker-model/@types/GatePhase.ts';
import { COPYABLE_AGENT_STEPS, STEP_KEYS } from '../../../domain/tracker-model/@types/Pipeline.ts';
import { HOOK_POINT_NAMES }                from '../../../domain/tracker-model/constants/HookPointVocabulary.ts';
import { TICKET_PRIORITIES }               from '../../../domain/tracker-model/constants/TicketFields.ts';
import { TRACK_KINDS }                     from '../../../domain/tracker-model/constants/TrackFields.ts';
import { JsonRecordUtil }                  from '../../../lib/json-record/JsonRecordUtil.ts';
import { BOARD_COMMAND_CONTRACT_KINDS }    from '../../../shared/constants/HephaestusApiContracts.ts';
import { DraftEditPayloadSchemas }         from '../../pipeline-setup/DraftEditPayloadSchemas.ts';

/**
 * Every command a view sends of the contract's board kinds: the board's own, from forge 4.2 the user's approval of a ticket's document,
 * from forge 6.0 the one draft's, and from forge 7.0 the user's moves in the edit session of a ticket's file.
 */
export type BoardContractCommand = ForgeBoardCommand | ForgeTicketDocumentCommand | ForgeArtifactSessionCommand | ForgePipelineRecordCommand;

type BoardCommandKind = BoardContractCommand['kind'];

type BodyRecord = Record<string, unknown>;

type BoardCommandReader = (body: BodyRecord) => BoardContractCommand;

const JOB_STOP_MODES = ['stop', 'wind-down'] as const;

const TRACKER_CLEAR_SCOPES = ['tasks-and-log', 'everything'] as const;

const BILLING_KEYS: readonly string[] = ['mode', 'maxBudgetUsd'];

const CONSTITUTION_SOURCE_KEYS = ['contributing', 'research', 'installedDefault'] as const;

/** The setup steps the contract names, `agent` and `design` among them, which forge maps to its own steps. */
const CONTRACT_SETUP_STEPS = ['agent', 'billing', 'research', 'constitution', 'design', 'pipeline', 'apply'] as const satisfies readonly PipelineSetupStepDocument[];

const SETUP_STEP_MOVES = ['continue', 'open'] as const;

const DOCUMENT_AGENT_WRITES = ['ask-first', 'auto-apply'] as const satisfies readonly DocumentAgentWritesDocument[];

const DOCUMENT_AGENT_PROPOSAL_MOVES = ['apply', 'discard'] as const;

const COMMENT_VIEWS = ['preview', 'code'] as const satisfies readonly CommentView[];

const RANGE_KEYS: readonly string[] = ['from', 'to'];

const ANCHOR_KEYS: readonly string[] = ['view', 'versionNumber', 'lines', 'columns', 'sectionPath', 'quote', 'surroundingLines', 'diagram'];

const DIAGRAM_KEYS: readonly string[] = ['lines', 'diagramKind', 'nodeId', 'nodeLabel'];

/** Thrown inside a reading and caught at its edge, so each check is one line. */
class MalformedBoardCommand extends Error {}

function malformed(): never {
  throw new MalformedBoardCommand();
}

function valueAt(record: BodyRecord, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function textAt(record: BodyRecord, key: string): string {
  const value = valueAt(record, key);
  if (typeof value !== 'string') malformed();
  return value;
}

function wholeNumberAt(record: BodyRecord, key: string): number {
  const value = valueAt(record, key);
  if (typeof value !== 'number' || !Number.isInteger(value)) malformed();
  return value;
}

function booleanAt(record: BodyRecord, key: string): boolean {
  const value = valueAt(record, key);
  if (typeof value !== 'boolean') malformed();
  return value;
}

function textListOf(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) malformed();
  return value;
}

function oneOf<Word extends string>(words: readonly Word[], record: BodyRecord, key: string): Word {
  const value = valueAt(record, key);
  const word  = words.find((candidate) => candidate === value);
  if (word === undefined) malformed();
  return word;
}

/** A list of words of one closed list, each at most once, in the order sent. */
function wordListOf<Word extends string>(words: readonly Word[], value: unknown): Word[] {
  if (!Array.isArray(value)) malformed();
  const listed = value.map((item: unknown) => words.find((candidate) => candidate === item) ?? malformed());
  if (new Set(listed).size !== listed.length) malformed();
  return listed;
}

function recordOf(value: unknown): BodyRecord {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) malformed();
  return value;
}

/** The key with its text when the body carries one; an absent key stays absent. */
function optionalTextAt<Key extends string>(record: BodyRecord, key: Key): { [Field in Key]?: string } {
  return Object.hasOwn(record, key) ? { [key]: textAt(record, key) } as { [Field in Key]?: string } : {};
}

function lineChoiceOf(value: unknown): BoardTicketLineChoiceDocument {
  const line = recordOf(value);
  switch (valueAt(line, 'kind')) {
    case 'main-line':
      return { kind: 'main-line' };
    case 'track':
      return { kind: 'track', epicKey: textAt(line, 'epicKey') };
    case 'new-track':
      return {
        kind:      'new-track',
        epicKey:   textAt(line, 'epicKey'),
        title:     textAt(line, 'title'),
        trackKind: oneOf(TRACK_KINDS, line, 'trackKind'),
        ...optionalTextAt(line, 'reason'),
      };
    default:
      return malformed();
  }
}

const EVERY_OPEN_FILE = 'every-open-file';

/** Each file by its name, `null` for the code, with the version the user saw where it names one; or every file still open. */
function signOffsOf(value: unknown): TicketSignOffDocument[] | typeof EVERY_OPEN_FILE {
  if (value === EVERY_OPEN_FILE) return EVERY_OPEN_FILE;
  if (!Array.isArray(value) || value.length === 0) malformed();
  return value.map((item: unknown) => {
    const signOff = recordOf(item);
    const file = valueAt(signOff, 'file');
    if (file !== null && typeof file !== 'string') malformed();
    return { file, ...optionalTextAt(signOff, 'version') };
  });
}

function ticketReferenceOrNullAt(record: BodyRecord, key: string): string | null {
  const value = valueAt(record, key);
  if (value !== null && typeof value !== 'string') malformed();
  return value;
}

function chartRangeOf(value: unknown): ChartRangeRequest {
  const range = recordOf(value);
  if (range['kind'] === 'automatic') return { kind: 'automatic' };
  if (range['kind'] !== 'window') malformed();
  const tickMinutes = valueAt(range, 'tickMinutes');
  if (tickMinutes !== null && typeof tickMinutes !== 'number') malformed();
  return {
    kind: 'window', from: textAt(range, 'from'), to: textAt(range, 'to'), tickMinutes
  };
}

function answerOf(value: unknown): DecisionAnswerFormDocument {
  const answer = recordOf(value);
  if (answer['form'] === 'text') return { form: 'text', text: textAt(answer, 'text') };
  if (answer['form'] !== 'letters') malformed();
  return { form: 'letters', choices: textListOf(valueAt(answer, 'choices')), ...optionalTextAt(answer, 'note') };
}

function picturesOf(record: BodyRecord): { pictures?: PictureReferenceDocument[] } {
  if (!Object.hasOwn(record, 'pictures')) return {};
  const pictures = valueAt(record, 'pictures');
  if (!Array.isArray(pictures)) malformed();
  return {
    pictures: pictures.map((value: unknown) => {
      const picture = recordOf(value);
      return { pictureId: textAt(picture, 'pictureId'), name: textAt(picture, 'name') };
    }),
  };
}

/** Only a mode and a budget, as the pipeline stores them. */
function billingOf(value: unknown): PipelineBillingDocument {
  const billing = recordOf(value);
  if (Object.keys(billing).some((key) => !BILLING_KEYS.includes(key))) malformed();
  if (billing['mode'] === 'subscription' && !Object.hasOwn(billing, 'maxBudgetUsd')) return { mode: 'subscription' };
  if (billing['mode'] !== 'api') malformed();
  if (!Object.hasOwn(billing, 'maxBudgetUsd')) return { mode: 'api' };
  const { maxBudgetUsd } = billing;
  if (typeof maxBudgetUsd !== 'number' || !Number.isFinite(maxBudgetUsd)) malformed();
  return { mode: 'api', maxBudgetUsd };
}

const AGENT_KEYS: readonly string[] = ['vendor', 'program'];

const TOOL_REQUEST_KEYS: readonly string[] = ['name', 'path'];

/** A vendor and its program, `{follows: "machine"}` or `{pinned: <path>}`, and nothing else. */
function agentOf(value: unknown): PipelineAgentDocument {
  const agent = recordOf(value);
  if (Object.keys(agent).some((key) => !AGENT_KEYS.includes(key))) malformed();
  const program = recordOf(valueAt(agent, 'program'));
  if (Object.keys(program).length !== 1) malformed();
  const vendor = textAt(agent, 'vendor');
  if (Object.hasOwn(program, 'pinned')) return { vendor, program: { pinned: textAt(program, 'pinned') } };
  if (valueAt(program, 'follows') !== 'machine') malformed();
  return { vendor, program: { follows: 'machine' } };
}

/** The key with its agent when the body carries one; an absent key stays absent. */
function optionalBillingAt(record: BodyRecord): { billing?: PipelineBillingDocument } {
  return Object.hasOwn(record, 'billing') ? { billing: billingOf(record['billing']) } : {};
}

/** Each tool by its name, with its path or without, and `null` for the list removed. */
function toolRequestsOf(value: unknown): PipelineToolRequestDocument[] | null {
  if (value === null) return null;
  if (!Array.isArray(value)) malformed();
  return value.map((item: unknown) => {
    const tool = recordOf(item);
    if (Object.keys(tool).some((key) => !TOOL_REQUEST_KEYS.includes(key))) malformed();
    return { name: textAt(tool, 'name'), ...optionalTextAt(tool, 'path') };
  });
}

/** The three ticks, each a boolean, and nothing else. */
function constitutionSourcesOf(record: BodyRecord): { draftedFrom?: ConstitutionSourcesDocument } {
  if (!Object.hasOwn(record, 'draftedFrom')) return {};
  const sources = recordOf(record['draftedFrom']);
  if (Object.keys(sources).length !== CONSTITUTION_SOURCE_KEYS.length) malformed();
  return { draftedFrom: { contributing: booleanAt(sources, 'contributing'), research: booleanAt(sources, 'research'), installedDefault: booleanAt(sources, 'installedDefault') }, };
}

/** The retired setup draft's edits, read as a list only: forge refuses the kind whatever its edits hold. */
function retiredDraftEditsOf(value: unknown): PipelineDraftEditDocument[] {
  if (!Array.isArray(value) || value.length === 0) malformed();
  return value as PipelineDraftEditDocument[];
}

/** Each edit of the one draft read into its closed shape, as forge's applier reads it, a board document's edit among them. */
function oneDraftEditsOf(value: unknown): DraftEditDocument[] {
  if (!Array.isArray(value) || value.length === 0) malformed();
  return value.map((edit: unknown, index) => {
    const reading = DraftEditPayloadSchemas.anyDraftEditReadingOf(edit, index);
    if (reading.verdict === 'malformed') malformed();
    return reading.value;
  });
}

function optionalBooleanAt<Key extends string>(record: BodyRecord, key: Key): { [Field in Key]?: boolean } {
  return Object.hasOwn(record, key) ? { [key]: booleanAt(record, key) } as { [Field in Key]?: boolean } : {};
}

/** The constitution, a step's copy of forge's default instructions, or an agent hook's own, each with no other key. */
function boardDocumentAt(body: BodyRecord): BoardDocumentDocument {
  const value = valueAt(body, 'document');
  const kind = valueAt(recordOf(value), 'kind');
  if (kind === 'constitution') {
    recordOfKeys(value, ['kind']);
    return { kind };
  }
  if (kind === 'instructions-copy') return { kind, agentStep: oneOf(COPYABLE_AGENT_STEPS, recordOfKeys(value, ['kind', 'agentStep']), 'agentStep') };
  if (kind === 'hook-instructions') return { kind, hookId: issuedIdAt<HookIdDocument>(recordOfKeys(value, ['kind', 'hookId']), 'hookId', 'hook') };
  return malformed();
}

function draftSetsOf(value: unknown): string[][] {
  if (!Array.isArray(value)) malformed();
  return value.map(textListOf);
}

/** A record that holds no key outside `keys`. */
function recordOfKeys(value: unknown, keys: readonly string[]): BodyRecord {
  const record = recordOf(value);
  if (Object.keys(record).some((key) => !keys.includes(key))) malformed();
  return record;
}

const GATE_STEP_KEYS: readonly GateStepKeyDocument[] = ['build-gates', 'review-gates', 'airlock-merge'];

const PHASES_WITH_A_SWITCH = ['ticket', 'review', 'merge'] as const;

/** An id forge issues, `<prefix>-<n>` with `n` a whole number from 1. */
function issuedIdAt<Identifier extends string>(record: BodyRecord, key: string, prefix: string): Identifier {
  const value = textAt(record, key);
  if (!new RegExp(`^${prefix}-[1-9][0-9]*$`).test(value)) malformed();
  return value as Identifier;
}

function rowReferenceOf(value: unknown): RowReferenceDocument {
  const row = recordOf(value);
  switch (valueAt(row, 'kind')) {
    case 'step':         return { kind: 'step', stepKey: oneOf(STEP_KEYS, row, 'stepKey') };
    case 'hook':         return { kind: 'hook', hookId: issuedIdAt<HookIdDocument>(row, 'hookId', 'hook') };
    case 'gate':         return { kind: 'gate', gateId: issuedIdAt<GateIdDocument>(row, 'gateId', 'gate') };
    case 'prepare-step': return { kind: 'prepare-step', prepareStepId: issuedIdAt<PrepareStepIdDocument>(row, 'prepareStepId', 'prepare') };
    case 'phase':        return { kind: 'phase', phase: oneOf(PHASES_WITH_A_SWITCH, row, 'phase') };
    default:             return malformed();
  }
}

/** A left dialog's origin; "Add a hook" without its reserved id only where `reservedHookIdMayBeAbsent`, the first time it is left. */
function leftDialogOriginOf(value: unknown, reservedHookIdMayBeAbsent: boolean): LeftDialogLeaveDocument['dialog'] {
  const dialog = recordOf(value);
  switch (valueAt(dialog, 'kind')) {
    case 'row':
      return { kind: 'row', row: rowReferenceOf(valueAt(dialog, 'row')) };
    case 'add-a-hook': {
      const hookPoint = oneOf(HOOK_POINT_NAMES, dialog, 'hookPoint');
      if (valueAt(dialog, 'reservedHookId') === undefined && reservedHookIdMayBeAbsent) return { kind: 'add-a-hook', hookPoint };
      return { kind: 'add-a-hook', hookPoint, reservedHookId: issuedIdAt<HookIdDocument>(dialog, 'reservedHookId', 'hook') };
    }
    case 'new-gate':
      return { kind: 'new-gate', placeInGateStep: valueAt(dialog, 'placeInGateStep') === null ? null : oneOf(GATE_STEP_KEYS, dialog, 'placeInGateStep') };
    case 'add-a-prepare-step':
      return { kind: 'add-a-prepare-step' };
    default:
      return malformed();
  }
}

/** The unsaved values are the edit the dialog's primary would send, checked only then; here only their kind of edit is. */
function unsavedEditOf(value: unknown): LeftDialogLeaveDocument['unsavedEdit'] {
  const unsavedEdit = recordOf(value);
  oneOf(DraftEditPayloadSchemas.DRAFT_EDIT_KINDS, unsavedEdit, 'kind');
  return { ...unsavedEdit };
}

function leftDialogLeaveOf(value: unknown): LeftDialogLeaveDocument {
  const move = recordOf(value);
  if (valueAt(move, 'kind') !== 'leave') malformed();
  return { kind: 'leave', dialog: leftDialogOriginOf(valueAt(move, 'dialog'), true), unsavedEdit: unsavedEditOf(valueAt(move, 'unsavedEdit')) };
}

function leftDialogDropOf(value: unknown): { kind: 'drop'; dialog: LeftDialogOriginDocument } {
  const move = recordOf(value);
  if (valueAt(move, 'kind') !== 'drop') malformed();
  const dialog = leftDialogOriginOf(valueAt(move, 'dialog'), false);
  return dialog.kind === 'add-a-hook' && !('reservedHookId' in dialog) ? malformed() : { kind: 'drop', dialog };
}

function versionNumberOrNullAt(record: BodyRecord, key: string): number | null {
  return valueAt(record, key) === null ? null : wholeNumberAt(record, key);
}

/** Line or column numbers from 1, `from` not after `to`. */
function rangeOf(value: unknown): LineRangeDocument & ColumnRangeDocument {
  const range = recordOfKeys(value, RANGE_KEYS);
  const from  = wholeNumberAt(range, 'from');
  const to    = wholeNumberAt(range, 'to');
  if (from < 1 || to < from) malformed();
  return { from, to };
}

function diagramOf(value: unknown): DiagramAnchorDocument {
  const diagram = recordOfKeys(value, DIAGRAM_KEYS);
  return {
    lines:       rangeOf(valueAt(diagram, 'lines')),
    diagramKind: textAt(diagram, 'diagramKind'),
    nodeId:      textAt(diagram, 'nodeId'),
    nodeLabel:   textAt(diagram, 'nodeLabel'),
  };
}

/** `null` for a message on no lines; otherwise the anchor whole, each optional key only when the body carries it. */
function anchorOrNullOf(value: unknown): CommentAnchorDocument | null {
  if (value === null) return null;
  const anchor = recordOfKeys(value, ANCHOR_KEYS);
  return {
    view:             oneOf(COMMENT_VIEWS, anchor, 'view'),
    versionNumber:    wholeNumberAt(anchor, 'versionNumber'),
    lines:            rangeOf(valueAt(anchor, 'lines')),
    ...(Object.hasOwn(anchor, 'columns') ? { columns: rangeOf(anchor['columns']) } : {}),
    sectionPath:      textListOf(valueAt(anchor, 'sectionPath')),
    ...optionalTextAt(anchor, 'quote'),
    surroundingLines: rangeOf(valueAt(anchor, 'surroundingLines')),
    ...(Object.hasOwn(anchor, 'diagram') ? { diagram: diagramOf(anchor['diagram']) } : {}),
  };
}

/** One list of lines for each edit of the proposal, when the user changed them before applying. */
function replacementLinesOf(record: BodyRecord): { replacementLines?: string[][] } {
  if (!Object.hasOwn(record, 'replacementLines')) return {};
  const lists = valueAt(record, 'replacementLines');
  if (!Array.isArray(lists)) malformed();
  return { replacementLines: lists.map(textListOf) };
}

/** The ticket and the file every edit session kind names. */
function fileAddressOf(body: BodyRecord): Pick<ForgeArtifactSessionCommand, 'ticketReference' | 'fileName'> {
  return { ticketReference: textAt(body, 'ticketReference'), fileName: textAt(body, 'fileName') };
}

const READER_OF_KIND: Readonly<Record<BoardCommandKind, BoardCommandReader>> = {
  'agent-look-again': () => ({ kind: 'agent-look-again' }),
  'chart-range-set':  (body) => ({ kind: 'chart-range-set', range: chartRangeOf(valueAt(body, 'range')) }),
  'code-approve':     (body) => ({
    kind:            'code-approve',
    ticketReference: textAt(body, 'ticketReference'),
    notes:           textAt(body, 'notes'),
    confirmed:       wordListOf(CODE_APPROVAL_CONFIRMS, valueAt(body, 'confirmed')),
  }),
  'code-bring-up':         (body) => ({ kind: 'code-bring-up', ticketReference: textAt(body, 'ticketReference') }),
  'code-bring-up-abandon': (body) => ({
    kind:            'code-bring-up-abandon',
    ticketReference: textAt(body, 'ticketReference'),
    confirmed:       wordListOf(BRING_UP_ABANDON_CONFIRMS, valueAt(body, 'confirmed')),
  }),
  'code-review-as-it-is': (body) => ({ kind: 'code-review-as-it-is', ticketReference: textAt(body, 'ticketReference') }),
  'decision-answer':      (body) => ({ kind: 'decision-answer', decisionId: textAt(body, 'decisionId'), answer: answerOf(valueAt(body, 'answer')) }),
  'gate-profile-start':   (body) => {
    const setupId = valueAt(body, 'setupId');
    if (setupId !== null && typeof setupId !== 'string') malformed();
    return {
      kind: 'gate-profile-start', setupId, gateName: textAt(body, 'gateName'), phase: oneOf(GATE_PHASES, body, 'phase')
    };
  },
  'gate-profile-stop': (body) => ({ kind: 'gate-profile-stop', profileRunId: textAt(body, 'profileRunId') }),
  'intake-close':      (body) => ({ kind: 'intake-close', ...optionalTextAt(body, 'jobId'), proposedDraftSets: draftSetsOf(valueAt(body, 'proposedDraftSets')) }),
  'intake-start':      (body) => ({ kind: 'intake-start', text: textAt(body, 'text'), ...picturesOf(body) }),
  'job-fresh':         (body) => ({ kind: 'job-fresh', jobId: textAt(body, 'jobId'), ...optionalTextAt(body, 'incidentId') }),
  'job-message':       (body) => ({
    kind: 'job-message', jobId: textAt(body, 'jobId'), text: textAt(body, 'text'), ...picturesOf(body), ...optionalTextAt(body, 'incidentId')
  }),
  'job-stop':              (body) => ({ kind: 'job-stop', jobId: textAt(body, 'jobId'), mode: oneOf(JOB_STOP_MODES, body, 'mode') }),
  'pipeline-agent-advise': () => ({ kind: 'pipeline-agent-advise' }),
  'pipeline-apply':        (body) => ({
    kind: 'pipeline-apply', setupId: textAt(body, 'setupId'), draftRevision: wholeNumberAt(body, 'draftRevision'), resumesBoard: booleanAt(body, 'resumesBoard')
  }),
  'pipeline-apply-cancel':      (body) => ({ kind: 'pipeline-apply-cancel', setupId: textAt(body, 'setupId') }),
  'pipeline-assistant-set':     (body) => ({ kind: 'pipeline-assistant-set', on: booleanAt(body, 'on') }),
  'pipeline-agent-set':         (body) => ({ kind: 'pipeline-agent-set', agent: agentOf(valueAt(body, 'agent')), ...optionalBillingAt(body) }),
  'pipeline-check':             (body) => ({ kind: 'pipeline-check', setupId: textAt(body, 'setupId') }),
  'pipeline-constitution-edit': (body) => ({
    kind:     'pipeline-constitution-edit',
    setupId:  textAt(body, 'setupId'),
    revision: wholeNumberAt(body, 'revision'),
    ...optionalTextAt(body, 'markdown'),
    ...constitutionSourcesOf(body),
  }),
  'pipeline-draft-discard': (body) => ({ kind: 'pipeline-draft-discard', setupId: textAt(body, 'setupId') }),
  'pipeline-draft-edit':    (body) => ({
    kind:          'pipeline-draft-edit',
    setupId:       textAt(body, 'setupId'),
    draftRevision: wholeNumberAt(body, 'draftRevision'),
    edits:         retiredDraftEditsOf(valueAt(body, 'edits')),
  }),
  'pipeline-draft-undo':   (body) => ({ kind: 'pipeline-draft-undo', setupId: textAt(body, 'setupId'), editId: textAt(body, 'editId') }),
  'pipeline-setup-answer': (body) => ({
    kind: 'pipeline-setup-answer', setupId: textAt(body, 'setupId'), questionId: textAt(body, 'questionId'), answer: answerOf(valueAt(body, 'answer'))
  }),
  'pipeline-setup-agent':   (body) => ({ kind: 'pipeline-setup-agent', setupId: textAt(body, 'setupId'), agent: agentOf(valueAt(body, 'agent')) }),
  'pipeline-setup-billing': (body) => ({ kind: 'pipeline-setup-billing', setupId: textAt(body, 'setupId'), billing: billingOf(valueAt(body, 'billing')) }),
  'pipeline-setup-resume':  (body) => ({ kind: 'pipeline-setup-resume', setupId: textAt(body, 'setupId') }),
  'pipeline-setup-start':   (body) => ({
    kind:                       'pipeline-setup-start',
    ...(Object.hasOwn(body, 'agent') ? { agent: agentOf(valueAt(body, 'agent')) } : {}),
    replacesUnreadablePipeline: booleanAt(body, 'replacesUnreadablePipeline'),
    ...optionalBillingAt(body),
  }),
  'pipeline-setup-start-over': (body) => ({ kind: 'pipeline-setup-start-over', setupId: textAt(body, 'setupId') }),
  'pipeline-setup-step':       (body) => ({
    kind: 'pipeline-setup-step', setupId: textAt(body, 'setupId'), step: oneOf(CONTRACT_SETUP_STEPS, body, 'step'), move: oneOf(SETUP_STEP_MOVES, body, 'move')
  }),
  'pipeline-document-agent-start':    (body) => ({ kind: 'pipeline-document-agent-start', document: boardDocumentAt(body), writes: oneOf(DOCUMENT_AGENT_WRITES, body, 'writes') }),
  'pipeline-document-agent-message':  (body) => ({ kind: 'pipeline-document-agent-message', text: textAt(body, 'text') }),
  'pipeline-document-agent-writes':   (body) => ({ kind: 'pipeline-document-agent-writes', writes: oneOf(DOCUMENT_AGENT_WRITES, body, 'writes') }),
  'pipeline-document-agent-proposal': (body) => ({ kind: 'pipeline-document-agent-proposal', move: oneOf(DOCUMENT_AGENT_PROPOSAL_MOVES, body, 'move') }),
  'pipeline-tools-set':               (body) => ({ kind: 'pipeline-tools-set', tools: toolRequestsOf(valueAt(body, 'tools')) }),
  'pipeline-update-start':            () => ({ kind: 'pipeline-update-start' }),
  'pipeline-edit':                    (body) => ({ kind: 'pipeline-edit', revision: wholeNumberAt(body, 'revision'), edits: oneDraftEditsOf(valueAt(body, 'edits')) }),
  'pipeline-edit-check':              (body) => ({ kind: 'pipeline-edit-check', revision: wholeNumberAt(body, 'revision'), edits: oneDraftEditsOf(valueAt(body, 'edits')) }),
  'pipeline-update':                  () => ({ kind: 'pipeline-update' }),
  'pipeline-discard':                 () => ({ kind: 'pipeline-discard' }),
  'pipeline-rollback':                (body) => ({ kind: 'pipeline-rollback', versionNumber: wholeNumberAt(body, 'versionNumber'), ...optionalBooleanAt(body, 'discardsDraft') }),
  'pipeline-dialog-leave':            (body) => ({ kind: 'pipeline-dialog-leave', move: leftDialogLeaveOf(valueAt(body, 'move')) }),
  'pipeline-dialog-drop':             (body) => ({ kind: 'pipeline-dialog-drop', move: leftDialogDropOf(valueAt(body, 'move')) }),
  'ticket-approval-move-past':        (body) => ({ kind: 'ticket-approval-move-past', ticketReference: textAt(body, 'ticketReference'), reason: textAt(body, 'reason') }),
  'ticket-deliver-by-hand':           (body) => ({
    kind: 'ticket-deliver-by-hand', ticketReference: textAt(body, 'ticketReference'), ...optionalTextAt(body, 'branch'), ...optionalTextAt(body, 'commit')
  }),
  'ticket-hold':           (body) => ({ kind: 'ticket-hold', ticketReference: textAt(body, 'ticketReference'), reason: textAt(body, 'reason') }),
  'ticket-hook-move-past': (body) => ({
    kind: 'ticket-hook-move-past', ticketReference: textAt(body, 'ticketReference'), hookId: textAt(body, 'hookId'), reason: textAt(body, 'reason')
  }),
  'ticket-hook-red-accept': (body) => ({
    kind: 'ticket-hook-red-accept', ticketReference: textAt(body, 'ticketReference'), hookId: textAt(body, 'hookId'), reason: textAt(body, 'reason')
  }),
  'ticket-hook-run-again': (body) => ({
    kind: 'ticket-hook-run-again', ticketReference: textAt(body, 'ticketReference'), hookId: textAt(body, 'hookId'), reason: textAt(body, 'reason')
  }),
  'ticket-network': (body) => ({ kind: 'ticket-network', ticketReference: textAt(body, 'ticketReference'), domains: textListOf(valueAt(body, 'domains')) }),
  'ticket-park':    (body) => ({
    kind: 'ticket-park', ticketReference: textAt(body, 'ticketReference'), reason: textAt(body, 'reason'), ...optionalTextAt(body, 'incidentId')
  }),
  'ticket-priority':     (body) => ({ kind: 'ticket-priority', ticketReference: textAt(body, 'ticketReference'), priority: oneOf(TICKET_PRIORITIES, body, 'priority') }),
  'ticket-ready':        (body) => ({ kind: 'ticket-ready', ticketReferences: textListOf(valueAt(body, 'ticketReferences')) }),
  'ticket-sign-off':     (body) => ({ kind: 'ticket-sign-off', ticketReference: textAt(body, 'ticketReference'), signOffs: signOffsOf(valueAt(body, 'signOffs')) }),
  'ticket-unhold':       (body) => ({ kind: 'ticket-unhold', ticketReference: textAt(body, 'ticketReference') }),
  'ticket-track-set':    (body) => ({ kind: 'ticket-track-set', ticketReferences: textListOf(valueAt(body, 'ticketReferences')), line: lineChoiceOf(valueAt(body, 'line')) }),
  'track-bring-main-in': (body) => ({ kind: 'track-bring-main-in', epicKey: textAt(body, 'epicKey') }),
  'track-kind-set':      (body) => ({
    kind:                 'track-kind-set',
    epicKey:              textAt(body, 'epicKey'),
    trackKind:            oneOf(TRACK_KINDS, body, 'trackKind'),
    afterTicketReference: ticketReferenceOrNullAt(body, 'afterTicketReference'),
  }),
  'track-kind-switch-cancel': (body) => ({ kind: 'track-kind-switch-cancel', epicKey: textAt(body, 'epicKey') }),
  'track-merge-to-main':      (body) => ({ kind: 'track-merge-to-main', epicKey: textAt(body, 'epicKey') }),
  'tracker-clear':            (body) => ({ kind: 'tracker-clear', scope: oneOf(TRACKER_CLEAR_SCOPES, body, 'scope') }),
  'ticket-document-approve':  (body) => ({
    kind:            'ticket-document-approve',
    ticketReference: textAt(body, 'ticketReference'),
    document:        oneOf(TICKET_DOCUMENT_KINDS, body, 'document'),
    version:         wholeNumberAt(body, 'version'),
  }),
  'artifact-session-save': (body) => ({
    kind: 'artifact-session-save', ...fileAddressOf(body), baseVersion: versionNumberOrNullAt(body, 'baseVersion'), markdown: textAt(body, 'markdown')
  }),
  'artifact-session-comment': (body) => ({
    kind: 'artifact-session-comment', ...fileAddressOf(body), anchor: anchorOrNullOf(valueAt(body, 'anchor')), text: textAt(body, 'text')
  }),
  'artifact-session-comment-withdraw': (body) => ({ kind: 'artifact-session-comment-withdraw', ...fileAddressOf(body), messageId: textAt(body, 'messageId') }),
  'artifact-session-proposal-apply':   (body) => ({
    kind: 'artifact-session-proposal-apply', ...fileAddressOf(body), proposalId: textAt(body, 'proposalId'), ...replacementLinesOf(body)
  }),
  'artifact-session-proposal-discard': (body) => ({ kind: 'artifact-session-proposal-discard', ...fileAddressOf(body), proposalId: textAt(body, 'proposalId') }),
  'artifact-session-mode-set':         (body) => ({ kind: 'artifact-session-mode-set', ...fileAddressOf(body), mode: oneOf(PROPOSAL_MODES, body, 'mode') }),
  'artifact-session-turn-stop':        (body) => ({ kind: 'artifact-session-turn-stop', ...fileAddressOf(body) }),
  'artifact-session-compact':          (body) => ({ kind: 'artifact-session-compact', ...fileAddressOf(body) }),
  'artifact-session-clear':            (body) => ({ kind: 'artifact-session-clear', ...fileAddressOf(body) }),
  'artifact-findings-send':            (body) => ({ kind: 'artifact-findings-send', ...fileAddressOf(body), text: textAt(body, 'text') }),
};

function isBoardCommandKind(kind: string): kind is BoardCommandKind {
  return (BOARD_COMMAND_CONTRACT_KINDS as readonly string[]).includes(kind);
}

/** The command a body of a board kind names, or `null` for a body of another kind or one that does not read. */
function boardCommandOf(body: BodyRecord): BoardContractCommand | null {
  const kind = valueAt(body, 'kind');
  if (typeof kind !== 'string' || !isBoardCommandKind(kind)) return null;
  try {
    return READER_OF_KIND[kind](body);
  } catch (thrown) {
    if (thrown instanceof MalformedBoardCommand) return null;
    throw thrown;
  }
}

export const BoardCommandReadingUtil = Object.freeze({
  isBoardCommandKind,
  boardCommandOf,
});
