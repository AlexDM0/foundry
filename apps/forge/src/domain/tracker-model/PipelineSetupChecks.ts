/** User's check of the gates a setup draft changes or adds, which Hephaestus starts, ends or stops. */
import type { PipelineSetupChanged }                                   from './@types/BoardChanges.ts';
import type { PipelineGate }                                           from './@types/Pipeline.ts';
import type { PipelineCheckEnding, PipelineCheckStart, PipelineSetup } from './@types/PipelineSetup.ts';
import type { BoardRecords }                                           from './BoardRecords.ts';
import { BoardRefusal }                                                from './BoardRefusal.ts';
import type { PipelineSetupRecord }                                    from './PipelineSetupRecord.ts';
import { UNFINISHED_PIPELINE_CHECK_STATES }                            from './constants/PipelineSetupVocabulary.ts';
import { PipelineChangeUtil }                                          from './utils/PipelineChangeUtil.ts';

export class PipelineSetupChecks {
  constructor(
    private readonly records: BoardRecords,
    private readonly setupRecord: PipelineSetupRecord,
  ) {}

  /**
   * User's check of the gates the draft changes or adds against the base pipeline, which Hephaestus runs. Refuses `no-gate-to-check` when
   * the draft touches no gate, and `pipeline-check-running` while an earlier check waits or runs.
   */
  requestCheck(setupId: string, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    const unfinishedStates: readonly string[] = UNFINISHED_PIPELINE_CHECK_STATES;
    if (setup.check !== undefined && unfinishedStates.includes(setup.check.state)) throw new BoardRefusal({ reason: 'pipeline-check-running', setupId });
    const gateNames = this.touchedGatesOf(setup).map((gate) => gate.name);
    if (gateNames.length === 0) throw new BoardRefusal({ reason: 'no-gate-to-check', setupId });
    setup.check = {
      draftRevision: setup.draftRevision, gateNames, state: 'queued', result: null, reason: null
    };
    this.setupRecord.store(setup);
    const fields = { revision: setup.draftRevision, gateNames };
    return { logged: [this.records.logger.log({ kind: 'pipeline-check-requested', setupId, fields }, at)], setup };
  }

  /** Whether the open record's check waits for Hephaestus. */
  checkIsQueued(): boolean {
    return this.setupRecord.openSetupRecord()?.check?.state === 'queued';
  }

  /**
   * Hephaestus's start of the record's queued check, in the hold: the prepare steps and the touched gates of the draft as it is now, which
   * the check then names. `null` when the record is gone, is another one, or has no queued check.
   */
  startCheck(setupId: string): PipelineCheckStart | null {
    const setup = this.setupRecord.openSetupRecord();
    const check = setup?.setupId === setupId ? setup.check : undefined;
    if (setup === null || check?.state !== 'queued') return null;
    const gates = this.touchedGatesOf(setup);
    check.draftRevision = setup.draftRevision;
    check.gateNames = gates.map((gate) => gate.name);
    check.state = 'running';
    this.setupRecord.store(setup);
    return { draftRevision: setup.draftRevision, prepare: structuredClone(setup.draft?.prepare ?? []), gates: structuredClone(gates) };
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
    const setup = this.setupRecord.openSetupRecord();
    if (setup?.check?.state !== 'running') return null;
    setup.check.state = 'stopped';
    this.setupRecord.store(setup);
    return { logged: [], setup };
  }

  /** The gates the draft changes or adds against the base pipeline, in draft order; a removed gate has nothing to run. */
  private touchedGatesOf(setup: Readonly<PipelineSetup>): PipelineGate[] {
    if (setup.draft === null) return [];
    const touchedFields: readonly string[] = PipelineChangeUtil.changesBetween(this.setupRecord.basePipeline(), setup.draft, false)
      .filter((change) => change.change !== 'removed')
      .map((change) => change.field);
    return setup.draft.gates.filter((gate) => touchedFields.includes(`gate:${gate.name}`));
  }
}
