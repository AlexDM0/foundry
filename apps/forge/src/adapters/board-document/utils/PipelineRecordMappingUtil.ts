/**
 * The pipeline record mapped into the contract: a definition with its hooks, the applied versions, the one draft with its count of changes,
 * the board document's part of them with the rules of a new hook, and a draft command's result. A record forge cannot read maps to its
 * verdict, a malformed one with its sentence.
 */
import type {
  AgentHookFieldsDocument,
  AgentStepDocument,
  BoardPipelineRecordDocument,
  ContextEntryDocument,
  DeliversEntryDocument,
  DraftChangeDocument,
  GateDefinitionDocument,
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
  PrepareStepDefinitionDocument,
  RowReferenceDocument,
  ScriptHookFieldsDocument,
  UnreadablePipelineRecordDocument,
  WhenItSaysNoDocument
} from 'forge-contracts/PipelineRecordDocuments';

import type { HookPointName } from '../../../domain/tracker-model/@types/HookPoint.ts';
import type {
  AgentHook,
  AgentStep,
  ContextEntry,
  DeliversEntry,
  DraftChange,
  GateDefinition,
  GateStep,
  Hook,
  HookPointLists,
  NetworkReach,
  PipelineDefinition,
  PipelineDraftRecord,
  PipelineVersionRecord,
  PrepareStep,
  RowReference,
  ScriptHook,
  WhenItSaysNo
} from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineDraftSummaryFacts, PipelineRecordFacts, UnreadablePipelineRecordFacts } from '../../../domain/tracker-model/@types/PipelineFacts.ts';
import type {
  PipelineDraftReading,
  PipelineVersionReading,
  PipelineVersionsReading,
  UnreadablePipelineRecordReading
} from '../../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { DEFAULT_HOOK_RETURN_COUNT } from '../../../domain/tracker-model/constants/PipelineDefaults.ts';
import { HookPointStateUtil }        from '../../../domain/tracker-model/utils/HookPointStateUtil.ts';
import { HookRulesUtil }             from '../../../domain/tracker-model/utils/HookRulesUtil.ts';
import { PipelineDefinitionUtil }    from '../../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { PipelineProblemWording }    from '../../pipeline/PipelineProblemWording.ts';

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

/** The contract carries no file forge keeps yet, so such an entry is left out of what it shows. */
function contextEntriesOf(entries: readonly ContextEntry[]): ContextEntryDocument[] {
  return entries.flatMap((entry): ContextEntryDocument[] => {
    if (entry.kind === 'kept-by-forge') return [];
    return [entry.kind === 'delivered-file' ? { kind: 'delivered-file', fileName: entry.fileName } : { kind: 'constitution' }];
  });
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

function hookOf(hook: Readonly<Hook>): HookDocument {
  return hook.workDoneBy === 'agent' ? { hookId: hook.hookId, ...agentHookFieldsOf(hook) } : { hookId: hook.hookId, ...scriptHookFieldsOf(hook) };
}

function hookPointsOf(hookPoints: Readonly<HookPointLists>): HookPointListsDocument {
  // The contract carries no hook done by User yet, so such a hook is left out of what it shows.
  return HookPointStateUtil.byHookPoint((hookPoint) => hookPoints[hookPoint].flatMap((hook) => (hook.workDoneBy === 'you' ? [] : [hookOf(hook)])));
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
    hookPoints:            hookPointsOf(definition.hookPoints),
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

function rowOf(row: Readonly<RowReference>): RowReferenceDocument {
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
    rows:         change.rows.map(rowOf),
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

/** A new hook's fields with no name, as the dialog starts them. */
function unnamedOf<Fields extends HookFieldsDocument>(fields: Fields): Omit<Fields, 'name'> {
  const { name: _named, ...unnamed } = fields;
  return unnamed;
}

/** A new agent hook as forge starts one, with no name: it allows every hook point, so a probe changes one choice at a time. */
function newAgentHookOf(): Omit<AgentHook, 'hookId'> {
  return PipelineDefinitionUtil.newHookFieldsOf('agent', '') as Omit<AgentHook, 'hookId'>;
}

function newScriptHookOf(): Omit<ScriptHook, 'hookId'> {
  return PipelineDefinitionUtil.newHookFieldsOf('script', '') as Omit<ScriptHook, 'hookId'>;
}

/** Whether forge's own placement rules let a new agent hook with this one choice stand at the hook point. */
function placementIsAllowed(hookPoint: HookPointName, choice: Partial<Pick<AgentHook, 'codeAccess' | 'whenItSaysNo'>>): boolean {
  const probe: AgentHook = { ...newAgentHookOf(), ...choice, hookId: 'hook-1' };
  return HookRulesUtil.placementProblemOf(probe, hookPoint, 'hook') === null;
}

function offersAtOf(hookPoint: HookPointName): HookPointOffersDocument {
  return {
    readsTheCode:   placementIsAllowed(hookPoint, { codeAccess: 'snapshot' }),
    changesTheCode: placementIsAllowed(hookPoint, { codeAccess: 'worktree' }),
    returnsTheWork: placementIsAllowed(hookPoint, { whenItSaysNo: { kind: 'returns-the-work', atMostTimes: DEFAULT_HOOK_RETURN_COUNT } }),
    haltsForYou:    placementIsAllowed(hookPoint, { whenItSaysNo: { kind: 'halts-for-you' } }),
  };
}

function hookRulesOf(): HookRulesDocument {
  return {
    newAgentHook:      unnamedOf(agentHookFieldsOf(newAgentHookOf())),
    newScriptHook:     unnamedOf(scriptHookFieldsOf(newScriptHookOf())),
    returnCount:       DEFAULT_HOOK_RETURN_COUNT,
    offersAtHookPoint: HookPointStateUtil.byHookPoint(offersAtOf),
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
    hookRules: hookRulesOf(),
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
  hookOf,
  hookRulesOf,
  versionOf,
  versionReadingOf,
  versionsOf,
});
