/**
 * A board for the hook point specs whose lists the spec gives: each hook point's list is held by the applied version as script hooks that
 * block, read from it as the record gives it, and the hooks that passed are the spec's to set, in place of the log's runs. Test-only:
 * nothing that ships may import a `testing/` folder.
 */
import type { BoardFixture }                         from '../../../testing/BoardFixtures.ts';
import { boardFixture }                              from '../../../testing/BoardFixtures.ts';
import { pipelineRecordsOf }                         from '../../../testing/PipelineRecordsOfPipeline.ts';
import type { Epic }                                 from '../@types/Epic.ts';
import type { HookPointName }                        from '../@types/HookPoint.ts';
import type { LogRecord }                            from '../@types/LogRecord.ts';
import type { HookId, Pipeline, PipelineDefinition } from '../@types/Pipeline.ts';
import type { DecisionWording, PlaybookStep }        from '../@types/PlaybookStep.ts';
import type { Task }                                 from '../@types/Task.ts';
import type { Ticket }                               from '../@types/Ticket.ts';
import type { TicketRecordReading }                  from '../@types/TicketRecord.ts';
import type { Board }                                from '../Board.ts';
import { HookPointStateUtil }                        from '../utils/HookPointStateUtil.ts';
import { PipelineDefinitionUtil }                    from '../utils/PipelineDefinitionUtil.ts';
import { PipelineUtil }                              from '../utils/PipelineUtil.ts';
import { FIXTURE_LIMITS, FIXTURE_OBSERVATIONS }      from './LifecycleFixtures.ts';

export const HOOK_POINT_AT = '2026-12-04T10:00:00+01:00';

/** Above every hook id a world's spec names. */
const WORLD_HOOKS_ISSUED = 9;

/** A body judge that finds every text complete, for specs whose subject is not a ticket's readiness. */
export const NO_BODY_GAPS = (): [] => [];

export interface HookPointWorld extends BoardFixture {
  /** Each hook point's list in every version, set by the spec. */
  readonly lists:  Map<HookPointName, HookId[]>;
  /** The hooks that passed, set by the spec. */
  readonly passed: Set<HookId>;
}

export interface HookPointWorldOptions {
  tickets:               Ticket[];
  tasks?:                Task[];
  epics?:                Epic[];
  reviewIsOn?:           boolean;
  mergeApprovalIsOn?:    boolean;
  /** Absent is on, as a pipeline that names no ticket approval has it. */
  ticketReviewIsOn?:     boolean;
  /** Absent is on, as a pipeline that names no spec approval has it. */
  specReviewIsOn?:       boolean;
  ticketWriting?:        Pipeline['ticketWriting'];
  lists?:                Partial<Record<HookPointName, HookId[]>>;
  ticketRecordReadings?: ReadonlyMap<string, TicketRecordReading>;
  /** The log as an earlier hold stored it. */
  storedLogRecords?:     readonly LogRecord[];
}

/** The pipeline a world runs: no gates, the review phase and merge approval as asked. */
export function hookPointPipelineOf(options: Pick<HookPointWorldOptions, 'reviewIsOn' | 'mergeApprovalIsOn' | 'ticketReviewIsOn' | 'specReviewIsOn' | 'ticketWriting'>): Pipeline {
  return {
    ...PipelineUtil.minimalPipelineOf(),
    ...(options.reviewIsOn === true ? { review: { name: 'Review' } } : {}),
    approvals: { merge: options.mergeApprovalIsOn === true, tickets: options.ticketReviewIsOn !== false, spec: options.specReviewIsOn !== false },
    ...(options.ticketWriting === undefined ? {} : { ticketWriting: options.ticketWriting }),
  };
}

/** A list the spec sets later is written into the applied version's definition, which the Board reads its lists from. */
class ListsOfTheVersion extends Map<HookPointName, HookId[]> {
  constructor(private readonly definition: PipelineDefinition | null) {
    super();
  }

  override set(hookPoint: HookPointName, hookIds: HookId[]): this {
    super.set(hookPoint, hookIds);
    if (this.definition !== null) this.definition.hookPoints[hookPoint] = hookIds.map((hookId) => ({ hookId, ...WORLD_HOOK_FIELDS }));
    return this;
  }
}

/** A script hook that halts for User: the world's specs pass it by hand, so the Playbook never returns work for it. */
const WORLD_HOOK_FIELDS = {
  ...PipelineDefinitionUtil.newHookFieldsOf('script', 'Example check'),
  command:      'scripts/example-check.sh',
  whenItSaysNo: { kind: 'halts-for-you' },
} as const;

export function hookPointWorldOf(options: HookPointWorldOptions): HookPointWorld {
  const pipelineRecords = pipelineRecordsOf(hookPointPipelineOf(options));
  const version = pipelineRecords.versionsReading.verdict === 'readable' ? pipelineRecords.versionsReading.versions[0] ?? null : null;
  const lists = new ListsOfTheVersion(version?.definition ?? null);
  for (const [hookPoint, hookIds] of Object.entries(options.lists ?? {}) as [HookPointName, HookId[]][]) lists.set(hookPoint, hookIds);
  if (version !== null) version.identifiersIssued = { ...version.identifiersIssued, hooks: WORLD_HOOKS_ISSUED };
  const passed = new Set<HookId>();
  const fixture = boardFixture({
    tickets:        options.tickets,
    tasks:          options.tasks ?? [],
    epics:          options.epics ?? [],
    pipelineRecords,
    hookPointHooks: { hooksAtHookPointOf: HookPointStateUtil.hooksAtHookPointOf, hooksPassedOf: () => [...passed] },
    ...(options.ticketRecordReadings === undefined ? {} : { ticketRecordReadings: options.ticketRecordReadings }),
    ...(options.storedLogRecords === undefined ? {} : { storedLogRecords: options.storedLogRecords }),
  });
  fixture.progress.hephaestusState = 'running';
  return { ...fixture, lists, passed };
}

const WORLD_WORDING: DecisionWording = {
  questions: [{
    question:    'Carry on?',
    header:      'Carry on',
    multiSelect: false,
    options:     [{ label: 'Yes', description: 'Carry on', isRecommended: false }, { label: 'No', description: 'Wait', isRecommended: false }],
  }],
  context: 'Example context',
};

/** One pass of the Playbook as Hephaestus follows it, the decisions it opens worded by the spec. */
export function followPlaybookOnce(board: Board): readonly PlaybookStep[] {
  return board.followPlaybook({ ...FIXTURE_LIMITS, now: HOOK_POINT_AT }, FIXTURE_OBSERVATIONS, () => WORLD_WORDING).steps;
}
