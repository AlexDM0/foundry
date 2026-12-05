/**
 * Maps Gaia's pipeline record out to the page's contract, key by key, so a key the model gains reaches the page only when the contract names
 * it: the board's part with the rules of a new hook, the answers of the three routes of the record, each definition's steps' fields,
 * approvals' lists and hooks, a command's result and a refused edit's place.
 */
import type {
  BoardArtifactReferenceDocument,
  BoardLeftDialogOriginDocument,
  BoardPipelineUpdateRequestDocument,
  BoardAgentHookFieldsDocument,
  BoardAgentStepDocument,
  BoardApprovalEntryDocument,
  BoardApprovalStepDocument,
  BoardBuilderStepDocument,
  BoardCodeApprovalStepDocument,
  BoardContextEntryDocument,
  BoardDeliversEntryDocument,
  BoardDocumentAgentStepDocument,
  BoardAppliedPipelineVersionDocument,
  BoardGateDefinitionDocument,
  BoardGateFailureActionDocument,
  BoardGatesStatisticsDocument,
  BoardGateStepDocument,
  BoardHookDocument,
  BoardHookPointListsDocument,
  BoardHookPointOffersDocument,
  BoardHookRulesDocument,
  BoardNetworkReachDocument,
  BoardPipelineDraftDocument,
  BoardPipelineDraftReadingDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineDraftStandingDocument,
  BoardPipelineRecordCommandResultDocument,
  BoardPipelinePhasesDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPipelineRecordDocument,
  BoardPipelineVersionDocument,
  BoardPipelineVersionReadingDocument,
  BoardPipelineVersionsDocument,
  BoardPipelineVersionSummaryDocument,
  BoardPlanAgentStepDocument,
  BoardPrepareStepDefinitionDocument,
  BoardReviewerStepDocument,
  BoardRowReferenceDocument,
  BoardScriptHookFieldsDocument,
  BoardSignOffHookEntryDocument,
  BoardSignOffHookFieldsDocument,
  BoardStepContextEntryDocument,
  BoardSwitchableApprovalStepDocument,
  BoardSwitchableGateStepDocument,
  BoardUnreadablePipelineRecordDocument,
  BoardWhenItSaysNoDocument,
  PipelineDraftAnswerDocument,
  PipelineVersionAnswerDocument,
  PipelineVersionsAnswerDocument,
} from '../../../page/@types/board/BoardPipelineRecordDocuments.ts';
import type {
  BoardArtifactReference,
  BoardLeftDialogOrigin,
  BoardPipelineUpdateRequest,
  BoardAgentHookFields,
  BoardAgentStep,
  BoardApprovalEntry,
  BoardApprovalStep,
  BoardBuilderStep,
  BoardCodeApprovalStep,
  BoardContextEntry,
  BoardDeliversEntry,
  BoardDocumentAgentStep,
  BoardAppliedPipelineVersion,
  BoardGateDefinition,
  BoardGateFailureAction,
  BoardGatesStatistics,
  BoardGateStep,
  BoardHook,
  BoardHookPointLists,
  BoardHookPointOffers,
  BoardHookRules,
  BoardNetworkReach,
  BoardPipelineDraft,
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
} from '../../shared/@types/board/BoardPipelineRecord.ts';
import { PAGE_CONTRACT_VERSIONS } from '../../shared/constants/PageContractVersions.ts';

function deliversEntryOut(entry: BoardDeliversEntry): BoardDeliversEntryDocument {
  const { expects } = entry;
  return { fileName: entry.fileName, expects: expects.kind === 'exactly-one' ? { kind: 'exactly-one' } : { kind: expects.kind, atMost: expects.atMost } };
}

function stepContextEntryOut(entry: BoardStepContextEntry): BoardStepContextEntryDocument {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function agentStepOut(step: BoardAgentStep): BoardAgentStepDocument {
  return {
    name: step.name, model: step.model, effort: step.effort, context: step.context.map(stepContextEntryOut), delivers: step.delivers.map(deliversEntryOut),
  };
}

function documentAgentStepOut(step: BoardDocumentAgentStep): BoardDocumentAgentStepDocument {
  return { ...agentStepOut(step), turnsUntilFirstDelivery: step.turnsUntilFirstDelivery };
}

function planAgentStepOut(step: BoardPlanAgentStep): BoardPlanAgentStepDocument {
  return { ...documentAgentStepOut(step), howThePlanIsMade: step.howThePlanIsMade };
}

function builderStepOut(step: BoardBuilderStep): BoardBuilderStepDocument {
  return { ...agentStepOut(step), boundTurns: step.boundTurns };
}

function reviewerStepOut(step: BoardReviewerStep): BoardReviewerStepDocument {
  return { ...agentStepOut(step), boundTurns: step.boundTurns, readsTheCode: step.readsTheCode };
}

function approvalEntryOut(entry: BoardApprovalEntry): BoardApprovalEntryDocument {
  return entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' };
}

function signOffHookEntryOut(entry: BoardSignOffHookEntry): BoardSignOffHookEntryDocument {
  return entry.kind === 'the-code' ? { kind: 'the-code' } : approvalEntryOut(entry);
}

function approvalStepOut(step: BoardApprovalStep): BoardApprovalStepDocument {
  return {
    name: step.name, mustSignOff: step.mustSignOff.map(approvalEntryOut), alsoSee: step.alsoSee.map(approvalEntryOut), showMe: step.showMe
  };
}

function switchableApprovalStepOut(step: BoardSwitchableApprovalStep): BoardSwitchableApprovalStepDocument {
  return { ...approvalStepOut(step), enabled: step.enabled };
}

function codeApprovalStepOut(step: BoardCodeApprovalStep): BoardCodeApprovalStepDocument {
  return { ...approvalStepOut(step), askedAgainAfterMergeThresholdLines: step.askedAgainAfterMergeThresholdLines };
}

function gateFailureActionOut(action: BoardGateFailureAction): BoardGateFailureActionDocument {
  return action.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: action.atMostTimes } : { kind: 'halts-for-you' };
}

function gateStepOut(step: BoardGateStep): BoardGateStepDocument {
  return { name: step.name, placedGateIds: step.placedGateIds, whenAGateFails: gateFailureActionOut(step.whenAGateFails) };
}

function switchableGateStepOut(step: BoardSwitchableGateStep): BoardSwitchableGateStepDocument {
  return { ...gateStepOut(step), enabled: step.enabled };
}

function networkReachOut(network: BoardNetworkReach): BoardNetworkReachDocument {
  return network.kind === 'reaches' ? { kind: 'reaches', domains: network.domains } : { kind: 'does-not-reach' };
}

function gateDefinitionOut(gate: BoardGateDefinition): BoardGateDefinitionDocument {
  return {
    gateId:                gate.gateId,
    name:                  gate.name,
    folder:                gate.folder,
    command:               gate.command,
    fixCommand:            gate.fixCommand,
    network:               networkReachOut(gate.network),
    writesOutsideWorktree: gate.writesOutsideWorktree,
    definedBy:             gate.definedBy,
    forgeOnly:             gate.forgeOnly,
  };
}

function prepareStepDefinitionOut(prepareStep: BoardPrepareStepDefinition): BoardPrepareStepDefinitionDocument {
  return {
    prepareStepId: prepareStep.prepareStepId,
    name:          prepareStep.name,
    folder:        prepareStep.folder,
    command:       prepareStep.command,
    network:       networkReachOut(prepareStep.network),
  };
}

function contextEntryOut(entry: BoardContextEntry): BoardContextEntryDocument {
  switch (entry.kind) {
    case 'delivered-file':
      return { kind: 'delivered-file', fileName: entry.fileName };
    case 'constitution':
      return { kind: 'constitution' };
    case 'kept-by-forge':
      return { kind: 'kept-by-forge', file: entry.file };
  }
}

function whenItSaysNoOut(whenItSaysNo: BoardWhenItSaysNo): BoardWhenItSaysNoDocument {
  return whenItSaysNo.kind === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: whenItSaysNo.atMostTimes } : { kind: whenItSaysNo.kind };
}

function agentHookFieldsOut(hook: BoardAgentHookFields): BoardAgentHookFieldsDocument {
  return {
    name:         hook.name,
    workDoneBy:   'agent',
    model:        hook.model,
    effort:       hook.effort,
    context:      hook.context.map(contextEntryOut),
    codeAccess:   hook.codeAccess,
    delivers:     hook.delivers.map(deliversEntryOut),
    network:      networkReachOut(hook.network),
    boundTurns:   hook.boundTurns,
    whenItSaysNo: whenItSaysNoOut(hook.whenItSaysNo),
  };
}

function scriptHookFieldsOut(hook: BoardScriptHookFields): BoardScriptHookFieldsDocument {
  return {
    name:         hook.name,
    workDoneBy:   'script',
    command:      hook.command,
    reads:        hook.reads.map(contextEntryOut),
    codeAccess:   hook.codeAccess,
    delivers:     hook.delivers.map(deliversEntryOut),
    network:      networkReachOut(hook.network),
    boundMinutes: hook.boundMinutes,
    secrets:      hook.secrets,
    whenItSaysNo: whenItSaysNoOut(hook.whenItSaysNo),
  };
}

function signOffHookFieldsOut(hook: BoardSignOffHookFields): BoardSignOffHookFieldsDocument {
  return {
    name:        hook.name,
    workDoneBy:  'you',
    mustSignOff: hook.mustSignOff.map(signOffHookEntryOut),
    alsoSee:     hook.alsoSee.map(signOffHookEntryOut),
    showMe:      hook.showMe,
  };
}

function hookOut(hook: BoardHook): BoardHookDocument {
  switch (hook.workDoneBy) {
    case 'agent':
      return { hookId: hook.hookId, ...agentHookFieldsOut(hook) };
    case 'script':
      return { hookId: hook.hookId, ...scriptHookFieldsOut(hook) };
    case 'you':
      return { hookId: hook.hookId, ...signOffHookFieldsOut(hook) };
  }
}

function hookPointsOut(hookPoints: BoardHookPointLists): BoardHookPointListsDocument {
  return {
    'after-the-spec-or-ticket-step': hookPoints['after-the-spec-or-ticket-step'].map(hookOut),
    'after-the-plan':                hookPoints['after-the-plan'].map(hookOut),
    'after-the-ticket':              hookPoints['after-the-ticket'].map(hookOut),
    'after-the-build':               hookPoints['after-the-build'].map(hookOut),
    'after-the-review':              hookPoints['after-the-review'].map(hookOut),
    'after-approve-the-code':        hookPoints['after-approve-the-code'].map(hookOut),
    'after-the-merge':               hookPoints['after-the-merge'].map(hookOut),
  };
}

function hookPointOffersOut(offers: BoardHookPointOffers): BoardHookPointOffersDocument {
  return {
    readsTheCode:     offers.readsTheCode,
    changesTheCode:   offers.changesTheCode,
    returnsTheWork:   offers.returnsTheWork,
    haltsForYou:      offers.haltsForYou,
    doneByYou:        offers.doneByYou,
    signsOffTheCode:  offers.signsOffTheCode,
    keptByForgeFiles: offers.keptByForgeFiles,
  };
}

function hookRulesOut(rules: BoardHookRules): BoardHookRulesDocument {
  const { offersAtHookPoint } = rules;
  const { name: _agentHookName, ...newAgentHook } = agentHookFieldsOut({ ...rules.newAgentHook, name: '' });
  const { name: _scriptHookName, ...newScriptHook } = scriptHookFieldsOut({ ...rules.newScriptHook, name: '' });
  const { name: _signOffHookName, ...newSignOffHook } = signOffHookFieldsOut({ ...rules.newSignOffHook, name: '' });
  return {
    newAgentHook,
    newScriptHook,
    newSignOffHook,
    returnCount:       rules.returnCount,
    offersAtHookPoint: {
      'after-the-spec-or-ticket-step': hookPointOffersOut(offersAtHookPoint['after-the-spec-or-ticket-step']),
      'after-the-plan':                hookPointOffersOut(offersAtHookPoint['after-the-plan']),
      'after-the-ticket':              hookPointOffersOut(offersAtHookPoint['after-the-ticket']),
      'after-the-build':               hookPointOffersOut(offersAtHookPoint['after-the-build']),
      'after-the-review':              hookPointOffersOut(offersAtHookPoint['after-the-review']),
      'after-approve-the-code':        hookPointOffersOut(offersAtHookPoint['after-approve-the-code']),
      'after-the-merge':               hookPointOffersOut(offersAtHookPoint['after-the-merge']),
    },
  };
}

/** The four phases of a definition, and of the pipeline one ticket runs on. */
function phasesOut(phases: BoardPipelinePhases): BoardPipelinePhasesDocument {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = phases;
  return {
    ticketPhase: {
      route:          ticketPhase.route,
      spec:           documentAgentStepOut(ticketPhase.spec),
      specApproval:   switchableApprovalStepOut(ticketPhase.specApproval),
      plan:           planAgentStepOut(ticketPhase.plan),
      planApproval:   switchableApprovalStepOut(ticketPhase.planApproval),
      ticket:         documentAgentStepOut(ticketPhase.ticket),
      ticketApproval: switchableApprovalStepOut(ticketPhase.ticketApproval),
    },
    buildPhase:  { builder: builderStepOut(buildPhase.builder), buildGates: switchableGateStepOut(buildPhase.buildGates) },
    reviewPhase: {
      enabled:     reviewPhase.enabled,
      reviewGates: switchableGateStepOut(reviewPhase.reviewGates),
      reviewer:    reviewerStepOut(reviewPhase.reviewer),
      reReview:    { ...reviewerStepOut(reviewPhase.reReview), thresholdLines: reviewPhase.reReview.thresholdLines },
    },
    mergePhase: {
      codeApprover: mergePhase.codeApprover,
      codeApproval: codeApprovalStepOut(mergePhase.codeApproval),
      airlockMerge: {
        ...gateStepOut(mergePhase.airlockMerge),
        runMergeGates:                       mergePhase.airlockMerge.runMergeGates,
        reReviewAfterConflictThresholdLines: mergePhase.airlockMerge.reReviewAfterConflictThresholdLines,
      },
    },
  };
}

function definitionOut(definition: BoardPipelineRecordDefinition): BoardPipelineRecordDefinitionDocument {
  return {
    ...phasesOut(definition),
    hookPoints:            hookPointsOut(definition.hookPoints),
    gates:                 definition.gates.map(gateDefinitionOut),
    prepareSteps:          definition.prepareSteps.map(prepareStepDefinitionOut),
    ticketArtifactStorage: { adapterId: definition.ticketArtifactStorage.adapterId },
  };
}

function versionSummaryOut(summary: BoardPipelineVersionSummary): BoardPipelineVersionSummaryDocument {
  return {
    versionNumber:        summary.versionNumber,
    appliedAt:            summary.appliedAt,
    application:          summary.application,
    appliedThrough:       summary.appliedThrough,
    rolledBackTo:         summary.rolledBackTo,
    boardDocumentsCommit: summary.boardDocumentsCommit,
  };
}

function versionOut(version: BoardPipelineVersion): BoardPipelineVersionDocument {
  return { ...versionSummaryOut(version), definition: definitionOut(version.definition) };
}

function unreadableOut(unreadable: BoardUnreadablePipelineRecord): BoardUnreadablePipelineRecordDocument {
  return unreadable.readingVerdict === 'older' ? { readingVerdict: 'older' } : { readingVerdict: 'malformed', reason: unreadable.reason };
}

function rowReferenceOut(row: BoardRowReference): BoardRowReferenceDocument {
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

function artifactOut(artifact: BoardArtifactReference): BoardArtifactReferenceDocument {
  switch (artifact.kind) {
    case 'constitution':      return { kind: 'constitution' };
    case 'instructions-copy': return { kind: 'instructions-copy', agentStep: artifact.agentStep };
    case 'hook-instructions': return { kind: 'hook-instructions', hookId: artifact.hookId };
  }
}

function leftDialogOriginOut(origin: BoardLeftDialogOrigin): BoardLeftDialogOriginDocument {
  switch (origin.kind) {
    case 'row':                return { kind: 'row', row: rowReferenceOut(origin.row) };
    case 'add-a-hook':         return { kind: 'add-a-hook', hookPoint: origin.hookPoint, reservedHookId: origin.reservedHookId };
    case 'new-gate':           return { kind: 'new-gate', placeInGateStep: origin.placeInGateStep };
    case 'add-a-prepare-step': return { kind: 'add-a-prepare-step' };
  }
}

function updateRequestOut(request: BoardPipelineUpdateRequest): BoardPipelineUpdateRequestDocument {
  return {
    through: request.through, state: request.state, reason: request.reason, blockingFiles: request.blockingFiles, gitFailure: request.gitFailure
  };
}

function draftOut(draft: BoardPipelineDraft): BoardPipelineDraftDocument {
  return {
    purpose:           draft.purpose,
    baseVersionNumber: draft.baseVersionNumber,
    revision:          draft.revision,
    changeCount:       draft.changeCount,
    differs:           draft.differs,
    definition:        definitionOut(draft.definition),
    changes:           draft.changes.map((change) => ({
      changeNumber: change.changeNumber,
      by:           change.by,
      through:      change.through,
      editKinds:    change.editKinds,
      rows:         change.rows.map((row) => (row.kind === 'artifact' ? { kind: 'artifact' as const, artifact: artifactOut(row.artifact) } : rowReferenceOut(row))),
      at:           change.at,
    })),
    artifactChanges: draft.artifactChanges.map((change) => ({ artifact: artifactOut(change.artifact), change: change.change })),
    leftDialogs:     draft.leftDialogs.map((leftDialog) => ({ dialog: leftDialogOriginOut(leftDialog.dialog), unsavedEdit: leftDialog.unsavedEdit })),
    updateRequest:   draft.updateRequest === null ? null : updateRequestOut(draft.updateRequest),
    artifactAgent:   draft.artifactAgent === null ? null : {
      jobId:        draft.artifactAgent.jobId,
      artifact:     artifactOut(draft.artifactAgent.artifact),
      writes:       draft.artifactAgent.writes,
      proposedEdit: draft.artifactAgent.proposedEdit,
    },
  };
}

function appliedVersionOut(appliedVersion: BoardAppliedPipelineVersion): BoardAppliedPipelineVersionDocument {
  switch (appliedVersion.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return { readingVerdict: 'readable', version: versionOut(appliedVersion.version) };
    default:
      return unreadableOut(appliedVersion);
  }
}

function draftStandingOut(draft: BoardPipelineDraftStanding): BoardPipelineDraftStandingDocument {
  switch (draft.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return {
        readingVerdict: 'readable',
        draft:          {
          purpose:           draft.draft.purpose,
          baseVersionNumber: draft.draft.baseVersionNumber,
          revision:          draft.draft.revision,
          changeCount:       draft.draft.changeCount,
          differs:           draft.draft.differs,
        },
      };
    default:
      return unreadableOut(draft);
  }
}

function gatesStatisticsOut(statistics: BoardGatesStatistics): BoardGatesStatisticsDocument {
  return {
    runsCountedAtMost: statistics.runsCountedAtMost,
    gates:             statistics.gates.map((gate) => ({
      gateId:              gate.gateId,
      source:              gate.source,
      typicalMilliseconds: gate.typicalMilliseconds,
      redCount:            gate.redCount,
      runsCounted:         gate.runsCounted,
    })),
  };
}

function boardRecordOut(record: BoardPipelineRecord): BoardPipelineRecordDocument {
  return {
    appliedVersion:        appliedVersionOut(record.appliedVersion),
    draft:                 draftStandingOut(record.draft),
    hookRules:             hookRulesOut(record.hookRules),
    gateStatistics:        gatesStatisticsOut(record.gateStatistics),
    prepareStepStatistics: record.prepareStepStatistics.map((statistics) => ({
      prepareStepId:       statistics.prepareStepId,
      source:              statistics.source,
      typicalMilliseconds: statistics.typicalMilliseconds,
      failedCount:         statistics.failedCount,
      runsCounted:         statistics.runsCounted,
    })),
    prepareStepsRun: record.prepareStepsRun,
  };
}

function versionsDocumentOf(versions: BoardPipelineVersions): BoardPipelineVersionsDocument {
  switch (versions.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return { readingVerdict: 'readable', versions: versions.versions.map(versionSummaryOut), appliedVersionNumber: versions.appliedVersionNumber };
    default:
      return unreadableOut(versions);
  }
}

function versionReadingDocumentOf(reading: BoardPipelineVersionReading): BoardPipelineVersionReadingDocument {
  return reading.readingVerdict === 'readable' ? { readingVerdict: 'readable', version: versionOut(reading.version) } : unreadableOut(reading);
}

function draftReadingDocumentOf(reading: BoardPipelineDraftReading): BoardPipelineDraftReadingDocument {
  switch (reading.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'readable':
      return { readingVerdict: 'readable', draft: draftOut(reading.draft) };
    default:
      return unreadableOut(reading);
  }
}

function versionsAnswerOf(versions: BoardPipelineVersions): PipelineVersionsAnswerDocument {
  return { pipelineRecordVersion: PAGE_CONTRACT_VERSIONS.gaiaPipelineRecord, versions: versionsDocumentOf(versions) };
}

function versionAnswerOf(reading: BoardPipelineVersionReading): PipelineVersionAnswerDocument {
  return { pipelineRecordVersion: PAGE_CONTRACT_VERSIONS.gaiaPipelineRecord, version: versionReadingDocumentOf(reading) };
}

function draftAnswerOf(reading: BoardPipelineDraftReading): PipelineDraftAnswerDocument {
  return { pipelineRecordVersion: PAGE_CONTRACT_VERSIONS.gaiaPipelineRecord, draft: draftReadingDocumentOf(reading) };
}

function commandResultOut(result: BoardPipelineRecordCommandResult): BoardPipelineRecordCommandResultDocument {
  if ('version' in result) return { kind: result.kind, version: versionOut(result.version) };
  if (result.kind === 'pipeline-update') return { kind: result.kind, draft: draftOut(result.draft) };
  return { kind: result.kind, draft: result.draft === null ? null : draftOut(result.draft) };
}

function refusalPlaceOut(place: BoardPipelineDraftRefusalPlace): BoardPipelineDraftRefusalPlaceDocument {
  return { row: place.row === null ? null : rowReferenceOut(place.row), field: place.field };
}

export const PipelineRecordDocumentMapUtil = {
  boardRecordOut,
  hookOut,
  phasesOut,
  versionsAnswerOf,
  versionAnswerOf,
  draftAnswerOf,
  commandResultOut,
  refusalPlaceOut,
  rowReferenceOut,
} as const;
