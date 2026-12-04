/**
 * A board for the hook point specs whose lists the spec gives: each hook point's list and the hooks that passed are the spec's to set, as
 * the record and the log will give them once hooks exist. Test-only: nothing that ships may import a `testing/` folder.
 */
import type { BoardFixture }                    from '../../../testing/BoardFixtures.ts';
import { boardFixture }                         from '../../../testing/BoardFixtures.ts';
import type { Epic }                            from '../@types/Epic.ts';
import type { HookPointName }                   from '../@types/HookPoint.ts';
import type { LogRecord }                       from '../@types/LogRecord.ts';
import type { HookId, Pipeline }                from '../@types/Pipeline.ts';
import type { DecisionWording, PlaybookStep }   from '../@types/PlaybookStep.ts';
import type { Task }                            from '../@types/Task.ts';
import type { Ticket }                          from '../@types/Ticket.ts';
import type { TicketRecordReading }             from '../@types/TicketRecord.ts';
import type { Board }                           from '../Board.ts';
import { PipelineUtil }                         from '../utils/PipelineUtil.ts';
import { FIXTURE_LIMITS, FIXTURE_OBSERVATIONS } from './LifecycleFixtures.ts';

export const HOOK_POINT_AT = '2026-12-04T10:00:00+01:00';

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

export function hookPointWorldOf(options: HookPointWorldOptions): HookPointWorld {
  const lists = new Map<HookPointName, HookId[]>(Object.entries(options.lists ?? {}) as [HookPointName, HookId[]][]);
  const passed = new Set<HookId>();
  const fixture = boardFixture({
    tickets:        options.tickets,
    tasks:          options.tasks ?? [],
    epics:          options.epics ?? [],
    pipeline:       hookPointPipelineOf(options),
    hookPointHooks: { hooksAtHookPointOf: (_version, hookPoint) => lists.get(hookPoint) ?? [], hooksPassedOf: () => [...passed] },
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
