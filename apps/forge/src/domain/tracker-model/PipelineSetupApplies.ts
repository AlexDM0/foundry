/**
 * The setup record's Apply: the request checks the record and the draft, and waits for main to hold the board documents the setup's draft
 * changes; the finish stores the draft as a version with the setup's billing and agent and its channel, logs and closes the record and its
 * draft, idempotent by setup and draft revision.
 */
import type { Logged, PipelineApplyChanged, PipelineSetupChanged } from './@types/BoardChanges.ts';
import type {
  BoardDocument,
  BoardDocumentChange,
  PipelineDraftRecord,
  RowReference
} from './@types/Pipeline.ts';
import type { BoardDocumentOnTheMainLine } from './@types/PipelineDraftEdit.ts';
import type {
  ApplyFinishing,
  ApplyHolding,
  ApplyMainReading,
  ApplyRefusal,
  ApplyRequesting,
  PipelineSetup
} from './@types/PipelineSetup.ts';
import type { BoardRecords }                                                            from './BoardRecords.ts';
import { BoardRefusal, type BoardRefusalDetail }                                        from './BoardRefusal.ts';
import type { Decisions }                                                               from './Decisions.ts';
import type { JobControls }                                                             from './JobControls.ts';
import type { Jobs }                                                                    from './Jobs.ts';
import type { DefinitionProblemOf, PipelineDraftMoves }                                 from './PipelineDraftMoves.ts';
import type { PipelineSetupRecord }                                                     from './PipelineSetupRecord.ts';
import type { TrackerChanges }                                                          from './TrackerChanges.ts';
import { PIPELINE_APPLIED_DECISION_REASON }                                             from './constants/DecisionAndIncidentVocabulary.ts';
import { INTERRUPTED_APPLY_REASON, PENDING_APPLY_REQUEST_STATES, PIPELINE_SETUP_STEPS } from './constants/PipelineSetupVocabulary.ts';
import { BoardDocumentChangesUtil }                                                     from './utils/BoardDocumentChangesUtil.ts';
import { PipelineDefinitionUtil }                                                       from './utils/PipelineDefinitionUtil.ts';

/** What main holds of a document the draft changes: its text and blob, `null` for no file, `undefined` where the caller did not read it. */
function mainLineTextOf(document: Readonly<BoardDocument>, reading: ApplyMainReading): BoardDocumentOnTheMainLine['onMainLine'] | undefined {
  if (document.kind === 'constitution') return reading.mainConstitution === null ? null : { markdown: reading.mainConstitution.markdown, blob: reading.mainConstitution.blob };
  return reading.otherBoardDocuments?.find((read) => BoardDocumentChangesUtil.documentsAreEqual(read.document, document))?.onMainLine;
}

/** The text Apply leaves of the document, `null` for no file: an empty text writes none. */
function textApplyLeavesOf(held: Readonly<BoardDocumentChange>): string | null {
  if (held.change.kind === 'remove' || held.change.markdown === '') return null;
  return held.change.markdown;
}

/** Main holds the text Apply leaves of the document already; one not read is not taken to hold it. */
function mainHoldsTheText(held: Readonly<BoardDocumentChange>, reading: ApplyMainReading): boolean {
  const onMainLine = mainLineTextOf(held.document, reading);
  return onMainLine !== undefined && (onMainLine?.markdown ?? null) === textApplyLeavesOf(held);
}

/** Main holds every text the draft leaves, as once Apply's commit landed. */
function mainHoldsEveryDraftText(draft: Readonly<PipelineDraftRecord> | null, reading: ApplyMainReading): boolean {
  return (draft?.boardDocumentChanges ?? []).every((held) => mainHoldsTheText(held, reading));
}

/** No commit is due: main holds every text already, and the draft makes no copy, whose origin a commit would write beside it. */
function appliesWithoutACommit(draft: Readonly<PipelineDraftRecord> | null, reading: ApplyMainReading): boolean {
  return (draft?.boardDocumentChanges ?? []).every((held) => held.change.kind !== 'copy-from-default' && mainHoldsTheText(held, reading));
}

/** A row of the draft's changes as the applied record names it, such as `step:builder` or `board-document:constitution`. */
function rowNameOf(row: Readonly<RowReference>): string {
  switch (row.kind) {
    case 'step':           return `step:${row.stepKey}`;
    case 'hook':           return `hook:${row.hookId}`;
    case 'gate':           return `gate:${row.gateId}`;
    case 'prepare-step':   return `prepare-step:${row.prepareStepId}`;
    case 'phase':          return `phase:${row.phase}`;
    case 'board-document': return `board-document:${BoardDocumentChangesUtil.documentNameOf(row.document)}`;
  }
}

export class PipelineSetupApplies {
  constructor(
    private readonly records: BoardRecords,
    private readonly setupRecord: PipelineSetupRecord,
    private readonly pipelineDraftMoves: PipelineDraftMoves,
    private readonly trackerChanges: TrackerChanges,
    private readonly decisionRules: Decisions,
    private readonly jobRules: Jobs,
    private readonly jobControls: JobControls,
  ) {}

  /**
   * Stage 1. A revision already waiting or already applied answers as it stands; otherwise `applyRequestVerdictOf` refuses what blocks it,
   * the checks of "Update pipeline" by `problemOf` among them. When main holds every text of the draft and it makes no copy, stage 2 runs at
   * once; else the request waits for the Airlock's commit of the draft's board documents and nothing else is written.
   */
  requestApply(setupId: string, requesting: ApplyRequesting, problemOf: DefinitionProblemOf, at: string): PipelineApplyChanged {
    const reading = this.records.pipelineSetupReading;
    if (reading.verdict === 'malformed') throw new BoardRefusal({ reason: 'pipeline-setup-unreadable', problem: reading.problem });
    if ((reading.verdict === 'absent' || reading.setup.setupId !== setupId) && this.revisionWasApplied(setupId, requesting.draftRevision)) {
      return { logged: [], outcome: 'already-applied', setup: null };
    }
    const setup = this.setupRecord.requireOpenSetup(setupId);
    if (this.applyRequestVerdictOf(setup, requesting, problemOf) === 'committing') return { logged: [], outcome: 'committing', setup };
    if (appliesWithoutACommit(this.pipelineDraftMoves.setupDraft(), requesting)) return this.finishApply(setupId, { ...requesting, constitutionCommit: null }, at);
    setup.applyRequest = {
      draftRevision: requesting.draftRevision,
      resumesBoard:  requesting.resumesBoard,
      through:       requesting.through,
      commitJobId:   null,
      state:         'committing',
      reason:        null,
    };
    this.setupRecord.store(setup);
    const fields = { revision: requesting.draftRevision, resumesBoard: requesting.resumesBoard };
    return { logged: [this.records.logger.log({ kind: 'pipeline-apply-requested', setupId, fields }, at)], outcome: 'committing', setup };
  }

  /**
   * The refusal a request to apply the open record's current draft meets now, `null` when it would proceed or already waits: stage 1's
   * checks against `reading`, main's texts as the caller read them, shared with `requestApply`. The draft's own checks wait for the request.
   */
  applyRefusalOf(setupId: string, reading: ApplyMainReading): BoardRefusalDetail | null {
    const setup = this.setupRecord.openSetupRecord();
    if (setup?.setupId !== setupId) return null;
    try {
      this.applyRequestVerdictOf(setup, { ...reading, draftRevision: this.pipelineDraftMoves.setupDraft()?.revision ?? 0 });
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
    const draft = this.pipelineDraftMoves.setupDraft();
    if (draft !== null) {
      if (finishing.draftRevision !== draft.revision) {
        throw new BoardRefusal({
          reason: 'pipeline-draft-stale', setupId, revision: finishing.draftRevision, currentRevision: draft.revision
        });
      }
      this.refuseTextMissingOnMain(setup, draft, finishing);
      this.refuseMovedPipeline(setup, draft);
      const application = { through: finishing.through, boardDocumentsCommit: finishing.constitutionCommit };
      this.trackerChanges.applySetupDraft(draft, { billing: setup.billing, agent: setup.agent }, application, at);
    }
    const changedFields = [...new Set((draft?.changes ?? []).flatMap((change) => change.rows.map(rowNameOf)))];
    const logged = this.decisionRules.decisions().filter((decision) => decision.kind === 'checks-not-set')
      .flatMap((decision) => this.decisionRules.withdrawDecision(decision.id, PIPELINE_APPLIED_DECISION_REASON, at).logged);
    if (finishing.resumesBoard) logged.push(...this.trackerChanges.setHephaestusState('running', at).logged);
    if (!this.revisionWasApplied(setupId, finishing.draftRevision)) {
      logged.push(this.records.logger.log({
        kind:   'pipeline-applied',
        setupId,
        fields: {
          revision:           finishing.draftRevision,
          resumesBoard:       finishing.resumesBoard,
          changedFields,
          newFields:          [],
          removedFields:      [],
          constitutionCommit: finishing.constitutionCommit,
        },
      }, at));
    }
    this.records.pipelineSetupReading = { verdict: 'absent' };
    this.records.pipelineSetupChanged = true;
    return { logged, outcome: 'applied', setup };
  }

  /**
   * An open record whose Apply stored its version and was cut short before its close: the applied version is an Apply's of the setup's draft,
   * or the draft is gone with the version stored. Hephaestus's start finishes it, resuming the board only as a stored request asked; a draft
   * that cannot be read leaves the record for User, as its Apply cannot be judged.
   */
  finishHalfAppliedSetup(reading: ApplyMainReading, at: string): PipelineApplyChanged | null {
    const setup = this.setupRecord.openSetupRecord();
    const draft = this.readableSetupDraft();
    if (setup === null || draft === 'unreadable' || !this.draftIsApplied(draft) || !mainHoldsEveryDraftText(draft, reading)) return null;
    // The version is stored already, so the channel is the request's only where one is stored, and no version records it again.
    const through = setup.applyRequest?.through ?? 'command-line';
    const draftRevision = draft?.revision ?? setup.applyRequest?.draftRevision ?? 0;
    return this.finishApply(setup.setupId, {
      ...reading, draftRevision, resumesBoard: setup.applyRequest?.resumesBoard ?? false, through, constitutionCommit: null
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

  /** Whether a version was applied since the setup opened that is not this setup's own Apply: stage 2 would refuse it. */
  storedPipelineMovedSince(setupId: string): boolean {
    this.setupRecord.requireOpenSetup(setupId);
    return this.versionAppliedMeanwhile(this.pipelineDraftMoves.setupDraft());
  }

  /**
   * Clears a committing, held or refused request; the record is back at the Pipeline step, in progress, shown and editable, Apply is not
   * reached, and its draft is not stored.
   */
  cancelApply(setupId: string, at: string): PipelineSetupChanged {
    const setup   = this.setupRecord.requireOpenSetup(setupId);
    const request = setup.applyRequest;
    if (request === null) throw new BoardRefusal({ reason: 'no-apply-pending', setupId });
    setup.applyRequest        = null;
    setup.currentStep         = 'pipeline';
    setup.shownStep           = 'pipeline';
    setup.leftAt              = at;
    setup.stepStates.pipeline = 'in-progress';
    setup.stepStates.apply    = 'not-started';
    this.setupRecord.store(setup);
    const fields = { revision: request.draftRevision, state: request.state };
    return { logged: [this.records.logger.log({ kind: 'pipeline-apply-cancelled', setupId, fields }, at)], setup };
  }

  /**
   * Stage 1 of a request of `draftRevision` against main's texts: `committing` when that revision already waits, else its refusals in the
   * order a request meets them, or `proceeds`.
   */
  private applyRequestVerdictOf(
    setup: Readonly<PipelineSetup>,
    requesting: ApplyMainReading & { draftRevision: number },
    problemOf?: DefinitionProblemOf,
  ): 'committing' | 'proceeds' {
    const { applyRequest, setupId } = setup;
    const pendingStates: readonly string[] = PENDING_APPLY_REQUEST_STATES;
    if (applyRequest !== null && pendingStates.includes(applyRequest.state)) {
      if (applyRequest.draftRevision === requesting.draftRevision) return 'committing';
      throw new BoardRefusal({ reason: 'pipeline-apply-pending', setupId });
    }
    const draft = this.requireSetupDraft();
    this.refuseUnappliable(setup, draft, requesting.draftRevision);
    const problem = problemOf?.(draft.definition) ?? null;
    if (problem !== null) throw new BoardRefusal({ reason: 'pipeline-draft-refused', problem });
    this.refuseDocumentsMovedOnMain(setup, draft, requesting);
    this.refuseMovedPipeline(setup, draft);
    return 'proceeds';
  }

  /** The setup's draft, `null` where none is open, or `unreadable` where the stored draft cannot be read. */
  private readableSetupDraft(): Readonly<PipelineDraftRecord> | null | 'unreadable' {
    try {
      return this.pipelineDraftMoves.setupDraft();
    } catch (refusal) {
      if (refusal instanceof BoardRefusal) return 'unreadable';
      throw refusal;
    }
  }

  private requireSetupDraft(): Readonly<PipelineDraftRecord> {
    const draft = this.pipelineDraftMoves.setupDraft();
    if (draft === null) throw new BoardRefusal({ reason: 'no-pipeline-draft' });
    return draft;
  }

  /** Stage 1's refusals that do not read main: a stale revision, an open question, a step to recheck, a touched snapshot. */
  private refuseUnappliable(setup: Readonly<PipelineSetup>, draft: Readonly<PipelineDraftRecord>, draftRevision: number): void {
    const { setupId } = setup;
    if (draftRevision !== draft.revision) {
      throw new BoardRefusal({
        reason: 'pipeline-draft-stale', setupId, revision: draftRevision, currentRevision: draft.revision
      });
    }
    const questionIds = setup.questions.filter((question) => question.answer === null).map((question) => question.questionId);
    if (questionIds.length > 0) throw new BoardRefusal({ reason: 'setup-question-open', setupId, questionIds });
    const steps = PIPELINE_SETUP_STEPS.filter((step) => step !== 'apply' && setup.stepStates[step] === 'needs-recheck');
    if (steps.length > 0) throw new BoardRefusal({ reason: 'setup-step-needs-recheck', setupId, steps });
    if (this.setupRecord.setupSnapshotIsTouched(setupId)) throw new BoardRefusal({ reason: 'setup-snapshot-touched', setupId });
  }

  /**
   * Each document the draft changes must be on main as the change found it, unless main already holds the draft's text, as after a hand
   * commit of it; a move of anything else on main is applied over. A document the caller did not read is judged by the commit alone. A draft
   * with no constitution cannot remove the one main holds.
   */
  private refuseDocumentsMovedOnMain(setup: Readonly<PipelineSetup>, draft: Readonly<PipelineDraftRecord>, reading: ApplyMainReading): void {
    for (const held of draft.boardDocumentChanges) {
      const onMainLine = mainLineTextOf(held.document, reading);
      if (onMainLine === undefined || mainHoldsTheText(held, reading)) continue;
      const mainBlob = onMainLine?.blob ?? null;
      if (mainBlob !== held.mainBlobWhenStarted) {
        throw new BoardRefusal({
          reason: 'board-document-on-main', setupId: setup.setupId, document: held.document, baseBlob: held.mainBlobWhenStarted, mainBlob
        });
      }
      if (held.document.kind === 'constitution' && textApplyLeavesOf(held) === null) throw new BoardRefusal({ reason: 'constitution-empty' });
    }
  }

  /** Stage 2 finds every text of the draft on main. */
  private refuseTextMissingOnMain(setup: Readonly<PipelineSetup>, draft: Readonly<PipelineDraftRecord>, reading: ApplyMainReading): void {
    const missing = draft.boardDocumentChanges.find((held) => !mainHoldsTheText(held, reading));
    if (missing === undefined) return;
    throw new BoardRefusal({
      reason:   'board-document-on-main',
      setupId:  setup.setupId,
      document: missing.document,
      baseBlob: missing.mainBlobWhenStarted,
      mainBlob: mainLineTextOf(missing.document, reading)?.blob ?? null,
    });
  }

  /** The applied version must be the one the setup's draft was made on, or this draft as its own Apply stored it: one applied meanwhile refuses. */
  private refuseMovedPipeline(setup: Readonly<PipelineSetup>, draft: Readonly<PipelineDraftRecord>): void {
    if (!this.versionAppliedMeanwhile(draft)) return;
    throw new BoardRefusal({ reason: 'pipeline-moved', setupId: setup.setupId, appliedVersionNumber: this.pipelineDraftMoves.appliedVersion()?.versionNumber ?? 0 });
  }

  private versionAppliedMeanwhile(draft: Readonly<PipelineDraftRecord> | null): boolean {
    const applied = this.pipelineDraftMoves.appliedVersion();
    if (draft !== null && (applied?.versionNumber ?? null) === draft.baseVersionNumber) return false;
    return applied !== null && !this.draftIsApplied(draft);
  }

  /** The applied version is an Apply's of the setup's draft, or the draft is gone beside one an Apply stored: the Apply was cut short. */
  private draftIsApplied(draft: Readonly<PipelineDraftRecord> | null): boolean {
    const applied = this.pipelineDraftMoves.appliedVersion();
    if (applied?.application !== 'apply-pipeline') return false;
    if (draft === null) return true;
    return applied.versionNumber > (draft.baseVersionNumber ?? 0) && PipelineDefinitionUtil.definitionsAreEqual(applied.definition, draft.definition);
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
