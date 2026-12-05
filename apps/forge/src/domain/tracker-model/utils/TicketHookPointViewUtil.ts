/**
 * A ticket's wait at a hook point as a view shows it, read from what the Board answers: each hook's standing from the Board, or else the
 * forecast or the log; the hook that stops it from its wait on User; each hook's runs and User's moves from the log since the wait began.
 * Pure, so every reader of one state answers the same.
 */
import type { TicketAtHookPoint }  from '../@types/HookPoint.ts';
import type { LogRecord }          from '../@types/LogRecord.ts';
import type { Hook, HookId }       from '../@types/Pipeline.ts';
import type { TicketForecastStep } from '../@types/TicketForecast.ts';
import type {
  TicketHookMoveByHand,
  TicketHookPointView,
  TicketHookRedAccept,
  TicketHookRun,
  TicketHookStanding,
  TicketHookView
} from '../@types/TicketHookPointView.ts';
import type { HookMoveByHand, HookMoveOfUser } from '../BoardRefusal.ts';
import { HookRunUtil, type HookRunStanding }   from './HookRunUtil.ts';

/** What the view reads of the ticket's wait on User at a hook, as `HookRuns.hookWaitsOf` answers it. */
export interface TicketHookWaitFacts {
  hookId:   HookId;
  waitsFor: 'could-not-run' | 'said-no';
  cause:    string | null;
  findings: readonly string[];
}

export interface TicketHookPointFacts {
  ticketId:      string;
  state:         Readonly<TicketAtHookPoint>;
  /** The hooks of the list the ticket entered with, in run order. */
  hooks:         readonly Readonly<Hook>[];
  /** The ticket's forecast, whose `hook-run` steps are the hooks still to pass with their live runs; empty for a ticket forecast for none. */
  forecastSteps: readonly TicketForecastStep[];
  /** The ticket's wait on User at a hook; `null` while none stops it. */
  wait:          Readonly<TicketHookWaitFacts> | null;
  logRecords:    readonly LogRecord[];
  /** Each hook's standing as `Board.hookRunStandingsOf` reads it; where given, it is read in place of the forecast and the log. */
  standings?:    readonly TicketHookRunStandingFacts[];
}

/** A hook of the wait with where the Board's moves read it to stand. */
export interface TicketHookRunStandingFacts {
  hookId:   HookId;
  standing: HookRunStanding;
}

/**
 * Where User may run a hook again, move the ticket past one, and accept a hook's red: the standings the Board takes each move at and the
 * view offers it at. A no is passed only by its accept, so the log names which red User let through.
 */
const STANDINGS_OF_MOVE: Readonly<Record<HookMoveOfUser, readonly TicketHookStanding[]>> = Object.freeze({
  'run-again':  ['said-no', 'could-not-run'],
  'move-past':  ['due', 'could-not-run'],
  'accept-red': ['said-no'],
});

const MOVES_BY_HAND: readonly HookMoveByHand[] = ['run-again', 'move-past'];

/** The first hook still to pass stands as its wait on User or its live run says; the later ones are due. */
function standingOf(hook: Readonly<Hook>, facts: TicketHookPointFacts): Pick<TicketHookView, 'standing' | 'cause' | 'findings'> {
  if (facts.wait?.hookId === hook.hookId) {
    return facts.wait.waitsFor === 'could-not-run'
      ? { standing: 'could-not-run', cause: facts.wait.cause, findings: [] }
      : { standing: 'said-no', cause: null, findings: [...facts.wait.findings] };
  }
  const boardStanding = facts.standings?.find((candidate) => candidate.hookId === hook.hookId)?.standing;
  if (boardStanding !== undefined) return viewStandingOf(boardStanding);
  if (facts.standings !== undefined) return { standing: 'due', cause: null, findings: [] };
  if (!facts.forecastSteps.some((step) => step.kind === 'at-hook-point')) return loggedStandingOf(hook, facts);
  const pending = facts.forecastSteps.flatMap((step) => (step.kind === 'hook-run' ? [step] : []));
  const pendingStep = pending.find((step) => step.hookId === hook.hookId);
  if (pendingStep === undefined) return { standing: 'passed', cause: null, findings: [] };
  return { standing: pendingStep.jobId === null ? 'due' : 'running', cause: null, findings: [] };
}

function viewStandingOf(standing: HookRunStanding): Pick<TicketHookView, 'standing' | 'cause' | 'findings'> {
  switch (standing.standing) {
    case 'said-no':
      return { standing: 'said-no', cause: null, findings: [...standing.findings] };
    case 'could-not-run':
      return { standing: 'could-not-run', cause: standing.cause, findings: [] };
    default:
      return { standing: standing.standing, cause: null, findings: [] };
  }
}

/**
 * A ticket forecast for none (one being written, approved or merged) stands as the log of its present wait says, by the Board's own rule;
 * a hook that passed at an earlier wait on the same version reads due here.
 */
function loggedStandingOf(hook: Readonly<Hook>, facts: TicketHookPointFacts): Pick<TicketHookView, 'standing' | 'cause' | 'findings'> {
  return viewStandingOf(HookRunUtil.standingOf({
    ticketId: facts.ticketId, hook, hookPoint: facts.state.hookPoint, readsVersion: null, logRecords: facts.logRecords
  }));
}

function outcomeOf(ended: Extract<LogRecord, { kind: 'job-ended' }> | undefined): TicketHookRun['outcome'] {
  if (ended === undefined) return null;
  const { outcome } = ended.fields;
  return outcome === 'said-yes' || outcome === 'said-no' ? outcome : 'could-not-run';
}

/** The records since the ticket last entered this hook point: the present wait's. */
function recordsOfTheWaitOf(facts: TicketHookPointFacts): readonly LogRecord[] {
  const entered = facts.logRecords.findLastIndex((record) => record.kind === 'hook-point-entered' && record.ticketId === facts.ticketId
    && record.fields.hookPoint === facts.state.hookPoint);
  return entered === -1 ? facts.logRecords : facts.logRecords.slice(entered);
}

function runsOf(hookId: HookId, facts: TicketHookPointFacts, records: readonly LogRecord[]): TicketHookRun[] {
  return records.flatMap((record): TicketHookRun[] => {
    if (record.kind !== 'job-launched' || record.fields.hookId !== hookId || record.fields.ticketIds[0] !== facts.ticketId) return [];
    const ended = records.find((candidate): candidate is Extract<LogRecord, { kind: 'job-ended' }> => candidate.kind === 'job-ended' && candidate.jobId === record.jobId);
    const outcome = outcomeOf(ended);
    return [{
      jobId:      record.jobId,
      launchedAt: record.at,
      outcome,
      cause:      outcome === 'could-not-run' ? ended?.fields.cause ?? null : null,
      findings:   [...ended?.fields.findings ?? []],
      endedAt:    ended?.at ?? null,
    }];
  });
}

function movesByHandOf(hookId: HookId, facts: TicketHookPointFacts, records: readonly LogRecord[]): TicketHookMoveByHand[] {
  return records.flatMap((record): TicketHookMoveByHand[] => {
    if (record.kind !== 'hook-run-again-asked' && record.kind !== 'hook-moved-past') return [];
    if (record.ticketId !== facts.ticketId || record.fields.hookId !== hookId) return [];
    return [{
      move: record.kind === 'hook-moved-past' ? 'move-past' : 'run-again', by: record.fields.by, reason: record.fields.reason, at: record.at
    }];
  });
}

function redsAcceptedOf(hookId: HookId, facts: TicketHookPointFacts, records: readonly LogRecord[]): TicketHookRedAccept[] {
  return records.flatMap((record): TicketHookRedAccept[] => (record.kind === 'hook-red-accepted' && record.ticketId === facts.ticketId && record.fields.hookId === hookId
    ? [{
      jobId: record.fields.jobId, by: record.fields.by, reason: record.fields.reason, at: record.at
    }]
    : []));
}

/** A no that returns the work by itself offers no accept until its count parks the ticket, which then waits on User at the hook. */
function acceptIsOffered(hook: Readonly<Hook>, standing: TicketHookStanding, facts: TicketHookPointFacts): boolean {
  if (!STANDINGS_OF_MOVE['accept-red'].includes(standing)) return false;
  return !HookRunUtil.noReturnsTheWorkAt(facts.state.hookPoint, hook.whenItSaysNo) || facts.wait?.hookId === hook.hookId;
}

function hookPointViewOf(facts: TicketHookPointFacts): TicketHookPointView {
  const records = recordsOfTheWaitOf(facts);
  return {
    hookPoint:       facts.state.hookPoint,
    enteredAt:       facts.state.enteredAt,
    pipelineVersion: facts.state.pipelineVersion,
    hooks:           facts.hooks.map((hook): TicketHookView => {
      const standing = standingOf(hook, facts);
      return {
        hook,
        ...standing,
        runs:          runsOf(hook.hookId, facts, records),
        movesByHand:   movesByHandOf(hook.hookId, facts, records),
        offers:        MOVES_BY_HAND.filter((move) => STANDINGS_OF_MOVE[move].includes(standing.standing)),
        redsAccepted:  redsAcceptedOf(hook.hookId, facts, records),
        acceptOffered: acceptIsOffered(hook, standing.standing, facts),
      };
    }),
  };
}

export const TicketHookPointViewUtil = Object.freeze({ hookPointViewOf, STANDINGS_OF_MOVE });
