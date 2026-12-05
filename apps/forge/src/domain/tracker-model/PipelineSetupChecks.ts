/** User's check of the gates a setup's draft changes or adds, which Hephaestus starts, ends or stops. */
import type { PipelineSetupChanged } from './@types/BoardChanges.ts';
import type {
  GateDefinition,
  PipelineDraftRecord,
  PipelineGate,
  PipelineStep
} from './@types/Pipeline.ts';
import type { PipelineCheckEnding, PipelineCheckStart, PipelineSetup } from './@types/PipelineSetup.ts';
import type { BoardRecords }                                           from './BoardRecords.ts';
import { BoardRefusal }                                                from './BoardRefusal.ts';
import type { PipelineDraftMoves }                                     from './PipelineDraftMoves.ts';
import type { PipelineSetupRecord }                                    from './PipelineSetupRecord.ts';
import { UNFINISHED_PIPELINE_CHECK_STATES }                            from './constants/PipelineSetupVocabulary.ts';
import { PipelineDefinitionUtil }                                      from './utils/PipelineDefinitionUtil.ts';
import { PipelineFromDefinitionUtil }                                  from './utils/PipelineFromDefinitionUtil.ts';

/**
 * The gates the draft changes or adds against forge's default, which a setup starts from, in draft order, each under its run name, so two
 * gates of one name stay apart; a removed gate runs nothing.
 */
function touchedGatesOf(draft: Readonly<PipelineDraftRecord> | null): PipelineGate[] {
  if (draft === null) return [];
  const baseGates = PipelineDefinitionUtil.defaultDefinitionOf().gates;
  const sameGate = (first: Readonly<GateDefinition>, second: Readonly<GateDefinition>): boolean => JSON.stringify(first) === JSON.stringify(second);
  const { gateNameOfId } = PipelineFromDefinitionUtil.runNamesOf(draft.definition);
  return draft.definition.gates.filter((gate) => !baseGates.some((base) => base.gateId === gate.gateId && sameGate(base, gate)))
    .map((gate) => PipelineFromDefinitionUtil.gateOf(gate, gateNameOfId.get(gate.gateId) ?? gate.name));
}

/** The draft's prepare steps as a run executes them, each under its run name. */
function prepareStepsOf(draft: Readonly<PipelineDraftRecord> | null): PipelineStep[] {
  if (draft === null) return [];
  const { prepareStepNames } = PipelineFromDefinitionUtil.runNamesOf(draft.definition);
  return draft.definition.prepareSteps.map((step, index) => PipelineFromDefinitionUtil.prepareStepOf(step, prepareStepNames[index] ?? step.name));
}

export class PipelineSetupChecks {
  constructor(
    private readonly records: BoardRecords,
    private readonly setupRecord: PipelineSetupRecord,
    private readonly pipelineDraftMoves: PipelineDraftMoves,
  ) {}

  /**
   * User's check of the gates the setup's draft changes or adds, which Hephaestus runs. Refuses `no-gate-to-check` when the draft touches no
   * gate, and `pipeline-check-running` while an earlier check waits or runs.
   */
  requestCheck(setupId: string, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    const unfinishedStates: readonly string[] = UNFINISHED_PIPELINE_CHECK_STATES;
    if (setup.check !== undefined && unfinishedStates.includes(setup.check.state)) throw new BoardRefusal({ reason: 'pipeline-check-running', setupId });
    const draft = this.pipelineDraftMoves.setupDraft();
    const gateNames = touchedGatesOf(draft).map((gate) => gate.name);
    if (gateNames.length === 0) throw new BoardRefusal({ reason: 'no-gate-to-check', setupId });
    const revision = draft?.revision ?? 0;
    setup.check = {
      draftRevision: revision, gateNames, state: 'queued', result: null, reason: null
    };
    this.setupRecord.store(setup);
    const fields = { revision, gateNames };
    return { logged: [this.records.logger.log({ kind: 'pipeline-check-requested', setupId, fields }, at)], setup };
  }

  /** Whether the open record's check waits for Hephaestus. */
  checkIsQueued(): boolean {
    return this.setupRecord.openSetupRecord()?.check?.state === 'queued';
  }

  /**
   * Hephaestus's start of the record's queued check, in the hold: the prepare steps and the touched gates of the setup's draft as it is now,
   * which the check then names. `null` when the record is gone, is another one, or has no queued check.
   */
  startCheck(setupId: string): PipelineCheckStart | null {
    const setup = this.setupRecord.openSetupRecord();
    const check = setup?.setupId === setupId ? setup.check : undefined;
    if (setup === null || check?.state !== 'queued') return null;
    const draft = this.pipelineDraftMoves.setupDraft();
    const gates = touchedGatesOf(draft);
    check.draftRevision = draft?.revision ?? 0;
    check.gateNames = gates.map((gate) => gate.name);
    check.state = 'running';
    this.setupRecord.store(setup);
    return {
      draftRevision: check.draftRevision,
      prepare:       prepareStepsOf(draft),
      gates,
    };
  }

  /** The end of the record's running check. `null` when the record is gone, is another one, or the check is no longer running. */
  endCheck(setupId: string, ending: PipelineCheckEnding): PipelineSetupChanged | null {
    const setup = this.setupRecord.openSetupRecord();
    const check = setup?.setupId === setupId ? setup.check : undefined;
    if (setup === null || check?.state !== 'running') return null;
    check.state  = ending.state;
    check.result = ending.state === 'checked' ? structuredClone(ending.result) : null;
    check.reason = ending.state === 'cannot-run' ? ending.reason : null;
    this.setupRecord.store(setup);
    return { logged: [], setup };
  }

  /** At a Hephaestus's start, or as it stops: a running check reads `stopped`, with no result, and runs again only on User's press. */
  stopRunningCheck(): PipelineSetupChanged | null {
    const setup: PipelineSetup | null = this.setupRecord.openSetupRecord();
    if (setup?.check?.state !== 'running') return null;
    setup.check.state = 'stopped';
    this.setupRecord.store(setup);
    return { logged: [], setup };
  }
}
