/**
 * Maps Gaia's pipeline record out to the page's contract, key by key, so a key the model gains reaches the page only when the contract names
 * it: the board's part, the answers of the three routes of the record, a command's result and a refused edit's place.
 */
import type {
  BoardAgentStepDocument,
  BoardDeliversEntryDocument,
  BoardAppliedPipelineVersionDocument,
  BoardGateDefinitionDocument,
  BoardGateStepDocument,
  BoardNetworkReachDocument,
  BoardPipelineDraftDocument,
  BoardPipelineDraftReadingDocument,
  BoardPipelineDraftRefusalPlaceDocument,
  BoardPipelineDraftStandingDocument,
  BoardPipelineRecordCommandResultDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPipelineRecordDocument,
  BoardPipelineVersionDocument,
  BoardPipelineVersionReadingDocument,
  BoardPipelineVersionsDocument,
  BoardPipelineVersionSummaryDocument,
  BoardPrepareStepDefinitionDocument,
  BoardRowReferenceDocument,
  BoardUnreadablePipelineRecordDocument,
  PipelineDraftAnswerDocument,
  PipelineVersionAnswerDocument,
  PipelineVersionsAnswerDocument,
} from '../../../page/@types/board/BoardPipelineRecordDocuments.ts';
import type {
  BoardAgentStep,
  BoardDeliversEntry,
  BoardAppliedPipelineVersion,
  BoardGateDefinition,
  BoardGateStep,
  BoardNetworkReach,
  BoardPipelineDraft,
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
  BoardRowReference,
  BoardUnreadablePipelineRecord,
} from '../../shared/@types/board/BoardPipelineRecord.ts';
import { PAGE_CONTRACT_VERSIONS } from '../../shared/constants/PageContractVersions.ts';

function deliversEntryOut(entry: BoardDeliversEntry): BoardDeliversEntryDocument {
  const { expects } = entry;
  return { fileName: entry.fileName, expects: expects.kind === 'exactly-one' ? { kind: 'exactly-one' } : { kind: expects.kind, atMost: expects.atMost } };
}

function agentStepOut(step: BoardAgentStep): BoardAgentStepDocument {
  return {
    name: step.name, model: step.model, effort: step.effort, delivers: step.delivers.map(deliversEntryOut)
  };
}

function gateStepOut(step: BoardGateStep): BoardGateStepDocument {
  return { name: step.name, placedGateIds: step.placedGateIds };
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

function definitionOut(definition: BoardPipelineRecordDefinition): BoardPipelineRecordDefinitionDocument {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  return {
    ticketPhase: {
      route:          ticketPhase.route,
      spec:           agentStepOut(ticketPhase.spec),
      specApproval:   { name: ticketPhase.specApproval.name, enabled: ticketPhase.specApproval.enabled },
      plan:           agentStepOut(ticketPhase.plan),
      planApproval:   { name: ticketPhase.planApproval.name, enabled: ticketPhase.planApproval.enabled },
      ticket:         agentStepOut(ticketPhase.ticket),
      ticketApproval: { name: ticketPhase.ticketApproval.name, enabled: ticketPhase.ticketApproval.enabled },
    },
    buildPhase:  { builder: agentStepOut(buildPhase.builder), buildGates: gateStepOut(buildPhase.buildGates) },
    reviewPhase: {
      enabled:     reviewPhase.enabled,
      reviewGates: gateStepOut(reviewPhase.reviewGates),
      reviewer:    agentStepOut(reviewPhase.reviewer),
      reReview:    { ...agentStepOut(reviewPhase.reReview), thresholdLines: reviewPhase.reReview.thresholdLines },
    },
    mergePhase: {
      codeApprover: mergePhase.codeApprover,
      codeApproval: { name: mergePhase.codeApproval.name },
      airlockMerge: { ...gateStepOut(mergePhase.airlockMerge), reReviewAfterConflictThresholdLines: mergePhase.airlockMerge.reReviewAfterConflictThresholdLines },
    },
    gates:                 definition.gates.map(gateDefinitionOut),
    prepareSteps:          definition.prepareSteps.map(prepareStepDefinitionOut),
    ticketArtifactStorage: { adapterId: definition.ticketArtifactStorage.adapterId },
  };
}

function versionSummaryOut(summary: BoardPipelineVersionSummary): BoardPipelineVersionSummaryDocument {
  return {
    versionNumber:  summary.versionNumber,
    appliedAt:      summary.appliedAt,
    application:    summary.application,
    appliedThrough: summary.appliedThrough,
    rolledBackTo:   summary.rolledBackTo,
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
    case 'gate':
      return { kind: 'gate', gateId: row.gateId };
    case 'prepare-step':
      return { kind: 'prepare-step', prepareStepId: row.prepareStepId };
    case 'phase':
      return { kind: 'phase', phase: row.phase };
  }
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
      rows:         change.rows.map(rowReferenceOut),
      at:           change.at,
    })),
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

function boardRecordOut(record: BoardPipelineRecord): BoardPipelineRecordDocument {
  return { appliedVersion: appliedVersionOut(record.appliedVersion), draft: draftStandingOut(record.draft) };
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
  switch (result.kind) {
    case 'pipeline-edit':
    case 'pipeline-edit-check':
    case 'pipeline-discard':
      return { kind: result.kind, draft: result.draft === null ? null : draftOut(result.draft) };
    case 'pipeline-update':
    case 'pipeline-rollback':
      return { kind: result.kind, version: versionOut(result.version) };
  }
}

function refusalPlaceOut(place: BoardPipelineDraftRefusalPlace): BoardPipelineDraftRefusalPlaceDocument {
  return { row: place.row === null ? null : rowReferenceOut(place.row), field: place.field };
}

export const PipelineRecordDocumentMapUtil = {
  boardRecordOut,
  versionsAnswerOf,
  versionAnswerOf,
  draftAnswerOf,
  commandResultOut,
  refusalPlaceOut,
} as const;
