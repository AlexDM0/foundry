/**
 * The setup record's Apply: the request checks the record and waits for main to hold the draft's constitution; the finish stores pipeline,
 * sources and settings, logs and closes the record, idempotent by setup and draft revision.
 */
import type { Logged, PipelineApplyChanged, PipelineSetupChanged } from './@types/BoardChanges.ts';
import type { Pipeline }                                           from './@types/Pipeline.ts';
import type {
  StoredConstitutionSources,
  ApplyFinishing,
  ApplyHolding,
  ApplyMainReading,
  ApplyRefusal,
  ApplyRequesting,
  MainConstitution,
  PipelineSetup
} from './@types/PipelineSetup.ts';
import type { BoardRecords }                                                            from './BoardRecords.ts';
import { BoardRefusal, type BoardRefusalDetail }                                        from './BoardRefusal.ts';
import type { Decisions }                                                               from './Decisions.ts';
import type { JobControls }                                                             from './JobControls.ts';
import type { Jobs }                                                                    from './Jobs.ts';
import type { PipelineSetupRecord }                                                     from './PipelineSetupRecord.ts';
import type { TrackerChanges }                                                          from './TrackerChanges.ts';
import { PIPELINE_APPLIED_DECISION_REASON }                                             from './constants/DecisionAndIncidentVocabulary.ts';
import { NO_IDENTIFIERS_ISSUED }                                                        from './constants/PipelineDefaults.ts';
import { INTERRUPTED_APPLY_REASON, PENDING_APPLY_REQUEST_STATES, PIPELINE_SETUP_STEPS } from './constants/PipelineSetupVocabulary.ts';
import { PipelineChangeUtil }                                                           from './utils/PipelineChangeUtil.ts';
import { PipelineDefinitionOfPipelineUtil }                                             from './utils/PipelineDefinitionOfPipelineUtil.ts';
import { PipelineDefinitionUtil }                                                       from './utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }                                                   from './utils/PipelineFromDefinitionUtil.ts';
import { PipelineSetupUtil }                                                            from './utils/PipelineSetupUtil.ts';
import { PipelineUtil }                                                                 from './utils/PipelineUtil.ts';

/**
 * The hash a pipeline has as the store reads it back once stored, every default named, so a draft compares with the stored pipeline
 * whether either was read from the store or not; names in a setup's draft never repeat, so no identifier changes it.
 */
function storedFormHashOf(applied: Readonly<Pipeline>): string {
  const firstSetupBase = { definition: PipelineDefinitionUtil.defaultDefinitionOf(), identifiersIssued: { ...NO_IDENTIFIERS_ISSUED } };
  return PipelineUtil.contentHashOf(PipelineDefinitionOfPipelineUtil.storedFormOf(applied, firstSetupBase));
}

/** The constitution text the draft holds, or `null` when it holds none, which main matches only by holding no file either. */
function draftConstitutionTextOf(setup: Readonly<PipelineSetup>): string | null {
  const markdown = setup.constitution?.markdown ?? '';
  return markdown === '' ? null : markdown;
}

function mainHoldsTheDraftText(setup: Readonly<PipelineSetup>, mainConstitution: MainConstitution | null): boolean {
  return draftConstitutionTextOf(setup) === (mainConstitution?.markdown ?? null);
}

export class PipelineSetupApplies {
  constructor(
    private readonly records: BoardRecords,
    private readonly setupRecord: PipelineSetupRecord,
    private readonly trackerChanges: TrackerChanges,
    private readonly decisionRules: Decisions,
    private readonly jobRules: Jobs,
    private readonly jobControls: JobControls,
  ) {}

  /**
   * Stage 1. A revision already waiting or already applied answers as it stands; otherwise `applyRequestVerdictOf` refuses what blocks it.
   * When main holds the draft's text stage 2 runs at once, else the request waits for the constitution commit and nothing else is written.
   */
  requestApply(setupId: string, requesting: ApplyRequesting, at: string): PipelineApplyChanged {
    const reading = this.records.pipelineSetupReading;
    if (reading.verdict === 'malformed') throw new BoardRefusal({ reason: 'pipeline-setup-unreadable', problem: reading.problem });
    if ((reading.verdict === 'absent' || reading.setup.setupId !== setupId) && this.revisionWasApplied(setupId, requesting.draftRevision)) {
      return { logged: [], outcome: 'already-applied', setup: null };
    }
    const setup = this.setupRecord.requireOpenSetup(setupId);
    if (this.applyRequestVerdictOf(setup, requesting) === 'committing') return { logged: [], outcome: 'committing', setup };
    if (mainHoldsTheDraftText(setup, requesting.mainConstitution)) return this.finishApply(setupId, { ...requesting, constitutionCommit: null }, at);
    setup.applyRequest = {
      draftRevision: requesting.draftRevision, resumesBoard: requesting.resumesBoard, commitJobId: null, state: 'committing', reason: null
    };
    this.setupRecord.store(setup);
    const fields = { revision: requesting.draftRevision, resumesBoard: requesting.resumesBoard };
    return { logged: [this.records.logger.log({ kind: 'pipeline-apply-requested', setupId, fields }, at)], outcome: 'committing', setup };
  }

  /**
   * The refusal a request to apply the open record's current draft meets now, `null` when it would proceed or already waits: stage 1's
   * checks against `reading`, main's texts as the caller read them, shared with `requestApply`.
   */
  applyRefusalOf(setupId: string, reading: ApplyMainReading): BoardRefusalDetail | null {
    const setup = this.setupRecord.openSetupRecord();
    if (setup?.setupId !== setupId) return null;
    try {
      this.applyRequestVerdictOf(setup, { ...reading, draftRevision: setup.draftRevision });
      return null;
    } catch (refusal) {
      if (refusal instanceof BoardRefusal) return refusal.detail;
      throw refusal;
    }
  }

  /**
   * Stage 2, in the hold that found main holding the draft's text. A pipeline already stored from this draft is no move of anyone else's, so a
   * retry finishes the rest.
   */
  finishApply(setupId: string, finishing: ApplyFinishing, at: string): PipelineApplyChanged {
    const setup = this.setupRecord.requireOpenSetup(setupId);
    if (finishing.draftRevision !== setup.draftRevision) {
      throw new BoardRefusal({
        reason: 'pipeline-draft-stale', setupId, revision: finishing.draftRevision, currentRevision: setup.draftRevision
      });
    }
    this.refuseTextMissingOnMain(setup, finishing);
    const applied = this.appliedPipelineOf(setup, finishing);
    this.refuseMovedPipeline(setup, applied);

    const base   = PipelineFromDefinitionUtil.setupShapeOf(this.records.appliedPipeline()) ?? PipelineUtil.minimalPipelineOf();
    const constitutionTextChanged = (setup.constitution?.baseBlob ?? null) !== (finishing.mainConstitution?.blob ?? null);
    const fields = PipelineChangeUtil.changedFieldNamesOf(base, applied, constitutionTextChanged);
    this.trackerChanges.applyPipeline(applied, at);
    this.storeConstitutionSources(setup, finishing.mainConstitution);
    const logged = this.decisionRules.decisions().filter((decision) => decision.kind === 'checks-not-set')
      .flatMap((decision) => this.decisionRules.withdrawDecision(decision.id, PIPELINE_APPLIED_DECISION_REASON, at).logged);
    if (finishing.resumesBoard) logged.push(...this.trackerChanges.setHephaestusState('running', at).logged);
    if (!this.revisionWasApplied(setupId, setup.draftRevision)) {
      logged.push(this.records.logger.log({
        kind:   'pipeline-applied',
        setupId,
        fields: {
          revision:           setup.draftRevision,
          resumesBoard:       finishing.resumesBoard,
          changedFields:      fields.changedFields,
          newFields:          fields.newFields,
          removedFields:      fields.removedFields,
          constitutionCommit: finishing.constitutionCommit,
        },
      }, at));
    }
    this.records.pipelineSetupReading = { verdict: 'absent' };
    this.records.pipelineSetupChanged = true;
    return { logged, outcome: 'applied', setup };
  }

  /**
   * An open record whose draft, as applied, is already the stored pipeline while the record's base is not: an Apply stored it and was cut
   * short before its close. Hephaestus's start finishes it, resuming the board only as a stored request asked.
   */
  finishHalfAppliedSetup(reading: ApplyMainReading, at: string): PipelineApplyChanged | null {
    const setup  = this.setupRecord.openSetupRecord();
    const stored = PipelineFromDefinitionUtil.setupShapeOf(this.records.appliedPipeline());
    if (setup === null || stored === null || !mainHoldsTheDraftText(setup, reading.mainConstitution)) return null;
    const storedHash = PipelineUtil.contentHashOf(stored);
    if (storedHash === setup.baseContentHash || storedFormHashOf(stored) !== storedFormHashOf(this.appliedPipelineOf(setup, reading))) return null;
    return this.finishApply(setup.setupId, {
      ...reading, draftRevision: setup.draftRevision, resumesBoard: setup.applyRequest?.resumesBoard ?? false, constitutionCommit: null
    }, at);
  }

  /**
   * An applied record leaves its pipeline agent nothing to serve: a live one is stopped, as a start over stops it, and Hephaestus removes
   * the snapshot once no pipeline agent is left. Stage 1 that only waits for the commit stops nothing.
   */
  withTheAppliedSetupAgentStopped(changed: PipelineApplyChanged, at: string): PipelineApplyChanged {
    const setup = changed.outcome === 'applied' ? changed.setup : null;
    if (setup === null) return changed;
    const agent = setup.agentJobId === null ? undefined : this.jobRules.jobById(setup.agentJobId);
    if (agent === undefined || agent.state === 'stopping') return changed;
    return { ...changed, logged: [...changed.logged, ...this.jobControls.requestJobStop(agent.id, 'stop', at).logged] };
  }

  /** The constitution commit waits, as the Airlock found main: the request stays, and so does every refusal of the other moves. */
  holdApply(setupId: string, holding: ApplyHolding, at: string): PipelineSetupChanged {
    const setup   = this.setupRecord.requireOpenSetup(setupId);
    const request = this.requirePendingRequest(setup);
    setup.applyRequest = {
      ...request, commitJobId: null, state: 'held', reason: holding.reason
    };
    this.setupRecord.store(setup);
    const fields = { reason: holding.reason, blockingFiles: [...holding.blockingFiles] };
    return { logged: [this.records.logger.log({ kind: 'pipeline-apply-held', setupId, fields }, at)], setup };
  }

  /** The constitution commit cannot be made: the request stays, refused, and the record is editable again. */
  refuseApply(setupId: string, refusal: ApplyRefusal, at: string): PipelineSetupChanged {
    const setup   = this.setupRecord.requireOpenSetup(setupId);
    const request = this.requirePendingRequest(setup);
    setup.applyRequest = {
      ...request, commitJobId: null, state: 'refused', reason: refusal.reason
    };
    this.setupRecord.store(setup);
    const fields = { reason: refusal.reason, gitFailure: refusal.gitFailure };
    return { logged: [this.records.logger.log({ kind: 'pipeline-apply-refused', setupId, fields }, at)], setup };
  }

  /** The record's request while it waits for its commit; refuses `no-setup-open` or `no-apply-pending`. */
  requirePendingApply(setupId: string): Readonly<NonNullable<PipelineSetup['applyRequest']>> {
    return this.requirePendingRequest(this.setupRecord.requireOpenSetup(setupId));
  }

  /** The Airlock's constitution commit job takes the waiting request: it is committing again, under that job. */
  attachApplyCommitJob(setupId: string, commitJobId: string): PipelineSetupChanged {
    const setup   = this.setupRecord.requireOpenSetup(setupId);
    const request = this.requirePendingRequest(setup);
    setup.applyRequest = {
      ...request, commitJobId, state: 'committing', reason: null
    };
    this.setupRecord.store(setup);
    return { logged: [], setup };
  }

  /**
   * User's `resume --all`: an Apply a start held `interrupted` waits for its constitution commit again, logged as when it was asked; with
   * no such request nothing changes.
   */
  liftInterruptedApply(at: string): Logged {
    const setup   = this.setupRecord.openSetupRecord();
    const request = setup?.applyRequest ?? null;
    if (setup === null || request === null || request.state !== 'held' || request.reason !== INTERRUPTED_APPLY_REASON) return { logged: [] };
    setup.applyRequest = { ...request, state: 'committing', reason: null };
    this.setupRecord.store(setup);
    const fields = { revision: request.draftRevision, resumesBoard: request.resumesBoard };
    return { logged: [this.records.logger.log({ kind: 'pipeline-apply-requested', setupId: setup.setupId, fields }, at)] };
  }

  /** A constitution commit job that ended without a landing leaves the request committing, for the next job; another job's request stays. */
  detachApplyCommitJob(commitJobId: string): void {
    const setup = this.setupRecord.openSetupRecord();
    if (setup?.applyRequest?.commitJobId !== commitJobId) return;
    setup.applyRequest = { ...setup.applyRequest, commitJobId: null };
    this.setupRecord.store(setup);
  }

  /** Whether the stored pipeline is neither the record's base nor its draft as applied on what main holds: stage 2 would refuse it. */
  storedPipelineMovedSince(setupId: string, reading: ApplyMainReading): boolean {
    const setup  = this.setupRecord.requireOpenSetup(setupId);
    const stored = PipelineFromDefinitionUtil.setupShapeOf(this.records.appliedPipeline());
    const contentHash = stored === null ? null : PipelineUtil.contentHashOf(stored);
    if (stored === null || contentHash === setup.baseContentHash) return contentHash !== setup.baseContentHash;
    return storedFormHashOf(stored) !== storedFormHashOf(this.appliedPipelineOf(setup, reading));
  }

  /**
   * Clears a committing, held or refused request; the record is back at the design step, in progress and editable, Apply is not reached,
   * and its pipeline is not stored.
   */
  cancelApply(setupId: string, at: string): PipelineSetupChanged {
    const setup   = this.setupRecord.requireOpenSetup(setupId);
    const request = setup.applyRequest;
    if (request === null) throw new BoardRefusal({ reason: 'no-apply-pending', setupId });
    setup.applyRequest      = null;
    setup.currentStep       = 'design';
    setup.stepStates.design = 'in-progress';
    setup.stepStates.apply  = 'not-started';
    this.setupRecord.store(setup);
    const fields = { revision: request.draftRevision, state: request.state };
    return { logged: [this.records.logger.log({ kind: 'pipeline-apply-cancelled', setupId, fields }, at)], setup };
  }

  /** The stored sources of the constitution main holds; `null` when none are stored or the file could not be read. */
  storedConstitutionSources(): Readonly<StoredConstitutionSources> | null {
    const reading = this.records.constitutionSourcesReading;
    return reading.verdict === 'readable' ? reading.sources : null;
  }

  /** What the hold writes to `constitution-sources.json`: the sources an Apply stored, or nothing. */
  constitutionSourcesWrite(): { write: 'sources'; sources: StoredConstitutionSources } | { write: 'unchanged' } {
    const reading = this.records.constitutionSourcesReading;
    if (!this.records.constitutionSourcesChanged || reading.verdict !== 'readable') return { write: 'unchanged' };
    return { write: 'sources', sources: reading.sources };
  }

  /**
   * Stage 1 of a request of `draftRevision` against main's texts: `committing` when that revision already waits, else its refusals in the
   * order a request meets them, or `proceeds`.
   */
  private applyRequestVerdictOf(setup: Readonly<PipelineSetup>, requesting: ApplyMainReading & { draftRevision: number }): 'committing' | 'proceeds' {
    const { applyRequest, setupId } = setup;
    const pendingStates: readonly string[] = PENDING_APPLY_REQUEST_STATES;
    if (applyRequest !== null && pendingStates.includes(applyRequest.state)) {
      if (applyRequest.draftRevision === requesting.draftRevision) return 'committing';
      throw new BoardRefusal({ reason: 'pipeline-apply-pending', setupId });
    }
    this.refuseUnappliable(setup, requesting.draftRevision);
    this.refuseMovedConstitution(setup, requesting.mainConstitution, mainHoldsTheDraftText(setup, requesting.mainConstitution));
    this.refuseMovedPipeline(setup, this.appliedPipelineOf(setup, requesting));
    return 'proceeds';
  }

  /** Stage 1's refusals that do not read main: a stale revision, an open question, a step to recheck, a touched snapshot. */
  private refuseUnappliable(setup: Readonly<PipelineSetup>, draftRevision: number): void {
    const { setupId } = setup;
    if (draftRevision !== setup.draftRevision) {
      throw new BoardRefusal({
        reason: 'pipeline-draft-stale', setupId, revision: draftRevision, currentRevision: setup.draftRevision
      });
    }
    const questionIds = setup.questions.filter((question) => question.answer === null).map((question) => question.questionId);
    if (questionIds.length > 0) throw new BoardRefusal({ reason: 'setup-question-open', setupId, questionIds });
    const steps = PIPELINE_SETUP_STEPS.filter((step) => step !== 'apply' && setup.stepStates[step] === 'needs-recheck');
    if (steps.length > 0) throw new BoardRefusal({ reason: 'setup-step-needs-recheck', setupId, steps });
    if (this.setupRecord.setupSnapshotIsTouched(setupId)) throw new BoardRefusal({ reason: 'setup-snapshot-touched', setupId });
  }

  /**
   * Main's `forge/constitution.md` must be the one the record opened on, unless main already holds the draft's text, as after a hand commit of
   * it. A draft with no text cannot remove a file main holds.
   */
  private refuseMovedConstitution(setup: Readonly<PipelineSetup>, mainConstitution: MainConstitution | null, mainHoldsText: boolean): void {
    if (mainHoldsText) return;
    const baseBlob = setup.constitution?.baseBlob ?? null;
    const mainBlob = mainConstitution?.blob ?? null;
    if (baseBlob !== mainBlob) throw new BoardRefusal({
      reason: 'constitution-moved', setupId: setup.setupId, baseBlob, mainBlob
    });
    if (draftConstitutionTextOf(setup) === null) throw new BoardRefusal({ reason: 'constitution-empty' });
  }

  /** Stage 2 finds the draft's text on main. */
  private refuseTextMissingOnMain(setup: Readonly<PipelineSetup>, reading: ApplyMainReading): void {
    if (mainHoldsTheDraftText(setup, reading.mainConstitution)) return;
    throw new BoardRefusal({
      reason: 'constitution-moved', setupId: setup.setupId, baseBlob: setup.constitution?.baseBlob ?? null, mainBlob: reading.mainConstitution?.blob ?? null
    });
  }

  /** The stored pipeline must be the record's base, or this draft as applied: a `gate` verb since the record opened refuses. */
  private refuseMovedPipeline(setup: Readonly<PipelineSetup>, applied: Readonly<Pipeline>): void {
    const stored      = PipelineFromDefinitionUtil.setupShapeOf(this.records.appliedPipeline());
    const contentHash = stored === null ? null : PipelineUtil.contentHashOf(stored);
    if (contentHash === setup.baseContentHash || (stored !== null && storedFormHashOf(stored) === storedFormHashOf(applied))) return;
    throw new BoardRefusal({
      reason: 'pipeline-moved', setupId: setup.setupId, baseContentHash: setup.baseContentHash, contentHash
    });
  }

  /**
   * The draft, or the base for a record with none, with the record's agent and billing, read with main's constitution file once main
   * holds the draft's text.
   */
  private appliedPipelineOf(setup: Readonly<PipelineSetup>, reading: ApplyMainReading): Pipeline {
    const applied = structuredClone(setup.draft ?? this.setupRecord.basePipeline()) as Pipeline;
    if (setup.agent !== null) applied.agent = PipelineSetupUtil.agentCopyOf(setup.agent);
    // A record with no billing chosen keeps the draft's, the stored pipeline's for an update, so Apply writes no billing nobody chose.
    if (setup.billing !== null) applied.billing = PipelineSetupUtil.billingCopyOf(setup.billing);
    const { mainConstitution } = reading;
    if (mainConstitution !== null && draftConstitutionTextOf(setup) !== null) applied.constitution = { path: mainConstitution.path };
    return applied;
  }

  /** The agent's sources of the text main now holds, keyed by its blob id; unknown keys of the stored file stay. */
  private storeConstitutionSources(setup: Readonly<PipelineSetup>, mainConstitution: MainConstitution | null): void {
    if (mainConstitution === null || setup.constitution === null) return;
    const stored = this.records.constitutionSourcesReading;
    this.records.constitutionSourcesReading = {
      verdict: 'readable',
      sources: {
        formatVersion: 1,
        blob:          mainConstitution.blob,
        annotations:   setup.constitution.annotations.map((annotation) => ({ ...annotation })),
        extra:         stored.verdict === 'readable' ? stored.sources.extra : [],
      },
    };
    this.records.constitutionSourcesChanged = true;
  }

  /** Whether the log already holds this setup's `pipeline-applied` at this revision: the stored log, or this hold's. */
  private revisionWasApplied(setupId: string, draftRevision: number): boolean {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords].some((record) => record.kind === 'pipeline-applied'
      && record.setupId === setupId && record.fields.revision === draftRevision);
  }

  private requirePendingRequest(setup: Readonly<PipelineSetup>): NonNullable<PipelineSetup['applyRequest']> {
    const request = setup.applyRequest;
    const pendingStates: readonly string[] = PENDING_APPLY_REQUEST_STATES;
    if (request === null || !pendingStates.includes(request.state)) throw new BoardRefusal({ reason: 'no-apply-pending', setupId: setup.setupId });
    return request;
  }
}
