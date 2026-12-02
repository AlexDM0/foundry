/**
 * Maps a forge's pipeline record, its shape already checked, into Gaia's model: the board's part, the versions, one version, the draft, a
 * command's result and a refused edit's place; and maps Gaia's edits of the draft out to the forge's. Each value list is one record typed
 * both ways, `Record<forge value, Gaia value>` and back, so a value either side adds is a compile error here.
 */
import type { AgentEffort, AgentModel } from 'forge-contracts/BoardVocabulary';
import type {
  AgentStepDocument,
  ApprovalStepDocument,
  BoardPipelineRecordDocument,
  DeliversEntryDocument,
  DraftChangeDocument,
  DraftEditDocument,
  ForgePipelineRecordCommand,
  GateDefinitionDocument,
  GateFieldsDocument,
  GateStepDocument,
  NetworkReachDocument,
  PipelineDraftDocument,
  PipelineDraftReadingDocument,
  PipelineDraftRefusalPlaceDocument,
  PipelineRecordCommandResultDocument,
  PipelineRecordDefinitionDocument,
  PipelineVersionDocument,
  PipelineVersionReadingDocument,
  PipelineVersionsDocument,
  PipelineVersionSummaryDocument,
  PrepareStepDefinitionDocument,
  PrepareStepFieldsDocument,
  RowReferenceDocument,
  UnreadablePipelineRecordDocument,
} from 'forge-contracts/PipelineRecordDocuments';

import type {
  BoardAgentStep,
  BoardAppliedPipelineVersion,
  BoardApprovalStep,
  BoardDeliversEntry,
  BoardGateDefinition,
  BoardGateFields,
  BoardGateStep,
  BoardNetworkReach,
  BoardPipelineDraft,
  BoardPipelineDraftChange,
  BoardPipelineDraftEdit,
  BoardPipelineDraftReading,
  BoardPipelineDraftRefusalPlace,
  BoardPipelineDraftStanding,
  BoardPipelineRecord,
  BoardPipelineRecordCommandResult,
  BoardPipelineRecordDefinition,
  BoardPipelineVersion,
  BoardPipelineVersionReading,
  BoardPipelineVersions,
  BoardPipelineVersionSummary,
  BoardPrepareStepDefinition,
  BoardPrepareStepFields,
  BoardRowReference,
  BoardUnreadablePipelineRecord,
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
  'set-ticket-route':            'set-ticket-route',
  'set-review-phase':            'set-review-phase',
  'set-code-approver':           'set-code-approver',
  'set-step-switch':             'set-step-switch',
  'save-agent-step':             'save-agent-step',
  'save-gate-step':              'save-gate-step',
  'save-approval-step':          'save-approval-step',
  'define-gate':                 'define-gate',
  'save-gate':                   'save-gate',
  'remove-gate':                 'remove-gate',
  'add-prepare-step':            'add-prepare-step',
  'save-prepare-step':           'save-prepare-step',
  'remove-prepare-step':         'remove-prepare-step',
  'order-prepare-steps':         'order-prepare-steps',
  'set-ticket-artifact-storage': 'set-ticket-artifact-storage',
} as const satisfies BothWays<DraftEditDocument['kind'], Gaia.BoardPipelineDraftEditKind>;

const RECORD_COMMAND_KIND = {
  'pipeline-edit':       'pipeline-edit',
  'pipeline-edit-check': 'pipeline-edit-check',
  'pipeline-update':     'pipeline-update',
  'pipeline-discard':    'pipeline-discard',
  'pipeline-rollback':   'pipeline-rollback',
} as const satisfies BothWays<ForgePipelineRecordCommand['kind'], Gaia.BoardPipelineRecordCommandKind>;

/** Every value list of the record, by the name a shape's `oneOf` reads it under. */
const RECORD_VOCABULARIES = {
  agentModel:        AGENT_MODEL,
  agentEffort:       AGENT_EFFORT,
  ticketRoute:       TICKET_ROUTE,
  codeApprover:      CODE_APPROVER,
  stepKey:           STEP_KEY,
  applicationKind:   APPLICATION_KIND,
  appliedThrough:    APPLIED_THROUGH,
  draftPurpose:      DRAFT_PURPOSE,
  changeAuthor:      CHANGE_AUTHOR,
  phaseWithASwitch:  PHASE_WITH_A_SWITCH,
  draftEditKind:     DRAFT_EDIT_KIND,
  recordCommandKind: RECORD_COMMAND_KIND,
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

function agentStepOf(step: AgentStepDocument): BoardAgentStep {
  return {
    name: step.name, model: AGENT_MODEL[step.model], effort: AGENT_EFFORT[step.effort], delivers: step.delivers.map(deliversEntryOf)
  };
}

function approvalStepOf(step: ApprovalStepDocument): BoardApprovalStep {
  return { name: step.name };
}

function gateStepOf(step: GateStepDocument): BoardGateStep {
  return { name: step.name, placedGateIds: step.placedGateIds };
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

function definitionOf(definition: PipelineRecordDefinitionDocument): BoardPipelineRecordDefinition {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  return {
    ticketPhase: {
      route:          TICKET_ROUTE[ticketPhase.route],
      spec:           agentStepOf(ticketPhase.spec),
      specApproval:   { name: ticketPhase.specApproval.name, enabled: ticketPhase.specApproval.enabled },
      plan:           agentStepOf(ticketPhase.plan),
      planApproval:   { name: ticketPhase.planApproval.name, enabled: ticketPhase.planApproval.enabled },
      ticket:         agentStepOf(ticketPhase.ticket),
      ticketApproval: { name: ticketPhase.ticketApproval.name, enabled: ticketPhase.ticketApproval.enabled },
    },
    buildPhase:  { builder: agentStepOf(buildPhase.builder), buildGates: gateStepOf(buildPhase.buildGates) },
    reviewPhase: {
      enabled:     reviewPhase.enabled,
      reviewGates: gateStepOf(reviewPhase.reviewGates),
      reviewer:    agentStepOf(reviewPhase.reviewer),
      reReview:    { ...agentStepOf(reviewPhase.reReview), thresholdLines: reviewPhase.reReview.thresholdLines },
    },
    mergePhase: {
      codeApprover: CODE_APPROVER[mergePhase.codeApprover],
      codeApproval: approvalStepOf(mergePhase.codeApproval),
      airlockMerge: { ...gateStepOf(mergePhase.airlockMerge), reReviewAfterConflictThresholdLines: mergePhase.airlockMerge.reReviewAfterConflictThresholdLines },
    },
    gates:                 definition.gates.map(gateDefinitionOf),
    prepareSteps:          definition.prepareSteps.map(prepareStepDefinitionOf),
    ticketArtifactStorage: { adapterId: definition.ticketArtifactStorage.adapterId },
  };
}

function versionSummaryOf(summary: PipelineVersionSummaryDocument): BoardPipelineVersionSummary {
  return {
    versionNumber:  summary.versionNumber,
    appliedAt:      summary.appliedAt,
    application:    APPLICATION_KIND[summary.application],
    appliedThrough: APPLIED_THROUGH[summary.appliedThrough],
    rolledBackTo:   summary.rolledBackTo,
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
    case 'gate':
      return { kind: 'gate', gateId: row.gateId };
    case 'prepare-step':
      return { kind: 'prepare-step', prepareStepId: row.prepareStepId };
    case 'phase':
      return { kind: 'phase', phase: PHASE_WITH_A_SWITCH[row.phase] };
  }
}

function draftChangeOf(change: DraftChangeDocument): BoardPipelineDraftChange {
  return {
    changeNumber: change.changeNumber,
    by:           CHANGE_AUTHOR[change.by],
    through:      APPLIED_THROUGH[change.through],
    editKinds:    change.editKinds.map((editKind) => DRAFT_EDIT_KIND[editKind]),
    rows:         change.rows.map(rowReferenceOf),
    at:           change.at,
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

function boardRecordOf(document: BoardPipelineRecordDocument): BoardPipelineRecord {
  return { appliedVersion: appliedVersionOf(document.appliedVersion), draft: draftStandingOf(document.draft) };
}

function refusalPlaceOf(place: PipelineDraftRefusalPlaceDocument): BoardPipelineDraftRefusalPlace {
  return { row: place.row === null ? null : rowReferenceOf(place.row), field: place.field };
}

function commandResultOf(result: PipelineRecordCommandResultDocument): BoardPipelineRecordCommandResult {
  switch (result.kind) {
    case 'pipeline-edit':
    case 'pipeline-edit-check':
    case 'pipeline-discard':
      return { kind: RECORD_COMMAND_KIND[result.kind], draft: result.draft === null ? null : draftOf(result.draft) };
    case 'pipeline-update':
    case 'pipeline-rollback':
      return { kind: RECORD_COMMAND_KIND[result.kind], version: versionOf(result.version) };
  }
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
        ...presentKeyOf('delivers', edit.delivers === null ? null : edit.delivers.map(deliversEntryOut)),
      };
    case 'save-gate-step':
      return {
        kind:          edit.kind,
        stepKey:       STEP_KEY[edit.stepKey],
        name:          edit.name,
        placedGateIds: edit.placedGateIds,
        ...presentKeyOf('reReviewAfterConflictThresholdLines', edit.reReviewAfterConflictThresholdLines),
      };
    case 'save-approval-step':
      return { kind: edit.kind, stepKey: STEP_KEY[edit.stepKey], name: edit.name };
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
  }
}

export const PipelineRecordMapUtil = {
  forgeValuesOf,
  boardRecordOf,
  versionsOf,
  versionReadingOf,
  draftReadingOf,
  refusalPlaceOf,
  commandResultOf,
  draftEditOut,
} as const;
