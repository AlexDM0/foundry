/**
 * Moving a hook, pure: a lifted hook with the hook points where it may land and the one it is over, the keys that move it, whether a drop
 * changes anything, and the words of the status line and of a refused move's box.
 */
import type { BoardHookIdDocument, BoardHookPointNameDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';

export interface LiftedHook {
  readonly hookId:   BoardHookIdDocument;
  readonly hookName: string;
  readonly from:     BoardHookPointNameDocument;
  /** In run order; `from` is among them. */
  readonly landing:  readonly BoardHookPointNameDocument[];
  readonly by:       'pointer' | 'keyboard';
  /** The hook point the keyboard is at, or the pointer is over; `null` while the pointer is over none. */
  readonly over:     BoardHookPointNameDocument | null;
  /** How far the pointer moved the hook from its place. */
  readonly offset:   { readonly x: number; readonly y: number };
}

/** What a key does to a hook lifted by the keyboard, or to one at rest. */
export type HookMoveKeyAction = 'lift' | 'up' | 'down' | 'place' | 'put-back' | 'none';

function keyActionOf(key: string, isLifted: boolean): HookMoveKeyAction {
  if (key === ' ' || key === 'Enter') return isLifted ? 'place' : 'lift';
  if (!isLifted) return 'none';
  if (key === 'ArrowUp') return 'up';
  if (key === 'ArrowDown') return 'down';
  return key === 'Escape' ? 'put-back' : 'none';
}

/** The hook point an arrow key moves to, held at the first and the last. */
function steppedOver(lifted: LiftedHook, step: -1 | 1): BoardHookPointNameDocument | null {
  const index = lifted.over === null ? lifted.landing.indexOf(lifted.from) : lifted.landing.indexOf(lifted.over);
  const next = Math.min(lifted.landing.length - 1, Math.max(0, index + step));
  return lifted.landing[next] ?? lifted.over;
}

/** A drop sends a move unless the hook is dropped where it already stands last. */
function dropMoves(lifted: LiftedHook, toHookPoint: BoardHookPointNameDocument, idsAtTarget: readonly string[]): boolean {
  return toHookPoint !== lifted.from || idsAtTarget.at(-1) !== lifted.hookId;
}

/** "Moving Architecture check. Up and Down to move, Enter to place, Escape to cancel." */
function statusLineOf(hookName: string): string {
  return `Moving ${hookName}. Up and Down to move, Enter to place, Escape to cancel.`;
}

/** "Architecture check: after the review, 2 of 3", for assistive technology. */
function placeLineOf(lifted: LiftedHook, overName: string): string {
  const position = lifted.over === null ? 0 : lifted.landing.indexOf(lifted.over) + 1;
  return `${lifted.hookName}: ${overName}, ${String(position)} of ${String(lifted.landing.length)}`;
}

/** "Test criteria can't go after the ticket". */
function refusedMoveTitleOf(hookName: string, toHookPointName: string): string {
  return `${hookName} can't go ${toHookPointName}`;
}

export const HookMoveModel = Object.freeze({
  keyActionOf,
  steppedOver,
  dropMoves,
  statusLineOf,
  placeLineOf,
  refusedMoveTitleOf,
});
