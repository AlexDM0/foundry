/**
 * The changes between two versions of a file: unchanged text has none, a replaced line pairs as changed, lines past the pairs are added
 * or removed, and each run is placed by its lines in both versions, which the editor draws its marks after.
 */
import { describe, expect, test } from 'bun:test';

import { LineChangesUtil } from './LineChangesUtil.ts';

const SIGNED_OFF = ['# Test criteria', '', '1. Retries five times.', '2. Logs each retry.', '3. Gives up after an hour.', ''].join('\n');

const CURRENT = [
  '# Test criteria', '', '1. Retries three times.', '2. Logs each retry.', '3. Gives up after an hour.', '4. Alerts the owner.', '5. Keeps the payload.', '',
].join('\n');

describe('the changes between two versions', () => {
  test('two equal texts have no change', () => {
    expect(LineChangesUtil.changesOf(SIGNED_OFF, SIGNED_OFF)).toEqual([]);
  });

  test('a replaced line is one change, and lines after the last are another, each placed in both versions', () => {
    expect(LineChangesUtil.changesOf(SIGNED_OFF, CURRENT)).toEqual([
      {
        originalFromLine: 3, originalLines: ['1. Retries five times.'], replacementFromLine: 3, replacementLines: ['1. Retries three times.']
      },
      {
        originalFromLine: 6, originalLines: [], replacementFromLine: 6, replacementLines: ['4. Alerts the owner.', '5. Keeps the payload.']
      },
    ]);
  });

  test('counts read +2, ~1 for two added lines and one changed', () => {
    const counts = LineChangesUtil.countsOf(LineChangesUtil.changesOf(SIGNED_OFF, CURRENT));
    expect(counts).toEqual({ added: 2, changed: 1, removed: 0 });
    expect(LineChangesUtil.countsTextOf(counts)).toBe('+2, ~1');
  });

  test('a removed line counts with the minus sign and is drawn after the line before it', () => {
    const changes = LineChangesUtil.changesOf(SIGNED_OFF, SIGNED_OFF.replace('2. Logs each retry.\n', ''));
    expect(LineChangesUtil.countsTextOf(LineChangesUtil.countsOf(changes))).toBe('−1');
    expect(changes.map(LineChangesUtil.lastReplacementLineOf)).toEqual([3]);
    expect(changes.flatMap(LineChangesUtil.changedLinesOf)).toEqual([{ sign: 'removed', text: '2. Logs each retry.' }]);
  });

  test('a changed line keeps what it was beside what it is now', () => {
    const [change] = LineChangesUtil.changesOf(SIGNED_OFF, CURRENT);
    expect(change === undefined ? [] : LineChangesUtil.changedLinesOf(change)).toEqual([{ sign: 'changed', was: '1. Retries five times.', now: '1. Retries three times.' }]);
  });
});
