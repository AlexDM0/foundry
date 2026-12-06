/**
 * The setup record's opening and walk: one open record at a time, its steps, its agent and billing, the agent's findings and questions,
 * User's answers, the step shown, and the start over. A step's Continue waits for its hold to clear. A User change of an earlier step
 * reopens it, and a step reopened sends every later done step to `needs-recheck`, whose only exit is Continue.
 */
import type { Logged, PipelineSetupChanged, PipelineSetupStartedOver } from './@types/BoardChanges.ts';
import type { LogRecord }                                              from './@types/LogRecord.ts';
import type { DraftAuthor, PipelineAgent, PipelineBilling }            from './@types/Pipeline.ts';
import {
  type BillingKeyReadingOf,
  type OfferedBillingModesOf,
  PIPELINE_SETUP_FORMAT_VERSION,
  type PipelineSetup,
  type PipelineSetupOpening,
  type PipelineSetupStep,
  type PipelineSetupStepStates,
  type ResearchFindingRecording,
  type SetupContinueHold,
  type SetupQuestion,
  type SetupQuestionAsking,
  type SetupQuestionReply,
  type SetupQuestionStep,
  type SnapshotRefusal
} from './@types/PipelineSetup.ts';
import type { BoardRecords }        from './BoardRecords.ts';
import { BoardRefusal }             from './BoardRefusal.ts';
import type { Jobs }                from './Jobs.ts';
import type { PipelineDraftMoves }  from './PipelineDraftMoves.ts';
import type { PipelineSetupRecord } from './PipelineSetupRecord.ts';
import type { TrackerChanges }      from './TrackerChanges.ts';
import {
  PENDING_APPLY_REQUEST_STATES,
  FINDING_ID_PREFIX,
  FIRST_SETUP_ITEM_NUMBER,
  FIRST_SETUP_NUMBER,
  MINIMUM_SETUP_QUESTION_OPTIONS,
  PIPELINE_SETUP_STEPS,
  SETUP_ID_PREFIX,
  SETUP_QUESTION_ID_PREFIX,
  SETUP_QUESTION_OPTION_LETTERS,
  SETUP_QUESTION_STEPS,
  WORKING_HOLD_OF_STEP
} from './constants/PipelineSetupVocabulary.ts';
import { PipelineSetupUtil } from './utils/PipelineSetupUtil.ts';

/** A setup started with its agent and its billing opens at the research, the pipeline agent's first step. */
const RESEARCH_STEP_STATES: Readonly<PipelineSetupStepStates> = {
  billing: 'done', research: 'in-progress', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started'
};

/** A setup started without a billing or an agent opens at Billing: no pipeline agent launches before it is done. */
const BILLING_STEP_STATES: Readonly<PipelineSetupStepStates> = {
  billing: 'in-progress', research: 'not-started', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started'
};

/** The agent's program as a log record names it: `machine`, or the pinned path. */
function programWordOf(agent: Readonly<PipelineAgent>): string {
  return 'pinned' in agent.program ? agent.program.pinned : 'machine';
}

/** The billing as the record keeps it: only one of the ways the agent's vendor bills, refused `billing-not-offered` otherwise. */
function offeredBillingCopyOf(setupId: string | null, billing: PipelineBilling, agent: Readonly<PipelineAgent>, offeredBillingModesOf: OfferedBillingModesOf): PipelineBilling {
  if (!offeredBillingModesOf(agent.vendor).includes(billing.mode)) {
    throw new BoardRefusal({
      reason: 'billing-not-offered', setupId, vendor: agent.vendor, mode: billing.mode
    });
  }
  return PipelineSetupUtil.billingCopyOf(billing);
}

const EVERY_BILLING_KEY_SET: BillingKeyReadingOf = () => null;

/** What holds Billing's Continue, and a start past Billing: no agent, no billing, an invalid cap or an API key not set; `null` for none. */
function billingHoldOf(agent: Readonly<PipelineAgent> | null, billing: Readonly<PipelineBilling> | null, billingKeyReadingOf: BillingKeyReadingOf): SetupContinueHold | null {
  if (agent === null) return { kind: 'no-agent-program' };
  if (billing === null) return { kind: 'billing-not-chosen' };
  if (!PipelineSetupUtil.billingCapIsValid(billing)) return { kind: 'cap-invalid' };
  const key = billingKeyReadingOf(agent, billing);
  return key === null || key.isSet ? null : { kind: 'api-key-not-set', keyVariableName: key.keyVariableName };
}

function setupQuestionStepOf(step: PipelineSetupStep): SetupQuestionStep | null {
  return SETUP_QUESTION_STEPS.find((questionStep) => questionStep === step) ?? null;
}

/** What a client may know of the agent of a step behind Billing: never launched, live, or ended. */
export type SetupAgentStanding = 'none' | 'live' | 'ended';

export class PipelineSetups {
  constructor(
    private readonly records: BoardRecords,
    private readonly setupRecord: PipelineSetupRecord,
    private readonly trackerChanges: TrackerChanges,
    private readonly jobRules: Jobs,
    private readonly pipelineDraftMoves: PipelineDraftMoves,
  ) {}

  /**
   * Refuses `setup-in-progress` beside an open record, and `pipeline-draft-open` beside the one draft with changes. The setup's draft opens on
   * forge's default. A setup opens at Billing while Billing would hold its Continue, else with its agent and billing at the research.
   */
  openSetup(opening: PipelineSetupOpening, at: string): PipelineSetupChanged {
    const reading = this.records.pipelineSetupReading;
    if (reading.verdict === 'malformed') throw new BoardRefusal({ reason: 'pipeline-setup-unreadable', problem: reading.problem });
    if (reading.verdict === 'readable') throw new BoardRefusal({ reason: 'setup-in-progress', setupId: reading.setup.setupId });
    // The billing is judged before the number is taken, so a refused start takes no setup id.
    const billing = this.openingBillingOf(`${SETUP_ID_PREFIX}${this.records.progress.nextSetupId ?? FIRST_SETUP_NUMBER}`, opening);
    this.pipelineDraftMoves.openSetupDraft();
    const opensAtBilling = billingHoldOf(opening.agent, billing, opening.billingKeyReadingOf ?? EVERY_BILLING_KEY_SET) !== null;
    const currentStep: PipelineSetupStep = opensAtBilling ? 'billing' : 'research';
    const setup: PipelineSetup = {
      formatVersion:              PIPELINE_SETUP_FORMAT_VERSION,
      setupId:                    `${SETUP_ID_PREFIX}${this.takeNextSetupNumber()}`,
      stepStates:                 { ...opensAtBilling ? BILLING_STEP_STATES : RESEARCH_STEP_STATES },
      currentStep,
      shownStep:                  currentStep,
      leftAt:                     at,
      billing,
      agent:                      opening.agent === null ? null : PipelineSetupUtil.agentCopyOf(opening.agent),
      agentNotFound:              opening.agent === null ? opening.agentNotFound : null,
      agentJobId:                 null,
      snapshotCommit:             null,
      readyToContinue:            [],
      findings:                   [],
      questions:                  [],
      replacesUnreadablePipeline: opening.replacesUnreadablePipeline,
      applyRequest:               null,
      nextNumbers:                { finding: FIRST_SETUP_ITEM_NUMBER, question: FIRST_SETUP_ITEM_NUMBER },
      extra:                      [],
    };
    this.setupRecord.store(setup);
    const fields = { mode: 'setup' as const, replacesUnreadablePipeline: setup.replacesUnreadablePipeline };
    return { logged: [this.records.logger.log({ kind: 'pipeline-setup-opened', setupId: setup.setupId, fields }, at)], setup };
  }

  /**
   * One of the ways the record's agent bills: refused `setup-billing-before-agent` while the record names no agent, and `billing-not-offered`
   * for a way its vendor does not bill. A change never reopens a step.
   */
  setSetupBilling(setupId: string, billing: PipelineBilling, offeredBillingModesOf: OfferedBillingModesOf, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    if (setup.agent === null) throw new BoardRefusal({ reason: 'setup-billing-before-agent', setupId });
    const kept = offeredBillingCopyOf(setupId, billing, setup.agent, offeredBillingModesOf);
    setup.billing = kept;
    this.setupRecord.store(setup);
    const fields = kept.mode === 'api' && kept.maxBudgetUsd !== undefined ? { mode: kept.mode, maxBudgetUsd: kept.maxBudgetUsd } : { mode: kept.mode };
    return { logged: [this.records.logger.log({ kind: 'pipeline-setup-billing-set', setupId, fields }, at)], setup };
  }

  /** The record's agent, chosen behind Billing; every launch its earlier program refused is tried again. */
  setSetupAgent(setupId: string, agent: PipelineAgent, offeredBillingModesOf: OfferedBillingModesOf, at: string): PipelineSetupChanged {
    const changed = this.recordSetupAgent(setupId, agent, offeredBillingModesOf, at);
    return { setup: changed.setup, logged: [...changed.logged, ...this.jobRules.retryNotLaunched(at).logged] };
  }

  /**
   * The agent the record's pipeline agent runs on and Apply stores. A change keeps the billing its new vendor also bills by; otherwise the
   * billing is asked again (`billingAskedAgainRecords`).
   */
  private recordSetupAgent(setupId: string, agent: PipelineAgent, offeredBillingModesOf: OfferedBillingModesOf, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    setup.agent = PipelineSetupUtil.agentCopyOf(agent);
    setup.agentNotFound = null;
    this.setupRecord.store(setup);
    const fields = { vendor: agent.vendor, program: programWordOf(agent) };
    const agentSet = this.records.logger.log({ kind: 'pipeline-setup-agent-set', setupId, fields }, at);
    return { logged: [agentSet, ...this.billingAskedAgainRecords(setup, offeredBillingModesOf, at)], setup };
  }

  /**
   * The billing a change of the forge's agent stores with it: the one sent, else none, the stored one kept. Refused `billing-not-offered`
   * when the billing that would stand is not one of the new vendor's ways: the one sent, else the board settings'.
   */
  agentChangeBillingOf(agent: PipelineAgent, billing: PipelineBilling | undefined, offeredBillingModesOf: OfferedBillingModesOf): PipelineBilling | undefined {
    if (billing !== undefined) return offeredBillingCopyOf(null, billing, agent, offeredBillingModesOf);
    const storedBilling = this.pipelineDraftMoves.boardSettings()?.billing;
    if (storedBilling !== undefined) offeredBillingCopyOf(null, storedBilling, agent, offeredBillingModesOf);
    return undefined;
  }

  /**
   * The open record's agent follows a change of the forge's agent, so its pipeline agent runs on the same one; the agent's change is not
   * logged twice. A billing sent with it is the record's too; with none, a billing the new vendor does not bill by is asked again.
   */
  followAgentChange(agent: PipelineAgent, billing: PipelineBilling | undefined, offeredBillingModesOf: OfferedBillingModesOf, at: string): LogRecord[] {
    const reading = this.records.pipelineSetupReading;
    if (reading.verdict !== 'readable') return [];
    reading.setup.agent = PipelineSetupUtil.agentCopyOf(agent);
    reading.setup.agentNotFound = null;
    if (billing !== undefined) reading.setup.billing = PipelineSetupUtil.billingCopyOf(billing);
    this.setupRecord.store(reading.setup);
    return billing === undefined ? this.billingAskedAgainRecords(reading.setup, offeredBillingModesOf, at) : [];
  }

  /** The billing a setup's agent change sends with it, judged before the agent changes, so a refusal leaves the record as it was. */
  requireSetupBillingOffered(setupId: string, agent: PipelineAgent, billing: PipelineBilling, offeredBillingModesOf: OfferedBillingModesOf): void {
    offeredBillingCopyOf(setupId, billing, agent, offeredBillingModesOf);
  }

  /**
   * What holds back the Continue of `step` now; `null` when nothing does. On Billing: no agent, no billing, an invalid cap or an API key
   * not set; on a step of the agent's: an open question of the step, then the agent's word that its work there is done, then why the agent
   * has not given it. Apply has no Continue.
   */
  continueHoldOf(setup: Readonly<PipelineSetup>, step: PipelineSetupStep, billingKeyReadingOf: BillingKeyReadingOf): SetupContinueHold | null {
    if (step === 'billing') return billingHoldOf(setup.agent, setup.billing, billingKeyReadingOf);
    const questionStep = setupQuestionStepOf(step);
    if (questionStep === null) return null;
    const openCount = setup.questions.filter((question) => question.step === questionStep && question.answer === null).length;
    if (openCount > 0) return { kind: 'questions-open', count: openCount };
    if (setup.readyToContinue.includes(questionStep)) return null;
    const standing = this.agentStandingOf(setup);
    if (standing === 'none') return { kind: 'agent-not-started' };
    if (standing === 'ended') return { kind: 'agent-stopped' };
    return { kind: WORKING_HOLD_OF_STEP[questionStep] };
  }

  /**
   * User's Continue on the current step: it is done, and the next step opens and is shown; on a step that needs a recheck, this is its only
   * exit. Refused `setup-continue-held` while its hold stands. A Continue of a finished step shown before the current one shows the next.
   */
  continueSetupStep(setupId: string, step: PipelineSetupStep, billingKeyReadingOf: BillingKeyReadingOf, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    if (step === 'apply') throw new BoardRefusal({ reason: 'setup-step-not-continued', setupId, step });
    const nextStep = PIPELINE_SETUP_STEPS[PIPELINE_SETUP_STEPS.indexOf(step) + 1] ?? 'apply';
    if (setup.currentStep !== step && setup.shownStep === step && setup.stepStates[step] === 'done') return this.openSetupStep(setupId, nextStep, at);
    if (setup.currentStep !== step) throw new BoardRefusal({
      reason: 'setup-step-not-current', setupId, step, currentStep: setup.currentStep
    });
    const hold = this.continueHoldOf(setup, step, billingKeyReadingOf);
    if (hold !== null) throw new BoardRefusal({
      reason: 'setup-continue-held', setupId, step, hold
    });

    setup.stepStates[step] = 'done';
    if (setup.stepStates[nextStep] === 'not-started') setup.stepStates[nextStep] = 'in-progress';
    setup.currentStep     = nextStep;
    setup.shownStep       = nextStep;
    setup.leftAt          = at;
    setup.readyToContinue = setup.readyToContinue.filter((readyStep) => readyStep !== step);
    this.setupRecord.store(setup);
    return { logged: [this.setupRecord.stepMovedRecord(setup, step, [], at)], setup };
  }

  /**
   * "Back" or a finished step's link: the step is shown, as it was left, from now on on any client; no step's state changes. Refused
   * `setup-step-not-reached` for a step the walk has not reached.
   */
  openSetupStep(setupId: string, step: PipelineSetupStep, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    const reached = PipelineSetupUtil.stepIndexOf(step) <= PipelineSetupUtil.stepIndexOf(setup.currentStep) || setup.stepStates[step] !== 'not-started';
    if (!reached) throw new BoardRefusal({ reason: 'setup-step-not-reached', setupId, step });
    setup.shownStep = step;
    setup.leftAt    = at;
    this.setupRecord.store(setup);
    return { logged: [this.records.logger.log({ kind: 'pipeline-setup-step-opened', setupId, fields: { step } }, at)], setup };
  }

  /**
   * The agent's word that its work on the current step is done; it never moves a step. Saying it again of a step already said changes
   * nothing and logs nothing.
   */
  suggestSetupStepReady(setupId: string, step: SetupQuestionStep, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    if (setup.currentStep !== step) throw new BoardRefusal({
      reason: 'setup-step-not-current', setupId, step, currentStep: setup.currentStep
    });
    if (setup.readyToContinue.includes(step)) return { logged: [], setup };
    setup.readyToContinue.push(step);
    this.setupRecord.store(setup);
    return { logged: [this.records.logger.log({ kind: 'pipeline-step-ready-suggested', setupId, fields: { step } }, at)], setup };
  }

  /** Back to a step already reached: it is in progress again, and every later done step needs a recheck, never a fresh start. */
  reopenSetupStep(setupId: string, step: PipelineSetupStep, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    return { logged: this.setupRecord.reopenedStepRecords(setup, step, at), setup };
  }

  /**
   * A change of the setup's draft: User's of a step before the current one reopens it, and the agent's takes back its word on the step. The
   * constitution is the Constitution step's, every other change the Pipeline step's.
   */
  recordSetupDraftChange(by: DraftAuthor, step: SetupQuestionStep, at: string): LogRecord[] {
    const setup = this.setupRecord.openSetupRecord();
    if (setup === null) return [];
    if (by === 'user') return this.setupRecord.userEditReopenRecords(setup, step, at);
    this.setupRecord.takeReadinessBack(setup, step);
    return [];
  }

  /** The snapshot moved to main's new tip: the findings that name a changed path, and the research step, need a recheck. */
  resumeSetup(setupId: string, snapshotCommit: string, changedPaths: readonly string[], at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    setup.snapshotCommit = snapshotCommit;
    for (const finding of setup.findings) {
      if (finding.sourcePaths.some((path) => changedPaths.includes(path))) finding.needsRecheck = true;
    }
    if (setup.stepStates.research === 'done') setup.stepStates.research = 'needs-recheck';
    this.setupRecord.store(setup);
    const fields = { snapshotCommit, changedPaths: [...changedPaths] };
    return { logged: [this.records.logger.log({ kind: 'pipeline-setup-resumed', setupId, fields }, at)], setup };
  }

  /**
   * The pipeline agent that serves the record, and the main commit the record's snapshot holds when none is set yet. It logs nothing: the
   * job's launch is logged.
   */
  attachSetupAgent(setupId: string, agentJobId: string, snapshotCommit: string | null): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    setup.agentJobId = agentJobId;
    setup.snapshotCommit ??= snapshotCommit;
    this.setupRecord.store(setup);
    return { logged: [], setup };
  }

  /** A turn end's Customs refusal: Apply refuses until a resume checks the snapshot out clean again. It is logged also while an Apply waits. */
  recordSetupSnapshotTouched(setupId: string, refusal: SnapshotRefusal, at: string): PipelineSetupChanged {
    const setup  = this.setupRecord.requireOpenSetup(setupId);
    const fields = { check: refusal.check, reason: refusal.reason };
    return { logged: [this.records.logger.log({ kind: 'pipeline-snapshot-touched', setupId, fields }, at)], setup };
  }

  /** A finding takes back the agent's word that the research is done. */
  recordFinding(setupId: string, recording: ResearchFindingRecording, at: string): PipelineSetupChanged {
    const setup     = this.setupRecord.requireMovableSetup(setupId);
    const findingId = `${FINDING_ID_PREFIX}${setup.nextNumbers.finding}`;
    setup.findings.push({
      findingId,
      topic:        recording.topic,
      label:        recording.label,
      value:        recording.value,
      sourcePaths:  [...recording.sourcePaths],
      script:       recording.script === null ? null : { ...recording.script, needs: [...recording.script.needs] },
      needsRecheck: false,
    });
    setup.nextNumbers.finding += 1;
    this.setupRecord.takeReadinessBack(setup, 'research');
    this.setupRecord.store(setup);
    const fields = { findingId, topic: recording.topic };
    return { logged: [this.records.logger.log({ kind: 'pipeline-finding-recorded', setupId, fields }, at)], setup };
  }

  /** Two to four options and a recommendation inside them: one, unless the question takes several. It takes back the agent's word on its step. */
  askSetupQuestion(setupId: string, asking: SetupQuestionAsking, at: string): PipelineSetupChanged {
    const setup       = this.setupRecord.requireMovableSetup(setupId);
    const optionCount = asking.optionTexts.length;
    if (optionCount < MINIMUM_SETUP_QUESTION_OPTIONS || optionCount > SETUP_QUESTION_OPTION_LETTERS.length) {
      throw new BoardRefusal({
        reason: 'setup-question-option-count', optionCount, minimum: MINIMUM_SETUP_QUESTION_OPTIONS, maximum: SETUP_QUESTION_OPTION_LETTERS.length
      });
    }
    const options     = asking.optionTexts.map((text, index) => ({ letter: SETUP_QUESTION_OPTION_LETTERS[index] ?? '', text }));
    const recommended = [...new Set(asking.recommendedLetters)];
    if (recommended.length === 0) throw new BoardRefusal({ reason: 'setup-question-without-recommendation' });
    this.refuseLettersOutside(recommended, options.map((option) => option.letter), asking.multiple);

    const questionId = `${SETUP_QUESTION_ID_PREFIX}${setup.nextNumbers.question}`;
    const question: SetupQuestion = {
      questionId,
      step:     asking.step,
      subject:  asking.subject === null ? null : { ...asking.subject },
      question: asking.question,
      context:  asking.context,
      options,
      recommended,
      multiple: asking.multiple,
      answer:   null,
    };
    setup.questions.push(question);
    setup.nextNumbers.question += 1;
    this.setupRecord.takeReadinessBack(setup, asking.step);
    this.setupRecord.store(setup);
    const fields = { questionId, step: asking.step };
    return { logged: [this.records.logger.log({ kind: 'pipeline-question-asked', setupId, fields }, at)], setup };
  }

  /** User's answer; answering again replaces it. An answer at an earlier step reopens that step. */
  answerSetupQuestion(setupId: string, questionId: string, reply: SetupQuestionReply, at: string): PipelineSetupChanged {
    const setup    = this.setupRecord.requireMovableSetup(setupId);
    const question = setup.questions.find((candidate) => candidate.questionId === questionId);
    if (question === undefined) throw new BoardRefusal({ reason: 'unknown-setup-question', setupId, questionId });
    const replyIsEmpty = 'letters' in reply ? reply.letters.length === 0 : reply.text.trim() === '';
    if (replyIsEmpty) throw new BoardRefusal({ reason: 'empty-setup-answer', setupId, questionId });
    if ('letters' in reply) this.refuseLettersOutside(reply.letters, question.options.map((option) => option.letter), question.multiple);

    const reopened = this.setupRecord.userEditReopenRecords(setup, question.step, at);
    question.answer = 'letters' in reply ? { letters: [...new Set(reply.letters)], answeredAt: at } : { text: reply.text, answeredAt: at };
    this.setupRecord.store(setup);
    const answer = 'letters' in reply ? [...new Set(reply.letters)].join(',') : reply.text;
    const fields = { questionId, answer };
    return { logged: [...reopened, this.records.logger.log({ kind: 'pipeline-question-answered', setupId, fields }, at)], setup };
  }

  /**
   * The start over a new start runs first when the stored record cannot be read, so an old format never blocks a setup: `null` while the
   * record reads or none is stored. The unreadable record is the newest one this board numbered.
   */
  discardUnreadableSetup(at: string): PipelineSetupStartedOver | null {
    if (this.records.pipelineSetupReading.verdict !== 'malformed') return null;
    const newestNumber = Math.max(FIRST_SETUP_NUMBER, (this.records.progress.nextSetupId ?? FIRST_SETUP_NUMBER) - 1);
    return this.startOverSetup(`${SETUP_ID_PREFIX}${newestNumber}`, at);
  }

  /**
   * Removes the record and its draft; the agent's end and the snapshot's removal are Hephaestus's, after the hold. A record that cannot be
   * read is removed whatever id the move names, since its own id cannot be read: starting over is the one way out of an unreadable record.
   */
  startOverSetup(setupId: string, at: string): PipelineSetupStartedOver {
    const discarded = this.records.pipelineSetupReading.verdict === 'malformed' ? null : this.setupRecord.requireMovableSetup(setupId);
    this.records.pipelineSetupReading = { verdict: 'absent' };
    this.records.pipelineSetupChanged = true;
    this.pipelineDraftMoves.dropSetupDraft();
    return { logged: [this.records.logger.log({ kind: 'pipeline-setup-discarded', setupId, fields: {} }, at)], setup: discarded };
  }

  /**
   * The forge's agent, written into the board settings with or without a version, and the open setup record's with it, so its pipeline
   * agent runs on the same one. With no billing sent, a stored billing the new vendor does not bill by is refused `billing-not-offered`,
   * since the billing is User's choice; the setup's record asks its billing again instead.
   */
  setAgent(agent: PipelineAgent, billing: PipelineBilling | undefined, offeredBillingModesOf: OfferedBillingModesOf, at: string): Logged {
    const setup = this.setupRecord.openSetupRecord();
    if (setup !== null && billing !== undefined) this.requireSetupBillingOffered(setup.setupId, agent, billing, offeredBillingModesOf);
    const keptBilling = this.agentChangeBillingOf(agent, billing, offeredBillingModesOf);
    const changed = this.trackerChanges.setAgent(agent, keptBilling, at);
    const followed = this.followAgentChange(agent, keptBilling, offeredBillingModesOf, at);
    return { logged: [...changed.logged, ...followed, ...this.jobRules.retryNotLaunched(at).logged] };
  }

  /** A setup resumes only once Billing has an agent and a billing, and no record resumes while its Apply waits to commit. */
  requireResumableSetup(setupId: string): Readonly<PipelineSetup> {
    const setup = this.setupRecord.openSetupOf(setupId);
    if (setup.agent === null || setup.billing === null) throw new BoardRefusal({ reason: 'setup-resume-before-billing', setupId });
    const pendingStates: readonly string[] = PENDING_APPLY_REQUEST_STATES;
    if (setup.applyRequest !== null && pendingStates.includes(setup.applyRequest.state)) throw new BoardRefusal({ reason: 'pipeline-apply-pending', setupId });
    return setup;
  }

  /** A billing comes with an agent, whose vendor must bill that way; with no agent found, the billing waits for one. */
  private openingBillingOf(setupId: string, opening: PipelineSetupOpening): PipelineBilling | null {
    if (opening.billing === null) return null;
    if (opening.agent === null) throw new BoardRefusal({ reason: 'setup-billing-before-agent', setupId });
    return offeredBillingCopyOf(setupId, opening.billing, opening.agent, opening.offeredBillingModesOf);
  }

  private agentStandingOf(setup: Readonly<PipelineSetup>): SetupAgentStanding {
    if (setup.agentJobId === null) return 'none';
    return this.jobRules.jobById(setup.agentJobId) === undefined ? 'ended' : 'live';
  }

  /**
   * A billing the record's new agent's vendor does not bill by is cleared, and the billing step is asked again: reopened when the record
   * stands past it, every later done step then needing a recheck. Its Continue waits for a new billing. A billing it bills by is kept, cap
   * and all.
   */
  private billingAskedAgainRecords(setup: PipelineSetup, offeredBillingModesOf: OfferedBillingModesOf, at: string): LogRecord[] {
    const { agent, billing } = setup;
    if (agent === null || billing === null || offeredBillingModesOf(agent.vendor).includes(billing.mode)) return [];
    setup.billing = null;
    this.setupRecord.store(setup);
    const standsPastBilling = PipelineSetupUtil.stepIndexOf(setup.currentStep) > PipelineSetupUtil.stepIndexOf('billing');
    return standsPastBilling ? this.setupRecord.reopenedStepRecords(setup, 'billing', at) : [];
  }

  private refuseLettersOutside(letters: readonly string[], optionLetters: readonly string[], multiple: boolean): void {
    const unknownLetters = letters.filter((letter) => !optionLetters.includes(letter));
    if (unknownLetters.length > 0) throw new BoardRefusal({ reason: 'unknown-setup-option-letters', unknownLetters, optionLetters });
    if (!multiple && new Set(letters).size > 1) throw new BoardRefusal({ reason: 'several-letters-on-single-select-setup-question', letters: [...letters] });
  }

  /** The counter is stored and never wound back, so a discarded or applied record's id is never handed to a new one. */
  private takeNextSetupNumber(): number {
    const allocated = this.records.progress.nextSetupId ?? FIRST_SETUP_NUMBER;
    this.records.progress.nextSetupId = allocated + 1;
    return allocated;
  }
}
