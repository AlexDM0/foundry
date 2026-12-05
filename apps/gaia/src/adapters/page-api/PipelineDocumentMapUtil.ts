/**
 * Maps the pipeline part of Gaia's board model out to the page's board contract, key by key, so a key the model gains reaches the page only
 * when the contract names it. A refusal leaves with the forge's sentence unchanged (decision 45).
 */
import type {
  BoardAgentPairDocument,
  BoardApplyStateDocument,
  BoardBillingDocument,
  BoardCheckResultDocument,
  BoardConstitutionDraftDocument,
  BoardConstitutionOutlineDocument,
  BoardConstitutionSourcesDocument,
  BoardInstructionDocument,
  BoardPipelineCheckDocument,
  BoardPipelineFactsDocument,
  BoardPipelineSetupDocument,
  BoardResearchFindingDocument,
  BoardSetupQuestionDocument,
  BoardSetupRecordDocument,
  BoardSetupSummaryDocument,
  BoardSourceAnnotationDocument
} from '../../../page/@types/board/BoardPipelineDocuments.ts';
import type { BoardForgeRefusalDocument }                                from '../../../page/@types/board/BoardRelayDocuments.ts';
import type { BoardQuestionAnswerDocument, BoardQuestionOptionDocument } from '../../../page/@types/board/BoardTicketDocuments.ts';
import type { MarkdownRendering }                                        from '../../lib/markdown-render/MarkdownRenderer.ts';
import type {
  BoardAgentPair,
  BoardApplyState,
  BoardBilling,
  BoardCheckResult,
  BoardConstitutionDraft,
  BoardConstitutionOutline,
  BoardConstitutionSources,
  BoardInstruction,
  BoardPipelineCheck,
  BoardPipelineFacts,
  BoardPipelineSetup,
  BoardResearchFinding,
  BoardSetupQuestion,
  BoardSetupRecord,
  BoardSetupSummary,
  BoardSourceAnnotation
} from '../../shared/@types/board/BoardPipeline.ts';
import type { BoardRefusal }                             from '../../shared/@types/board/BoardRefusal.ts';
import type { BoardQuestionAnswer, BoardQuestionOption } from '../../shared/@types/board/BoardTicket.ts';
import { BoardAgentDocumentMapUtil }                     from './BoardAgentDocumentMapUtil.ts';
import { PipelineRecordDocumentMapUtil }                 from './PipelineRecordDocumentMapUtil.ts';

/** Each value of a record mapped, its keys kept. */
function recordOutOf<ModelValue, PageValue, Key extends string>(
  record: Readonly<Record<Key, ModelValue>>, pageValueOf: (modelValue: ModelValue) => PageValue,
): Readonly<Record<Key, PageValue>> {
  return Object.fromEntries(Object.entries<ModelValue>(record).map(([key, modelValue]) => [key, pageValueOf(modelValue)])) as Record<Key, PageValue>;
}

/** A forge's refusal as the page shows it: its code, its fields and the forge's sentence, byte for byte. */
function refusalOut(refusal: BoardRefusal): BoardForgeRefusalDocument {
  return {
    refusedBy: 'forge',
    code:      refusal.code,
    fields:    refusal.fields,
    text:      refusal.sentence,
  };
}

function agentPairOut(pair: BoardAgentPair): BoardAgentPairDocument {
  return { model: pair.model, effort: pair.effort };
}

function instructionOut(instruction: BoardInstruction): BoardInstructionDocument {
  switch (instruction.kind) {
    case 'constitution':
      return { kind: 'constitution' };
    case 'default-brief':
      return { kind: 'default-brief', role: instruction.role };
    case 'file':
      return { kind: 'file', path: instruction.path };
  }
}

function billingOut(billing: BoardBilling): BoardBillingDocument {
  return billing.mode === 'subscription' ? { mode: 'subscription' } : { mode: 'api', maximumBudgetDollars: billing.maximumBudgetDollars };
}

function researchFindingOut(finding: BoardResearchFinding): BoardResearchFindingDocument {
  return {
    findingId:   finding.findingId,
    topic:       finding.topic,
    label:       finding.label,
    value:       finding.value,
    sourcePaths: finding.sourcePaths,
    script:      finding.script === null ? null : {
      name:          finding.script.name,
      run:           finding.script.run,
      meaning:       finding.script.meaning,
      gateCandidate: finding.script.gateCandidate,
      needs:         finding.script.needs,
    },
    needsRecheck: finding.needsRecheck,
  };
}

function questionOptionOut(option: BoardQuestionOption): BoardQuestionOptionDocument {
  return { letter: option.letter, text: option.text };
}

function questionAnswerOut(answer: BoardQuestionAnswer | null): BoardQuestionAnswerDocument | null {
  if (answer === null) return null;
  if (answer.form === 'letters') return { form: 'letters', letters: answer.letters, answeredAt: answer.answeredAt };
  return { form: 'text', text: answer.text, answeredAt: answer.answeredAt };
}

function setupQuestionOut(question: BoardSetupQuestion): BoardSetupQuestionDocument {
  return {
    questionId:  question.questionId,
    step:        question.step,
    subject:     question.subject === null ? null : { kind: question.subject.kind, reference: question.subject.reference },
    question:    question.question,
    context:     question.context,
    options:     question.options.map(questionOptionOut),
    recommended: question.recommended,
    multiple:    question.multiple,
    answer:      questionAnswerOut(question.answer),
  };
}

function sourceAnnotationOut(annotation: BoardSourceAnnotation): BoardSourceAnnotationDocument {
  return {
    lineText:   annotation.lineText,
    occurrence: annotation.occurrence,
    kind:       annotation.kind,
    path:       annotation.path,
  };
}

function constitutionSourcesOut(sources: BoardConstitutionSources): BoardConstitutionSourcesDocument {
  return { contributing: sources.contributing, research: sources.research, installedDefault: sources.installedDefault };
}

function constitutionDraftOut(draft: BoardConstitutionDraft | null): BoardConstitutionDraftDocument | null {
  if (draft === null) return null;
  return {
    markdown:    draft.markdown,
    annotations: draft.annotations.map(sourceAnnotationOut),
    draftedFrom: constitutionSourcesOut(draft.draftedFrom),
    revision:    draft.revision,
  };
}

function checkResultOut(result: BoardCheckResult): BoardCheckResultDocument {
  return {
    snapshotCommit:     result.snapshotCommit,
    prepareFailedSteps: result.prepareFailedSteps,
    prepareOutput:      result.prepareOutput,
    gates:              result.gates.map((gate) => ({ name: gate.name, verdict: gate.verdict, output: gate.output })),
  };
}

function checkOut(check: BoardPipelineCheck | null): BoardPipelineCheckDocument | null {
  if (check === null) return null;
  return {
    draftRevision: check.draftRevision,
    gateNames:     check.gateNames,
    state:         check.state,
    result:        check.result === null ? null : checkResultOut(check.result),
    reason:        check.reason,
  };
}

function setupRecordOut(record: BoardSetupRecord): BoardSetupRecordDocument {
  return {
    setupId:    record.setupId,
    mode:       record.mode,
    stepStates: {
      billing:      record.stepStates.billing,
      research:     record.stepStates.research,
      constitution: record.stepStates.constitution,
      pipeline:     record.stepStates.pipeline,
      apply:        record.stepStates.apply,
    },
    currentStep:     record.currentStep,
    shownStep:       record.shownStep,
    leftAt:          record.leftAt,
    agentNotFound:   record.agentNotFound === null ? null : { cause: record.agentNotFound.cause, programPath: record.agentNotFound.programPath },
    billing:         record.billing === null ? null : billingOut(record.billing),
    agent:           record.agent === null ? null : BoardAgentDocumentMapUtil.pipelineAgentOut(record.agent),
    tools:           record.tools.map(BoardAgentDocumentMapUtil.toolOut),
    agentJobId:      record.agentJobId,
    snapshotCommit:  record.snapshotCommit,
    readyToContinue: record.readyToContinue,
    findings:        record.findings.map(researchFindingOut),
    questions:       record.questions.map(setupQuestionOut),
    constitution:    constitutionDraftOut(record.constitution),
    draftRevision:   record.draftRevision,
    edits:           record.edits.map((edit) => ({
      editId:  edit.editId,
      by:      edit.by,
      field:   edit.field,
      summary: edit.summary,
      undone:  edit.undone,
    })),
    replacesUnreadablePipeline: record.replacesUnreadablePipeline,
    check:                      checkOut(record.check),
  };
}

function setupSummaryOut(summary: BoardSetupSummary): BoardSetupSummaryDocument {
  return {
    stackItemCount:                summary.stackItemCount,
    scriptCount:                   summary.scriptCount,
    answeredResearchQuestionCount: summary.answeredResearchQuestionCount,
    prepareStepCount:              summary.prepareStepCount,
    gateCountByPhase:              recordOutOf(summary.gateCountByPhase, (count) => count),
    userEditsKeptCount:            summary.userEditsKeptCount,
  };
}

function constitutionOutlineOut(outline: BoardConstitutionOutline | null): BoardConstitutionOutlineDocument | null {
  return outline === null ? null : { sectionCount: outline.sectionCount, ruleCount: outline.ruleCount };
}

function applyStateOut(applyState: BoardApplyState | null): BoardApplyStateDocument | null {
  if (applyState === null) return null;
  return {
    draftRevision:       applyState.draftRevision,
    resumesBoard:        applyState.resumesBoard,
    state:               applyState.state,
    reason:              applyState.reason,
    blockingFiles:       applyState.blockingFiles,
    ticketIdHoldingMain: applyState.ticketIdHoldingMain,
  };
}

function pipelineSetupOut(setup: BoardPipelineSetup | null, renderMarkdown: MarkdownRendering): BoardPipelineSetupDocument | null {
  if (setup === null) return null;
  return {
    record:              setupRecordOut(setup.record),
    summary:             setupSummaryOut(setup.summary),
    openQuestionCount:   setup.openQuestionCount,
    agentJobState:       setup.agentJobState,
    mainMovedByCommits:  setup.mainMovedByCommits,
    constitutionHtml:    setup.constitutionMarkdown === null ? null : renderMarkdown(setup.constitutionMarkdown),
    constitutionOutline: constitutionOutlineOut(setup.constitutionOutline),
    annotations:         setup.annotations.map(sourceAnnotationOut),
    readByRoles:         setup.readByRoles,
    applyState:          applyStateOut(setup.applyState),
    applyRefusal:        setup.applyRefusal === null ? null : refusalOut(setup.applyRefusal),
    continueHold:        setup.continueHold === null ? null : { ...setup.continueHold },
    billingKey:          setup.billingKey === null ? null : { keyVariableName: setup.billingKey.keyVariableName, isSet: setup.billingKey.isSet },
    apply:               { committedPaths: setup.apply.committedPaths, storageAdapterId: setup.apply.storageAdapterId },
  };
}

function pipelineFactsOut(pipeline: BoardPipelineFacts, renderMarkdown: MarkdownRendering): BoardPipelineFactsDocument {
  return {
    record:        PipelineRecordDocumentMapUtil.boardRecordOut(pipeline.record),
    storedBilling: pipeline.storedBilling === null ? null : billingOut(pipeline.storedBilling),
    setup:         pipelineSetupOut(pipeline.setup, renderMarkdown),
    profileRuns:   pipeline.profileRuns.map((run) => ({
      profileRunId:        run.profileRunId,
      gateId:              run.gateId,
      gateName:            run.gateName,
      phase:               run.phase,
      state:               run.state,
      elapsedMilliseconds: run.elapsedMilliseconds,
      cacheReport:         run.cacheReport,
    })),
    gateCacheMarks: pipeline.gateCacheMarks.map((mark) => ({
      gateName:    mark.gateName,
      phase:       mark.phase,
      cacheReport: mark.cacheReport,
    })),
    stepRunTimes: pipeline.stepRunTimes.map((runTime) => ({
      stepKind:        runTime.stepKind,
      stepName:        runTime.stepName,
      phase:           runTime.phase,
      runMilliseconds: runTime.runMilliseconds,
      ending:          runTime.ending,
      at:              runTime.at,
    })),
    choices:       { models: pipeline.choices.models, efforts: pipeline.choices.efforts },
    agentDefaults: agentPairOut(pipeline.agentDefaults),
  };
}

export const PipelineDocumentMapUtil = {
  pipelineFactsOut,
  instructionOut,
  questionOptionOut,
  questionAnswerOut,
  refusalOut,
  recordOutOf,
} as const;
