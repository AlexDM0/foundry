/**
 * Maps the pipeline facts of a forge's board document, its shape already checked, into Gaia's `BoardPipelineFacts`: the stored pipeline,
 * the open setup with its Apply refusal, the flow, the gates' runs and marks, the step run times and the history.
 */
import type {
  AgentPairDocument,
  AgentStepSettingsDocument,
  BoardAppliedPipelineDocument,
  ConditionalReReviewDocument,
  BoardPipelineFlowDocument,
  BoardPipelineHistoryEntryDocument,
  BoardPipelineSetupDocument,
  ConstitutionDraftDocument,
  PipelineCheckDocument,
  PipelineDefinitionDocument,
  PipelineDraftEditDocument,
  PipelineGateDocument,
  PipelineGateRowDocument,
  PipelineReviewDocument,
  PipelineSetupRecordDocument,
  PipelineSetupSummaryDocument,
  PipelineStepDocument,
  PipelineStepsDraftEditDocument,
  ResearchFindingDocument,
  SetupContinueHoldDocument,
  SetupQuestionDocument,
  SourceAnnotationDocument,
} from 'forge-contracts/BoardPipelineDocuments';
import type { DocumentReadingRule } from 'forge-contracts/BoardVocabulary';
import type { ForgeBoardDocument }  from 'forge-contracts/ForgeBoardDocument';

import type {
  BoardAgentPair,
  BoardAgentStepSettings,
  BoardAppliedPipeline,
  BoardBilling,
  BoardConditionalReReview,
  BoardConstitutionDraft,
  BoardDraftEdit,
  BoardGateRow,
  BoardPipelineCheck,
  BoardPipelineDefinition,
  BoardPipelineFacts,
  BoardPipelineFlow,
  BoardPipelineGate,
  BoardPipelineHistoryEntry,
  BoardPipelineReview,
  BoardPipelineSetup,
  BoardPipelineStep,
  BoardResearchFinding,
  BoardSetupContinueHold,
  BoardSetupQuestion,
  BoardSetupRecord,
  BoardSetupSummary,
  BoardSourceAnnotation,
  BoardStepsDraftEdit,
} from '../../../shared/@types/board/BoardPipeline.ts';
import { BoardAgentMapUtil }     from './BoardAgentMapUtil.ts';
import { BoardMapUtil }          from './BoardMapUtil.ts';
import { PipelineRecordMapUtil } from './PipelineRecordMapUtil.ts';
import { VocabularyMapUtil }     from './VocabularyMapUtil.ts';

const VOCABULARIES = VocabularyMapUtil.vocabularies;

function agentPairOf(pair: AgentPairDocument): BoardAgentPair {
  return { model: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.agentModel, pair.model), effort: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.agentEffort, pair.effort) };
}

function stepOf(step: PipelineStepDocument): BoardPipelineStep {
  return { name: step.name, run: step.run, runsIn: step.in ?? null };
}

function gateOf(gate: PipelineGateDocument): BoardPipelineGate {
  return {
    name:    gate.name,
    run:     gate.run,
    fix:     gate.fix ?? null,
    runsIn:  gate.in ?? null,
    network: gate.network ?? [],
    writes:  gate.writes ?? [],
  };
}

/** Present only where the step names the documents it reads, so a pipeline without them reads as before. */
function documentReadingRulesOf(settings: AgentStepSettingsDocument): Pick<BoardAgentStepSettings, 'documents'> {
  if (settings.documents === undefined) return {};
  const readingRuleOf = (rule: DocumentReadingRule) => VocabularyMapUtil.gaiaValueOf(VOCABULARIES.documentReadingRule, rule);
  return { documents: VocabularyMapUtil.partiallyKeyedRecordOf(VOCABULARIES.ticketDocumentKind, settings.documents, readingRuleOf) };
}

function agentStepSettingsOf(settings: AgentStepSettingsDocument): BoardAgentStepSettings {
  return {
    model:        settings.model === undefined ? null : VocabularyMapUtil.gaiaValueOf(VOCABULARIES.agentModel, settings.model),
    effort:       settings.effort === undefined ? null : VocabularyMapUtil.gaiaValueOf(VOCABULARIES.agentEffort, settings.effort),
    instructions: settings.instructions?.map(BoardMapUtil.instructionOf) ?? null,
    ...documentReadingRulesOf(settings),
  };
}

function reReviewOf(reReview: ConditionalReReviewDocument | undefined): BoardConditionalReReview | null {
  return reReview === undefined ? null : { thresholdLines: reReview.thresholdLines };
}

function reviewOf(review: PipelineReviewDocument): BoardPipelineReview {
  return { name: review.name, reReview: reReviewOf(review.reReview) };
}

function phaseOrdersOf(phases: PipelineDefinitionDocument['phases']): BoardPipelineDefinition['phases'] {
  return VocabularyMapUtil.keyedRecordOf(VOCABULARIES.gatePhase, phases, (names) => names);
}

function billingOf(billing: NonNullable<PipelineDefinitionDocument['billing']>): BoardBilling {
  if (billing.mode === 'subscription') return { mode: 'subscription' };
  return { mode: 'api', maximumBudgetDollars: billing.maxBudgetUsd ?? null };
}

function pipelineDefinitionOf(pipeline: PipelineDefinitionDocument): BoardPipelineDefinition {
  return {
    version:          pipeline.version,
    prepare:          pipeline.prepare.map(stepOf),
    gates:            pipeline.gates.map(gateOf),
    phases:           phaseOrdersOf(pipeline.phases),
    review:           pipeline.review === undefined ? null : reviewOf(pipeline.review),
    airlock:          pipeline.airlock === undefined ? null : { reReview: reReviewOf(pipeline.airlock.reReview) },
    constitutionPath: pipeline.constitution?.path ?? null,
    agents:           VocabularyMapUtil.partiallyKeyedRecordOf(VOCABULARIES.pipelineAgentRole, pipeline.agents, agentStepSettingsOf),
    approvals:        VocabularyMapUtil.partiallyKeyedRecordOf(VOCABULARIES.pipelineApproval, pipeline.approvals, (isOn) => isOn),
    billing:          pipeline.billing === undefined ? null : billingOf(pipeline.billing),
    agent:            pipeline.agent === undefined ? null : BoardAgentMapUtil.pipelineAgentOf(pipeline.agent),
    tools:            pipeline.tools === undefined ? null : pipeline.tools.map((tool) => ({ name: tool.name, path: tool.path })),
    reach:            pipeline.reach ?? [],
    ...pipeline.ticketWriting === undefined ? {} : { ticketWriting: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.ticketWritingRoute, pipeline.ticketWriting) },
  };
}

function appliedPipelineOf(applied: BoardAppliedPipelineDocument): BoardAppliedPipeline {
  switch (applied.readingVerdict) {
    case 'absent':
      return { readingVerdict: 'absent' };
    case 'older':
      return { readingVerdict: 'older', fileText: applied.fileText };
    case 'malformed':
      return { readingVerdict: 'malformed', reason: applied.reason, fileText: applied.fileText };
    case 'readable':
      return {
        readingVerdict: 'readable',
        pipeline:       pipelineDefinitionOf(applied.pipeline),
        contentHash:    applied.contentHash,
        fileText:       applied.fileText,
        application:    applied.application === null ? null : {
          appliedRevision:    applied.application.appliedRevision,
          appliedAt:          applied.application.appliedAt,
          constitutionCommit: applied.application.constitutionCommit,
        },
      };
  }
}

function researchFindingOf(finding: ResearchFindingDocument): BoardResearchFinding {
  return {
    findingId:   finding.findingId,
    topic:       VocabularyMapUtil.gaiaValueOf(VOCABULARIES.findingTopic, finding.topic),
    label:       finding.label,
    value:       finding.value,
    sourcePaths: finding.sourcePaths,
    script:      finding.script === null ? null : {
      name:          finding.script.name,
      run:           finding.script.run,
      meaning:       finding.script.meaning,
      gateCandidate: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.gateCandidacy, finding.script.gateCandidate),
      needs:         finding.script.needs,
    },
    needsRecheck: finding.needsRecheck,
  };
}

function setupQuestionOf(question: SetupQuestionDocument): BoardSetupQuestion {
  return {
    questionId: question.questionId,
    step:       VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupQuestionStep, question.step),
    subject:    question.subject === null ? null : {
      kind:      VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupQuestionSubjectKind, question.subject.kind),
      reference: question.subject.reference,
    },
    question:    question.question,
    context:     question.context,
    options:     question.options.map(BoardMapUtil.questionOptionOf),
    recommended: question.recommended,
    multiple:    question.multiple,
    answer:      BoardMapUtil.questionAnswerOf(question.answer),
  };
}

function sourceAnnotationOf(annotation: SourceAnnotationDocument): BoardSourceAnnotation {
  return {
    lineText:   annotation.lineText,
    occurrence: annotation.occurrence,
    kind:       VocabularyMapUtil.gaiaValueOf(VOCABULARIES.sourceAnnotationKind, annotation.kind),
    path:       annotation.path,
  };
}

function constitutionDraftOf(draft: ConstitutionDraftDocument | null): BoardConstitutionDraft | null {
  if (draft === null) return null;
  return {
    markdown:    draft.markdown,
    annotations: draft.annotations.map(sourceAnnotationOf),
    draftedFrom: {
      contributing:     draft.draftedFrom.contributing,
      research:         draft.draftedFrom.research,
      installedDefault: draft.draftedFrom.installedDefault,
    },
    revision: draft.revision,
  };
}

function checkOf(check: PipelineCheckDocument | null): BoardPipelineCheck | null {
  if (check === null) return null;
  return {
    draftRevision: check.draftRevision,
    gateNames:     check.gateNames,
    state:         VocabularyMapUtil.gaiaValueOf(VOCABULARIES.checkState, check.state),
    result:        check.result === null ? null : {
      snapshotCommit:     check.result.snapshotCommit,
      prepareFailedSteps: check.result.prepare.failedSteps,
      prepareOutput:      check.result.prepare.output,
      gates:              check.result.gates.map((gate) => ({
        name:    gate.name,
        verdict: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.checkedGateVerdict, gate.verdict),
        output:  gate.output,
      })),
    },
    reason: check.reason,
  };
}

function setupRecordOf(record: PipelineSetupRecordDocument): BoardSetupRecord {
  const { stepStates } = record;
  return {
    setupId:    record.setupId,
    mode:       VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupMode, record.mode),
    // The five steps forge 7.7 walks; its step states keep `agent` and `design` for older clients only.
    stepStates: {
      billing:      VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupStepState, stepStates.billing),
      research:     VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupStepState, stepStates.research),
      constitution: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupStepState, stepStates.constitution),
      pipeline:     VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupStepState, stepStates.pipeline),
      apply:        VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupStepState, stepStates.apply),
    },
    currentStep:     VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupStep, record.currentStep),
    shownStep:       VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupStep, record.shownStep),
    leftAt:          record.leftAt,
    agentNotFound:   record.agentNotFound === null ? null : { cause: record.agentNotFound.cause, programPath: record.agentNotFound.programPath },
    billing:         record.billing === null ? null : billingOf(record.billing),
    agent:           record.agent === null ? null : BoardAgentMapUtil.pipelineAgentOf(record.agent),
    tools:           record.tools.map(BoardAgentMapUtil.toolOf),
    agentJobId:      record.agentJobId,
    snapshotCommit:  record.snapshotCommit,
    readyToContinue: VocabularyMapUtil.gaiaValuesOf(VOCABULARIES.setupStep, record.readyToContinue),
    findings:        record.findings.map(researchFindingOf),
    questions:       record.questions.map(setupQuestionOf),
    constitution:    constitutionDraftOf(record.constitution),
    draft:           record.draft === null ? null : pipelineDefinitionOf(record.draft),
    draftRevision:   record.draftRevision,
    edits:           record.edits.map((edit) => ({
      editId:  edit.editId,
      by:      VocabularyMapUtil.gaiaValueOf(VOCABULARIES.editAuthor, edit.by),
      field:   edit.field,
      summary: edit.summary,
      undone:  edit.undone,
    })),
    replacesUnreadablePipeline: record.replacesUnreadablePipeline,
    check:                      checkOf(record.check),
  };
}

function setupSummaryOf(summary: PipelineSetupSummaryDocument): BoardSetupSummary {
  return {
    stackItemCount:                summary.stackItemCount,
    scriptCount:                   summary.scriptCount,
    answeredResearchQuestionCount: summary.answeredResearchQuestionCount,
    prepareStepCount:              summary.prepareStepCount,
    gateCountByPhase:              VocabularyMapUtil.keyedRecordOf(VOCABULARIES.gatePhase, summary.gateCountByPhase, (count) => count),
    userEditsKeptCount:            summary.userEditsKeptCount,
  };
}

function stepsDraftEditOf(edit: PipelineStepsDraftEditDocument): BoardStepsDraftEdit {
  switch (edit.target) {
    case 'gate':
      return { target: 'gate', name: edit.name, value: edit.value === null ? null : gateOf(edit.value) };
    case 'phase-order':
      return { target: 'phase-order', phase: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.gatePhase, edit.phase), names: edit.names };
    case 'prepare':
      return { target: 'prepare', name: edit.name, value: edit.value === null ? null : stepOf(edit.value) };
    case 'prepare-order':
      return { target: 'prepare-order', names: edit.names };
    case 'review':
      return { target: 'review', value: edit.value === null ? null : reviewOf(edit.value) };
    case 'constitution':
      return { target: 'constitution', constitutionPath: edit.value?.path ?? null };
  }
}

function draftEditOf(edit: PipelineDraftEditDocument): BoardDraftEdit {
  switch (edit.target) {
    case 'tools':
      return { target: 'tools', value: edit.value === null ? null : edit.value.map(BoardAgentMapUtil.toolRequestOf) };
    case 'role':
      return {
        target: 'role',
        role:   VocabularyMapUtil.gaiaValueOf(VOCABULARIES.pipelineAgentRole, edit.role),
        value:  edit.value === null ? null : agentStepSettingsOf(edit.value),
      };
    case 'airlock':
      return {
        target: 'airlock',
        value:  edit.value === null ? null : { reReview: reReviewOf(edit.value.reReview) },
      };
    case 'approval':
      return { target: 'approval', approval: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.pipelineApproval, edit.approval), value: edit.value };
    case 'ticket-writing':
      return { target: 'ticket-writing', value: VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.ticketWritingRoute, edit.value) };
    default:
      return stepsDraftEditOf(edit);
  }
}

function continueHoldOf(hold: SetupContinueHoldDocument | null): BoardSetupContinueHold | null {
  if (hold === null) return null;
  switch (hold.kind) {
    case 'questions-open':
      return { kind: 'questions-open', count: hold.count };
    case 'api-key-not-set':
      return { kind: 'api-key-not-set', keyVariableName: hold.keyVariableName };
    default:
      return { kind: VOCABULARIES.setupContinueHoldKind[hold.kind] };
  }
}

function pipelineSetupOf(setup: BoardPipelineSetupDocument | null): BoardPipelineSetup | null {
  if (setup === null) return null;
  return {
    record:               setupRecordOf(setup.record),
    summary:              setupSummaryOf(setup.summary),
    openQuestionCount:    setup.openQuestionCount,
    agentJobState:        VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.jobState, setup.agentJobState),
    mainMovedByCommits:   setup.mainMovedByCommits,
    constitutionMarkdown: setup.constitutionMarkdown,
    constitutionOutline:  setup.constitutionOutline === null ? null : { sectionCount: setup.constitutionOutline.sectionCount, ruleCount: setup.constitutionOutline.ruleCount },
    annotations:          setup.annotations.map(sourceAnnotationOf),
    readByRoles:          VocabularyMapUtil.gaiaValuesOf(VOCABULARIES.pipelineAgentRole, setup.readByRoles),
    applyState:           setup.applyState === null ? null : {
      draftRevision:       setup.applyState.draftRevision,
      resumesBoard:        setup.applyState.resumesBoard,
      state:               VocabularyMapUtil.gaiaValueOf(VOCABULARIES.applyRequestState, setup.applyState.state),
      reason:              VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.applyRequestReason, setup.applyState.reason),
      blockingFiles:       setup.applyState.blockingFiles,
      ticketIdHoldingMain: setup.applyState.ticketIdHoldingMain,
    },
    applyRefusal: setup.applyRefusal === null ? null : BoardMapUtil.refusalOf(setup.applyRefusal),
    continueHold: continueHoldOf(setup.continueHold),
    billingKey:   setup.billingKey === null ? null : { keyVariableName: setup.billingKey.keyVariableName, isSet: setup.billingKey.isSet },
    apply:        { committedPaths: setup.apply.committedPaths, storageAdapterId: setup.apply.ticketArtifactStorage?.adapterId ?? null },
  };
}

function gateRowOf(row: PipelineGateRowDocument): BoardGateRow {
  return {
    rowKind:      VocabularyMapUtil.gaiaValueOf(VOCABULARIES.gateRowKind, row.rowKind),
    name:         row.name,
    run:          row.run,
    fix:          row.fix,
    runsIn:       row.in,
    network:      row.network,
    alsoInPhases: VocabularyMapUtil.gaiaValuesOf(VOCABULARIES.gatePhase, row.alsoInPhases),
    mark:         VocabularyMapUtil.gaiaValueOf(VOCABULARIES.pipelineNodeMark, row.mark),
  };
}

function flowShapeOf(flow: BoardPipelineFlowDocument): Pick<BoardPipelineFlow, 'nodes' | 'edges' | 'insertSlots' | 'gateRows'> {
  return {
    nodes: flow.nodes.map((node) => ({
      nodeId:             node.nodeId,
      nodeKind:           VocabularyMapUtil.gaiaValueOf(VOCABULARIES.pipelineNodeKind, node.nodeKind),
      role:               VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.pipelineAgentRole, node.role),
      settings:           node.settings === null ? null : agentPairOf(node.settings),
      instructionEntries: node.instructionEntries.map((resolved) => ({
        entry:       BoardMapUtil.instructionOf(resolved.entry),
        fileName:    resolved.fileName,
        readByRoles: VocabularyMapUtil.gaiaValuesOf(VOCABULARIES.pipelineAgentRole, resolved.readByRoles),
        text:        resolved.text,
        textIsCut:   resolved.textIsCut,
      })),
      derivedFrom:    VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.derivedSettingsSource, node.derivedFrom),
      mergePlacement: VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.mergePlacement, node.mergePlacement),
      phase:          VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.gatePhase, node.phase),
      conditional:    node.conditional,
      thresholdLines: node.thresholdLines,
      switchState:    VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.switchState, node.switchState),
      gateChips:      node.gateChips.map((chip) => ({ gateName: chip.gateName, mark: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.pipelineNodeMark, chip.mark) })),
      mark:           VocabularyMapUtil.gaiaValueOf(VOCABULARIES.pipelineNodeMark, node.mark),
      dialogTarget:   VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.nodeDialogTarget, node.dialogTarget),
      questionIds:    node.questionIds,
    })),
    edges: flow.edges.map((edge) => ({
      from:      edge.from,
      to:        edge.to,
      tone:      VocabularyMapUtil.gaiaValueOf(VOCABULARIES.edgeTone, edge.tone),
      labelKind: VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.edgeLabelKind, edge.labelKind),
      active:    edge.active,
    })),
    insertSlots: flow.insertSlots.map((slot) => ({
      slotId:       slot.slotId,
      after:        slot.after,
      offeredSteps: VocabularyMapUtil.gaiaValuesOf(VOCABULARIES.insertableStep, slot.offeredSteps),
    })),
    gateRows: VocabularyMapUtil.keyedRecordOf(VOCABULARIES.gatePhase, flow.gateRows, (rows) => rows.map(gateRowOf)),
  };
}

function pipelineFlowOf(flow: BoardPipelineFlowDocument | null): BoardPipelineFlow | null {
  if (flow === null) return null;
  return {
    ...flowShapeOf(flow),
    occupants: flow.occupants.map((occupant) => ({
      occupantKind: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.occupantKind, occupant.occupantKind),
      occupantId:   occupant.occupantId,
      nodeId:       occupant.nodeId,
      jobId:        occupant.jobId,
      since:        occupant.since,
    })),
    changeList: flow.changeList.map((change) => ({
      field:      change.field,
      changeKind: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.changeKind, change.changeKind),
      editId:     change.editId,
    })),
    ticketIdsInFlight: flow.ticketIdsInFlight,
    toolbarStage:      VocabularyMapUtil.gaiaValueOf(VOCABULARIES.flowStage, flow.toolbarStage),
  };
}

function historyEntryOf(entry: BoardPipelineHistoryEntryDocument): BoardPipelineHistoryEntry {
  switch (entry.kind) {
    case 'pipeline-gate-added':
    case 'pipeline-prepare-step-set':
      return {
        kind: entry.kind, at: entry.at, name: entry.fields.name, run: entry.fields.run
      };
    case 'pipeline-gate-removed':
      return { kind: 'pipeline-gate-removed', at: entry.at, name: entry.fields.name };
    case 'pipeline-gates-none':
      return { kind: 'pipeline-gates-none', at: entry.at };
    case 'pipeline-gates-ordered':
      return {
        kind: 'pipeline-gates-ordered', at: entry.at, phase: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.gatePhase, entry.fields.phase), names: entry.fields.names
      };
    case 'pipeline-approval-set':
      return {
        kind: 'pipeline-approval-set', at: entry.at, approval: entry.fields.approval, state: entry.fields.state
      };
    case 'pipeline-assistant-set':
      return { kind: 'pipeline-assistant-set', at: entry.at, state: entry.fields.state };
    case 'pipeline-setup-opened':
      return {
        kind:                       'pipeline-setup-opened',
        at:                         entry.at,
        setupId:                    entry.setupId,
        mode:                       VocabularyMapUtil.gaiaValueOf(VOCABULARIES.setupMode, entry.fields.mode),
        replacesUnreadablePipeline: entry.fields.replacesUnreadablePipeline,
      };
    case 'pipeline-draft-discarded':
      return {
        kind: 'pipeline-draft-discarded', at: entry.at, setupId: entry.setupId, revision: entry.fields.revision
      };
    case 'pipeline-setup-discarded':
      return { kind: 'pipeline-setup-discarded', at: entry.at, setupId: entry.setupId };
    case 'hephaestus-set':
      return { kind: 'hephaestus-set', at: entry.at, state: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.hephaestusSetting, entry.fields.state) };
  }
}

function pipelineFactsOf(document: ForgeBoardDocument): BoardPipelineFacts {
  return {
    record:      PipelineRecordMapUtil.boardRecordOf(document.pipelineRecord),
    applied:     appliedPipelineOf(document.pipeline),
    setup:       pipelineSetupOf(document.pipelineSetup),
    flow:        pipelineFlowOf(document.pipelineFlow),
    profileRuns: document.profileRuns.map((run) => ({
      profileRunId:        run.profileRunId,
      gateId:              run.gateId,
      gateName:            run.gateName,
      phase:               VocabularyMapUtil.gaiaValueOf(VOCABULARIES.gatePhase, run.phase),
      state:               VocabularyMapUtil.gaiaValueOf(VOCABULARIES.profileRunState, run.state),
      elapsedMilliseconds: run.elapsedMilliseconds,
      cacheReport:         VocabularyMapUtil.nullableGaiaValueOf(VOCABULARIES.cacheReport, run.cacheReport),
    })),
    gateCacheMarks: document.gateCacheMarks.map((mark) => ({
      gateName:    mark.gateName,
      phase:       VocabularyMapUtil.gaiaValueOf(VOCABULARIES.gatePhase, mark.phase),
      cacheReport: VocabularyMapUtil.gaiaValueOf(VOCABULARIES.cacheReport, mark.cacheReport),
    })),
    stepRunTimes: document.stepRunTimes.map((runTime) => ({
      stepKind:        VocabularyMapUtil.gaiaValueOf(VOCABULARIES.stepKind, runTime.stepKind),
      stepName:        runTime.stepName,
      phase:           runTime.phase === undefined ? null : VocabularyMapUtil.gaiaValueOf(VOCABULARIES.gatePhase, runTime.phase),
      runMilliseconds: runTime.runMilliseconds,
      ending:          VocabularyMapUtil.gaiaValueOf(VOCABULARIES.stepEnding, runTime.ending),
      at:              runTime.at,
    })),
    history: document.pipelineHistory.map(historyEntryOf),
    choices: {
      models:  VocabularyMapUtil.gaiaValuesOf(VOCABULARIES.agentModel, document.pipelineChoices.models),
      efforts: VocabularyMapUtil.gaiaValuesOf(VOCABULARIES.agentEffort, document.pipelineChoices.efforts),
    },
    agentDefaults: agentPairOf(document.pipelineAgentDefaults),
  };
}

export const PipelineMapUtil = { pipelineFactsOf, draftEditOf } as const;
