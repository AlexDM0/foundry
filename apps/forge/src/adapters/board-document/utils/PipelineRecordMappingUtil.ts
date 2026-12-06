/**
 * The pipeline record mapped into the contract: a definition with its steps' fields, its approvals' lists and its hooks, the applied
 * versions, the one draft with its count of changes, the board document's part of them with the rules of a new hook, and a draft
 * command's result. A record forge cannot read maps to its verdict, a malformed one with its sentence.
 */
import type {
  AgentHookFieldsDocument,
  BoardDocumentChangeDocument,
  BoardDocumentDocument,
  LeftDialogDocument,
  LeftDialogOriginDocument,
  PipelineDocumentAgentDocument,
  PipelineUpdateRequestDocument,
  AgentStepDocument,
  ApprovalEntryDocument,
  ApprovalListsDocument,
  ApprovalStepDocument,
  BoardPipelineRecordDocument,
  BuilderStepDocument,
  ContextEntryDocument,
  DeliversEntryDocument,
  DocumentAgentStepDocument,
  DraftChangeDocument,
  GateDefinitionDocument,
  GateFailureActionDocument,
  GateStatisticsDocument,
  GatesStatisticsDocument,
  GateStepDocument,
  HookDocument,
  HookFieldsDocument,
  HookPointListsDocument,
  HookPointOffersDocument,
  HookRulesDocument,
  NetworkReachDocument,
  PipelineDraftDocument,
  PipelineDraftReadingDocument,
  PipelineDraftSummaryDocument,
  PipelineRecordCommandResultDocument,
  PipelineRecordDefinitionDocument,
  PipelineVersionDocument,
  PipelineVersionReadingDocument,
  PipelineVersionsDocument,
  PipelineVersionSummaryDocument,
  PlanAgentStepDocument,
  PrepareStepDefinitionDocument,
  PrepareStepStatisticsDocument,
  PrepareStepsRunDocument,
  ReviewerStepDocument,
  RowReferenceDocument,
  ScriptHookFieldsDocument,
  SignOffHookEntryDocument,
  SignOffHookFieldsDocument,
  StepContextEntryDocument,
  SwitchableApprovalStepDocument,
  SwitchableGateStepDocument,
  UnreadablePipelineRecordDocument,
  WhenItSaysNoDocument
} from 'forge-contracts/PipelineRecordDocuments';

import type { HookPointName } from '../../../domain/tracker-model/@types/HookPoint.ts';
import {
  type AgentHook,
  type AgentStep,
  type ApprovalEntry,
  type ApprovalLists,
  type ApprovalStep,
  type BoardDocument,
  type BoardDocumentChange,
  type BuilderStep,
  type ContextEntry,
  type DeliversEntry,
  type DocumentAgentStep,
  type DraftChange,
  type GateDefinition,
  type GateFailureAction,
  type GateStep,
  type HookAtAHookPoint,
  type HookPointLists,
  KEPT_BY_FORGE_FILES,
  type KeptByForgeFile,
  type LeftDialog,
  type LeftDialogOrigin,
  type NetworkReach,
  type PipelineDefinition,
  type PipelineDocumentAgent,
  type PipelineDraftRecord,
  type PipelineUpdateRequest,
  type PipelineVersionRecord,
  type PlanAgentStep,
  type PrepareStep,
  type ReviewerStep,
  type DefinitionRowReference,
  type ScriptHook,
  type SignOffHook,
  type StepApprovalEntry,
  type StepContextEntry,
  type SwitchableApprovalStep,
  type SwitchableGateStep,
  type WhenItSaysNo
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import type {
  GateStatisticsFacts,
  GatesStatisticsFacts,
  PipelineDraftSummaryFacts,
  PipelineRecordFacts,
  PrepareStepStatisticsFacts,
  UnreadablePipelineRecordFacts
} from '../../../domain/tracker-model/@types/PipelineFacts.ts';
import type {
  PipelineDraftReading,
  PipelineVersionReading,
  PipelineVersionsReading,
  UnreadablePipelineRecordReading
} from '../../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { DEFAULT_HOOK_RETURN_COUNT, HOOK_POINTS_THAT_MAY_READ_THE_CODE_APPROVAL_NOTES } from '../../../domain/tracker-model/constants/PipelineDefaults.ts';
import { HookPointStateUtil }                                                           from '../../../domain/tracker-model/utils/HookPointStateUtil.ts';
import { HookRulesUtil }                                                                from '../../../domain/tracker-model/utils/HookRulesUtil.ts';
import { PipelineDefinitionUtil }                                                       from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineProblemWording }                                                       from '../../pipeline/PipelineProblemWording.ts';

/** The four phases of the pipeline record's definition. */
export type PipelinePhasesDocument = Pick<PipelineRecordDefinitionDocument, 'ticketPhase' | 'buildPhase' | 'reviewPhase' | 'mergePhase'>;

/** Whether a draft differs from its base, which only the Board can judge. */
export type DraftDiffersOf = (draft: Readonly<PipelineDraftRecord>) => boolean;

function deliversEntryOf(entry: Readonly<DeliversEntry>): DeliversEntryDocument {
  const { expects } = entry;
  return { fileName: entry.fileName, expects: expects.kind === 'exactly-one' ? { kind: 'exactly-one' } : { kind: expects.kind, atMost: expects.atMost } };
}

function stepContextEntryOf(entry: Readonly<StepContextEntry>): StepContextEntryDocument {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function agentStepOf(step: Readonly<AgentStep>): AgentStepDocument {
  return {
    name: step.name, model: step.model, effort: step.effort, context: step.context.map(stepContextEntryOf), delivers: step.delivers.map(deliversEntryOf),
  };
}

function documentAgentStepOf(step: Readonly<DocumentAgentStep>): DocumentAgentStepDocument {
  return { ...agentStepOf(step), turnsUntilFirstDelivery: step.turnsUntilFirstDelivery };
}

function planAgentStepOf(step: Readonly<PlanAgentStep>): PlanAgentStepDocument {
  return { ...documentAgentStepOf(step), howThePlanIsMade: step.howThePlanIsMade };
}

function builderStepOf(step: Readonly<BuilderStep>): BuilderStepDocument {
  return { ...agentStepOf(step), boundTurns: step.boundTurns };
}

function reviewerStepOf(step: Readonly<ReviewerStep>): ReviewerStepDocument {
  return { ...agentStepOf(step), boundTurns: step.boundTurns, readsTheCode: step.readsTheCode };
}

function gateFailureActionOf(action: Readonly<GateFailureAction>): GateFailureActionDocument {
  return action.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: action.atMostTimes } : { kind: 'halts-for-you' };
}

function gateStepOf(step: Readonly<GateStep>): GateStepDocument {
  return { name: step.name, placedGateIds: [...step.placedGateIds], whenAGateFails: gateFailureActionOf(step.whenAGateFails) };
}

function switchableGateStepOf(step: Readonly<SwitchableGateStep>): SwitchableGateStepDocument {
  return { ...gateStepOf(step), enabled: step.enabled };
}

function networkOf(network: Readonly<NetworkReach>): NetworkReachDocument {
  return network.kind === 'reaches' ? { kind: 'reaches', domains: [...network.domains] } : { kind: 'does-not-reach' };
}

function gateOf(gate: Readonly<GateDefinition>): GateDefinitionDocument {
  return {
    gateId:                gate.gateId,
    name:                  gate.name,
    folder:                gate.folder,
    command:               gate.command,
    fixCommand:            gate.fixCommand,
    network:               networkOf(gate.network),
    writesOutsideWorktree: [...gate.writesOutsideWorktree],
    definedBy:             [...gate.definedBy],
    forgeOnly:             gate.forgeOnly,
  };
}

function prepareStepOf(prepareStep: Readonly<PrepareStep>): PrepareStepDefinitionDocument {
  return {
    prepareStepId: prepareStep.prepareStepId,
    name:          prepareStep.name,
    folder:        prepareStep.folder,
    command:       prepareStep.command,
    network:       networkOf(prepareStep.network),
  };
}

function contextEntryOf(entry: Readonly<ContextEntry>): ContextEntryDocument {
  switch (entry.kind) {
    case 'delivered-file':
      return { kind: 'delivered-file', fileName: entry.fileName };
    case 'constitution':
      return { kind: 'constitution' };
    case 'kept-by-forge':
      return { kind: 'kept-by-forge', file: entry.file };
  }
}

function contextEntriesOf(entries: readonly ContextEntry[]): ContextEntryDocument[] {
  return entries.map(contextEntryOf);
}

function stepApprovalEntryOf(entry: Readonly<StepApprovalEntry>): ApprovalEntryDocument {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function signOffHookEntryOf(entry: Readonly<ApprovalEntry>): SignOffHookEntryDocument {
  return entry.kind === 'the-code' ? { kind: 'the-code' } : stepApprovalEntryOf(entry);
}

function approvalListsOf<Entry extends ApprovalEntry, EntryDocument extends SignOffHookEntryDocument>(
  lists: Readonly<ApprovalLists<Entry>>,
  entryOf: (entry: Readonly<Entry>) => EntryDocument
): ApprovalListsDocument<EntryDocument> {
  return { mustSignOff: lists.mustSignOff.map(entryOf), alsoSee: lists.alsoSee.map(entryOf), showMe: lists.showMe };
}

function whenItSaysNoOf(whenItSaysNo: Readonly<WhenItSaysNo>): WhenItSaysNoDocument {
  return whenItSaysNo.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: whenItSaysNo.atMostTimes } : { kind: whenItSaysNo.kind };
}

function agentHookFieldsOf(hook: Readonly<Omit<AgentHook, 'hookId'>>): AgentHookFieldsDocument {
  return {
    name:         hook.name,
    workDoneBy:   'agent',
    model:        hook.model,
    effort:       hook.effort,
    context:      contextEntriesOf(hook.context),
    codeAccess:   hook.codeAccess,
    delivers:     hook.delivers.map(deliversEntryOf),
    network:      networkOf(hook.network),
    boundTurns:   hook.boundTurns,
    whenItSaysNo: whenItSaysNoOf(hook.whenItSaysNo),
  };
}

function scriptHookFieldsOf(hook: Readonly<Omit<ScriptHook, 'hookId'>>): ScriptHookFieldsDocument {
  return {
    name:         hook.name,
    workDoneBy:   'script',
    command:      hook.command,
    reads:        contextEntriesOf(hook.reads),
    codeAccess:   hook.codeAccess,
    delivers:     hook.delivers.map(deliversEntryOf),
    network:      networkOf(hook.network),
    boundMinutes: hook.boundMinutes,
    secrets:      [...hook.secrets],
    whenItSaysNo: whenItSaysNoOf(hook.whenItSaysNo),
  };
}

function signOffHookFieldsOf(hook: Readonly<Omit<SignOffHook, 'hookId'>>): SignOffHookFieldsDocument {
  return { name: hook.name, workDoneBy: 'you', ...approvalListsOf(hook, signOffHookEntryOf) };
}

function hookOf(hook: Readonly<HookAtAHookPoint>): HookDocument {
  switch (hook.workDoneBy) {
    case 'agent':
      return { hookId: hook.hookId, ...agentHookFieldsOf(hook) };
    case 'script':
      return { hookId: hook.hookId, ...scriptHookFieldsOf(hook) };
    case 'you':
      return { hookId: hook.hookId, ...signOffHookFieldsOf(hook) };
  }
}

function hookPointsOf(hookPoints: Readonly<HookPointLists>): HookPointListsDocument {
  return HookPointStateUtil.byHookPoint((hookPoint) => hookPoints[hookPoint].map(hookOf));
}

function approvalStepOf(step: Readonly<ApprovalStep>): ApprovalStepDocument {
  return { name: step.name, ...approvalListsOf(step, stepApprovalEntryOf) };
}

function switchableApprovalStepOf(step: Readonly<SwitchableApprovalStep>): SwitchableApprovalStepDocument {
  return { ...approvalStepOf(step), enabled: step.enabled };
}

/** The four phases of a definition, or of the pipeline one ticket runs on. */
function phasesOf(phases: Readonly<Pick<PipelineDefinition, 'ticketPhase' | 'buildPhase' | 'reviewPhase' | 'mergePhase'>>): PipelinePhasesDocument {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = phases;
  return {
    ticketPhase: {
      route:          ticketPhase.route,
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
      codeApprover: mergePhase.codeApprover,
      codeApproval: {
        ...approvalStepOf(mergePhase.codeApproval),
        askedAgainAfterMergeThresholdLines: mergePhase.codeApproval.askedAgainAfterMergeThresholdLines,
      },
      airlockMerge: {
        ...gateStepOf(mergePhase.airlockMerge),
        runMergeGates:                       mergePhase.airlockMerge.runMergeGates,
        reReviewAfterConflictThresholdLines: mergePhase.airlockMerge.reReviewAfterConflictThresholdLines,
      },
    },
  };
}

function definitionOf(definition: Readonly<PipelineDefinition>): PipelineRecordDefinitionDocument {
  return {
    ...phasesOf(definition),
    hookPoints:            hookPointsOf(definition.hookPoints),
    gates:                 definition.gates.map(gateOf),
    prepareSteps:          definition.prepareSteps.map(prepareStepOf),
    ticketArtifactStorage: { adapterId: definition.ticketArtifactStorage.adapterId },
  };
}

function versionSummaryOf(version: Readonly<PipelineVersionRecord>): PipelineVersionSummaryDocument {
  return {
    versionNumber:        version.versionNumber,
    appliedAt:            version.appliedAt,
    appliedBy:            version.appliedBy,
    application:          version.application,
    appliedThrough:       version.appliedThrough,
    rolledBackTo:         version.rolledBackTo ?? null,
    boardDocumentsCommit: version.boardDocumentsCommit,
  };
}

function versionOf(version: Readonly<PipelineVersionRecord>): PipelineVersionDocument {
  return { ...versionSummaryOf(version), definition: definitionOf(version.definition) };
}

function unreadableOf(reading: UnreadablePipelineRecordReading | UnreadablePipelineRecordFacts): UnreadablePipelineRecordDocument {
  return reading.verdict === 'older'
    ? { readingVerdict: 'older' }
    : { readingVerdict: 'malformed', reason: PipelineProblemWording.sentenceOf(reading.problem) };
}

function versionReadingOf(reading: Extract<PipelineVersionReading, { verdict: 'readable' }> | UnreadablePipelineRecordReading): PipelineVersionReadingDocument {
  return reading.verdict === 'readable' ? { readingVerdict: 'readable', version: versionOf(reading.version) } : unreadableOf(reading);
}

function versionsOf(reading: PipelineVersionsReading): PipelineVersionsDocument {
  switch (reading.verdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable': {
      const appliedVersion = reading.versions.at(-1);
      if (appliedVersion === undefined) return { readingVerdict: 'absent' };
      return { readingVerdict: 'readable', versions: reading.versions.map(versionSummaryOf), appliedVersionNumber: appliedVersion.versionNumber };
    }
    default:
      return unreadableOf(reading);
  }
}

function rowOf(row: Readonly<DefinitionRowReference>): RowReferenceDocument {
  switch (row.kind) {
    case 'step':
      return { kind: 'step', stepKey: row.stepKey };
    case 'hook':
      return { kind: 'hook', hookId: row.hookId };
    case 'gate':
      return { kind: 'gate', gateId: row.gateId };
    case 'prepare-step':
      return { kind: 'prepare-step', prepareStepId: row.prepareStepId };
    case 'phase':
      return { kind: 'phase', phase: row.phase };
  }
}

function changeOf(change: Readonly<DraftChange>): DraftChangeDocument {
  return {
    changeNumber: change.changeNumber,
    by:           change.by,
    through:      change.through,
    editKinds:    [...change.editKinds],
    rows:         change.rows.map((row) => (row.kind === 'board-document' ? { kind: 'board-document', document: boardDocumentOf(row.document) } : rowOf(row))),
    at:           change.at,
  };
}

function draftSummaryOf(draft: Readonly<PipelineDraftRecord>, differs: boolean): PipelineDraftSummaryDocument {
  return {
    purpose:           draft.purpose,
    baseVersionNumber: draft.baseVersionNumber,
    revision:          draft.revision,
    changeCount:       draft.changes.length,
    differs,
  };
}

function boardDocumentOf(document: Readonly<BoardDocument>): BoardDocumentDocument {
  switch (document.kind) {
    case 'constitution':      return { kind: 'constitution' };
    case 'instructions-copy': return { kind: 'instructions-copy', agentStep: document.agentStep };
    case 'hook-instructions': return { kind: 'hook-instructions', hookId: document.hookId };
  }
}

function boardDocumentChangeOf(change: Readonly<BoardDocumentChange>): BoardDocumentChangeDocument {
  return { document: boardDocumentOf(change.document), change: change.change.kind };
}

function documentAgentOf(documentAgent: Readonly<PipelineDocumentAgent>): PipelineDocumentAgentDocument {
  const { proposedEdit } = documentAgent;
  return {
    jobId:        documentAgent.jobId,
    document:     boardDocumentOf(documentAgent.document),
    writes:       documentAgent.writes,
    proposedEdit: proposedEdit === null ? null : { markdown: proposedEdit.markdown, at: proposedEdit.at },
  };
}

function leftDialogOriginOf(origin: Readonly<LeftDialogOrigin>): LeftDialogOriginDocument {
  switch (origin.kind) {
    case 'row':                return { kind: 'row', row: rowOf(origin.row) };
    case 'add-a-hook':         return { kind: 'add-a-hook', hookPoint: origin.hookPoint, reservedHookId: origin.reservedHookId };
    case 'new-gate':           return { kind: 'new-gate', placeInGateStep: origin.placeInGateStep };
    case 'add-a-prepare-step': return { kind: 'add-a-prepare-step' };
  }
}

function leftDialogOf(leftDialog: Readonly<LeftDialog>): LeftDialogDocument {
  return { dialog: leftDialogOriginOf(leftDialog.dialog), unsavedEdit: { ...leftDialog.unsavedEdit } };
}

function updateRequestOf(request: Readonly<PipelineUpdateRequest>): PipelineUpdateRequestDocument {
  return {
    through:       request.through,
    state:         request.state,
    reason:        request.reason,
    blockingFiles: [...request.blockingFiles],
    gitFailure:    request.gitFailure,
  };
}

function draftOf(draft: Readonly<PipelineDraftRecord>, differs: boolean): PipelineDraftDocument {
  return {
    ...draftSummaryOf(draft, differs),
    definition:           definitionOf(draft.definition),
    changes:              draft.changes.map(changeOf),
    boardDocumentChanges: draft.boardDocumentChanges.map(boardDocumentChangeOf),
    leftDialogs:          draft.leftDialogs.map(leftDialogOf),
    updateRequest:        draft.updateRequest === undefined ? null : updateRequestOf(draft.updateRequest),
    documentAgent:        draft.documentAgent === undefined ? null : documentAgentOf(draft.documentAgent),
  };
}

function draftReadingOf(reading: PipelineDraftReading, draftDiffersOf: DraftDiffersOf): PipelineDraftReadingDocument {
  switch (reading.verdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return { readingVerdict: 'readable', draft: draftOf(reading.draft, draftDiffersOf(reading.draft)) };
    default:
      return unreadableOf(reading);
  }
}

function draftSummaryDocumentOf(summary: Readonly<PipelineDraftSummaryFacts>): PipelineDraftSummaryDocument {
  return {
    purpose:           summary.purpose,
    baseVersionNumber: summary.baseVersionNumber,
    revision:          summary.revision,
    changeCount:       summary.changeCount,
    differs:           summary.differs,
  };
}

/** A new hook's fields with no name, as the dialog starts them. */
function unnamedOf<Fields extends HookFieldsDocument>(fields: Fields): Omit<Fields, 'name'> {
  const { name: _named, ...unnamed } = fields;
  return unnamed;
}

/** A new agent hook as forge starts one, with no name: it allows every hook point, so a probe changes one choice at a time. */
function newAgentHookOf(): Omit<AgentHook, 'hookId'> {
  return PipelineDefinitionUtil.newHookFieldsOf('agent', '');
}

function newScriptHookOf(): Omit<ScriptHook, 'hookId'> {
  return PipelineDefinitionUtil.newHookFieldsOf('script', '');
}

function newSignOffHookOf(): Omit<SignOffHook, 'hookId'> {
  return PipelineDefinitionUtil.newHookFieldsOf('you', '');
}

/** Whether forge's own placement rules let a new agent hook with this one choice stand at the hook point. */
function placementIsAllowed(hookPoint: HookPointName, choice: Partial<Pick<AgentHook, 'codeAccess' | 'whenItSaysNo'>>): boolean {
  const probe: AgentHook = { ...newAgentHookOf(), ...choice, hookId: 'hook-1' };
  return HookRulesUtil.placementProblemOf(probe, hookPoint, 'hook') === null;
}

/** Whether forge's placement rules let a new hook done by User, with these lists, stand at the hook point. */
function signOffIsAllowed(hookPoint: HookPointName, lists: Partial<Pick<SignOffHook, 'mustSignOff'>>): boolean {
  const probe: SignOffHook = { ...newSignOffHookOf(), ...lists, hookId: 'hook-1' };
  return HookRulesUtil.placementProblemOf(probe, hookPoint, 'hook') === null;
}

/** `meta.json` is there at every hook point; the notes of the reviews of the code only once the code was approved. */
function keptByForgeFilesAt(hookPoint: HookPointName): KeptByForgeFile[] {
  return KEPT_BY_FORGE_FILES.filter((file) => file === 'meta.json' || HOOK_POINTS_THAT_MAY_READ_THE_CODE_APPROVAL_NOTES.includes(hookPoint));
}

function offersAtOf(hookPoint: HookPointName): HookPointOffersDocument {
  return {
    readsTheCode:     placementIsAllowed(hookPoint, { codeAccess: 'snapshot' }),
    changesTheCode:   placementIsAllowed(hookPoint, { codeAccess: 'worktree' }),
    returnsTheWork:   placementIsAllowed(hookPoint, { whenItSaysNo: { kind: 'returns-the-work', atMostTimes: DEFAULT_HOOK_RETURN_COUNT } }),
    haltsForYou:      placementIsAllowed(hookPoint, { whenItSaysNo: { kind: 'halts-for-you' } }),
    doneByYou:        signOffIsAllowed(hookPoint, {}),
    signsOffTheCode:  signOffIsAllowed(hookPoint, { mustSignOff: [{ kind: 'the-code' }] }),
    keptByForgeFiles: keptByForgeFilesAt(hookPoint),
  };
}

function hookRulesOf(): HookRulesDocument {
  return {
    newAgentHook:      unnamedOf(agentHookFieldsOf(newAgentHookOf())),
    newScriptHook:     unnamedOf(scriptHookFieldsOf(newScriptHookOf())),
    newSignOffHook:    unnamedOf(signOffHookFieldsOf(newSignOffHookOf())),
    returnCount:       DEFAULT_HOOK_RETURN_COUNT,
    offersAtHookPoint: HookPointStateUtil.byHookPoint(offersAtOf),
  };
}

function gateStatisticsOf(statistics: Readonly<GateStatisticsFacts>): GateStatisticsDocument {
  return {
    gateId:              statistics.gateId,
    source:              statistics.source,
    typicalMilliseconds: statistics.typicalMilliseconds,
    redCount:            statistics.redCount,
    runsCounted:         statistics.runsCounted,
  };
}

function gatesStatisticsOf(statistics: Readonly<GatesStatisticsFacts>): GatesStatisticsDocument {
  return { runsCountedAtMost: statistics.runsCountedAtMost, gates: statistics.gates.map(gateStatisticsOf) };
}

/** Forge runs each prepare step once in a worktree, and again after each merge of the main line into it. */
const PREPARE_STEPS_RUN: PrepareStepsRunDocument = 'once-per-worktree-and-after-each-merge-of-the-main-line';

function prepareStepStatisticsOf(statistics: Readonly<PrepareStepStatisticsFacts>): PrepareStepStatisticsDocument {
  return {
    prepareStepId:       statistics.prepareStepId,
    source:              statistics.source,
    typicalMilliseconds: statistics.typicalMilliseconds,
    failedCount:         statistics.failedCount,
    runsCounted:         statistics.runsCounted,
  };
}

function boardPipelineRecordOf(
  record: PipelineRecordFacts,
  gateStatistics: Readonly<GatesStatisticsFacts>,
  prepareStepStatistics: readonly Readonly<PrepareStepStatisticsFacts>[],
): BoardPipelineRecordDocument {
  const { appliedVersion, draft } = record;
  return {
    appliedVersion: appliedVersion.verdict === 'readable'
      ? { readingVerdict: 'readable', version: versionOf(appliedVersion.version) }
      : appliedVersion.verdict === 'absent' ? { readingVerdict: 'absent' } : unreadableOf(appliedVersion),
    draft: draft.verdict === 'readable'
      ? { readingVerdict: 'readable', draft: draftSummaryDocumentOf(draft.summary) }
      : draft.verdict === 'absent' ? { readingVerdict: 'absent' } : unreadableOf(draft),
    hookRules:             hookRulesOf(),
    gateStatistics:        gatesStatisticsOf(gateStatistics),
    prepareStepStatistics: prepareStepStatistics.map(prepareStepStatisticsOf),
    prepareStepsRun:       PREPARE_STEPS_RUN,
  };
}

/**
 * What a draft command left: the draft as the Board judges it now, or the version it applied; an update whose board documents wait for their
 * commit leaves the draft.
 */
export type PipelineRecordCommandOutcome =
  | {
    kind:  'pipeline-edit' | 'pipeline-edit-check' | 'pipeline-discard' | 'pipeline-dialog-leave' | 'pipeline-dialog-drop';
    draft: Readonly<PipelineDraftRecord> | null;
  }
  | { kind: 'pipeline-update'; draft: Readonly<PipelineDraftRecord> }
  | { kind: 'pipeline-update' | 'pipeline-rollback'; version: Readonly<PipelineVersionRecord> };

function commandResultOf(outcome: PipelineRecordCommandOutcome, draftDiffersOf: DraftDiffersOf): PipelineRecordCommandResultDocument {
  if ('version' in outcome) return { kind: outcome.kind, version: versionOf(outcome.version) };
  if (outcome.kind === 'pipeline-update') return { kind: outcome.kind, draft: draftOf(outcome.draft, draftDiffersOf(outcome.draft)) };
  return { kind: outcome.kind, draft: outcome.draft === null ? null : draftOf(outcome.draft, draftDiffersOf(outcome.draft)) };
}

export const PipelineRecordMappingUtil = Object.freeze({
  boardDocumentOf,
  boardPipelineRecordOf,
  commandResultOf,
  definitionOf,
  deliversEntryOf,
  draftReadingOf,
  hookOf,
  hookRulesOf,
  phasesOf,
  rowOf,
  versionOf,
  versionReadingOf,
  versionsOf,
});
