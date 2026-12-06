/**
 * The gutter's signs of a change: an added and a changed line each carry their own sign, a changed line keeps what it was, and a removal
 * stands on the line it falls after, or on the first line as before it, sharing a line that has a sign already.
 */
import { describe, expect, test } from 'bun:test';

import { LineChangesUtil }       from '../../utils/LineChangesUtil.ts';
import { ChangedLineSignsModel } from './ChangedLineSignsModel.ts';

function signsBetween(older: string, newer: string) {
  return [...ChangedLineSignsModel.signsByLineOf(LineChangesUtil.changesOf(older, newer))].map(([line, sign]) => [line, sign.glyph, sign.words]);
}

describe('the gutter\'s signs of a change', () => {
  test('an added line is "+" and a changed line "~" with what it was', () => {
    expect(signsBetween('a\nb\nc\n', 'a\nB\nc\nd\n')).toEqual([[2, '~', 'Changed, was: b'], [4, '+', 'Added']]);
  });

  test('a removal stands on the line before it', () => {
    expect(signsBetween('a\nb\nc\n', 'a\nc\n')).toEqual([[1, '−', 'Removed after this line: b']]);
  });

  test('a removal of the file\'s first lines stands on the first line as before it', () => {
    expect(signsBetween('a\nb\nc\n', 'b\nc\n')).toEqual([[1, '−', 'Removed before this line: a']]);
  });

  test('a removal on a changed line is told in that line\'s words', () => {
    expect(signsBetween('a\nb\nc\nd\n', 'a\nB\nd\n')).toEqual([[2, '~', 'Changed, was: b. Removed after this line: c']]);
  });
});
