/**
 * User's check of the gates a setup draft changes or adds, one per level it touched (the board or each entity, and each proto-track the
 * draft edited), which Hephaestus starts, ends or stops.
 */
import type { PipelineSetupChanged } from './@types/BoardChanges.ts';
import type {
  EntityKey,
  Pipeline,
  PipelineEntity,
  PipelineGate
} from './@types/Pipeline.ts';
import type {
  PipelineCheckEnding,
  PipelineCheckStart,
  PipelineSetup,
  PipelineSetupLevel
} from './@types/PipelineSetup.ts';
import type { BoardRecords }                from './BoardRecords.ts';
import { BoardRefusal }                     from './BoardRefusal.ts';
import type { PipelineSetupRecord }         from './PipelineSetupRecord.ts';
import { UNFINISHED_PIPELINE_CHECK_STATES } from './constants/PipelineSetupVocabulary.ts';
import { PipelineChangeUtil }               from './utils/PipelineChangeUtil.ts';
import { PipelineSetupUtil }                from './utils/PipelineSetupUtil.ts';
import { PipelineUtil }                     from './utils/PipelineUtil.ts';

/** Where a check is held: the record itself for the board's own, an entity's or a track's part for that level's. */
interface CheckHolder {
  level:  PipelineSetupLevel;
  holder: Pick<PipelineSetup, 'check'>;
}

const ROOT_FOLDER = '/';

const BOARD_LEVEL: PipelineSetupLevel = Object.freeze({ kind: 'board' });

function checkHoldersOf(setup: PipelineSetup): CheckHolder[] {
  return [
    { level: BOARD_LEVEL, holder: setup },
    ...PipelineSetupUtil.entityPartsOf(setup).map(([entityKey, part]): CheckHolder => ({ level: { kind: 'entity', entityKey }, holder: part })),
    ...Object.entries(setup.tracks ?? {}).map(([epicKey, part]): CheckHolder => ({ level: { kind: 'track', epicKey }, holder: part })),
  ];
}

/** The record for the board's check; an entity's or a track's existing part for its check, `undefined` when the record holds no such part. */
function existingCheckHolderOf(setup: PipelineSetup, level: PipelineSetupLevel): Pick<PipelineSetup, 'check'> | undefined {
  if (level.kind === 'board') return setup;
  if (level.kind === 'entity') return setup.entities !== undefined && Object.hasOwn(setup.entities, level.entityKey) ? setup.entities[level.entityKey] : undefined;
  return setup.tracks !== undefined && Object.hasOwn(setup.tracks, level.epicKey) ? setup.tracks[level.epicKey] : undefined;
}

function entityOf(pipeline: Readonly<Pipeline>, entityKey: EntityKey): Readonly<PipelineEntity> | undefined {
  return pipeline.entities !== undefined && Object.hasOwn(pipeline.entities, entityKey) ? pipeline.entities[entityKey] : undefined;
}

export class PipelineSetupChecks {
  constructor(
    private readonly records: BoardRecords,
    private readonly setupRecord: PipelineSetupRecord,
  ) {}

  /**
   * User's check of the gates the draft changes or adds against the base pipeline, which Hephaestus runs. On a draft over entities, each
   * entity whose gates the draft touched gets a check of its own, of those gates. Refuses `no-gate-to-check` when the draft touches no
   * gate, and `pipeline-check-running` while an earlier check waits or runs.
   */
  requestCheck(setupId: string, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    const unfinishedStates: readonly string[] = UNFINISHED_PIPELINE_CHECK_STATES;
    const unfinished = checkHoldersOf(setup).some(({ holder }) => holder.check !== undefined && unfinishedStates.includes(holder.check.state));
    if (unfinished) throw new BoardRefusal({ reason: 'pipeline-check-running', setupId });
    const touchedLevels = this.checkedLevelsOf(setup)
      .map((level) => ({ level, gateNames: this.touchedGatesOf(setup, level).map((gate) => gate.name) }))
      .filter((touched) => touched.gateNames.length > 0);
    if (touchedLevels.length === 0) throw new BoardRefusal({ reason: 'no-gate-to-check', setupId });
    const logged = touchedLevels.map(({ level, gateNames }) => {
      const holder = this.checkHolderMadeFor(setup, level);
      holder.check = {
        draftRevision: setup.draftRevision, gateNames, state: 'queued', result: null, reason: null
      };
      const fields = { revision: setup.draftRevision, gateNames };
      return this.records.logger.log({ kind: 'pipeline-check-requested', setupId, fields }, at);
    });
    this.setupRecord.store(setup);
    return { logged, setup };
  }

  /** The levels of the open record whose check waits for Hephaestus, the board's first, then each entity's and each track's. */
  queuedCheckLevels(): PipelineSetupLevel[] {
    const setup = this.setupRecord.openSetupRecord();
    if (setup === null) return [];
    return checkHoldersOf(setup).filter(({ holder }) => holder.check?.state === 'queued').map(({ level }) => level);
  }

  /**
   * Hephaestus's start of the record's queued check of one level, in the hold: the prepare steps and the touched gates of the draft as it
   * is now, which the check then names; an entity's come with its first home, a track's with the board's prepare steps, since a track's
   * set holds gates only. `null` when the record is gone, is another one, or has no queued check there.
   */
  startCheck(setupId: string, level: PipelineSetupLevel): PipelineCheckStart | null {
    const setup = this.setupRecord.openSetupRecord();
    const check = setup?.setupId === setupId ? existingCheckHolderOf(setup, level)?.check : undefined;
    if (setup === null || check?.state !== 'queued') return null;
    const gates = this.touchedGatesOf(setup, level);
    check.draftRevision = setup.draftRevision;
    check.gateNames = gates.map((gate) => gate.name);
    check.state = 'running';
    this.setupRecord.store(setup);
    if (level.kind !== 'entity') {
      return { draftRevision: setup.draftRevision, prepare: structuredClone(setup.draft?.prepare ?? []), gates: structuredClone(gates) };
    }
    const entity = setup.draft === null ? undefined : entityOf(setup.draft, level.entityKey);
    return {
      draftRevision: setup.draftRevision,
      prepare:       structuredClone(entity?.prepare ?? []),
      gates:         structuredClone(gates),
      entityHome:    entity?.home[0] ?? ROOT_FOLDER,
    };
  }

  /** The end of the record's running check there. `null` when the record is gone, is another one, or that check is no longer running. */
  endCheck(setupId: string, ending: PipelineCheckEnding, level: PipelineSetupLevel): PipelineSetupChanged | null {
    const setup = this.setupRecord.openSetupRecord();
    const check = setup?.setupId === setupId ? existingCheckHolderOf(setup, level)?.check : undefined;
    if (setup === null || check?.state !== 'running') return null;
    check.state  = ending.state;
    check.result = ending.state === 'checked' ? structuredClone(ending.result) : null;
    check.reason = ending.state === 'cannot-run' ? ending.reason : null;
    this.setupRecord.store(setup);
    return { logged: [], setup };
  }

  /** At a Hephaestus's start, or as it stops: each running check reads `stopped`, with no result, and runs again only on User's press. */
  stopRunningCheck(): PipelineSetupChanged | null {
    const setup = this.setupRecord.openSetupRecord();
    if (setup === null) return null;
    const running = checkHoldersOf(setup).flatMap(({ holder }) => (holder.check?.state === 'running' ? [holder.check] : []));
    if (running.length === 0) return null;
    for (const check of running) check.state = 'stopped';
    this.setupRecord.store(setup);
    return { logged: [], setup };
  }

  /**
   * The gates the draft changes or adds against the base pipeline, in draft order; a removed gate has nothing to run. At an entity, the
   * entity's gates against the base's same entity, a new entity's against none; at a track, the draft's set against the stored one.
   */
  private touchedGatesOf(setup: Readonly<PipelineSetup>, level: PipelineSetupLevel): PipelineGate[] {
    if (setup.draft === null) return [];
    const base  = this.setupRecord.basePipeline();
    const draft = this.levelPipelineOf(setup.draft, level);
    if (draft === null) return [];
    const baseOfLevel = this.levelPipelineOf(base, level) ?? PipelineUtil.minimalPipelineOf();
    const touchedFields: readonly string[] = PipelineChangeUtil.changesBetween(baseOfLevel, draft, false)
      .filter((change) => change.change !== 'removed')
      .map((change) => change.field);
    return draft.gates.filter((gate) => touchedFields.includes(`gate:${gate.name}`));
  }

  /** The single pipeline of a level: the board's, an entity's (null when the pipeline lacks it), or the pipeline with the track's set. */
  private levelPipelineOf(pipeline: Readonly<Pipeline>, level: PipelineSetupLevel): Readonly<Pipeline> | null {
    if (level.kind === 'board') return pipeline;
    if (level.kind === 'entity') return PipelineUtil.pipelineOfEntity(pipeline, level.entityKey);
    return PipelineUtil.trackPipelineOf(pipeline, level.epicKey);
  }

  /** The levels a check covers: the board's own on a draft without entities, else every entity of the draft; then each track it edited. */
  private checkedLevelsOf(setup: Readonly<PipelineSetup>): PipelineSetupLevel[] {
    const entities = setup.draft?.entities;
    const boardLevels: PipelineSetupLevel[] = entities === undefined
      ? [BOARD_LEVEL]
      : Object.keys(entities).map((entityKey) => ({ kind: 'entity', entityKey }));
    const trackLevels = Object.keys(setup.trackBaseContentHashes ?? {}).sort((a, b) => (a < b ? -1 : Number(a > b)))
      .map((epicKey): PipelineSetupLevel => ({ kind: 'track', epicKey }));
    return [...boardLevels, ...trackLevels];
  }

  private checkHolderMadeFor(setup: PipelineSetup, level: PipelineSetupLevel): Pick<PipelineSetup, 'check'> {
    if (level.kind === 'board') return setup;
    if (level.kind === 'entity') return this.setupRecord.entityPartOf(setup, level.entityKey);
    return this.setupRecord.trackPartOf(setup, level.epicKey);
  }
}
