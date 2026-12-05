/** The Board's changes to the tracker as a whole rather than to one row or ticket: its settings, a note in its log, and its clearing. */
import type {
  ConcurrencyLimitSet,
  Logged,
  PipelineChanged,
  HephaestusStateSet,
  TrackerCleared
} from './@types/BoardChanges.ts';
import { GATE_PHASES, type GatePhase, type GateRunStamp } from './@types/GatePhase.ts';
import type { PipelineStepRun }                           from './@types/Job.ts';
import type { LogRecordFieldsOf }                         from './@types/LogRecord.ts';
import {
  type AppliedPipeline,
  type AppliedThrough,
  BOARD_SETTINGS_FORMAT_VERSION,
  type BoardSettingsRecord,
  type GateDefinition,
  type GateId,
  type NetworkReach,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  type PipelineAgent,
  type PipelineApproval,
  type PipelineBilling,
  type PipelineDefinition,
  type PipelineDraftRecord,
  type PipelineGate,
  type PipelineStep,
  type PipelineTool,
  type PipelineVersionRecord
} from './@types/Pipeline.ts';
import type {
  DraftEdit,
  GateFields,
  GateStepKey,
  SwitchableApprovalStepKey
} from './@types/PipelineDraftEdit.ts';
import type { HephaestusState, ViewRange }              from './@types/TrackerProgress.ts';
import type { BoardRecords }                            from './BoardRecords.ts';
import { BoardRefusal }                                 from './BoardRefusal.ts';
import type { DispatchQueries }                         from './DispatchQueries.ts';
import type { DefinitionProblemOf, PipelineDraftMoves } from './PipelineDraftMoves.ts';
import { PENDING_APPLY_REQUEST_STATES }                 from './constants/PipelineSetupVocabulary.ts';
import { PipelineDefinitionEditUtil }                   from './utils/PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionUtil }                       from './utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }                   from './utils/PipelineFromDefinitionUtil.ts';
import { TicketChartUtil }                              from './utils/TicketChartUtil.ts';

const ACCEPTS_EVERY_DEFINITION: DefinitionProblemOf = () => null;

/** What a setup chose outside its draft, which its Apply writes into the board settings: none where the setup chose none. */
export interface SetupChoices {
  billing: PipelineBilling | null;
  agent:   PipelineAgent | null;
}

/** How an Apply stores its version: the channel it was asked through, and the commit of its board documents, `null` where it made none. */
export interface SetupApplication {
  through:              AppliedThrough;
  boardDocumentsCommit: string | null;
}

const BOARD_SETTINGS_KEYS = ['formatVersion', 'billing', 'agent', 'tools', 'assistant', 'reach'] as const satisfies readonly (keyof BoardSettingsRecord)[];

const DOES_NOT_REACH: NetworkReach = Object.freeze({ kind: 'does-not-reach' });

const GATE_STEP_OF_PHASE: Readonly<Record<GatePhase, GateStepKey>> = Object.freeze({ build: 'build-gates', review: 'review-gates', merge: 'airlock-merge' });

const SWITCHED_APPROVAL_STEP_OF_APPROVAL: Readonly<Record<Exclude<PipelineApproval, 'merge'>, SwitchableApprovalStepKey>> = Object.freeze({
  tickets: 'approve-the-ticket',
  spec:    'approve-the-spec',
  plan:    'approve-the-plan-and-test-criteria',
});

/** Today's gate as the draft's gate fields: no domain is no network. */
function gateFieldsOf(gate: Readonly<PipelineGate>): GateFields {
  const domains = gate.network ?? [];
  return {
    name:                  gate.name,
    folder:                gate.in ?? null,
    command:               gate.run,
    fixCommand:            gate.fix ?? null,
    network:               domains.length === 0 ? { kind: 'does-not-reach' } : { kind: 'reaches', domains: [...domains] },
    writesOutsideWorktree: [...(gate.writes ?? [])],
    definedBy:             [...(gate.definedBy ?? [])],
  };
}

/** A gate step saved with new placements, its name and threshold as they are. */
function savedGateStepOf(definition: Readonly<PipelineDefinition>, phase: GatePhase, placedGateIds: readonly GateId[]): DraftEdit {
  const stepKey = GATE_STEP_OF_PHASE[phase];
  const step = PipelineDefinitionUtil.gateStepOfPhase(definition, phase);
  return {
    kind:          'save-gate-step',
    stepKey,
    name:          step.name,
    placedGateIds: [...placedGateIds],
    ...(stepKey === 'airlock-merge' ? { reReviewAfterConflictThresholdLines: definition.mergePhase.airlockMerge.reReviewAfterConflictThresholdLines } : {}),
  };
}

/** Two board settings records that would store the same file: each key the record holds, in its own order. */
function boardSettingsAreTheSame(first: Readonly<BoardSettingsRecord>, second: Readonly<BoardSettingsRecord>): boolean {
  const canonicalOf = (boardSettings: Readonly<BoardSettingsRecord>): string => JSON.stringify(BOARD_SETTINGS_KEYS.map((key) => boardSettings[key] ?? null));
  return canonicalOf(first) === canonicalOf(second);
}

/**
 * The number Apply stores the setup's draft under: the applied version's own where that version already is the draft, else the next one;
 * over versions that cannot be read, which Apply replaces, the first.
 */
export function applyVersionNumberOf(appliedVersion: Readonly<PipelineVersionRecord> | null, draft: Readonly<PipelineDraftRecord>): number {
  if (appliedVersion === null) return 1;
  return PipelineDefinitionUtil.definitionsAreEqual(appliedVersion.definition, draft.definition) ? appliedVersion.versionNumber : appliedVersion.versionNumber + 1;
}

export class TrackerChanges {
  constructor(
    private readonly records: BoardRecords,
    private readonly dispatchQueries: DispatchQueries,
    private readonly pipelineDraftMoves: PipelineDraftMoves,
  ) {}

  setChartRange(view: ViewRange, at: string): Logged {
    this.records.progress.view = view;
    return { logged: [this.records.logger.log({ kind: 'chart-range-set', fields: { view } }, at)] };
  }

  setConcurrencyLimit(limit: number, at: string): ConcurrencyLimitSet {
    const previousLimit                    = this.dispatchQueries.concurrency().limit;
    this.records.progress.concurrencyLimit = limit;
    const logged                           = [this.records.logger.log({ kind: 'concurrency-limit-set', fields: { limit } }, at)];
    return { logged, previousLimit, concurrency: this.dispatchQueries.concurrency() };
  }

  /** Whether the board may take it now is its command's to judge: only git knows the branches the old names left. */
  setBranchNamespace(branchNamespace: string, at: string): Logged {
    this.records.progress.branchNamespace = branchNamespace;
    return { logged: [this.records.logger.log({ kind: 'branch-namespace-set', fields: { namespace: branchNamespace } }, at)] };
  }

  setHephaestusState(state: HephaestusState, at: string): HephaestusStateSet {
    const { progress }   = this.records;
    const previousState  = this.dispatchQueries.hephaestusState();
    progress.hephaestusState = state;
    return { logged: [this.records.logger.log({ kind: 'hephaestus-set', fields: { state } }, at)], previousState };
  }

  /**
   * While an Apply waits for its constitution commit, a `gate` verb would change the pipeline the request was checked against, so it
   * refuses, and the request's `pipeline-moved` check stays true until its stage 2.
   */
  private refusePendingApply(): void {
    const reading = this.records.pipelineSetupReading;
    if (reading.verdict !== 'readable' || reading.setup.applyRequest === null) return;
    const pendingStates: readonly string[] = PENDING_APPLY_REQUEST_STATES;
    if (pendingStates.includes(reading.setup.applyRequest.state)) throw new BoardRefusal({ reason: 'pipeline-apply-pending', setupId: reading.setup.setupId });
  }

  /** The pipeline the board runs after a `gate` verb: the applied one, or the definition it works on where none is applied yet. */
  private appliedPipelineNow(): AppliedPipeline {
    return this.records.appliedPipeline() ?? {
      definition:    this.pipelineDraftMoves.workingDefinition(),
      boardSettings: this.pipelineDraftMoves.boardSettings() ?? { formatVersion: BOARD_SETTINGS_FORMAT_VERSION },
    };
  }

  /** A board setting the `gate` verbs set outside any draft: the board settings are written where they change; no version is applied. */
  private changedBoardSettingsOf(change: (boardSettings: BoardSettingsRecord) => void, logged: Logged['logged']): PipelineChanged {
    this.refusePendingApply();
    const stored = this.pipelineDraftMoves.boardSettings() ?? { formatVersion: BOARD_SETTINGS_FORMAT_VERSION };
    const boardSettings = structuredClone(stored) as BoardSettingsRecord;
    change(boardSettings);
    if (!boardSettingsAreTheSame(boardSettings, stored)) this.records.pipelineRecordWrites.boardSettings = boardSettings;
    return { logged, appliedPipeline: this.appliedPipelineNow() };
  }

  /** A `gate` verb's edits of the one draft, applied as the next version; its own log record comes first, as it always did. */
  private appliedGateVerbOf(edits: readonly DraftEdit[], logged: Logged['logged'], problemOf: DefinitionProblemOf, at: string): PipelineChanged {
    const applied = this.pipelineDraftMoves.applyGateVerb(edits, problemOf, at);
    return { logged: [...logged, ...applied.logged], appliedPipeline: this.appliedPipelineNow() };
  }

  /** The one gate a verb names; none is `unknown-gate`, and several, which names that may repeat allow, are refused rather than guessed. */
  private requireOneGateNamed(name: string): GateDefinition {
    const definition = this.pipelineDraftMoves.workingDefinition();
    const named = PipelineDefinitionEditUtil.gatesNamed(definition, name);
    if (named.length > 1) throw new BoardRefusal({ reason: 'names-more-than-one-gate', name, gateIds: named.map((gate) => gate.gateId) });
    const [gate] = named;
    if (gate === undefined) throw new BoardRefusal({ reason: 'unknown-gate', gateName: name, gateNames: definition.gates.map((candidate) => candidate.name) });
    return gate;
  }

  /** A step of the same name is replaced where it stands, keeping the network it has, so a prepare step is set rather than added twice. */
  setPrepareStep(step: PipelineStep, at: string, problemOf: DefinitionProblemOf = ACCEPTS_EVERY_DEFINITION): PipelineChanged {
    this.refusePendingApply();
    const definition = this.pipelineDraftMoves.workingDefinition();
    const named = definition.prepareSteps.filter((candidate) => candidate.name === step.name);
    const prepareStepIds = named.map((candidate) => candidate.prepareStepId);
    if (named.length > 1) throw new BoardRefusal({ reason: 'names-more-than-one-prepare-step', name: step.name, prepareStepIds });
    const [stored] = named;
    const fields = {
      name: step.name, folder: step.in ?? null, command: step.run, network: stored?.network ?? DOES_NOT_REACH
    };
    const edit: DraftEdit = stored === undefined
      ? { kind: 'add-prepare-step', prepareStep: fields }
      : { kind: 'save-prepare-step', prepareStepId: stored.prepareStepId, prepareStep: fields };
    const logged = [this.records.logger.log({ kind: 'pipeline-prepare-step-set', fields: { name: step.name, run: step.run } }, at)];
    return this.appliedGateVerbOf([edit], logged, problemOf, at);
  }

  /**
   * A gate of the same name is replaced where it stands. With no `phases`, a new gate runs last in every phase and a replaced one keeps its
   * phases; with them, the gate runs in exactly those phases, keeping its place in a phase it was in and running last in one it joins.
   */
  addGate(gate: PipelineGate, at: string, phases: readonly GatePhase[] | null = null, problemOf: DefinitionProblemOf = ACCEPTS_EVERY_DEFINITION): PipelineChanged {
    this.refusePendingApply();
    if (phases !== null) this.refuseUnusablePhases(gate.name, phases);
    const definition = this.pipelineDraftMoves.workingDefinition();
    const named = PipelineDefinitionEditUtil.gatesNamed(definition, gate.name);
    if (named.length > 1) throw new BoardRefusal({ reason: 'names-more-than-one-gate', name: gate.name, gateIds: named.map((candidate) => candidate.gateId) });
    const [stored] = named;
    const forgeOnly = gate.forgeOnly === true;
    const gateId = stored?.gateId ?? PipelineDefinitionUtil.nextIdentifierOf(this.pipelineDraftMoves.workingIdentifiersIssued(), 'gates').identifier;
    const edits: DraftEdit[] = [stored === undefined
      ? {
        kind: 'define-gate', gate: gateFieldsOf(gate), placeInGateStep: null, forgeOnly
      }
      : {
        kind: 'save-gate', gateId, gate: gateFieldsOf(gate), forgeOnly
      }];
    if (stored === undefined || phases !== null) {
      for (const phase of GATE_PHASES) {
        const step = PipelineDefinitionUtil.gateStepOfPhase(definition, phase);
        const runsInPhase = phases === null || phases.includes(phase);
        const isInPhase = step.placedGateIds.includes(gateId);
        if (runsInPhase && !isInPhase) edits.push(savedGateStepOf(definition, phase, [...step.placedGateIds, gateId]));
        if (!runsInPhase && isInPhase) edits.push(savedGateStepOf(definition, phase, step.placedGateIds.filter((placedGateId) => placedGateId !== gateId)));
      }
    }
    const logged = [this.records.logger.log({ kind: 'pipeline-gate-added', fields: { name: gate.name, run: gate.run } }, at)];
    return this.appliedGateVerbOf(edits, logged, problemOf, at);
  }

  /** A gate in no phase would never run, and a phase the pipeline does not know has no place to run it. */
  private refuseUnusablePhases(gateName: string, phases: readonly GatePhase[]): void {
    if (phases.length === 0) throw new BoardRefusal({ reason: 'gate-without-phase', gateName });
    const unknownPhase = phases.find((phase) => !GATE_PHASES.includes(phase));
    if (unknownPhase !== undefined) throw new BoardRefusal({ reason: 'unknown-gate-phase', phase: unknownPhase, phases: GATE_PHASES });
  }

  /** Only a new order of the gates the phase already runs: a gate joins or leaves a phase through `addGate`, so no gate is left in none. */
  orderPhaseGates(phase: GatePhase, names: readonly string[], at: string, problemOf: DefinitionProblemOf = ACCEPTS_EVERY_DEFINITION): PipelineChanged {
    this.refusePendingApply();
    if (!GATE_PHASES.includes(phase)) throw new BoardRefusal({ reason: 'unknown-gate-phase', phase, phases: GATE_PHASES });
    const gateIds = names.map((name) => this.requireOneGateNamed(name).gateId);
    const definition = this.pipelineDraftMoves.workingDefinition();
    const { placedGateIds } = PipelineDefinitionUtil.gateStepOfPhase(definition, phase);
    const isReorder = gateIds.length > 0 && new Set(gateIds).size === gateIds.length && gateIds.length === placedGateIds.length
      && gateIds.every((gateId) => placedGateIds.includes(gateId));
    if (!isReorder) {
      const phaseGateNames = PipelineDefinitionUtil.gatesOfPhase(definition, phase).map((gate) => gate.name);
      throw new BoardRefusal({
        reason: 'phase-order-not-a-reorder', phase, names, phaseGateNames
      });
    }
    const logged = [this.records.logger.log({ kind: 'pipeline-gates-ordered', fields: { phase, names: [...names] } }, at)];
    return this.appliedGateVerbOf([savedGateStepOf(definition, phase, gateIds)], logged, problemOf, at);
  }

  /**
   * Apply's write: the setup's draft as the next version, where the applied one is not already it, with its channel and the commit of its
   * board documents, with the setup's billing and agent written into the board settings beside the settings already there; unreadable
   * versions and settings are replaced, and the draft goes in the same hold. Apply logs the change itself.
   */
  applySetupDraft(draft: Readonly<PipelineDraftRecord>, chosen: SetupChoices, application: SetupApplication, at: string): void {
    const { versionsReading, boardSettingsReading } = this.records.pipelineRecords;
    const replacesUnreadableVersions = versionsReading.verdict === 'older' || versionsReading.verdict === 'malformed';
    const appliedVersion = replacesUnreadableVersions ? null : this.pipelineDraftMoves.appliedVersion();
    const writes = this.records.pipelineRecordWrites;
    if (appliedVersion === null || !PipelineDefinitionUtil.definitionsAreEqual(appliedVersion.definition, draft.definition)) {
      writes.appliedVersion = {
        formatVersion:        PIPELINE_DEFINITION_FORMAT_VERSION,
        versionNumber:        applyVersionNumberOf(appliedVersion, draft),
        appliedAt:            at,
        appliedBy:            'USER',
        application:          'apply-pipeline',
        appliedThrough:       application.through,
        identifiersIssued:    { ...draft.identifiersIssued },
        definition:           structuredClone(draft.definition) as PipelineDefinition,
        boardDocumentsCommit: application.boardDocumentsCommit,
      };
    }
    const storedSettings = this.pipelineDraftMoves.boardSettings();
    const boardSettings: BoardSettingsRecord = structuredClone(storedSettings ?? { formatVersion: BOARD_SETTINGS_FORMAT_VERSION }) as BoardSettingsRecord;
    if (chosen.billing !== null) boardSettings.billing = { ...chosen.billing };
    if (chosen.agent !== null) boardSettings.agent = structuredClone(chosen.agent) as PipelineAgent;
    const settingsAreUnreadable = boardSettingsReading.verdict === 'older' || boardSettingsReading.verdict === 'malformed';
    const settingsDiffer = !boardSettingsAreTheSame(boardSettings, storedSettings ?? { formatVersion: BOARD_SETTINGS_FORMAT_VERSION });
    if (replacesUnreadableVersions || settingsAreUnreadable || settingsDiffer) writes.boardSettings = boardSettings;
    writes.removesUnreadablePipeline = replacesUnreadableVersions;
    writes.removesConstitutionSources = true;
    this.pipelineDraftMoves.dropSetupDraft();
  }

  /** No gates on purpose: a version that places none, which counts as set, unlike no version at all. */
  setNoGates(at: string, problemOf: DefinitionProblemOf = ACCEPTS_EVERY_DEFINITION): PipelineChanged {
    this.refusePendingApply();
    const edits = this.pipelineDraftMoves.workingDefinition().gates.map((gate): DraftEdit => ({ kind: 'remove-gate', gateId: gate.gateId }));
    const logged = [this.records.logger.log({ kind: 'pipeline-gates-none', fields: {} }, at)];
    return this.appliedGateVerbOf(edits, logged, problemOf, at);
  }

  removeGate(name: string, at: string, problemOf: DefinitionProblemOf = ACCEPTS_EVERY_DEFINITION): PipelineChanged {
    this.refusePendingApply();
    const { gateId } = this.requireOneGateNamed(name);
    const logged = [this.records.logger.log({ kind: 'pipeline-gate-removed', fields: { name } }, at)];
    return this.appliedGateVerbOf([{ kind: 'remove-gate', gateId }], logged, problemOf, at);
  }

  /**
   * Refused with no version applied, but during a setup, whose draft it edits: its version would read as no gates on purpose and lift
   * `checks-not-set`.
   */
  setApproval(approval: PipelineApproval, on: boolean, at: string, problemOf: DefinitionProblemOf = ACCEPTS_EVERY_DEFINITION): PipelineChanged {
    this.refusePendingApply();
    const setupIsOpen = this.records.pipelineSetupReading.verdict === 'readable';
    if (this.records.appliedPipeline() === null && !setupIsOpen) throw new BoardRefusal({ reason: 'approval-without-pipeline', approval });
    const edit: DraftEdit = approval === 'merge'
      ? { kind: 'set-code-approver', codeApprover: on ? 'you-approve-the-code' : 'airlock-only' }
      : { kind: 'set-step-switch', stepKey: SWITCHED_APPROVAL_STEP_OF_APPROVAL[approval], enabled: on };
    const logged = [this.records.logger.log({ kind: 'pipeline-approval-set', fields: { approval, state: on ? 'on' : 'off' } }, at)];
    return this.appliedGateVerbOf([edit], logged, problemOf, at);
  }

  /** A board setting, written beside the pipeline: a board with no version takes it too. */
  setAssistant(on: boolean, at: string): PipelineChanged {
    this.refusePendingApply();
    const logged = [this.records.logger.log({ kind: 'pipeline-assistant-set', fields: { state: on ? 'on' : 'off' } }, at)];
    return this.changedBoardSettingsOf((boardSettings) => {
      if (on) boardSettings.assistant = true;
      else delete boardSettings.assistant;
    }, logged);
  }

  /** `null` removes the key, so the tools follow the pipeline again. */
  setTools(tools: readonly PipelineTool[] | null, at: string): PipelineChanged {
    this.refusePendingApply();
    const kept = tools === null ? [] : tools.map((tool) => ({ name: tool.name, path: tool.path }));
    const logged = [this.records.logger.log({ kind: 'pipeline-tools-set', fields: { paths: kept.map((tool) => tool.path) } }, at)];
    return this.changedBoardSettingsOf((boardSettings) => {
      if (tools === null) delete boardSettings.tools;
      else boardSettings.tools = kept;
    }, logged);
  }

  /** The stored pipeline's agent, with the billing sent with it, which the caller judged against the agent's vendor. */
  setAgent(agent: Readonly<PipelineAgent>, billing: Readonly<PipelineBilling> | undefined, at: string): PipelineChanged {
    this.refusePendingApply();
    const program = 'pinned' in agent.program ? agent.program.pinned : 'machine';
    const logged = [this.records.logger.log({ kind: 'pipeline-agent-set', fields: { vendor: agent.vendor, program } }, at)];
    return this.changedBoardSettingsOf((boardSettings) => {
      boardSettings.agent = { vendor: agent.vendor, program: 'pinned' in agent.program ? { pinned: agent.program.pinned } : { follows: 'machine' } };
      if (billing !== undefined) boardSettings.billing = { ...billing };
    }, logged);
  }

  setReach(paths: readonly string[], at: string): PipelineChanged {
    this.refusePendingApply();
    const logged = [this.records.logger.log({ kind: 'pipeline-reach-set', fields: { paths: [...paths] } }, at)];
    return this.changedBoardSettingsOf((boardSettings) => {
      if (paths.length === 0) delete boardSettings.reach;
      else boardSettings.reach = [...paths];
    }, logged);
  }

  /**
   * At a gate run's settlement, the row records the phase and phase hashes the run read at its start, never the pipeline's now, so a
   * mid-run edit leaves a green that is not current; with no pipeline read it loses them. Only a green run records `greenTree`, so the row
   * never names a tree the recorded gates did not pass.
   */
  recordPipelineJudgedBy(ticketId: string, greenTree: string | null, stamp: GateRunStamp | null, at: string): void {
    const ticket       = this.records.requireTicket(ticketId);
    const judged       = this.records.appliedPipeline() === null ? null : stamp;
    const row          = greenTree === null || judged === null ? this.records.linkedTaskRecordOf(ticket) : this.records.ensureTaskForTicket(ticket, at);
    if (row === undefined) return;
    if (judged === null) {
      delete row.pipelineHash;
      delete row.greenPhase;
      delete row.greenTree;
      return;
    }
    row.pipelineHash = judged.phaseHash;
    row.greenPhase   = judged.phase;
    if (greenTree === null) delete row.greenTree;
    else row.greenTree = greenTree;
  }

  recordWorktreeRepaired(ticketId: string, fields: LogRecordFieldsOf<'worktree-repaired'>, at: string): Logged {
    this.records.requireTicket(ticketId);
    return { logged: [this.records.logger.log({ kind: 'worktree-repaired', ticketId, fields: { step: fields.step, patchPath: fields.patchPath } }, at)] };
  }

  /**
   * The gate ran outside the hold, so only its outcome is recorded here. Its cache reports are kept once a gate of the run reported, or once
   * the log holds a run whose gates did, so a later run that reported nothing clears the mark; a tracker whose gates never report logs as before.
   */
  recordGateRan(fields: LogRecordFieldsOf<'gate-ran'>, at: string): Logged {
    const {
      tree, outcome, cached, cacheReports
    } = fields;
    const keepsCacheReports = cacheReports !== undefined && (cacheReports.gates.some((gate) => gate.cacheReport !== null) || this.logHoldsGateCacheReports());
    return {
      logged: [this.records.logger.log({
        kind:   'gate-ran',
        fields: {
          tree, outcome, cached, ...(keepsCacheReports ? { cacheReports } : {})
        }
      }, at)]
    };
  }

  /**
   * Step lines that ran outside the hold, one record each in run order; `phase` is `null` for a job's install. A gate is named by its id
   * too, the one its run carried or else the one of its run name, so its runs stay its own after a rename. Recorded and shown only.
   */
  recordPipelineStepsRan(stepRuns: readonly PipelineStepRun[], phase: GatePhase | null, at: string): Logged {
    const gateIdOfRunName = this.gateIdOfRunNameOfEveryVersion();
    return {
      logged: stepRuns.map(({
        stepKind, stepName, gateId: carriedGateId, runMilliseconds, ending
      }) => {
        const gateId = stepKind === 'gate' ? carriedGateId ?? gateIdOfRunName.get(stepName) : undefined;
        return this.records.logger.log({
          kind:   'pipeline-step-ran',
          fields: {
            stepKind, stepName, ...(gateId === undefined ? {} : { gateId }), ...(phase === null ? {} : { phase }), runMilliseconds, ending
          }
        }, at);
      })
    };
  }

  /**
   * The gate each run name names, read from the newest version that gave the name: a run carries its gate's name only, and a ticket filed
   * under an older version runs that version's gates.
   */
  private gateIdOfRunNameOfEveryVersion(): ReadonlyMap<string, GateId> {
    const gateIdOfRunName = new Map<string, GateId>();
    for (const version of [...this.records.pipelineVersionsSoFar()].reverse()) {
      for (const [gateId, runName] of PipelineFromDefinitionUtil.runNamesOf(version.definition).gateNameOfId) {
        if (!gateIdOfRunName.has(runName)) gateIdOfRunName.set(runName, gateId);
      }
    }
    return gateIdOfRunName;
  }

  private logHoldsGateCacheReports(): boolean {
    return [...this.records.storedLogRecords, ...this.records.loggedRecords].some((record) => record.kind === 'gate-ran' && record.fields.cacheReports !== undefined);
  }

  recordNote(text: string, at: string): Logged {
    return { logged: [this.records.logger.log({ kind: 'note', fields: { text } }, at)] };
  }

  /**
   * Empties the rows in place rather than replacing the progress, so the tracker id readers key their choices by and the id counter survive.
   * A surviving ticket is re-seeded from its own stamps, except a low ticket with no row; the epics go only with the tickets.
   * What becomes of the log is the sink's to decide.
   */
  clearTracker(request: { ticketsSurvive: boolean }, at: string): TrackerCleared {
    const { progress, ticketRecords } = this.records;
    const removedTaskCount            = progress.tasks.length;
    progress.startedAt                = at;
    progress.view                     = { kind: 'auto' };
    progress.tasks.length             = 0;
    const logged                      = [this.records.logger.log({ kind: 'tracker-cleared', fields: {} }, at)];

    if (!request.ticketsSurvive) {
      ticketRecords.length = 0;
      return {
        logged, removedTaskCount, survivingTicketCount: 0, removedEpicCount: this.removeEveryEpic()
      };
    }
    for (const ticket of ticketRecords) {
      // A reopen clears `started`, so the row the ticket held before the clear is what says it was worked.
      const ticketHadNoRowToLose = ticket.frontmatter.task === null && TicketChartUtil.ticketStaysOffTheChart(ticket.frontmatter);
      if (!ticketHadNoRowToLose) this.records.seedTaskFromTicket(ticket);
      this.records.markChanged(ticket);
    }
    return {
      logged, removedTaskCount, survivingTicketCount: ticketRecords.length, removedEpicCount: 0
    };
  }

  private removeEveryEpic(): number {
    const { epicRecords, changedEpicRecords, removedEpicRecords } = this.records;
    const removedEpicCount = epicRecords.length;
    removedEpicRecords.push(...epicRecords);
    epicRecords.length        = 0;
    changedEpicRecords.length = 0;
    return removedEpicCount;
  }
}
