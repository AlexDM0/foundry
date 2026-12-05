/**
 * A ticket's hooks as its form shows them, pure: each hook point of its pipeline in run order, placed as passed, waiting here or ahead by
 * where the ticket stands, with its hooks; at the hook point it waits at, each hook's standing, its runs with their outcomes and User's
 * moves by hand. A hook point the ticket passed reads from the applied version, the one list the board carries outside a wait.
 */
import type { BoardDocument }                                                              from '../../../@types/board/BoardDocument.ts';
import type { BoardHookMoveByHandDocument, BoardHookRunDocument, BoardTicketHookDocument } from '../../../@types/board/BoardJobDocuments.ts';
import type { BoardHookPointNameDocument, BoardPipelineRecordDefinitionDocument }          from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument }                                                        from '../../../@types/board/BoardTicketDocuments.ts';
import type { BoardDocumentStanding, BoardHookStanding }                                   from '../../../@types/board/BoardVocabulary.ts';
import { HOOK_POINTS_IN_RUN_ORDER, HookPointNameUtil }                                     from '../../utils/HookPointNameUtil.ts';
import { HookRunWordsUtil }                                                                from '../../utils/HookRunWordsUtil.ts';
import { TimeUtil }                                                                        from '../../utils/TimeUtil.ts';
import { DetailFactsModel, type DetailFormat, type StampModel }                            from './DetailFactsModel.ts';

export type HookPointPlace = 'passed' | 'waiting-here' | 'ahead';

export interface HookRunLineModel {
  readonly jobId:       string;
  readonly outcomeText: string;
  readonly launched:    StampModel;
  /** Why a run could not run, `null` for any other end. */
  readonly causeText:   string | null;
  readonly findings:    readonly string[];
}

export interface HookMoveLineModel {
  readonly key:    string;
  /** "Moved past by User", "Run again by User". */
  readonly text:   string;
  readonly reason: string;
  readonly at:     StampModel;
}

export interface TicketHookRowModel {
  readonly hookId:       string;
  readonly name:         string;
  /** `null` for a hook ahead, which has not run for this ticket. */
  readonly standing:     BoardHookStanding | null;
  readonly standingText: string | null;
  readonly runs:         readonly HookRunLineModel[];
  readonly moves:        readonly HookMoveLineModel[];
}

export interface HookPointGroupModel {
  readonly hookPoint: BoardHookPointNameDocument;
  /** "After the plan". */
  readonly title:     string;
  readonly place:     HookPointPlace;
  readonly placeText: string;
  readonly hooks:     readonly TicketHookRowModel[];
}

const PLACE_TEXTS: Readonly<Record<HookPointPlace, string>> = {
  'passed':       'Passed',
  'waiting-here': 'Waiting here',
  'ahead':        'Ahead',
};

/** A document called ready passed its hook point, though its approval still waits on User. */
const STANDINGS_PAST_THEIR_HOOK_POINT: readonly BoardDocumentStanding[] = ['awaiting-review', 'approved'];

/** Where a draft's documents put it: past the hook point after the spec once the spec is ready or approved, and after the plan once the plan is. */
function firstPointOfDraftAhead(ticket: BoardTicketDocument): number {
  const { documents } = ticket;
  if (documents === undefined) return 0;
  if (STANDINGS_PAST_THEIR_HOOK_POINT.includes(documents.plan.standing)) return HOOK_POINTS_IN_RUN_ORDER.indexOf('after-the-ticket');
  return STANDINGS_PAST_THEIR_HOOK_POINT.includes(documents.spec.standing) ? HOOK_POINTS_IN_RUN_ORDER.indexOf('after-the-plan') : 0;
}

/**
 * Where a ticket in review stands: forge queues it for merge only past the hook point after the review, and a ticket in a target's merge
 * order was accepted, or needs no accept, so it also passed the one after Approve the code.
 */
function firstPointInReviewAhead(ticketId: string, board: BoardDocument): BoardHookPointNameDocument {
  const { mergeQueue } = board;
  if (!mergeQueue.queuedTicketIds.includes(ticketId)) return 'after-the-review';
  const isInAMergeOrder = mergeQueue.targets.some((target) => target.order.some((entry) => entry.ticketId === ticketId));
  return isInAMergeOrder ? 'after-the-merge' : 'after-approve-the-code';
}

/** The index of the first hook point the ticket has not passed; a dormant hook point between is not drawn anyway. */
function firstPointAheadOf(ticket: BoardTicketDocument, board: BoardDocument): number | null {
  switch (ticket.status) {
    case 'draft':
      return firstPointOfDraftAhead(ticket);
    case 'ready-for-review':
      return HOOK_POINTS_IN_RUN_ORDER.indexOf('after-the-ticket');
    case 'committed':
    case 'in-progress':
      return HOOK_POINTS_IN_RUN_ORDER.indexOf('after-the-build');
    case 'in-review':
      return HOOK_POINTS_IN_RUN_ORDER.indexOf(firstPointInReviewAhead(ticket.id, board));
    case 'reviewed':
      return HOOK_POINTS_IN_RUN_ORDER.indexOf('after-the-merge');
    case 'delivered':
      return HOOK_POINTS_IN_RUN_ORDER.length;
    default:
      return null;
  }
}

function runLineOf(run: BoardHookRunDocument, hook: BoardTicketHookDocument, format: DetailFormat): HookRunLineModel {
  return {
    jobId:       run.jobId,
    outcomeText: HookRunWordsUtil.outcomeTextOf(run.outcome),
    launched:    DetailFactsModel.stampOf(run.launchedAt, format),
    causeText:   run.outcome === 'could-not-run' ? HookRunWordsUtil.textOfParts(HookRunWordsUtil.couldNotRunPartsOf(run.cause, hook.hook)) : null,
    findings:    run.findings,
  };
}

/** User's moves at the wait, each red accepted among them once, oldest first. */
function movesOfHook(hook: BoardTicketHookDocument): BoardHookMoveByHandDocument[] {
  const listed = new Set(hook.movesByHand.map((move) => `${move.kind}@${move.at}`));
  const redsAccepted = (hook.redsAccepted ?? [])
    .map((accept): BoardHookMoveByHandDocument => ({
      kind: 'ticket-hook-red-accept', by: accept.by, reason: accept.reason, at: accept.at
    }))
    .filter((move) => !listed.has(`${move.kind}@${move.at}`));
  return [...hook.movesByHand, ...redsAccepted].sort((a, b) => (TimeUtil.epochMillisecondsOf(a.at) ?? 0) - (TimeUtil.epochMillisecondsOf(b.at) ?? 0));
}

function waitingRowOf(hook: BoardTicketHookDocument, format: DetailFormat): TicketHookRowModel {
  return {
    hookId:       hook.hook.hookId,
    name:         hook.hook.name,
    standing:     hook.standing,
    standingText: HookRunWordsUtil.standingTextOf(hook.standing),
    runs:         hook.runs.map((run) => runLineOf(run, hook, format)),
    moves:        movesOfHook(hook).map((move) => ({
      key:    `${move.kind}@${move.at}`,
      text:   `${HookRunWordsUtil.moveTextOf(move.kind)} by ${move.by}`,
      reason: move.reason,
      at:     DetailFactsModel.stampOf(move.at, format),
    })),
  };
}

function definedRowOf(hookId: string, name: string, place: HookPointPlace): TicketHookRowModel {
  const standing: BoardHookStanding | null = place === 'passed' ? 'passed' : null;
  return {
    hookId, name, standing, standingText: standing === null ? null : HookRunWordsUtil.standingTextOf(standing), runs: [], moves: [],
  };
}

function titleOf(hookPoint: BoardHookPointNameDocument, definition: BoardPipelineRecordDefinitionDocument | null): string {
  const name = HookPointNameUtil.hookPointNameOf(hookPoint, definition);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

function appliedDefinitionOf(board: BoardDocument): BoardPipelineRecordDefinitionDocument | null {
  const { appliedVersion } = board.pipeline.record;
  return appliedVersion.readingVerdict === 'readable' ? appliedVersion.version.definition : null;
}

/** The hook points with hooks, in run order; empty for a closed-off ticket or a board with no applied version and no wait. */
function hookPointGroupsOf(ticket: BoardTicketDocument, board: BoardDocument, format: DetailFormat): HookPointGroupModel[] {
  const definition = appliedDefinitionOf(board);
  const wait = ticket.hookPoint ?? null;
  const firstAhead = wait === null ? firstPointAheadOf(ticket, board) : HOOK_POINTS_IN_RUN_ORDER.indexOf(wait.hookPoint);
  if (firstAhead === null) return [];
  return HOOK_POINTS_IN_RUN_ORDER.flatMap((hookPoint, index): HookPointGroupModel[] => {
    if (wait !== null && hookPoint === wait.hookPoint) {
      return [{
        hookPoint,
        title:     titleOf(hookPoint, definition),
        place:     'waiting-here',
        placeText: PLACE_TEXTS['waiting-here'],
        hooks:     wait.hooks.map((hook) => waitingRowOf(hook, format)),
      }];
    }
    if (definition === null || HookPointNameUtil.hookPointIsDormant(hookPoint, definition)) return [];
    const hooks = definition.hookPoints[hookPoint];
    if (hooks.length === 0) return [];
    const place: HookPointPlace = index < firstAhead ? 'passed' : 'ahead';
    return [{
      hookPoint, title: titleOf(hookPoint, definition), place, placeText: PLACE_TEXTS[place], hooks: hooks.map((hook) => definedRowOf(hook.hookId, hook.name, place)),
    }];
  });
}

export const TicketHooksModel = Object.freeze({ hookPointGroupsOf, appliedDefinitionOf });
