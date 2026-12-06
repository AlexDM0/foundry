/**
 * Maps a forge's pipeline record, its shape already checked, into Gaia's model: the board's part, the versions, one version, the draft, a
 * command's result and a refused edit's place; and maps Gaia's edits of the draft out to the forge's. Each value list is one record typed
 * both ways, `Record<forge value, Gaia value>` and back, so a value either side adds is a compile error here.
 */
import type { AgentEffort, AgentModel } from 'forge-contracts/BoardVocabulary';
import type {
  AgentHookFieldsDocument,
  AgentStepDocument,
  ApprovalEntryDocument,
  ApprovalStepDocument,
  BoardDocumentChangeDocument,
  BoardDocumentDocument,
  BoardDocumentsCommitReasonDocument,
  BoardPipelineRecordDocument,
  BuilderStepDocument,
  CodeApprovalStepDocument,
  ContextEntryDocument,
  DeliversEntryDocument,
  DocumentAgentStepDocument,
  DocumentAgentWritesDocument,
  DraftChangeDocument,
  DraftChangeRowDocument,
  DraftEditDocument,
  ForgePipelineRecordCommand,
  GateDefinitionDocument,
  GateFailureActionDocument,
  GateFieldsDocument,
  GateStatisticsDocument,
  GateStatisticsSourceDocument,
  GatesStatisticsDocument,
  GateStepDocument,
  HowThePlanIsMadeDocument,
  HookDocument,
  HookFieldsDocument,
  HookPointListsDocument,
  HookPointNameDocument,
  HookPointOffersDocument,
  HookRulesDocument,
  LeftDialogDocument,
  LeftDialogLeaveDocument,
  LeftDialogOriginDocument,
  NetworkReachDocument,
  PipelineDocumentAgentDocument,
  PipelineDraftDocument,
  PipelineDraftReadingDocument,
  PipelineDraftRefusalPlaceDocument,
  PipelineRecordCommandResultDocument,
  PipelineRecordDefinitionDocument,
  PipelineUpdateRequestDocument,
  PipelineVersionDocument,
  PipelineVersionReadingDocument,
  PipelineVersionsDocument,
  PipelineVersionSummaryDocument,
  PlanAgentStepDocument,
  PrepareStepDefinitionDocument,
  PrepareStepFieldsDocument,
  PrepareStepsRunDocument,
  ReviewerStepDocument,
  RowReferenceDocument,
  ScriptHookFieldsDocument,
  ShowMeDocument,
  SignOffHookEntryDocument,
  SignOffHookFieldsDocument,
  StepContextEntryDocument,
  SwitchableApprovalStepDocument,
  SwitchableGateStepDocument,
  UnreadablePipelineRecordDocument,
  WhenItSaysNoDocument,
} from 'forge-contracts/PipelineRecordDocuments';

import type {
  BoardAgentHookFields,
  BoardAgentStep,
  BoardAppliedPipelineVersion,
  BoardApprovalEntry,
  BoardApprovalStep,
  BoardBuilderStep,
  BoardCodeApprovalStep,
  BoardContextEntry,
  BoardDeliversEntry,
  BoardDocumentAgentStep,
  BoardGateDefinition,
  BoardGateFailureAction,
  BoardGateFields,
  BoardGateStep,
  BoardHook,
  BoardHookFields,
  BoardHookPointLists,
  BoardHookPointOffers,
  BoardHookRules,
  BoardNetworkReach,
  BoardPipelineDraft,
  BoardPipelineDraftChange,
  BoardPipelineDraftEdit,
  BoardPipelineDraftReading,
  BoardPipelineDraftRefusalPlace,
  BoardPipelineDraftStanding,
  BoardPipelineRecord,
  BoardPipelineRecordCommandResult,
  BoardPipelinePhases,
  BoardPipelineRecordDefinition,
  BoardPipelineVersion,
  BoardPipelineVersionReading,
  BoardPipelineVersions,
  BoardPipelineVersionSummary,
  BoardPlanAgentStep,
  BoardPrepareStepDefinition,
  BoardPrepareStepFields,
  BoardReviewerStep,
  BoardRowReference,
  BoardScriptHookFields,
  BoardSignOffHookEntry,
  BoardSignOffHookFields,
  BoardStepContextEntry,
  BoardSwitchableApprovalStep,
  BoardSwitchableGateStep,
  BoardUnreadablePipelineRecord,
  BoardWhenItSaysNo,
} from '../../../shared/@types/board/BoardPipelineRecord.ts';
import type * as Gaia                             from '../../../shared/@types/board/BoardPipelineRecord.ts';
import type { BoardAgentEffort, BoardAgentModel } from '../../../shared/@types/board/BoardVocabulary.ts';

type BothWays<ForgeValue extends string, GaiaValue extends string> = Record<ForgeValue, GaiaValue> & Record<GaiaValue, ForgeValue>;

const AGENT_MODEL = {
  haiku: 'haiku', sonnet: 'sonnet', opus: 'opus', fable: 'fable'
} as const satisfies BothWays<AgentModel, BoardAgentModel>;

const AGENT_EFFORT = {
  low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max'
} as const satisfies BothWays<AgentEffort, BoardAgentEffort>;

const TICKET_ROUTE = { 'single-ticket': 'single-ticket', 'spec-then-plan': 'spec-then-plan' } as const satisfies BothWays<Gaia.BoardTicketRoute, Gaia.BoardTicketRoute>;

const CODE_APPROVER = {
  'you-approve-the-code': 'you-approve-the-code',
  'airlock-only':         'airlock-only',
} as const satisfies BothWays<Gaia.BoardCodeApprover, Gaia.BoardCodeApprover>;

const STEP_KEY = {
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
} as const satisfies BothWays<Gaia.BoardStepKey, Gaia.BoardStepKey>;

const APPLICATION_KIND = {
  'apply-pipeline':  'apply-pipeline',
  'update-pipeline': 'update-pipeline',
  'rollback':        'rollback',
} as const satisfies BothWays<Gaia.BoardPipelineApplicationKind, Gaia.BoardPipelineApplicationKind>;

const APPLIED_THROUGH = { 'command-line': 'command-line', 'api': 'api' } as const satisfies BothWays<Gaia.BoardAppliedThrough, Gaia.BoardAppliedThrough>;

const DRAFT_PURPOSE = { edit: 'edit', setup: 'setup' } as const satisfies BothWays<Gaia.BoardPipelineDraftPurpose, Gaia.BoardPipelineDraftPurpose>;

const CHANGE_AUTHOR = { 'user': 'user', 'pipeline-agent': 'pipeline-agent' } as const satisfies BothWays<Gaia.BoardDraftChangeAuthor, Gaia.BoardDraftChangeAuthor>;

const PHASE_WITH_A_SWITCH = { ticket: 'ticket', review: 'review', merge: 'merge' } as const satisfies BothWays<Gaia.BoardPhaseWithASwitch, Gaia.BoardPhaseWithASwitch>;

const DRAFT_EDIT_KIND = {
  'set-ticket-route':               'set-ticket-route',
  'set-review-phase':               'set-review-phase',
  'set-code-approver':              'set-code-approver',
  'set-step-switch':                'set-step-switch',
  'save-agent-step':                'save-agent-step',
  'save-gate-step':                 'save-gate-step',
  'save-approval-step':             'save-approval-step',
  'define-gate':                    'define-gate',
  'save-gate':                      'save-gate',
  'remove-gate':                    'remove-gate',
  'add-prepare-step':               'add-prepare-step',
  'save-prepare-step':              'save-prepare-step',
  'remove-prepare-step':            'remove-prepare-step',
  'order-prepare-steps':            'order-prepare-steps',
  'set-ticket-artifact-storage':    'set-ticket-artifact-storage',
  'add-hook':                       'add-hook',
  'save-hook':                      'save-hook',
  'move-hook':                      'move-hook',
  'remove-hook':                    'remove-hook',
  'write-board-document':           'write-board-document',
  'copy-instructions':              'copy-instructions',
  'return-instructions-to-default': 'return-instructions-to-default',
} as const satisfies BothWays<DraftEditDocument['kind'], Gaia.BoardPipelineDraftEditKind>;

const HOOK_POINT_NAME = {
  'after-the-spec-or-ticket-step': 'after-the-spec-or-ticket-step',
  'after-the-plan':                'after-the-plan',
  'after-the-ticket':              'after-the-ticket',
  'after-the-build':               'after-the-build',
  'after-the-review':              'after-the-review',
  'after-approve-the-code':        'after-approve-the-code',
  'after-the-merge':               'after-the-merge',
} as const satisfies BothWays<HookPointNameDocument, Gaia.BoardHookPointName>;

const AGENT_HOOK_CODE_ACCESS = {
  none:     'none',
  snapshot: 'snapshot',
  worktree: 'worktree',
} as const satisfies BothWays<AgentHookFieldsDocument['codeAccess'], Gaia.BoardAgentHookCodeAccess>;

const SCRIPT_HOOK_CODE_ACCESS = { none: 'none', snapshot: 'snapshot' } as const satisfies BothWays<ScriptHookFieldsDocument['codeAccess'], Gaia.BoardScriptHookCodeAccess>;

const WHEN_IT_SAYS_NO_KIND = {
  'never-blocks':     'never-blocks',
  'returns-the-work': 'returns-the-work',
  'halts-for-you':    'halts-for-you',
} as const satisfies BothWays<WhenItSaysNoDocument['kind'], BoardWhenItSaysNo['kind']>;

const SHOW_ME = {
  'what-changed-since-signed-off': 'what-changed-since-signed-off',
  'the-whole-artifact':            'the-whole-artifact',
} as const satisfies BothWays<ShowMeDocument, Gaia.BoardShowMe>;

const HOW_THE_PLAN_IS_MADE = {
  'the-planner-works-alone':    'the-planner-works-alone',
  'in-a-conversation-with-you': 'in-a-conversation-with-you',
} as const satisfies BothWays<HowThePlanIsMadeDocument, Gaia.BoardHowThePlanIsMade>;

const KEPT_BY_FORGE_FILE = {
  'meta.json':           'meta.json',
  'code-approval-notes': 'code-approval-notes',
} as const satisfies BothWays<Extract<ContextEntryDocument, { kind: 'kept-by-forge' }>['file'], Gaia.BoardKeptByForgeFile>;

const GATE_STATISTICS_SOURCE = {
  runs:      'runs',
  benchmark: 'benchmark',
  none:      'none',
} as const satisfies BothWays<GateStatisticsSourceDocument, Gaia.BoardGateStatisticsSource>;

const ONCE_PER_WORKTREE_AND_MERGE = 'once-per-worktree-and-after-each-merge-of-the-main-line';

const PREPARE_STEPS_RUN = { [ONCE_PER_WORKTREE_AND_MERGE]: ONCE_PER_WORKTREE_AND_MERGE } as const satisfies BothWays<PrepareStepsRunDocument, Gaia.BoardPrepareStepsRun>;

const RECORD_COMMAND_KIND = {
  'pipeline-edit':         'pipeline-edit',
  'pipeline-edit-check':   'pipeline-edit-check',
  'pipeline-update':       'pipeline-update',
  'pipeline-discard':      'pipeline-discard',
  'pipeline-rollback':     'pipeline-rollback',
  'pipeline-dialog-leave': 'pipeline-dialog-leave',
  'pipeline-dialog-drop':  'pipeline-dialog-drop',
} as const satisfies BothWays<ForgePipelineRecordCommand['kind'], Gaia.BoardPipelineRecordCommandKind>;

const ARTIFACT_CHANGE_KIND = {
  'write':             'write',
  'copy-from-default': 'copy-from-default',
  'remove':            'remove',
} as const satisfies BothWays<BoardDocumentChangeDocument['change'], Gaia.BoardArtifactChangeKind>;

const ARTIFACTS_COMMIT_REASON = {
  'not-on-target-branch':                 'not-on-target-branch',
  'dirty-checkout':                       'dirty-checkout',
  'target-file-held':                     'target-file-held',
  'git-failed':                           'git-failed',
  'constitution-commit-unsigned':         'constitution-commit-unsigned',
  'constitution-commit-unexpected-paths': 'constitution-commit-unexpected-paths',
  'constitution-moved':                   'constitution-moved',
  'board-document-on-main':               'board-document-on-main',
} as const satisfies BothWays<BoardDocumentsCommitReasonDocument, Gaia.BoardArtifactsCommitReason>;

type UpdateRequestState = Gaia.BoardPipelineUpdateRequest['state'];

const DOCUMENT_AGENT_WRITES = { 'ask-first': 'ask-first', 'auto-apply': 'auto-apply' } as const satisfies BothWays<DocumentAgentWritesDocument, Gaia.BoardArtifactAgent['writes']>;

const UPDATE_REQUEST_STATE = { waiting: 'waiting', held: 'held', refused: 'refused' } as const satisfies BothWays<PipelineUpdateRequestDocument['state'], UpdateRequestState>;

/** Every value list of the record, by the name a shape's `oneOf` reads it under. */
const RECORD_VOCABULARIES = {
  agentModel:            AGENT_MODEL,
  agentEffort:           AGENT_EFFORT,
  ticketRoute:           TICKET_ROUTE,
  codeApprover:          CODE_APPROVER,
  stepKey:               STEP_KEY,
  applicationKind:       APPLICATION_KIND,
  appliedThrough:        APPLIED_THROUGH,
  draftPurpose:          DRAFT_PURPOSE,
  changeAuthor:          CHANGE_AUTHOR,
  phaseWithASwitch:      PHASE_WITH_A_SWITCH,
  draftEditKind:         DRAFT_EDIT_KIND,
  recordCommandKind:     RECORD_COMMAND_KIND,
  agentHookCodeAccess:   AGENT_HOOK_CODE_ACCESS,
  scriptHookCodeAccess:  SCRIPT_HOOK_CODE_ACCESS,
  showMe:                SHOW_ME,
  keptByForgeFile:       KEPT_BY_FORGE_FILE,
  howThePlanIsMade:      HOW_THE_PLAN_IS_MADE,
  gateStatisticsSource:  GATE_STATISTICS_SOURCE,
  prepareStepsRun:       PREPARE_STEPS_RUN,
  artifactChangeKind:    ARTIFACT_CHANGE_KIND,
  artifactsCommitReason: ARTIFACTS_COMMIT_REASON,
  updateRequestState:    UPDATE_REQUEST_STATE,
  documentAgentWrites:   DOCUMENT_AGENT_WRITES,
  hookPointName:         HOOK_POINT_NAME,
} as const;

export type PipelineRecordVocabularyName = keyof typeof RECORD_VOCABULARIES;

/** The forge values of a value list, for a shape's `oneOf`. */
function forgeValuesOf(name: PipelineRecordVocabularyName): readonly string[] {
  return Object.keys(RECORD_VOCABULARIES[name]);
}

/** The same shape both ways: a Delivers entry carries no value list of its own. */
function deliversEntryOf(entry: DeliversEntryDocument): BoardDeliversEntry {
  const { expects } = entry;
  return { fileName: entry.fileName, expects: expects.kind === 'exactly-one' ? { kind: 'exactly-one' } : { kind: expects.kind, atMost: expects.atMost } };
}

function deliversEntryOut(entry: BoardDeliversEntry): DeliversEntryDocument {
  const { expects } = entry;
  return { fileName: entry.fileName, expects: expects.kind === 'exactly-one' ? { kind: 'exactly-one' } : { kind: expects.kind, atMost: expects.atMost } };
}

function stepContextEntryOf(entry: StepContextEntryDocument): BoardStepContextEntry {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function stepContextEntryOut(entry: BoardStepContextEntry): StepContextEntryDocument {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function agentStepOf(step: AgentStepDocument): BoardAgentStep {
  return {
    name:     step.name,
    model:    AGENT_MODEL[step.model],
    effort:   AGENT_EFFORT[step.effort],
    context:  step.context.map(stepContextEntryOf),
    delivers: step.delivers.map(deliversEntryOf),
  };
}

function documentAgentStepOf(step: DocumentAgentStepDocument): BoardDocumentAgentStep {
  return { ...agentStepOf(step), turnsUntilFirstDelivery: step.turnsUntilFirstDelivery };
}

function planAgentStepOf(step: PlanAgentStepDocument): BoardPlanAgentStep {
  return { ...documentAgentStepOf(step), howThePlanIsMade: HOW_THE_PLAN_IS_MADE[step.howThePlanIsMade] };
}

function builderStepOf(step: BuilderStepDocument): BoardBuilderStep {
  return { ...agentStepOf(step), boundTurns: step.boundTurns };
}

function reviewerStepOf(step: ReviewerStepDocument): BoardReviewerStep {
  return { ...agentStepOf(step), boundTurns: step.boundTurns, readsTheCode: step.readsTheCode };
}

function approvalEntryOf(entry: ApprovalEntryDocument): BoardApprovalEntry {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function signOffHookEntryOf(entry: SignOffHookEntryDocument): BoardSignOffHookEntry {
  return entry.kind === 'the-code' ? { kind: 'the-code' } : approvalEntryOf(entry);
}

function approvalStepOf(step: ApprovalStepDocument): BoardApprovalStep {
  return {
    name: step.name, mustSignOff: step.mustSignOff.map(approvalEntryOf), alsoSee: step.alsoSee.map(approvalEntryOf), showMe: SHOW_ME[step.showMe]
  };
}

function switchableApprovalStepOf(step: SwitchableApprovalStepDocument): BoardSwitchableApprovalStep {
  return { ...approvalStepOf(step), enabled: step.enabled };
}

function codeApprovalStepOf(step: CodeApprovalStepDocument): BoardCodeApprovalStep {
  return { ...approvalStepOf(step), askedAgainAfterMergeThresholdLines: step.askedAgainAfterMergeThresholdLines };
}

function gateFailureActionOf(action: GateFailureActionDocument): BoardGateFailureAction {
  return action.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: action.atMostTimes } : { kind: 'halts-for-you' };
}

function gateFailureActionOut(action: BoardGateFailureAction): GateFailureActionDocument {
  return action.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: action.atMostTimes } : { kind: 'halts-for-you' };
}

function gateStepOf(step: GateStepDocument): BoardGateStep {
  return { name: step.name, placedGateIds: step.placedGateIds, whenAGateFails: gateFailureActionOf(step.whenAGateFails) };
}

function switchableGateStepOf(step: SwitchableGateStepDocument): BoardSwitchableGateStep {
  return { ...gateStepOf(step), enabled: step.enabled };
}

function networkReachOf(network: NetworkReachDocument): BoardNetworkReach {
  return network.kind === 'reaches' ? { kind: 'reaches', domains: network.domains } : { kind: 'does-not-reach' };
}

function gateDefinitionOf(gate: GateDefinitionDocument): BoardGateDefinition {
  return {
    gateId:                gate.gateId,
    name:                  gate.name,
    folder:                gate.folder,
    command:               gate.command,
    fixCommand:            gate.fixCommand,
    network:               networkReachOf(gate.network),
    writesOutsideWorktree: gate.writesOutsideWorktree,
    definedBy:             gate.definedBy,
    forgeOnly:             gate.forgeOnly,
  };
}

function prepareStepDefinitionOf(prepareStep: PrepareStepDefinitionDocument): BoardPrepareStepDefinition {
  return {
    prepareStepId: prepareStep.prepareStepId,
    name:          prepareStep.name,
    folder:        prepareStep.folder,
    command:       prepareStep.command,
    network:       networkReachOf(prepareStep.network),
  };
}

function contextEntryOf(entry: ContextEntryDocument): BoardContextEntry {
  switch (entry.kind) {
    case 'delivered-file':
      return { kind: 'delivered-file', fileName: entry.fileName };
    case 'constitution':
      return { kind: 'constitution' };
    case 'kept-by-forge':
      return { kind: 'kept-by-forge', file: KEPT_BY_FORGE_FILE[entry.file] };
  }
}

function whenItSaysNoOf(whenItSaysNo: WhenItSaysNoDocument): BoardWhenItSaysNo {
  return whenItSaysNo.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: whenItSaysNo.atMostTimes } : { kind: WHEN_IT_SAYS_NO_KIND[whenItSaysNo.kind] };
}

function agentHookFieldsOf(hook: AgentHookFieldsDocument): BoardAgentHookFields {
  return {
    name:         hook.name,
    workDoneBy:   'agent',
    model:        AGENT_MODEL[hook.model],
    effort:       AGENT_EFFORT[hook.effort],
    context:      hook.context.map(contextEntryOf),
    codeAccess:   AGENT_HOOK_CODE_ACCESS[hook.codeAccess],
    delivers:     hook.delivers.map(deliversEntryOf),
    network:      networkReachOf(hook.network),
    boundTurns:   hook.boundTurns,
    whenItSaysNo: whenItSaysNoOf(hook.whenItSaysNo),
  };
}

function scriptHookFieldsOf(hook: ScriptHookFieldsDocument): BoardScriptHookFields {
  return {
    name:         hook.name,
    workDoneBy:   'script',
    command:      hook.command,
    reads:        hook.reads.map(contextEntryOf),
    codeAccess:   SCRIPT_HOOK_CODE_ACCESS[hook.codeAccess],
    delivers:     hook.delivers.map(deliversEntryOf),
    network:      networkReachOf(hook.network),
    boundMinutes: hook.boundMinutes,
    secrets:      hook.secrets,
    whenItSaysNo: whenItSaysNoOf(hook.whenItSaysNo),
  };
}

function signOffHookFieldsOf(hook: SignOffHookFieldsDocument): BoardSignOffHookFields {
  return {
    name:        hook.name,
    workDoneBy:  'you',
    mustSignOff: hook.mustSignOff.map(signOffHookEntryOf),
    alsoSee:     hook.alsoSee.map(signOffHookEntryOf),
    showMe:      SHOW_ME[hook.showMe],
  };
}

function hookOf(hook: HookDocument): BoardHook {
  switch (hook.workDoneBy) {
    case 'agent':
      return { hookId: hook.hookId, ...agentHookFieldsOf(hook) };
    case 'script':
      return { hookId: hook.hookId, ...scriptHookFieldsOf(hook) };
    case 'you':
      return { hookId: hook.hookId, ...signOffHookFieldsOf(hook) };
  }
}

function hookPointsOf(hookPoints: HookPointListsDocument): BoardHookPointLists {
  return {
    'after-the-spec-or-ticket-step': hookPoints['after-the-spec-or-ticket-step'].map(hookOf),
    'after-the-plan':                hookPoints['after-the-plan'].map(hookOf),
    'after-the-ticket':              hookPoints['after-the-ticket'].map(hookOf),
    'after-the-build':               hookPoints['after-the-build'].map(hookOf),
    'after-the-review':              hookPoints['after-the-review'].map(hookOf),
    'after-approve-the-code':        hookPoints['after-approve-the-code'].map(hookOf),
    'after-the-merge':               hookPoints['after-the-merge'].map(hookOf),
  };
}

function hookPointOffersOf(offers: HookPointOffersDocument): BoardHookPointOffers {
  return {
    readsTheCode:     offers.readsTheCode,
    changesTheCode:   offers.changesTheCode,
    returnsTheWork:   offers.returnsTheWork,
    haltsForYou:      offers.haltsForYou,
    doneByYou:        offers.doneByYou,
    signsOffTheCode:  offers.signsOffTheCode,
    keptByForgeFiles: offers.keptByForgeFiles.map((file) => KEPT_BY_FORGE_FILE[file]),
  };
}

function hookRulesOf(rules: HookRulesDocument): BoardHookRules {
  const { offersAtHookPoint } = rules;
  const { name: _agentHookName, ...newAgentHook } = agentHookFieldsOf({ ...rules.newAgentHook, name: '' });
  const { name: _scriptHookName, ...newScriptHook } = scriptHookFieldsOf({ ...rules.newScriptHook, name: '' });
  const { name: _signOffHookName, ...newSignOffHook } = signOffHookFieldsOf({ ...rules.newSignOffHook, name: '' });
  return {
    newAgentHook,
    newScriptHook,
    newSignOffHook,
    returnCount:       rules.returnCount,
    offersAtHookPoint: {
      'after-the-spec-or-ticket-step': hookPointOffersOf(offersAtHookPoint['after-the-spec-or-ticket-step']),
      'after-the-plan':                hookPointOffersOf(offersAtHookPoint['after-the-plan']),
      'after-the-ticket':              hookPointOffersOf(offersAtHookPoint['after-the-ticket']),
      'after-the-build':               hookPointOffersOf(offersAtHookPoint['after-the-build']),
      'after-the-review':              hookPointOffersOf(offersAtHookPoint['after-the-review']),
      'after-approve-the-code':        hookPointOffersOf(offersAtHookPoint['after-approve-the-code']),
      'after-the-merge':               hookPointOffersOf(offersAtHookPoint['after-the-merge']),
    },
  };
}

/** The four phases of a definition, and of the pipeline one ticket runs on. */
function phasesOf(phases: Pick<PipelineRecordDefinitionDocument, 'ticketPhase' | 'buildPhase' | 'reviewPhase' | 'mergePhase'>): BoardPipelinePhases {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = phases;
  return {
    ticketPhase: {
      route:          TICKET_ROUTE[ticketPhase.route],
      spec:           documentAgentStepOf(ticketPhase.spec),
      specApproval:   switchableApprovalStepOf(ticketPhase.specApproval),
      plan:           planAgentStepOf(ticketPhase.plan),
      planApproval:   switchableApprovalStepOf(ticketPhase.planApproval),
      ticket:         documentAgentStepOf(ticketPhase.ticket),
      ticketApproval: switchableApprovalStepOf(ticketPhase.ticketApproval),
    },
    buildPhase:  { builder: builderStepOf(buildPhase.builder), buildGates: switchableGateStepOf(buildPhase.buildGates) },
    reviewPhase: {
      enabled:     reviewPhase.enabled,
      reviewGates: switchableGateStepOf(reviewPhase.reviewGates),
      reviewer:    reviewerStepOf(reviewPhase.reviewer),
      reReview:    { ...reviewerStepOf(reviewPhase.reReview), thresholdLines: reviewPhase.reReview.thresholdLines },
    },
    mergePhase: {
      codeApprover: CODE_APPROVER[mergePhase.codeApprover],
      codeApproval: codeApprovalStepOf(mergePhase.codeApproval),
      airlockMerge: {
        ...gateStepOf(mergePhase.airlockMerge),
        runMergeGates:                       mergePhase.airlockMerge.runMergeGates,
        reReviewAfterConflictThresholdLines: mergePhase.airlockMerge.reReviewAfterConflictThresholdLines,
      },
    },
  };
}

function definitionOf(definition: PipelineRecordDefinitionDocument): BoardPipelineRecordDefinition {
  return {
    ...phasesOf(definition),
    hookPoints:            hookPointsOf(definition.hookPoints),
    gates:                 definition.gates.map(gateDefinitionOf),
    prepareSteps:          definition.prepareSteps.map(prepareStepDefinitionOf),
    ticketArtifactStorage: { adapterId: definition.ticketArtifactStorage.adapterId },
  };
}

function versionSummaryOf(summary: PipelineVersionSummaryDocument): BoardPipelineVersionSummary {
  return {
    versionNumber:        summary.versionNumber,
    appliedAt:            summary.appliedAt,
    application:          APPLICATION_KIND[summary.application],
    appliedThrough:       APPLIED_THROUGH[summary.appliedThrough],
    rolledBackTo:         summary.rolledBackTo,
    boardDocumentsCommit: summary.boardDocumentsCommit,
  };
}

function versionOf(version: PipelineVersionDocument): BoardPipelineVersion {
  return { ...versionSummaryOf(version), definition: definitionOf(version.definition) };
}

function unreadableOf(unreadable: UnreadablePipelineRecordDocument): BoardUnreadablePipelineRecord {
  return unreadable.readingVerdict === 'older' ? { readingVerdict: 'older' } : { readingVerdict: 'malformed', reason: unreadable.reason };
}

function versionsOf(document: PipelineVersionsDocument): BoardPipelineVersions {
  switch (document.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return { readingVerdict: 'readable', versions: document.versions.map(versionSummaryOf), appliedVersionNumber: document.appliedVersionNumber };
    default:
      return unreadableOf(document);
  }
}

function versionReadingOf(document: PipelineVersionReadingDocument): BoardPipelineVersionReading {
  return document.readingVerdict === 'readable' ? { readingVerdict: 'readable', version: versionOf(document.version) } : unreadableOf(document);
}

function rowReferenceOf(row: RowReferenceDocument): BoardRowReference {
  switch (row.kind) {
    case 'step':
      return { kind: 'step', stepKey: STEP_KEY[row.stepKey] };
    case 'hook':
      return { kind: 'hook', hookId: row.hookId };
    case 'gate':
      return { kind: 'gate', gateId: row.gateId };
    case 'prepare-step':
      return { kind: 'prepare-step', prepareStepId: row.prepareStepId };
    case 'phase':
      return { kind: 'phase', phase: PHASE_WITH_A_SWITCH[row.phase] };
  }
}

function draftChangeRowOf(row: DraftChangeRowDocument): Gaia.BoardDraftChangeRow {
  return row.kind === 'board-document' ? { kind: 'artifact', artifact: artifactOf(row.document) } : rowReferenceOf(row);
}

function draftChangeOf(change: DraftChangeDocument): BoardPipelineDraftChange {
  return {
    changeNumber: change.changeNumber,
    by:           CHANGE_AUTHOR[change.by],
    through:      APPLIED_THROUGH[change.through],
    editKinds:    change.editKinds.map((editKind) => DRAFT_EDIT_KIND[editKind]),
    rows:         change.rows.map(draftChangeRowOf),
    at:           change.at,
  };
}

function artifactAgentOf(documentAgent: PipelineDocumentAgentDocument): Gaia.BoardArtifactAgent {
  const { proposedEdit } = documentAgent;
  return {
    jobId:        documentAgent.jobId,
    artifact:     artifactOf(documentAgent.document),
    writes:       DOCUMENT_AGENT_WRITES[documentAgent.writes],
    proposedEdit: proposedEdit === null ? null : { markdown: proposedEdit.markdown, at: proposedEdit.at },
  };
}

function artifactOf(document: BoardDocumentDocument): Gaia.BoardArtifactReference {
  switch (document.kind) {
    case 'constitution':      return { kind: 'constitution' };
    case 'instructions-copy': return { kind: 'instructions-copy', agentStep: STEP_KEY[document.agentStep] };
    case 'hook-instructions': return { kind: 'hook-instructions', hookId: document.hookId };
  }
}

function artifactOut(artifact: Gaia.BoardArtifactReference): BoardDocumentDocument {
  switch (artifact.kind) {
    case 'constitution':      return { kind: 'constitution' };
    case 'instructions-copy': return { kind: 'instructions-copy', agentStep: STEP_KEY[artifact.agentStep] };
    case 'hook-instructions': return { kind: 'hook-instructions', hookId: artifact.hookId };
  }
}

function leftDialogOriginOf(origin: LeftDialogOriginDocument): Gaia.BoardLeftDialogOrigin {
  switch (origin.kind) {
    case 'row':                return { kind: 'row', row: rowReferenceOf(origin.row) };
    case 'add-a-hook':         return { kind: 'add-a-hook', hookPoint: HOOK_POINT_NAME[origin.hookPoint], reservedHookId: origin.reservedHookId };
    case 'new-gate':           return { kind: 'new-gate', placeInGateStep: origin.placeInGateStep === null ? null : STEP_KEY[origin.placeInGateStep] };
    case 'add-a-prepare-step': return { kind: 'add-a-prepare-step' };
  }
}

function leftDialogOf(leftDialog: LeftDialogDocument): Gaia.BoardLeftDialog {
  return { dialog: leftDialogOriginOf(leftDialog.dialog), unsavedEdit: { ...leftDialog.unsavedEdit } };
}

function updateRequestOf(request: PipelineUpdateRequestDocument): Gaia.BoardPipelineUpdateRequest {
  return {
    through:       APPLIED_THROUGH[request.through],
    state:         UPDATE_REQUEST_STATE[request.state],
    reason:        request.reason === null ? null : ARTIFACTS_COMMIT_REASON[request.reason],
    blockingFiles: request.blockingFiles,
    gitFailure:    request.gitFailure,
  };
}

function draftOf(draft: PipelineDraftDocument): BoardPipelineDraft {
  return {
    purpose:           DRAFT_PURPOSE[draft.purpose],
    baseVersionNumber: draft.baseVersionNumber,
    revision:          draft.revision,
    changeCount:       draft.changeCount,
    differs:           draft.differs,
    definition:        definitionOf(draft.definition),
    changes:           draft.changes.map(draftChangeOf),
    artifactChanges:   draft.boardDocumentChanges.map((change) => ({ artifact: artifactOf(change.document), change: ARTIFACT_CHANGE_KIND[change.change] })),
    leftDialogs:       draft.leftDialogs.map(leftDialogOf),
    updateRequest:     draft.updateRequest === null ? null : updateRequestOf(draft.updateRequest),
    artifactAgent:     draft.documentAgent === null ? null : artifactAgentOf(draft.documentAgent),
  };
}

function draftReadingOf(document: PipelineDraftReadingDocument): BoardPipelineDraftReading {
  switch (document.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return { readingVerdict: 'readable', draft: draftOf(document.draft) };
    default:
      return unreadableOf(document);
  }
}

function appliedVersionOf(appliedVersion: BoardPipelineRecordDocument['appliedVersion']): BoardAppliedPipelineVersion {
  switch (appliedVersion.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return { readingVerdict: 'readable', version: versionOf(appliedVersion.version) };
    default:
      return unreadableOf(appliedVersion);
  }
}

function draftStandingOf(draft: BoardPipelineRecordDocument['draft']): BoardPipelineDraftStanding {
  switch (draft.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return {
        readingVerdict: 'readable',
        draft:          {
          purpose:           DRAFT_PURPOSE[draft.draft.purpose],
          baseVersionNumber: draft.draft.baseVersionNumber,
          revision:          draft.draft.revision,
          changeCount:       draft.draft.changeCount,
          differs:           draft.draft.differs,
        },
      };
    default:
      return unreadableOf(draft);
  }
}

function gateStatisticsOf(statistics: GateStatisticsDocument): Gaia.BoardGateStatistics {
  return {
    gateId:              statistics.gateId,
    source:              GATE_STATISTICS_SOURCE[statistics.source],
    typicalMilliseconds: statistics.typicalMilliseconds,
    redCount:            statistics.redCount,
    runsCounted:         statistics.runsCounted,
  };
}

function gatesStatisticsOf(statistics: GatesStatisticsDocument): Gaia.BoardGatesStatistics {
  return { runsCountedAtMost: statistics.runsCountedAtMost, gates: statistics.gates.map(gateStatisticsOf) };
}

function boardRecordOf(document: BoardPipelineRecordDocument): BoardPipelineRecord {
  return {
    appliedVersion:        appliedVersionOf(document.appliedVersion),
    draft:                 draftStandingOf(document.draft),
    hookRules:             hookRulesOf(document.hookRules),
    gateStatistics:        gatesStatisticsOf(document.gateStatistics),
    prepareStepStatistics: document.prepareStepStatistics.map((statistics) => ({
      prepareStepId:       statistics.prepareStepId,
      source:              statistics.source,
      typicalMilliseconds: statistics.typicalMilliseconds,
      failedCount:         statistics.failedCount,
      runsCounted:         statistics.runsCounted,
    })),
    prepareStepsRun: PREPARE_STEPS_RUN[document.prepareStepsRun],
  };
}

function refusalPlaceOf(place: PipelineDraftRefusalPlaceDocument): BoardPipelineDraftRefusalPlace {
  return { row: place.row === null ? null : rowReferenceOf(place.row), field: place.field };
}

/** An update whose board artifacts wait for their commit answers its draft in place of a version. */
function commandResultOf(result: PipelineRecordCommandResultDocument): BoardPipelineRecordCommandResult {
  if ('version' in result) return { kind: RECORD_COMMAND_KIND[result.kind], version: versionOf(result.version) };
  if (result.kind === 'pipeline-update') return { kind: 'pipeline-update', draft: draftOf(result.draft) };
  return { kind: RECORD_COMMAND_KIND[result.kind], draft: result.draft === null ? null : draftOf(result.draft) };
}

function leftDialogLeaveOut(command: Extract<Gaia.BoardPipelineRecordCommand, { kind: 'pipeline-dialog-leave' }>): LeftDialogLeaveDocument {
  const { dialog } = command;
  const dialogOut = dialog.kind === 'add-a-hook' && dialog.reservedHookId === null
    ? { kind: 'add-a-hook' as const, hookPoint: HOOK_POINT_NAME[dialog.hookPoint] }
    : leftDialogOriginOut(dialog as Gaia.BoardLeftDialogOrigin);
  return { kind: 'leave', dialog: dialogOut, unsavedEdit: command.unsavedEdit };
}

/** A contract key that is absent rather than `null`: present only when Gaia's value is. */
function presentKeyOf<Key extends string, Value>(key: Key, value: Value | null): Partial<Record<Key, Value>> {
  return value === null ? {} : { [key]: value } as Record<Key, Value>;
}

function networkReachOut(network: BoardNetworkReach): NetworkReachDocument {
  return network.kind === 'reaches' ? { kind: 'reaches', domains: network.domains } : { kind: 'does-not-reach' };
}

function gateFieldsOut(gate: BoardGateFields): GateFieldsDocument {
  return {
    name:                  gate.name,
    folder:                gate.folder,
    command:               gate.command,
    fixCommand:            gate.fixCommand,
    network:               networkReachOut(gate.network),
    writesOutsideWorktree: gate.writesOutsideWorktree,
    definedBy:             gate.definedBy,
  };
}

function prepareStepFieldsOut(prepareStep: BoardPrepareStepFields): PrepareStepFieldsDocument {
  return {
    name: prepareStep.name, folder: prepareStep.folder, command: prepareStep.command, network: networkReachOut(prepareStep.network)
  };
}

function contextEntryOut(entry: BoardContextEntry): ContextEntryDocument {
  switch (entry.kind) {
    case 'delivered-file':
      return { kind: 'delivered-file', fileName: entry.fileName };
    case 'constitution':
      return { kind: 'constitution' };
    case 'kept-by-forge':
      return { kind: 'kept-by-forge', file: KEPT_BY_FORGE_FILE[entry.file] };
  }
}

function approvalEntryOut(entry: BoardApprovalEntry): ApprovalEntryDocument {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function signOffHookEntryOut(entry: BoardSignOffHookEntry): SignOffHookEntryDocument {
  return entry.kind === 'the-code' ? { kind: 'the-code' } : approvalEntryOut(entry);
}

function signOffHookFieldsOut(hook: BoardSignOffHookFields): SignOffHookFieldsDocument {
  return {
    name:        hook.name,
    workDoneBy:  'you',
    mustSignOff: hook.mustSignOff.map(signOffHookEntryOut),
    alsoSee:     hook.alsoSee.map(signOffHookEntryOut),
    showMe:      SHOW_ME[hook.showMe],
  };
}

function whenItSaysNoOut(whenItSaysNo: BoardWhenItSaysNo): WhenItSaysNoDocument {
  return whenItSaysNo.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: whenItSaysNo.atMostTimes } : { kind: WHEN_IT_SAYS_NO_KIND[whenItSaysNo.kind] };
}

function hookFieldsOut(hook: BoardHookFields): HookFieldsDocument {
  if (hook.workDoneBy === 'you') return signOffHookFieldsOut(hook);
  const shared = {
    name: hook.name, delivers: hook.delivers.map(deliversEntryOut), network: networkReachOut(hook.network), whenItSaysNo: whenItSaysNoOut(hook.whenItSaysNo),
  };
  if (hook.workDoneBy === 'agent') {
    return {
      ...shared,
      workDoneBy: 'agent',
      model:      AGENT_MODEL[hook.model],
      effort:     AGENT_EFFORT[hook.effort],
      context:    hook.context.map(contextEntryOut),
      codeAccess: AGENT_HOOK_CODE_ACCESS[hook.codeAccess],
      boundTurns: hook.boundTurns,
    };
  }
  return {
    ...shared,
    workDoneBy:   'script',
    command:      hook.command,
    reads:        hook.reads.map(contextEntryOut),
    codeAccess:   SCRIPT_HOOK_CODE_ACCESS[hook.codeAccess],
    boundMinutes: hook.boundMinutes,
    secrets:      hook.secrets,
  };
}

function rowReferenceOut(row: BoardRowReference): RowReferenceDocument {
  switch (row.kind) {
    case 'step':         return { kind: 'step', stepKey: STEP_KEY[row.stepKey] };
    case 'hook':         return { kind: 'hook', hookId: row.hookId };
    case 'gate':         return { kind: 'gate', gateId: row.gateId };
    case 'prepare-step': return { kind: 'prepare-step', prepareStepId: row.prepareStepId };
    case 'phase':        return { kind: 'phase', phase: PHASE_WITH_A_SWITCH[row.phase] };
  }
}

function leftDialogOriginOut(origin: Gaia.BoardLeftDialogOrigin): LeftDialogOriginDocument {
  switch (origin.kind) {
    case 'row':                return { kind: 'row', row: rowReferenceOut(origin.row) };
    case 'add-a-hook':         return { kind: 'add-a-hook', hookPoint: HOOK_POINT_NAME[origin.hookPoint], reservedHookId: origin.reservedHookId };
    case 'new-gate':           return { kind: 'new-gate', placeInGateStep: origin.placeInGateStep === null ? null : STEP_KEY[origin.placeInGateStep] };
    case 'add-a-prepare-step': return { kind: 'add-a-prepare-step' };
  }
}

function draftEditOut(edit: BoardPipelineDraftEdit): DraftEditDocument {
  switch (edit.kind) {
    case 'set-ticket-route':
      return { kind: edit.kind, route: TICKET_ROUTE[edit.route] };
    case 'set-review-phase':
      return { kind: edit.kind, enabled: edit.enabled };
    case 'set-code-approver':
      return { kind: edit.kind, codeApprover: CODE_APPROVER[edit.codeApprover] };
    case 'set-step-switch':
      return { kind: edit.kind, stepKey: STEP_KEY[edit.stepKey], enabled: edit.enabled };
    case 'save-agent-step':
      return {
        kind:    edit.kind,
        stepKey: STEP_KEY[edit.stepKey],
        name:    edit.name,
        ...presentKeyOf('model', edit.model === null ? null : AGENT_MODEL[edit.model]),
        ...presentKeyOf('effort', edit.effort === null ? null : AGENT_EFFORT[edit.effort]),
        ...presentKeyOf('thresholdLines', edit.thresholdLines),
        ...presentKeyOf('context', edit.context === null ? null : edit.context.map(stepContextEntryOut)),
        ...presentKeyOf('delivers', edit.delivers === null ? null : edit.delivers.map(deliversEntryOut)),
        ...presentKeyOf('turnsUntilFirstDelivery', edit.turnsUntilFirstDelivery),
        ...presentKeyOf('howThePlanIsMade', edit.howThePlanIsMade === null ? null : HOW_THE_PLAN_IS_MADE[edit.howThePlanIsMade]),
        ...presentKeyOf('boundTurns', edit.boundTurns),
        ...presentKeyOf('readsTheCode', edit.readsTheCode),
      };
    case 'save-gate-step':
      return {
        kind:          edit.kind,
        stepKey:       STEP_KEY[edit.stepKey],
        name:          edit.name,
        placedGateIds: edit.placedGateIds,
        ...presentKeyOf('reReviewAfterConflictThresholdLines', edit.reReviewAfterConflictThresholdLines),
        ...presentKeyOf('whenAGateFails', edit.whenAGateFails === null ? null : gateFailureActionOut(edit.whenAGateFails)),
      };
    case 'save-approval-step':
      return {
        kind:    edit.kind,
        stepKey: STEP_KEY[edit.stepKey],
        name:    edit.name,
        ...presentKeyOf('mustSignOff', edit.mustSignOff === null ? null : edit.mustSignOff.map(approvalEntryOut)),
        ...presentKeyOf('alsoSee', edit.alsoSee === null ? null : edit.alsoSee.map(approvalEntryOut)),
        ...presentKeyOf('showMe', edit.showMe === null ? null : SHOW_ME[edit.showMe]),
        ...presentKeyOf('askedAgainAfterMergeThresholdLines', edit.askedAgainAfterMergeThresholdLines),
      };
    case 'define-gate':
      return {
        kind:            edit.kind,
        gate:            gateFieldsOut(edit.gate),
        placeInGateStep: edit.placeInGateStep === null ? null : STEP_KEY[edit.placeInGateStep],
        ...presentKeyOf('forgeOnly', edit.forgeOnly),
      };
    case 'save-gate':
      return {
        kind: edit.kind, gateId: edit.gateId, gate: gateFieldsOut(edit.gate), ...presentKeyOf('forgeOnly', edit.forgeOnly)
      };
    case 'remove-gate':
      return { kind: edit.kind, gateId: edit.gateId };
    case 'add-prepare-step':
      return { kind: edit.kind, prepareStep: prepareStepFieldsOut(edit.prepareStep) };
    case 'save-prepare-step':
      return { kind: edit.kind, prepareStepId: edit.prepareStepId, prepareStep: prepareStepFieldsOut(edit.prepareStep) };
    case 'remove-prepare-step':
      return { kind: edit.kind, prepareStepId: edit.prepareStepId };
    case 'order-prepare-steps':
      return { kind: edit.kind, prepareStepIds: edit.prepareStepIds };
    case 'set-ticket-artifact-storage':
      return { kind: edit.kind, adapterId: edit.adapterId };
    case 'add-hook':
      return {
        kind:      edit.kind,
        hookPoint: HOOK_POINT_NAME[edit.hookPoint],
        hook:      hookFieldsOut(edit.hook),
        ...edit.reservedHookId === undefined ? {} : { reservedHookId: edit.reservedHookId },
      };
    case 'save-hook':
      return { kind: edit.kind, hookId: edit.hookId, hook: hookFieldsOut(edit.hook) };
    case 'move-hook':
      return { kind: edit.kind, hookId: edit.hookId, toHookPoint: HOOK_POINT_NAME[edit.toHookPoint] };
    case 'remove-hook':
      return { kind: edit.kind, hookId: edit.hookId };
    case 'write-board-document':
      return { kind: edit.kind, document: artifactOut(edit.document), markdown: edit.markdown };
    case 'copy-instructions':
    case 'return-instructions-to-default':
      return { kind: edit.kind, agentStep: STEP_KEY[edit.agentStep] };
  }
}

function hookPointNameOf(hookPoint: HookPointNameDocument): Gaia.BoardHookPointName {
  return HOOK_POINT_NAME[hookPoint];
}

export const PipelineRecordMapUtil = {
  forgeValuesOf,
  hookOf,
  hookPointNameOf,
  phasesOf,
  boardRecordOf,
  versionsOf,
  versionReadingOf,
  draftReadingOf,
  refusalPlaceOf,
  commandResultOf,
  draftEditOut,
  leftDialogLeaveOut,
  leftDialogOriginOut,
  rowReferenceOf,
  artifactOf,
  artifactOut,
} as const;
