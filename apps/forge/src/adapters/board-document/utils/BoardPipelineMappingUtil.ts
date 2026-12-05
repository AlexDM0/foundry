/** The board's pipeline facts mapped into the contract's board document: the board settings, the open setup record and the gates' runs. */
import type {
  AgentPairDocument,
  ApplyRequestDocument,
  BoardGateCacheMarkDocument,
  BoardGateProfileRunDocument,
  BoardPipelineSetupDocument,
  BoardPipelineStepRunTimeDocument,
  BoardSettingsDocument,
  InstructionEntryDocument,
  PipelineBillingDocument,
  PipelineCheckDocument,
  PipelineSetupRecordDocument,
  PipelineSetupSummaryDocument,
  SetupContinueHoldDocument,
  ResearchFindingDocument,
  SetupQuestionDocument
} from 'forge-contracts/BoardPipelineDocuments';
import type { ForgeRefusalDocument } from 'forge-contracts/ForgeRefusalDocument';

import type { DraftAnswer }                                            from '../../../domain/tracker-model/@types/Draft.ts';
import type { GatePhase }                                              from '../../../domain/tracker-model/@types/GatePhase.ts';
import type { BoardSettingsRecord, InstructionEntry, PipelineBilling } from '../../../domain/tracker-model/@types/Pipeline.ts';
import type {
  ApplyRefusalFacts,
  ApplyStateFacts,
  GateCacheMarkFacts,
  GateProfileRunFacts,
  PipelineSetupFacts,
  PipelineSetupSummary,
  PipelineStepRunTimeFacts
} from '../../../domain/tracker-model/@types/PipelineFacts.ts';
import type {
  ApplyRequest,
  PipelineCheck,
  PipelineSetup,
  ResearchFinding,
  SetupContinueHold,
  SetupQuestion
} from '../../../domain/tracker-model/@types/PipelineSetup.ts';
import type { AgentPair }        from '../../../domain/tracker-model/@types/Ticket.ts';
import type { ToolFacts }        from '../../../shared/@types/AgentFacts.ts';
import { OperationRefusal }      from '../../../shared/OperationRefusal.ts';
import { RefusalDocumentUtil }   from '../../utils/RefusalDocumentUtil.ts';
import { BoardAgentMappingUtil } from './BoardAgentMappingUtil.ts';

function byPhaseOf<Value, Mapped>(values: Readonly<Record<GatePhase, Value>>, map: (value: Value) => Mapped): Record<GatePhase, Mapped> {
  return { build: map(values.build), review: map(values.review), merge: map(values.merge) };
}

function instructionEntryOf(entry: InstructionEntry): InstructionEntryDocument {
  switch (entry.kind) {
    case 'constitution':
      return { kind: 'constitution' };
    case 'default-brief':
      return { kind: 'default-brief', role: entry.role };
    case 'file':
      return { kind: 'file', path: entry.path };
  }
}

function billingOf(billing: PipelineBilling): PipelineBillingDocument {
  if (billing.mode === 'subscription') return { mode: 'subscription' };
  return { mode: 'api', ...(billing.maxBudgetUsd === undefined ? {} : { maxBudgetUsd: billing.maxBudgetUsd }) };
}

function findingOf(finding: ResearchFinding): ResearchFindingDocument {
  const { script } = finding;
  return {
    findingId:   finding.findingId,
    topic:       finding.topic,
    label:       finding.label,
    value:       finding.value,
    sourcePaths: [...finding.sourcePaths],
    script:      script === null ? null : {
      name: script.name, run: script.run, meaning: script.meaning, gateCandidate: script.gateCandidate, needs: [...script.needs]
    },
    needsRecheck: finding.needsRecheck,
  };
}

function answerOf(answer: DraftAnswer | null): SetupQuestionDocument['answer'] {
  if (answer === null) return null;
  return 'text' in answer ? { text: answer.text, answeredAt: answer.answeredAt } : { letters: [...answer.letters], answeredAt: answer.answeredAt };
}

function setupQuestionOf(question: SetupQuestion): SetupQuestionDocument {
  return {
    questionId:  question.questionId,
    step:        question.step,
    subject:     question.subject === null ? null : { kind: question.subject.kind, reference: question.subject.reference },
    question:    question.question,
    context:     question.context,
    options:     question.options.map((option) => ({ letter: option.letter, text: option.text })),
    recommended: [...question.recommended],
    multiple:    question.multiple,
    answer:      answerOf(question.answer),
  };
}

function checkOf(check: PipelineCheck | undefined): PipelineCheckDocument | null {
  if (check === undefined) return null;
  const { result } = check;
  return {
    draftRevision: check.draftRevision,
    gateNames:     [...check.gateNames],
    state:         check.state,
    result:        result === null ? null : {
      snapshotCommit: result.snapshotCommit,
      prepare:        { failedSteps: [...result.prepare.failedSteps], output: result.prepare.output },
      gates:          result.gates.map((gate) => ({
        name:                  gate.name,
        outcomes:              [...gate.outcomes],
        durationsMilliseconds: [...gate.durationsMilliseconds],
        verdict:               gate.verdict,
        output:                gate.output,
      })),
    },
    reason: check.reason,
  };
}

function applyRequestOf(applyRequest: ApplyRequest): ApplyRequestDocument {
  return {
    draftRevision: applyRequest.draftRevision,
    resumesBoard:  applyRequest.resumesBoard,
    commitJobId:   applyRequest.commitJobId,
    state:         applyRequest.state,
    reason:        applyRequest.reason,
  };
}

function setupRecordOf(record: PipelineSetup, draftRevision: number, tools: readonly ToolFacts[]): PipelineSetupRecordDocument {
  const { stepStates } = record;
  return {
    setupId:    record.setupId,
    stepStates: {
      billing:      stepStates.billing,
      research:     stepStates.research,
      constitution: stepStates.constitution,
      pipeline:     stepStates.pipeline,
      apply:        stepStates.apply,
    },
    currentStep:                record.currentStep,
    shownStep:                  record.shownStep,
    leftAt:                     record.leftAt,
    agentNotFound:              record.agentNotFound === null ? null : { cause: record.agentNotFound.cause, programPath: record.agentNotFound.programPath },
    billing:                    record.billing === null ? null : billingOf(record.billing),
    agent:                      record.agent === null ? null : BoardAgentMappingUtil.pipelineAgentOf(record.agent),
    tools:                      tools.map(BoardAgentMappingUtil.toolOf),
    agentJobId:                 record.agentJobId,
    snapshotCommit:             record.snapshotCommit,
    readyToContinue:            [...record.readyToContinue],
    findings:                   record.findings.map(findingOf),
    questions:                  record.questions.map(setupQuestionOf),
    draftRevision,
    replacesUnreadablePipeline: record.replacesUnreadablePipeline,
    applyRequest:               record.applyRequest === null ? null : applyRequestOf(record.applyRequest),
    check:                      checkOf(record.check),
  };
}

function continueHoldOf(hold: SetupContinueHold | null): SetupContinueHoldDocument | null {
  if (hold === null) return null;
  switch (hold.kind) {
    case 'questions-open':
      return { kind: hold.kind, count: hold.count };
    case 'api-key-not-set':
      return { kind: hold.kind, keyVariableName: hold.keyVariableName };
    default:
      return { kind: hold.kind };
  }
}

function setupSummaryOf(summary: Omit<PipelineSetupSummary, 'userEditsKeptCount'>): Omit<PipelineSetupSummaryDocument, 'userEditsKeptCount'> {
  return {
    stackItemCount:                summary.stackItemCount,
    scriptCount:                   summary.scriptCount,
    answeredResearchQuestionCount: summary.answeredResearchQuestionCount,
    prepareStepCount:              summary.prepareStepCount,
    gateCountByPhase:              byPhaseOf(summary.gateCountByPhase, (count) => count),
  };
}

function outlineOf(outline: PipelineSetupFacts['constitutionOutline']): BoardPipelineSetupDocument['constitutionOutline'] {
  return outline === null ? null : { sectionCount: outline.sectionCount, ruleCount: outline.ruleCount };
}

function applyStateOf(applyState: ApplyStateFacts | null): BoardPipelineSetupDocument['applyState'] {
  if (applyState === null) return null;
  return { ...applyRequestOf(applyState), blockingFiles: [...applyState.blockingFiles], ticketIdHoldingMain: applyState.ticketIdHoldingMain };
}

/** Worded as the command answers it: the Board's refusal, or main's constitution that git could not read. */
function applyRefusalOf(refusal: ApplyRefusalFacts | null): ForgeRefusalDocument | null {
  if (refusal === null) return null;
  return RefusalDocumentUtil.refusalDocumentOf(new OperationRefusal(refusal.kind === 'board-refusal' ? 'refused' : 'unrepaired', refusal));
}

/** `tools` are the record's tools as Hephaestus found them, which the design step lists. */
function pipelineSetupOf(setup: PipelineSetupFacts | null, tools: readonly ToolFacts[] = []): BoardPipelineSetupDocument | null {
  if (setup === null) return null;
  return {
    record:               setupRecordOf(setup.record, setup.draftRevision, tools),
    summary:              { ...setupSummaryOf(setup.summary), userEditsKeptCount: setup.summary.userEditsKeptCount },
    openQuestionCount:    setup.openQuestionCount,
    agentJobState:        setup.agentJobState,
    mainMovedByCommits:   setup.mainMovedByCommits,
    constitutionMarkdown: setup.constitutionMarkdown,
    constitutionOutline:  outlineOf(setup.constitutionOutline),
    applyState:           applyStateOf(setup.applyState),
    applyRefusal:         applyRefusalOf(setup.applyRefusal),
    continueHold:         continueHoldOf(setup.continueHold),
    billingKey:           setup.billingKey === null ? null : { keyVariableName: setup.billingKey.keyVariableName, isSet: setup.billingKey.isSet },
    apply:                {
      committedPaths:        [...setup.committedPaths],
      ticketArtifactStorage: setup.storageAdapterId === null ? null : { adapterId: setup.storageAdapterId },
      versionNumber:         setup.applyVersionNumber,
    },
  };
}

/** The board settings as stored, or none where they cannot be read: a job then launches under no billing, and the Assistant stays off. */
function boardSettingsOf(settings: Readonly<BoardSettingsRecord> | null): BoardSettingsDocument {
  return { billing: settings?.billing === undefined ? null : billingOf(settings.billing), assistantIsOn: settings?.assistant === true };
}

function agentPairOf(pair: AgentPair): AgentPairDocument {
  return { model: pair.model, effort: pair.effort };
}

function profileRunOf(run: GateProfileRunFacts): BoardGateProfileRunDocument {
  return {
    profileRunId:        run.profileRunId,
    gateId:              run.gateId,
    gateName:            run.gateName,
    phase:               run.phase,
    state:               run.state,
    elapsedMilliseconds: run.elapsedMilliseconds,
    cacheReport:         run.cacheReport,
  };
}

function gateCacheMarkOf(mark: GateCacheMarkFacts): BoardGateCacheMarkDocument {
  return {
    gateName:    mark.gateName,
    phase:       mark.phase,
    cacheReport: mark.cacheReport,
  };
}

function stepRunTimeOf(runTime: PipelineStepRunTimeFacts): BoardPipelineStepRunTimeDocument {
  return {
    stepKind:        runTime.stepKind,
    stepName:        runTime.stepName,
    ...(runTime.phase === undefined ? {} : { phase: runTime.phase }),
    runMilliseconds: runTime.runMilliseconds,
    ending:          runTime.ending,
    at:              runTime.at,
  };
}

export const BoardPipelineMappingUtil = Object.freeze({
  instructionEntryOf,
  pipelineSetupOf,
  boardSettingsOf,
  profileRunOf,
  gateCacheMarkOf,
  stepRunTimeOf,
  agentPairOf,
});
