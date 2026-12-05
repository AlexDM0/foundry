/**
 * The alert over a ticket's artifacts while it waits on User at a hook, pure: the hook that could not run or said no and halts for User,
 * why, the moves forge takes on it now, and the head's line of where the ticket stands. Nothing runs the hook again by itself.
 */
import type { BoardTicketHookPointDocument }   from '../../../@types/board/BoardJobDocuments.ts';
import type { BoardHookDocument }              from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument }            from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardHookMoveKind }              from '../../../@types/board/BoardVocabulary.ts';
import { HookPointNameUtil }                   from '../../utils/HookPointNameUtil.ts';
import { HookRunWordsUtil, type HookWordPart } from '../../utils/HookRunWordsUtil.ts';

/** One of the two moves, with the words of its control and of its confirmation. */
export interface HookWaitMoveModel {
  readonly kind:         BoardHookMoveKind;
  /** "Run Test criteria again", "Move past Test criteria". */
  readonly label:        string;
  /** The confirmation's label once User said why. */
  readonly confirmLabel: string;
}

export interface HookWaitAlert {
  readonly hookId:                string;
  readonly hookName:              string;
  /** "Test criteria could not run", "Staging smoke said no". */
  readonly title:                 string;
  /** Why it could not run; empty for a no, whose findings say it. */
  readonly causeParts:            readonly HookWordPart[];
  readonly findings:              readonly string[];
  readonly trail:                 string;
  /** Only the moves forge takes now, run again first. */
  readonly moves:                 readonly HookWaitMoveModel[];
  /** "Test criteria · Ticket phase", under the head's "Waiting on you". */
  readonly headLine:              string;
  /** The names of the files the hook delivers, which read "Not delivered" while it could not run; empty for a no. */
  readonly notDeliveredFileNames: readonly string[];
}

const COULD_NOT_RUN_TRAIL = 'Nothing runs it again by itself: the ticket waits here until you run it again or move the ticket past it.';

const SAID_NO_TRAIL = 'The ticket waits here until you run it again or move the ticket past it.';

const MOVE_ORDER: readonly BoardHookMoveKind[] = ['ticket-hook-run-again', 'ticket-hook-move-past'];

function moveOf(kind: BoardHookMoveKind, hook: BoardHookDocument): HookWaitMoveModel {
  return kind === 'ticket-hook-run-again'
    ? { kind, label: `Run ${hook.name} again`, confirmLabel: 'Run again' }
    : { kind, label: `Move past ${hook.name}`, confirmLabel: 'Move past' };
}

/** The first hook of the wait that stops the ticket for User: it could not run, or said no and halts; `null` while none does. */
function alertOf(hookPoint: BoardTicketHookPointDocument): HookWaitAlert | null {
  const waiting = hookPoint.hooks.find((candidate) => (candidate.standing === 'could-not-run' || candidate.standing === 'said-no') && candidate.offers.length > 0);
  if (waiting === undefined) return null;
  const { hook } = waiting;
  const couldNotRun = waiting.standing === 'could-not-run';
  return {
    hookId:                hook.hookId,
    hookName:              hook.name,
    title:                 `${hook.name} ${couldNotRun ? 'could not run' : 'said no'}`,
    causeParts:            couldNotRun ? HookRunWordsUtil.couldNotRunPartsOf(waiting.cause, hook) : [],
    findings:              couldNotRun ? [] : waiting.findings,
    trail:                 couldNotRun ? COULD_NOT_RUN_TRAIL : SAID_NO_TRAIL,
    moves:                 MOVE_ORDER.filter((kind) => waiting.offers.includes(kind)).map((kind) => moveOf(kind, hook)),
    headLine:              `${hook.name} · ${HookPointNameUtil.phaseNameOf(hookPoint.hookPoint)}`,
    notDeliveredFileNames: couldNotRun && hook.workDoneBy !== 'you' ? hook.delivers.map((entry) => entry.fileName) : [],
  };
}

function hookWaitAlertOf(ticket: BoardTicketDocument | null): HookWaitAlert | null {
  return ticket?.hookPoint === undefined ? null : alertOf(ticket.hookPoint);
}

export const HookWaitAlertModel = Object.freeze({ hookWaitAlertOf });
