/**
 * The pipeline record mapped into the contract: a definition, the applied versions, the one draft with its count of changes, the board
 * document's part of them and a draft command's result. A record forge cannot read maps to its verdict, a malformed one with its sentence.
 */
import type {
  AgentStepDocument,
  BoardPipelineRecordDocument,
  DeliversEntryDocument,
  DraftChangeDocument,
  GateDefinitionDocument,
  GateStepDocument,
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
  PrepareStepDefinitionDocument,
  RowReferenceDocument,
  UnreadablePipelineRecordDocument
} from 'forge-contracts/PipelineRecordDocuments';

import type {
  AgentStep,
  DeliversEntry,
  DraftChange,
  DraftEditKind,
  GateDefinition,
  GateStep,
  NetworkReach,
  PipelineDefinition,
  PipelineDraftRecord,
  PipelineVersionRecord,
  PrepareStep,
  RowReference
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineDraftSummaryFacts, PipelineRecordFacts, UnreadablePipelineRecordFacts } from '../../../domain/tracker-model/@types/PipelineFacts.ts';
import type {
  PipelineDraftReading,
  PipelineVersionReading,
  PipelineVersionsReading,
  UnreadablePipelineRecordReading
} from '../../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { PipelineProblemWording } from '../../pipeline/PipelineProblemWording.ts';

/** Whether a draft differs from its base, which only the Board can judge. */
export type DraftDiffersOf = (draft: Readonly<PipelineDraftRecord>) => boolean;

function deliversEntryOf(entry: Readonly<DeliversEntry>): DeliversEntryDocument {
  const { expects } = entry;
  return { fileName: entry.fileName, expects: expects.kind === 'exactly-one' ? { kind: 'exactly-one' } : { kind: expects.kind, atMost: expects.atMost } };
}

function agentStepOf(step: Readonly<AgentStep>): AgentStepDocument {
  return {
    name: step.name, model: step.model, effort: step.effort, delivers: step.delivers.map(deliversEntryOf)
  };
}

function gateStepOf(step: Readonly<GateStep>): GateStepDocument {
  return { name: step.name, placedGateIds: [...step.placedGateIds] };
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

function definitionOf(definition: Readonly<PipelineDefinition>): PipelineRecordDefinitionDocument {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  return {
    ticketPhase: {
      route:          ticketPhase.route,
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
      codeApprover: mergePhase.codeApprover,
      codeApproval: { name: mergePhase.codeApproval.name },
      airlockMerge: {
        ...gateStepOf(mergePhase.airlockMerge),
        reReviewAfterConflictThresholdLines: mergePhase.airlockMerge.reReviewAfterConflictThresholdLines,
      },
    },
    gates:                 definition.gates.map(gateOf),
    prepareSteps:          definition.prepareSteps.map(prepareStepOf),
    ticketArtifactStorage: { adapterId: definition.ticketArtifactStorage.adapterId },
  };
}

function versionSummaryOf(version: Readonly<PipelineVersionRecord>): PipelineVersionSummaryDocument {
  return {
    versionNumber:  version.versionNumber,
    appliedAt:      version.appliedAt,
    appliedBy:      version.appliedBy,
    application:    version.application,
    appliedThrough: version.appliedThrough,
    rolledBackTo:   version.rolledBackTo ?? null,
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

/** The contract serves no hook yet, so a change's hook rows and hook edits are left out of it. */
function rowsOf(rows: readonly RowReference[]): RowReferenceDocument[] {
  return rows.flatMap((row) => (row.kind === 'hook' ? [] : [rowOf(row)]));
}

function editKindIsServed(editKind: DraftEditKind): editKind is DraftChangeDocument['editKinds'][number] {
  return editKind !== 'add-hook' && editKind !== 'save-hook' && editKind !== 'move-hook' && editKind !== 'remove-hook';
}

function rowOf(row: Readonly<Exclude<RowReference, { kind: 'hook' }>>): RowReferenceDocument {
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

function changeOf(change: Readonly<DraftChange>): DraftChangeDocument {
  return {
    changeNumber: change.changeNumber,
    by:           change.by,
    through:      change.through,
    editKinds:    change.editKinds.filter(editKindIsServed),
    rows:         rowsOf(change.rows),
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

function draftOf(draft: Readonly<PipelineDraftRecord>, differs: boolean): PipelineDraftDocument {
  return { ...draftSummaryOf(draft, differs), definition: definitionOf(draft.definition), changes: draft.changes.map(changeOf) };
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

function boardPipelineRecordOf(record: PipelineRecordFacts): BoardPipelineRecordDocument {
  const { appliedVersion, draft } = record;
  return {
    appliedVersion: appliedVersion.verdict === 'readable'
      ? { readingVerdict: 'readable', version: versionOf(appliedVersion.version) }
      : appliedVersion.verdict === 'absent' ? { readingVerdict: 'absent' } : unreadableOf(appliedVersion),
    draft: draft.verdict === 'readable'
      ? { readingVerdict: 'readable', draft: draftSummaryDocumentOf(draft.summary) }
      : draft.verdict === 'absent' ? { readingVerdict: 'absent' } : unreadableOf(draft),
  };
}

/** What a draft command left: the draft as the Board judges it now, or the version it applied. */
export type PipelineRecordCommandOutcome =
  | { kind: 'pipeline-edit' | 'pipeline-edit-check' | 'pipeline-discard'; draft: Readonly<PipelineDraftRecord> | null }
  | { kind: 'pipeline-update' | 'pipeline-rollback'; version: Readonly<PipelineVersionRecord> };

function commandResultOf(outcome: PipelineRecordCommandOutcome, draftDiffersOf: DraftDiffersOf): PipelineRecordCommandResultDocument {
  switch (outcome.kind) {
    case 'pipeline-update':
    case 'pipeline-rollback':
      return { kind: outcome.kind, version: versionOf(outcome.version) };
    default:
      return { kind: outcome.kind, draft: outcome.draft === null ? null : draftOf(outcome.draft, draftDiffersOf(outcome.draft)) };
  }
}

export const PipelineRecordMappingUtil = Object.freeze({
  boardPipelineRecordOf,
  commandResultOf,
  definitionOf,
  deliversEntryOf,
  draftReadingOf,
  versionOf,
  versionReadingOf,
  versionsOf,
});
