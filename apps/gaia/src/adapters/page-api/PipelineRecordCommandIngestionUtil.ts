/**
 * The page's commands of the pipeline's one draft, read in: the shape of each kind, which `BoardCommandIngestion` checks a body against, and
 * the mapping of a checked body into Gaia's `BoardPipelineRecordCommand`. A gate, prepare step or hook id that is not of the form the forge
 * issues makes the body malformed, so no such id reaches the forge.
 */
import type {
  BoardAgentHookFieldsDocument,
  BoardArtifactReferenceDocument,
  BoardApprovalEntryDocument,
  BoardContextEntryDocument,
  BoardDeliversEntryDocument,
  BoardDeliversExpectationDocument,
  BoardGateFailureActionDocument,
  BoardGateFieldsDocument,
  BoardHookFieldsDocument,
  BoardLeftDialogOriginDocument,
  BoardNetworkReachDocument,
  BoardPipelineDraftEditDocument,
  BoardPipelineRecordCommandDocument,
  BoardPrepareStepFieldsDocument,
  BoardRowReferenceDocument,
  BoardScriptHookFieldsDocument,
  BoardSignOffHookEntryDocument,
  BoardSignOffHookFieldsDocument,
  BoardStepContextEntryDocument,
  BoardWhenItSaysNoDocument,
} from '../../../page/@types/board/BoardPipelineRecordDocuments.ts';
import type * as Page                                from '../../../page/@types/board/BoardPipelineRecordDocuments.ts';
import { BOARD_AGENT_EFFORTS, type BoardAgentModel } from '../../../page/@types/board/BoardVocabulary.ts';
import type { DocumentShape, FieldRule, ShapeOf }    from '../../lib/json-value/DocumentShapeUtil.ts';
import type {
  BoardApprovalEntry,
  BoardArtifactReference,
  BoardContextEntry,
  BoardDeliversEntry,
  BoardGateFailureAction,
  BoardGateFields,
  BoardHookFields,
  BoardLeftDialogOrigin,
  BoardNetworkReach,
  BoardPipelineDraftEdit,
  BoardPipelineRecordCommand,
  BoardPrepareStepFields,
  BoardRowReference,
  BoardSignOffHookEntry,
  BoardSignOffHookFields,
  BoardStepContextEntry,
  BoardWhenItSaysNo,
} from '../../shared/@types/board/BoardPipelineRecord.ts';

type EditDocumentOf<Kind extends BoardPipelineDraftEditDocument['kind']> = Extract<BoardPipelineDraftEditDocument, { readonly kind: Kind }>;

type CommandDocumentOf<Kind extends BoardPipelineRecordCommandDocument['kind']> = Extract<BoardPipelineRecordCommandDocument, { readonly kind: Kind }>;

/** Each union a command carries as a record of its values, so a value the union gains is a compile error here until the shapes take it. */
const AGENT_MODELS = {
  haiku: true, sonnet: true, opus: true, fable: true
} as const satisfies Record<BoardAgentModel, true>;
const TICKET_ROUTES = { 'single-ticket': true, 'spec-then-plan': true } as const satisfies Record<Page.BoardTicketRouteDocument, true>;
const CODE_APPROVERS = { 'you-approve-the-code': true, 'airlock-only': true } as const satisfies Record<Page.BoardCodeApproverDocument, true>;
const AGENT_STEP_KEYS = {
  'spec': true, 'plan': true, 'ticket': true, 'builder': true, 'reviewer': true, 're-review': true
} as const satisfies Record<Page.BoardAgentStepKeyDocument, true>;
const GATE_STEP_KEYS = { 'build-gates': true, 'review-gates': true, 'airlock-merge': true } as const satisfies Record<Page.BoardGateStepKeyDocument, true>;
const SWITCHABLE_APPROVAL_STEP_KEYS = {
  'approve-the-spec':                   true,
  'approve-the-plan-and-test-criteria': true,
  'approve-the-ticket':                 true,
} as const satisfies Record<Page.BoardSwitchableApprovalStepKeyDocument, true>;
const APPROVAL_STEP_KEYS = { ...SWITCHABLE_APPROVAL_STEP_KEYS, 'approve-the-code': true } as const satisfies Record<Page.BoardApprovalStepKeyDocument, true>;
const HOOK_POINT_NAMES = {
  'after-the-spec-or-ticket-step': true,
  'after-the-plan':                true,
  'after-the-ticket':              true,
  'after-the-build':               true,
  'after-the-review':              true,
  'after-approve-the-code':        true,
  'after-the-merge':               true,
} as const satisfies Record<Page.BoardHookPointNameDocument, true>;
const AGENT_HOOK_CODE_ACCESSES = { none: true, snapshot: true, worktree: true } as const satisfies Record<Page.BoardAgentHookCodeAccessDocument, true>;
const SCRIPT_HOOK_CODE_ACCESSES = { none: true, snapshot: true } as const satisfies Record<Page.BoardScriptHookCodeAccessDocument, true>;
const SHOW_ME_CHOICES = { 'what-changed-since-signed-off': true, 'the-whole-artifact': true } as const satisfies Record<Page.BoardShowMeDocument, true>;
const KEPT_BY_FORGE_FILES = { 'meta.json': true, 'code-approval-notes': true } as const satisfies Record<Page.BoardKeptByForgeFileDocument, true>;
const PLAN_WAYS = { 'the-planner-works-alone': true, 'in-a-conversation-with-you': true } as const satisfies Record<Page.BoardHowThePlanIsMadeDocument, true>;

const OTHER_STEP_KEYS = {
  'approve-the-spec':                   true,
  'approve-the-plan-and-test-criteria': true,
  'approve-the-ticket':                 true,
  'build-gates':                        true,
  'review-gates':                       true,
  'approve-the-code':                   true,
  'airlock-merge':                      true,
} as const satisfies Record<Exclude<Page.BoardStepKeyDocument, Page.BoardAgentStepKeyDocument>, true>;
const PHASES_WITH_A_SWITCH = { ticket: true, review: true, merge: true } as const satisfies Record<Page.BoardPhaseWithASwitchDocument, true>;

const GATE_ID = /^gate-[0-9]+$/;
const PREPARE_STEP_ID = /^prepare-[0-9]+$/;
const HOOK_ID = /^hook-[0-9]+$/;

function oneOfRecord(record: Readonly<Record<string, true>>): FieldRule {
  return { oneOf: Object.keys(record) };
}

const NULLABLE_TEXT = { nullable: 'text' } as const;
const PASSED_OVER_HEAD = { boardCommandVersion: 'passed-over', kind: 'passed-over' } as const;

type NetworkReachOf<Kind extends BoardNetworkReachDocument['kind']> = Extract<BoardNetworkReachDocument, { readonly kind: Kind }>;

const NETWORK_REACH_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['does-not-reach'] } } as const satisfies ShapeOf<NetworkReachOf<'does-not-reach'>>,
    { kind: { oneOf: ['reaches'] }, domains: 'text-list' } as const satisfies ShapeOf<NetworkReachOf<'reaches'>>,
  ],
};

type ExpectationOf<Kind extends BoardDeliversExpectationDocument['kind']> = Extract<BoardDeliversExpectationDocument, { readonly kind: Kind }>;

const DELIVERS_ENTRY_SHAPE = {
  fileName: 'text',
  expects:  {
    anyShapeOf: [
      { kind: { oneOf: ['exactly-one'] } } as const satisfies ShapeOf<ExpectationOf<'exactly-one'>>,
      { kind: { oneOf: ['at-least-one', 'any-number'] }, atMost: { nullable: 'whole-number' } } as const satisfies ShapeOf<ExpectationOf<'at-least-one' | 'any-number'>>,
    ],
  },
} as const satisfies ShapeOf<BoardDeliversEntryDocument>;

const GATE_FIELDS_SHAPE = {
  name:                  'text',
  folder:                NULLABLE_TEXT,
  command:               'text',
  fixCommand:            NULLABLE_TEXT,
  network:               NETWORK_REACH_RULE,
  writesOutsideWorktree: 'text-list',
  definedBy:             'text-list',
} as const satisfies ShapeOf<BoardGateFieldsDocument>;

const PREPARE_STEP_FIELDS_SHAPE = {
  name:    'text',
  folder:  NULLABLE_TEXT,
  command: 'text',
  network: NETWORK_REACH_RULE,
} as const satisfies ShapeOf<BoardPrepareStepFieldsDocument>;

type ContextEntryOf<Kind extends BoardContextEntryDocument['kind']> = Extract<BoardContextEntryDocument, { readonly kind: Kind }>;

const DELIVERED_FILE_ENTRY_SHAPE = { kind: { oneOf: ['delivered-file'] }, fileName: 'text' } as const satisfies ShapeOf<ContextEntryOf<'delivered-file'>>;

const CONSTITUTION_ENTRY_SHAPE = { kind: { oneOf: ['constitution'] } } as const satisfies ShapeOf<ContextEntryOf<'constitution'>>;

const CONTEXT_ENTRY_RULE: FieldRule = {
  anyShapeOf: [
    DELIVERED_FILE_ENTRY_SHAPE,
    CONSTITUTION_ENTRY_SHAPE,
    { kind: { oneOf: ['kept-by-forge'] }, file: oneOfRecord(KEPT_BY_FORGE_FILES) } as const satisfies ShapeOf<ContextEntryOf<'kept-by-forge'>>,
  ],
};

const APPROVAL_ENTRY_RULE: FieldRule = { anyShapeOf: [DELIVERED_FILE_ENTRY_SHAPE, CONSTITUTION_ENTRY_SHAPE] };

const STEP_CONTEXT_ENTRY_SHAPES = [DELIVERED_FILE_ENTRY_SHAPE, CONSTITUTION_ENTRY_SHAPE] as const satisfies readonly ShapeOf<BoardStepContextEntryDocument>[];

const STEP_CONTEXT_ENTRY_RULE: FieldRule = { anyShapeOf: STEP_CONTEXT_ENTRY_SHAPES };

type GateFailureActionOf<Kind extends BoardGateFailureActionDocument['kind']> = Extract<BoardGateFailureActionDocument, { readonly kind: Kind }>;

const GATE_FAILURE_ACTION_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['returns-the-work'] }, atMostTimes: 'whole-number' } as const satisfies ShapeOf<GateFailureActionOf<'returns-the-work'>>,
    { kind: { oneOf: ['halts-for-you'] } } as const satisfies ShapeOf<GateFailureActionOf<'halts-for-you'>>,
  ],
};

type SignOffHookEntryOf<Kind extends BoardSignOffHookEntryDocument['kind']> = Extract<BoardSignOffHookEntryDocument, { readonly kind: Kind }>;

const THE_CODE_ENTRY_SHAPE = { kind: { oneOf: ['the-code'] } } as const satisfies ShapeOf<SignOffHookEntryOf<'the-code'>>;

const SIGN_OFF_HOOK_ENTRY_RULE: FieldRule = { anyShapeOf: [DELIVERED_FILE_ENTRY_SHAPE, CONSTITUTION_ENTRY_SHAPE, THE_CODE_ENTRY_SHAPE] };

type WhenItSaysNoOf<Kind extends BoardWhenItSaysNoDocument['kind']> = Extract<BoardWhenItSaysNoDocument, { readonly kind: Kind }>;

const WHEN_IT_SAYS_NO_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['never-blocks', 'halts-for-you'] } } as const satisfies ShapeOf<WhenItSaysNoOf<'never-blocks' | 'halts-for-you'>>,
    { kind: { oneOf: ['returns-the-work'] }, atMostTimes: 'whole-number' } as const satisfies ShapeOf<WhenItSaysNoOf<'returns-the-work'>>,
  ],
};

/** An agent hook's shape has no `secrets`, but the check passes a key it does not name, so the mapping in carries only the keys of its kind. */
const HOOK_FIELDS_RULE: FieldRule = {
  anyShapeOf: [
    {
      name:         'text',
      workDoneBy:   { oneOf: ['agent'] },
      model:        oneOfRecord(AGENT_MODELS),
      effort:       { oneOf: BOARD_AGENT_EFFORTS },
      context:      { eachOf: CONTEXT_ENTRY_RULE },
      codeAccess:   oneOfRecord(AGENT_HOOK_CODE_ACCESSES),
      delivers:     { listOf: DELIVERS_ENTRY_SHAPE },
      network:      NETWORK_REACH_RULE,
      boundTurns:   'whole-number',
      whenItSaysNo: WHEN_IT_SAYS_NO_RULE,
    } as const satisfies ShapeOf<BoardAgentHookFieldsDocument>,
    {
      name:         'text',
      workDoneBy:   { oneOf: ['script'] },
      command:      'text',
      reads:        { eachOf: CONTEXT_ENTRY_RULE },
      codeAccess:   oneOfRecord(SCRIPT_HOOK_CODE_ACCESSES),
      delivers:     { listOf: DELIVERS_ENTRY_SHAPE },
      network:      NETWORK_REACH_RULE,
      boundMinutes: 'whole-number',
      secrets:      'text-list',
      whenItSaysNo: WHEN_IT_SAYS_NO_RULE,
    } as const satisfies ShapeOf<BoardScriptHookFieldsDocument>,
    {
      name:        'text',
      workDoneBy:  { oneOf: ['you'] },
      mustSignOff: { eachOf: SIGN_OFF_HOOK_ENTRY_RULE },
      alsoSee:     { eachOf: SIGN_OFF_HOOK_ENTRY_RULE },
      showMe:      oneOfRecord(SHOW_ME_CHOICES),
    } as const satisfies ShapeOf<BoardSignOffHookFieldsDocument>,
  ],
};

const DRAFT_EDIT_SHAPES: readonly DocumentShape[] = [
  { kind: { oneOf: ['set-ticket-route'] }, route: oneOfRecord(TICKET_ROUTES) } as const satisfies ShapeOf<EditDocumentOf<'set-ticket-route'>>,
  { kind: { oneOf: ['set-review-phase'] }, enabled: 'boolean' } as const satisfies ShapeOf<EditDocumentOf<'set-review-phase'>>,
  { kind: { oneOf: ['set-code-approver'] }, codeApprover: oneOfRecord(CODE_APPROVERS) } as const satisfies ShapeOf<EditDocumentOf<'set-code-approver'>>,
  {
    kind:    { oneOf: ['set-step-switch'] },
    stepKey: oneOfRecord({ ...SWITCHABLE_APPROVAL_STEP_KEYS, ...GATE_STEP_KEYS }),
    enabled: 'boolean',
  } as const satisfies ShapeOf<EditDocumentOf<'set-step-switch'>>,
  {
    kind:                    { oneOf: ['save-agent-step'] },
    stepKey:                 oneOfRecord(AGENT_STEP_KEYS),
    name:                    'text',
    model:                   { nullable: oneOfRecord(AGENT_MODELS) },
    effort:                  { nullable: { oneOf: BOARD_AGENT_EFFORTS } },
    thresholdLines:          { nullable: 'whole-number' },
    context:                 { nullable: { eachOf: STEP_CONTEXT_ENTRY_RULE } },
    delivers:                { nullable: { listOf: DELIVERS_ENTRY_SHAPE } },
    turnsUntilFirstDelivery: { nullable: 'whole-number' },
    howThePlanIsMade:        { nullable: oneOfRecord(PLAN_WAYS) },
    boundTurns:              { nullable: 'whole-number' },
    readsTheCode:            { nullable: 'boolean' },
  } as const satisfies ShapeOf<EditDocumentOf<'save-agent-step'>>,
  {
    kind:                                { oneOf: ['save-gate-step'] },
    stepKey:                             oneOfRecord(GATE_STEP_KEYS),
    name:                                'text',
    placedGateIds:                       'text-list',
    reReviewAfterConflictThresholdLines: { nullable: 'whole-number' },
    whenAGateFails:                      { nullable: GATE_FAILURE_ACTION_RULE },
  } as const satisfies ShapeOf<EditDocumentOf<'save-gate-step'>>,
  {
    kind:                               { oneOf: ['save-approval-step'] },
    stepKey:                            oneOfRecord(APPROVAL_STEP_KEYS),
    name:                               'text',
    mustSignOff:                        { nullable: { eachOf: APPROVAL_ENTRY_RULE } },
    alsoSee:                            { nullable: { eachOf: APPROVAL_ENTRY_RULE } },
    showMe:                             { nullable: oneOfRecord(SHOW_ME_CHOICES) },
    askedAgainAfterMergeThresholdLines: { nullable: 'whole-number' },
  } as const satisfies ShapeOf<EditDocumentOf<'save-approval-step'>>,
  {
    kind:            { oneOf: ['define-gate'] },
    gate:            { object: GATE_FIELDS_SHAPE },
    placeInGateStep: { nullable: oneOfRecord(GATE_STEP_KEYS) },
    forgeOnly:       { nullable: 'boolean' },
  } as const satisfies ShapeOf<EditDocumentOf<'define-gate'>>,
  {
    kind:      { oneOf: ['save-gate'] },
    gateId:    'text',
    gate:      { object: GATE_FIELDS_SHAPE },
    forgeOnly: { nullable: 'boolean' },
  } as const satisfies ShapeOf<EditDocumentOf<'save-gate'>>,
  { kind: { oneOf: ['remove-gate'] }, gateId: 'text' } as const satisfies ShapeOf<EditDocumentOf<'remove-gate'>>,
  { kind: { oneOf: ['add-prepare-step'] }, prepareStep: { object: PREPARE_STEP_FIELDS_SHAPE } } as const satisfies ShapeOf<EditDocumentOf<'add-prepare-step'>>,
  {
    kind:          { oneOf: ['save-prepare-step'] },
    prepareStepId: 'text',
    prepareStep:   { object: PREPARE_STEP_FIELDS_SHAPE },
  } as const satisfies ShapeOf<EditDocumentOf<'save-prepare-step'>>,
  { kind: { oneOf: ['remove-prepare-step'] }, prepareStepId: 'text' } as const satisfies ShapeOf<EditDocumentOf<'remove-prepare-step'>>,
  { kind: { oneOf: ['order-prepare-steps'] }, prepareStepIds: 'text-list' } as const satisfies ShapeOf<EditDocumentOf<'order-prepare-steps'>>,
  { kind: { oneOf: ['set-ticket-artifact-storage'] }, adapterId: 'text' } as const satisfies ShapeOf<EditDocumentOf<'set-ticket-artifact-storage'>>,
  {
    kind: { oneOf: ['add-hook'] }, hookPoint: oneOfRecord(HOOK_POINT_NAMES), hook: HOOK_FIELDS_RULE, reservedHookId: { optional: 'text' }
  } as const satisfies ShapeOf<EditDocumentOf<'add-hook'>>,
  { kind: { oneOf: ['save-hook'] }, hookId: 'text', hook: HOOK_FIELDS_RULE } as const satisfies ShapeOf<EditDocumentOf<'save-hook'>>,
  { kind: { oneOf: ['move-hook'] }, hookId: 'text', toHookPoint: oneOfRecord(HOOK_POINT_NAMES) } as const satisfies ShapeOf<EditDocumentOf<'move-hook'>>,
  { kind: { oneOf: ['remove-hook'] }, hookId: 'text' } as const satisfies ShapeOf<EditDocumentOf<'remove-hook'>>,
];

type ArtifactOf<Kind extends BoardArtifactReferenceDocument['kind']> = Extract<BoardArtifactReferenceDocument, { kind: Kind }>;

const ARTIFACT_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['constitution'] } } as const satisfies ShapeOf<ArtifactOf<'constitution'>>,
    { kind: { oneOf: ['instructions-copy'] }, agentStep: oneOfRecord(AGENT_STEP_KEYS) } as const satisfies ShapeOf<ArtifactOf<'instructions-copy'>>,
    { kind: { oneOf: ['hook-instructions'] }, hookId: 'text' } as const satisfies ShapeOf<ArtifactOf<'hook-instructions'>>,
  ],
};

const BOARD_ARTIFACT_EDIT_SHAPES: readonly DocumentShape[] = [
  { kind: { oneOf: ['write-board-document'] }, document: ARTIFACT_RULE, markdown: 'text' } as const satisfies ShapeOf<EditDocumentOf<'write-board-document'>>,
  { kind: { oneOf: ['copy-instructions'] }, agentStep: oneOfRecord(AGENT_STEP_KEYS) } as const satisfies ShapeOf<EditDocumentOf<'copy-instructions'>>,
  { kind: { oneOf: ['return-instructions-to-default'] }, agentStep: oneOfRecord(AGENT_STEP_KEYS) } as const satisfies ShapeOf<EditDocumentOf<'return-instructions-to-default'>>,
];

const EDITS_RULE: FieldRule = { eachOf: { anyShapeOf: [...DRAFT_EDIT_SHAPES, ...BOARD_ARTIFACT_EDIT_SHAPES] } };

type RowOf<Kind extends BoardRowReferenceDocument['kind']> = Extract<BoardRowReferenceDocument, { kind: Kind }>;

const ROW_RULE: FieldRule = {
  anyShapeOf: [
    { kind: { oneOf: ['step'] }, stepKey: oneOfRecord({ ...AGENT_STEP_KEYS, ...OTHER_STEP_KEYS }) } as const satisfies ShapeOf<RowOf<'step'>>,
    { kind: { oneOf: ['hook'] }, hookId: 'text' } as const satisfies ShapeOf<RowOf<'hook'>>,
    { kind: { oneOf: ['gate'] }, gateId: 'text' } as const satisfies ShapeOf<RowOf<'gate'>>,
    { kind: { oneOf: ['prepare-step'] }, prepareStepId: 'text' } as const satisfies ShapeOf<RowOf<'prepare-step'>>,
    { kind: { oneOf: ['phase'] }, phase: oneOfRecord(PHASES_WITH_A_SWITCH) } as const satisfies ShapeOf<RowOf<'phase'>>,
  ],
};

type LeftDialogOf<Kind extends BoardLeftDialogOriginDocument['kind']> = Extract<BoardLeftDialogOriginDocument, { kind: Kind }>;

const ROW_DIALOG_SHAPES: readonly DocumentShape[] = [
  { kind: { oneOf: ['row'] }, row: ROW_RULE } as const satisfies ShapeOf<LeftDialogOf<'row'>>,
  { kind: { oneOf: ['new-gate'] }, placeInGateStep: { nullable: oneOfRecord(GATE_STEP_KEYS) } } as const satisfies ShapeOf<LeftDialogOf<'new-gate'>>,
  { kind: { oneOf: ['add-a-prepare-step'] } } as const satisfies ShapeOf<LeftDialogOf<'add-a-prepare-step'>>,
];

const LEFT_DIALOG_RULE: FieldRule = {
  anyShapeOf: [
    ...ROW_DIALOG_SHAPES,
    { kind: { oneOf: ['add-a-hook'] }, hookPoint: oneOfRecord(HOOK_POINT_NAMES), reservedHookId: 'text' } as const satisfies ShapeOf<LeftDialogOf<'add-a-hook'>>,
  ],
};

/** "Add a hook" left the first time, before the forge reserved its id. */
const LEAVING_DIALOG_RULE: FieldRule = {
  anyShapeOf: [
    ...ROW_DIALOG_SHAPES,
    { kind: { oneOf: ['add-a-hook'] }, hookPoint: oneOfRecord(HOOK_POINT_NAMES), reservedHookId: { nullable: 'text' } },
  ],
};

/** Each kind's shape, without its version and kind, which the board command's own check reads. */
const COMMAND_SHAPES = {
  'pipeline-edit':         { ...PASSED_OVER_HEAD, revision: 'whole-number', edits: EDITS_RULE },
  'pipeline-edit-check':   { ...PASSED_OVER_HEAD, revision: 'whole-number', edits: EDITS_RULE },
  'pipeline-update':       { ...PASSED_OVER_HEAD },
  'pipeline-discard':      { ...PASSED_OVER_HEAD },
  'pipeline-rollback':     { ...PASSED_OVER_HEAD, versionNumber: 'whole-number', discardsDraft: 'boolean' },
  'pipeline-dialog-leave': { ...PASSED_OVER_HEAD, dialog: LEAVING_DIALOG_RULE, unsavedEdit: { recordOf: 'json' } },
  'pipeline-dialog-drop':  { ...PASSED_OVER_HEAD, dialog: LEFT_DIALOG_RULE },
} as const satisfies { readonly [Kind in BoardPipelineRecordCommandDocument['kind']]: ShapeOf<CommandDocumentOf<Kind> & { readonly boardCommandVersion: unknown }> };

/** Every gate and prepare step id an edit names, each checked against the form the forge issues it in. */
function identifiersAreIssued(edit: BoardPipelineDraftEditDocument): boolean {
  switch (edit.kind) {
    case 'save-gate-step':
      return edit.placedGateIds.every((gateId) => GATE_ID.test(gateId));
    case 'save-gate':
    case 'remove-gate':
      return GATE_ID.test(edit.gateId);
    case 'save-prepare-step':
    case 'remove-prepare-step':
      return PREPARE_STEP_ID.test(edit.prepareStepId);
    case 'order-prepare-steps':
      return edit.prepareStepIds.every((prepareStepId) => PREPARE_STEP_ID.test(prepareStepId));
    case 'save-hook':
    case 'move-hook':
    case 'remove-hook':
      return HOOK_ID.test(edit.hookId);
    case 'add-hook':
      return edit.reservedHookId === undefined || HOOK_ID.test(edit.reservedHookId);
    case 'write-board-document':
      return edit.document.kind !== 'hook-instructions' || HOOK_ID.test(edit.document.hookId);
    default:
      return true;
  }
}

function rowIsIssued(row: BoardRowReferenceDocument): boolean {
  switch (row.kind) {
    case 'hook':         return HOOK_ID.test(row.hookId);
    case 'gate':         return GATE_ID.test(row.gateId);
    case 'prepare-step': return PREPARE_STEP_ID.test(row.prepareStepId);
    default:             return true;
  }
}

/** A left dialog names a row, a reserved hook, of the form the forge issues. */
function dialogIsIssued(dialog: BoardLeftDialogOriginDocument | { readonly kind: 'add-a-hook'; readonly reservedHookId: string | null }): boolean {
  if (dialog.kind === 'row') return rowIsIssued(dialog.row);
  if (dialog.kind === 'add-a-hook') return dialog.reservedHookId === null || HOOK_ID.test(dialog.reservedHookId);
  return true;
}

function artifactIn(artifact: BoardArtifactReferenceDocument): BoardArtifactReference {
  switch (artifact.kind) {
    case 'constitution':      return { kind: 'constitution' };
    case 'instructions-copy': return { kind: 'instructions-copy', agentStep: artifact.agentStep };
    case 'hook-instructions': return { kind: 'hook-instructions', hookId: artifact.hookId };
  }
}

function rowIn(row: BoardRowReferenceDocument): BoardRowReference {
  switch (row.kind) {
    case 'step':         return { kind: 'step', stepKey: row.stepKey };
    case 'hook':         return { kind: 'hook', hookId: row.hookId };
    case 'gate':         return { kind: 'gate', gateId: row.gateId };
    case 'prepare-step': return { kind: 'prepare-step', prepareStepId: row.prepareStepId };
    case 'phase':        return { kind: 'phase', phase: row.phase };
  }
}

function leftDialogIn(dialog: BoardLeftDialogOriginDocument): BoardLeftDialogOrigin {
  switch (dialog.kind) {
    case 'row':                return { kind: 'row', row: rowIn(dialog.row) };
    case 'add-a-hook':         return { kind: 'add-a-hook', hookPoint: dialog.hookPoint, reservedHookId: dialog.reservedHookId };
    case 'new-gate':           return { kind: 'new-gate', placeInGateStep: dialog.placeInGateStep };
    case 'add-a-prepare-step': return { kind: 'add-a-prepare-step' };
  }
}

function networkReachIn(network: BoardNetworkReachDocument): BoardNetworkReach {
  return network.kind === 'reaches' ? { kind: 'reaches', domains: network.domains } : { kind: 'does-not-reach' };
}

function gateFieldsIn(gate: BoardGateFieldsDocument): BoardGateFields {
  return {
    name:                  gate.name,
    folder:                gate.folder,
    command:               gate.command,
    fixCommand:            gate.fixCommand,
    network:               networkReachIn(gate.network),
    writesOutsideWorktree: gate.writesOutsideWorktree,
    definedBy:             gate.definedBy,
  };
}

function prepareStepFieldsIn(prepareStep: BoardPrepareStepFieldsDocument): BoardPrepareStepFields {
  return {
    name: prepareStep.name, folder: prepareStep.folder, command: prepareStep.command, network: networkReachIn(prepareStep.network)
  };
}

function deliversEntryIn(entry: BoardDeliversEntryDocument): BoardDeliversEntry {
  const { expects } = entry;
  return { fileName: entry.fileName, expects: expects.kind === 'exactly-one' ? { kind: 'exactly-one' } : { kind: expects.kind, atMost: expects.atMost } };
}

function contextEntryIn(entry: BoardContextEntryDocument): BoardContextEntry {
  switch (entry.kind) {
    case 'delivered-file':
      return { kind: 'delivered-file', fileName: entry.fileName };
    case 'constitution':
      return { kind: 'constitution' };
    case 'kept-by-forge':
      return { kind: 'kept-by-forge', file: entry.file };
  }
}

function approvalEntryIn(entry: BoardApprovalEntryDocument): BoardApprovalEntry {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function signOffHookEntryIn(entry: BoardSignOffHookEntryDocument): BoardSignOffHookEntry {
  return entry.kind === 'the-code' ? { kind: 'the-code' } : approvalEntryIn(entry);
}

function signOffHookFieldsIn(hook: BoardSignOffHookFieldsDocument): BoardSignOffHookFields {
  return {
    name:        hook.name,
    workDoneBy:  'you',
    mustSignOff: hook.mustSignOff.map(signOffHookEntryIn),
    alsoSee:     hook.alsoSee.map(signOffHookEntryIn),
    showMe:      hook.showMe,
  };
}

function whenItSaysNoIn(whenItSaysNo: BoardWhenItSaysNoDocument): BoardWhenItSaysNo {
  return whenItSaysNo.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: whenItSaysNo.atMostTimes } : { kind: whenItSaysNo.kind };
}

function hookFieldsIn(hook: BoardHookFieldsDocument): BoardHookFields {
  if (hook.workDoneBy === 'you') return signOffHookFieldsIn(hook);
  const shared = {
    name: hook.name, delivers: hook.delivers.map(deliversEntryIn), network: networkReachIn(hook.network), whenItSaysNo: whenItSaysNoIn(hook.whenItSaysNo),
  };
  if (hook.workDoneBy === 'agent') {
    return {
      ...shared,
      workDoneBy: 'agent',
      model:      hook.model,
      effort:     hook.effort,
      context:    hook.context.map(contextEntryIn),
      codeAccess: hook.codeAccess,
      boundTurns: hook.boundTurns,
    };
  }
  return {
    ...shared,
    workDoneBy:   'script',
    command:      hook.command,
    reads:        hook.reads.map(contextEntryIn),
    codeAccess:   hook.codeAccess,
    boundMinutes: hook.boundMinutes,
    secrets:      hook.secrets,
  };
}

function stepContextEntryIn(entry: BoardStepContextEntryDocument): BoardStepContextEntry {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function gateFailureActionIn(action: BoardGateFailureActionDocument): BoardGateFailureAction {
  return action.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: action.atMostTimes } : { kind: 'halts-for-you' };
}

function draftEditIn(edit: BoardPipelineDraftEditDocument): BoardPipelineDraftEdit {
  switch (edit.kind) {
    case 'set-ticket-route':
      return { kind: edit.kind, route: edit.route };
    case 'set-review-phase':
      return { kind: edit.kind, enabled: edit.enabled };
    case 'set-code-approver':
      return { kind: edit.kind, codeApprover: edit.codeApprover };
    case 'set-step-switch':
      return { kind: edit.kind, stepKey: edit.stepKey, enabled: edit.enabled };
    case 'save-agent-step':
      return {
        kind:                    edit.kind,
        stepKey:                 edit.stepKey,
        name:                    edit.name,
        model:                   edit.model,
        effort:                  edit.effort,
        thresholdLines:          edit.thresholdLines,
        context:                 edit.context === null ? null : edit.context.map(stepContextEntryIn),
        delivers:                edit.delivers === null ? null : edit.delivers.map(deliversEntryIn),
        turnsUntilFirstDelivery: edit.turnsUntilFirstDelivery,
        howThePlanIsMade:        edit.howThePlanIsMade,
        boundTurns:              edit.boundTurns,
        readsTheCode:            edit.readsTheCode,
      };
    case 'save-gate-step':
      return {
        kind:                                edit.kind,
        stepKey:                             edit.stepKey,
        name:                                edit.name,
        placedGateIds:                       edit.placedGateIds,
        reReviewAfterConflictThresholdLines: edit.reReviewAfterConflictThresholdLines,
        whenAGateFails:                      edit.whenAGateFails === null ? null : gateFailureActionIn(edit.whenAGateFails),
      };
    case 'save-approval-step':
      return {
        kind:                               edit.kind,
        stepKey:                            edit.stepKey,
        name:                               edit.name,
        mustSignOff:                        edit.mustSignOff === null ? null : edit.mustSignOff.map(approvalEntryIn),
        alsoSee:                            edit.alsoSee === null ? null : edit.alsoSee.map(approvalEntryIn),
        showMe:                             edit.showMe,
        askedAgainAfterMergeThresholdLines: edit.askedAgainAfterMergeThresholdLines,
      };
    case 'define-gate':
      return {
        kind: edit.kind, gate: gateFieldsIn(edit.gate), placeInGateStep: edit.placeInGateStep, forgeOnly: edit.forgeOnly
      };
    case 'save-gate':
      return {
        kind: edit.kind, gateId: edit.gateId, gate: gateFieldsIn(edit.gate), forgeOnly: edit.forgeOnly
      };
    case 'remove-gate':
      return { kind: edit.kind, gateId: edit.gateId };
    case 'add-prepare-step':
      return { kind: edit.kind, prepareStep: prepareStepFieldsIn(edit.prepareStep) };
    case 'save-prepare-step':
      return { kind: edit.kind, prepareStepId: edit.prepareStepId, prepareStep: prepareStepFieldsIn(edit.prepareStep) };
    case 'remove-prepare-step':
      return { kind: edit.kind, prepareStepId: edit.prepareStepId };
    case 'order-prepare-steps':
      return { kind: edit.kind, prepareStepIds: edit.prepareStepIds };
    case 'set-ticket-artifact-storage':
      return { kind: edit.kind, adapterId: edit.adapterId };
    case 'add-hook':
      return {
        kind: edit.kind, hookPoint: edit.hookPoint, hook: hookFieldsIn(edit.hook), ...edit.reservedHookId === undefined ? {} : { reservedHookId: edit.reservedHookId }
      };
    case 'save-hook':
      return { kind: edit.kind, hookId: edit.hookId, hook: hookFieldsIn(edit.hook) };
    case 'move-hook':
      return { kind: edit.kind, hookId: edit.hookId, toHookPoint: edit.toHookPoint };
    case 'remove-hook':
      return { kind: edit.kind, hookId: edit.hookId };
    case 'write-board-document':
      return { kind: edit.kind, document: artifactIn(edit.document), markdown: edit.markdown };
    case 'copy-instructions':
    case 'return-instructions-to-default':
      return { kind: edit.kind, agentStep: edit.agentStep };
  }
}

/** The body, already checked against its kind's shape, mapped key by key; `null` when an edit names an id the forge never issues. */
function commandIn(document: BoardPipelineRecordCommandDocument): BoardPipelineRecordCommand | null {
  switch (document.kind) {
    case 'pipeline-edit':
    case 'pipeline-edit-check':
      return document.edits.every(identifiersAreIssued) ? { kind: document.kind, revision: document.revision, edits: document.edits.map(draftEditIn) } : null;
    case 'pipeline-update':
    case 'pipeline-discard':
      return { kind: document.kind };
    case 'pipeline-rollback':
      return { kind: document.kind, versionNumber: document.versionNumber, discardsDraft: document.discardsDraft };
    case 'pipeline-dialog-leave': {
      const { dialog } = document;
      if (!dialogIsIssued(dialog)) return null;
      const dialogIn = dialog.kind === 'add-a-hook' && dialog.reservedHookId === null
        ? { kind: 'add-a-hook' as const, hookPoint: dialog.hookPoint, reservedHookId: null }
        : leftDialogIn(dialog as BoardLeftDialogOriginDocument);
      return { kind: document.kind, dialog: dialogIn, unsavedEdit: document.unsavedEdit };
    }
    case 'pipeline-dialog-drop':
      return dialogIsIssued(document.dialog) ? { kind: document.kind, dialog: leftDialogIn(document.dialog) } : null;
  }
}

export const PipelineRecordCommandIngestionUtil = {
  shapes: COMMAND_SHAPES, commandIn, artifactRule: ARTIFACT_RULE, artifactIn
} as const;
