/**
 * Moving a hook: which key does what at rest and lifted, the arrows held at the ends, a drop where the hook already stands last sends
 * nothing, and the words of the status line, its place for assistive technology and a refused move's title.
 */
import { describe, expect, test } from 'bun:test';

import { HookMoveModel, type LiftedHook } from './HookMoveModel.ts';

const LIFTED: LiftedHook = {
  hookId:   'hook-2',
  hookName: 'Architecture check',
  from:     'after-the-build',
  landing:  ['after-the-build', 'after-the-review', 'after-approve-the-code'],
  by:       'keyboard',
  over:     'after-the-build',
  offset:   { x: 0, y: 0 },
};

describe('moving a hook', () => {
  test('Space and Enter lift a hook at rest and place a lifted one; the arrows and Escape act only on a lifted one', () => {
    expect([' ', 'Enter', 'ArrowDown', 'Escape'].map((key) => HookMoveModel.keyActionOf(key, false))).toEqual(['lift', 'lift', 'none', 'none']);
    expect([' ', 'Enter', 'ArrowUp', 'ArrowDown', 'Escape', 'a'].map((key) => HookMoveModel.keyActionOf(key, true))).toEqual(['place', 'place', 'up', 'down', 'put-back', 'none']);
  });

  test('the arrows step between the hook points it may land at and stop at the first and the last', () => {
    expect(HookMoveModel.steppedOver(LIFTED, 1)).toBe('after-the-review');
    expect(HookMoveModel.steppedOver(LIFTED, -1)).toBe('after-the-build');
    expect(HookMoveModel.steppedOver({ ...LIFTED, over: 'after-approve-the-code' }, 1)).toBe('after-approve-the-code');
  });

  test('a drop where the hook already stands last sends nothing; anywhere else it sends a move', () => {
    expect(HookMoveModel.dropMoves(LIFTED, 'after-the-build', ['hook-5', 'hook-2'])).toBe(false);
    expect(HookMoveModel.dropMoves(LIFTED, 'after-the-build', ['hook-2', 'hook-5'])).toBe(true);
    expect(HookMoveModel.dropMoves(LIFTED, 'after-the-review', [])).toBe(true);
  });

  test('words the status line, the place, and a refused move\'s title', () => {
    expect(HookMoveModel.statusLineOf('Architecture check')).toBe('Moving Architecture check. Up and Down to move, Enter to place, Escape to cancel.');
    expect(HookMoveModel.placeLineOf({ ...LIFTED, over: 'after-the-review' }, 'after the review')).toBe('Architecture check: after the review, 2 of 3');
    expect(HookMoveModel.refusedMoveTitleOf('Test criteria', 'after the ticket')).toBe('Test criteria can\'t go after the ticket');
  });
});
